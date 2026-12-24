// MomKidCare nanny app — local server for the app and its live job feed.
//   GET  /api/jobs         the live jobs
//   PUT  /api/jobs         a Demand & Supply CRM tab publishes its live list:
//                          { source, baseline?, heartbeat?, jobs: [...], created: [ids] }
//   GET  /api/jobs/stream  Server-Sent Events: a `jobs` event on connect and after every update
// Run with `node server.js` (PORT / HOST override 8080 / 127.0.0.1).
'use strict';

const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');

const ROOT = __dirname;
const PORT = Number(process.env.PORT) || 8080;
const HOST = process.env.HOST || '127.0.0.1';
const DATA_FILE = path.join(ROOT, 'data', 'jobs.json');
const MAX_BODY = 1024 * 1024;
const MAX_JOBS = 1000;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.pdf': 'application/pdf',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm'
};

// Only pages served from this machine (the CRM's dev server) may publish jobs.
const LOCAL_ORIGIN = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/;
const corsHeaders = (origin) => (origin && LOCAL_ORIGIN.test(origin) ? { 'Access-Control-Allow-Origin': origin, Vary: 'Origin' } : {});

const sendJson = (res, status, data, origin) => {
  res.writeHead(status, { 'Content-Type': MIME['.json'], 'Cache-Control': 'no-store', ...corsHeaders(origin) });
  res.end(JSON.stringify(data));
};

// ---------- job store ----------
// Only these fields of a post are kept, whatever the sender includes.
const TEXT_FIELDS = ['id', 'title', 'service', 'shift', 'postedAt', 'startDate', 'budget', 'location', 'tenure',
  'language', 'nannyAge', 'education', 'foodPreference', 'relocation', 'babyCount', 'babyStatus'];
const text = (value) => (typeof value === 'string' || typeof value === 'number' ? String(value).trim().slice(0, 200) : '');
const amount = (value) => (Number.isFinite(value) && value > 0 ? value : null);

const cleanJob = (raw) => {
  if (!raw || typeof raw !== 'object') return null;
  const job = Object.fromEntries(TEXT_FIELDS.map(key => [key, text(raw[key])]));
  if (!job.id || !job.title) return null;
  return {
    ...job,
    salaryFrom: amount(raw.salaryFrom),
    salaryTo: amount(raw.salaryTo),
    urgent: raw.urgent === true,
    babyAges: Array.isArray(raw.babyAges) ? raw.babyAges.map(text).filter(Boolean).slice(0, 10) : []
  };
};

const cleanJobs = (list) => {
  const seen = new Set();
  return list.map(cleanJob).filter(job => job && !seen.has(job.id) && seen.add(job.id));
};

let feed = { jobs: [], updatedAt: null };
try {
  const saved = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
  if (Array.isArray(saved.jobs)) feed = { jobs: cleanJobs(saved.jobs), updatedAt: saved.updatedAt || null };
} catch {
  // First run: nothing saved yet.
}

const saveFeed = () => {
  fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
  fs.writeFileSync(`${DATA_FILE}.tmp`, JSON.stringify(feed, null, 2));
  fs.renameSync(`${DATA_FILE}.tmp`, DATA_FILE);
};

// ---------- live stream ----------
const clients = new Set();
const sendEvent = (res, payload) => res.write(`event: jobs\ndata: ${JSON.stringify(payload)}\n\n`);
setInterval(() => clients.forEach(res => res.write(': ping\n\n')), 25000).unref();

const openStream = (req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
  res.write('retry: 3000\n\n');
  sendEvent(res, { ...feed, created: [] });
  clients.add(res);
  req.on('close', () => clients.delete(res));
};

// ---------- publishing ----------
// Each open CRM tab keeps its own demands in memory and publishes them under its own source id. The app
// follows the tab where demands last changed; another tab loading or hot-reloading can't replace that list
// while the tab is still open (an open tab re-sends its list as a heartbeat every 20s).
const SOURCE_TTL = Number(process.env.JOBS_SOURCE_TTL_MS) || 3 * 60 * 1000; // background tabs may tick only once a minute
const sources = new Map(); // source id → { jobs, seenAt }
let activeSource = null;
const isOpen = (id, now = Date.now()) => sources.has(id) && now - sources.get(id).seenAt < SOURCE_TTL;

const showJobs = (jobs, created = []) => {
  const before = new Set(feed.jobs.map(job => job.id));
  const fresh = created.filter(id => !before.has(id));
  if (JSON.stringify(jobs) === JSON.stringify(feed.jobs)) return;
  feed = { jobs, updatedAt: new Date().toISOString() };
  try {
    saveFeed();
  } catch (err) {
    console.warn(`[jobs] Could not save ${DATA_FILE}: ${err.message}`);
  }
  clients.forEach(client => sendEvent(client, { ...feed, created: fresh }));
  console.log(`[jobs] ${jobs.length} live job${jobs.length === 1 ? '' : 's'} from the CRM${fresh.length ? ` — new: ${fresh.join(', ')}` : ''}`);
};

// When the followed tab goes quiet (closed), follow the most recently heard open tab instead.
setInterval(() => {
  const now = Date.now();
  for (const [id, source] of sources) if (now - source.seenAt > SOURCE_TTL * 2) sources.delete(id);
  if (!activeSource || isOpen(activeSource, now)) return;
  const [next] = [...sources].filter(([id]) => isOpen(id, now)).sort((a, b) => b[1].seenAt - a[1].seenAt);
  if (!next) return; // no CRM tab open: keep showing the last list
  console.log(`[jobs] CRM tab ${activeSource} went quiet — following tab ${next[0]}`);
  activeSource = next[0];
  showJobs(next[1].jobs);
}, Math.min(15000, SOURCE_TTL / 2)).unref();

const readJson = (req) => new Promise((resolve, reject) => {
  const chunks = [];
  let size = 0;
  req.on('data', chunk => {
    size += chunk.length;
    if (size <= MAX_BODY) chunks.push(chunk);
  });
  req.on('end', () => {
    if (size > MAX_BODY) return reject(Object.assign(new Error('Body too large'), { status: 413 }));
    try {
      resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
    } catch {
      reject(Object.assign(new Error('Invalid JSON'), { status: 400 }));
    }
  });
  req.on('error', reject);
});

const updateJobs = async (req, res, origin) => {
  if (!/^application\/json\b/i.test(req.headers['content-type'] || '')) return sendJson(res, 415, { error: 'Send JSON' }, origin);
  let body;
  try {
    body = await readJson(req);
  } catch (err) {
    return sendJson(res, err.status || 400, { error: err.message }, origin);
  }
  if (!body || !Array.isArray(body.jobs) || body.jobs.length > MAX_JOBS) {
    return sendJson(res, 400, { error: `Expected { jobs: [...] } with at most ${MAX_JOBS} jobs` }, origin);
  }
  const source = text(body.source) || 'default';
  const jobs = cleanJobs(body.jobs);
  const ids = new Set(jobs.map(job => job.id));
  const created = Array.isArray(body.created) ? [...new Set(body.created.map(text))].filter(id => ids.has(id)) : [];
  const now = Date.now();
  sources.set(source, { jobs, seenAt: now });
  // A tab that only loaded (baseline) or says it's still open (heartbeat) doesn't take over from the
  // open tab being followed; a change made in any tab does. The followed tab reloading resets the list.
  const madeChange = body.baseline !== true && body.heartbeat !== true;
  const shown = madeChange || source === activeSource || !isOpen(activeSource, now);
  if (shown) {
    activeSource = source;
    showJobs(jobs, created);
  }
  sendJson(res, 200, { ok: true, shown, jobs: jobs.length }, origin);
};

// ---------- static files ----------
const serveFile = (req, res, pathname) => {
  let rel;
  try {
    rel = decodeURIComponent(pathname);
  } catch {
    rel = '\0';
  }
  if (rel.includes('\0')) {
    res.writeHead(400);
    return res.end('Bad request');
  }
  if (rel.endsWith('/')) rel += 'index.html';
  const file = path.join(ROOT, path.normalize(rel));
  // No escaping the app folder and no hidden files (.vscode, .DS_Store).
  if (!file.startsWith(ROOT + path.sep) || rel.split('/').some(part => part.startsWith('.'))) {
    res.writeHead(404);
    return res.end('Not found');
  }
  fs.stat(file, (err, stat) => {
    if (err || !stat.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('Not found');
    }
    const headers = {
      'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream',
      'Accept-Ranges': 'bytes',
      'Cache-Control': 'no-cache, no-store, must-revalidate'
    };
    // Byte ranges ("bytes=500-", "bytes=0-99", "bytes=-500") let the browser seek inside the course videos.
    const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
    if (range && (range[1] || range[2])) {
      const start = range[1] ? Number(range[1]) : Math.max(0, stat.size - Number(range[2]));
      const end = range[1] && range[2] ? Math.min(Number(range[2]), stat.size - 1) : stat.size - 1;
      if (start >= stat.size) {
        res.writeHead(416, { 'Content-Range': `bytes */${stat.size}` });
        return res.end();
      }
      if (start <= end) {
        res.writeHead(206, { ...headers, 'Content-Range': `bytes ${start}-${end}/${stat.size}`, 'Content-Length': end - start + 1 });
        if (req.method === 'HEAD') return res.end();
        return fs.createReadStream(file, { start, end }).pipe(res);
      }
      // last byte before the first one: not a valid range, so send the whole file
    }
    res.writeHead(200, { ...headers, 'Content-Length': stat.size });
    if (req.method === 'HEAD') return res.end();
    fs.createReadStream(file).pipe(res);
  });
};

const server = http.createServer((req, res) => {
  let pathname;
  try {
    ({ pathname } = new URL(req.url, 'http://localhost'));
  } catch {
    res.writeHead(400);
    return res.end('Bad request');
  }
  const origin = req.headers.origin;

  if (pathname === '/api/jobs' || pathname === '/api/jobs/stream') {
    if (origin && !LOCAL_ORIGIN.test(origin)) return sendJson(res, 403, { error: 'Origin not allowed' });
    if (req.method === 'OPTIONS') {
      res.writeHead(204, { ...corsHeaders(origin), 'Access-Control-Allow-Methods': 'GET, PUT, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '600' });
      return res.end();
    }
    if (pathname === '/api/jobs/stream' && req.method === 'GET') return openStream(req, res);
    if (pathname === '/api/jobs' && req.method === 'GET') return sendJson(res, 200, feed, origin);
    if (pathname === '/api/jobs' && req.method === 'PUT') return updateJobs(req, res, origin);
    return sendJson(res, 405, { error: 'Method not allowed' }, origin);
  }

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405);
    return res.end();
  }
  serveFile(req, res, pathname);
});

server.on('error', err => {
  console.error(err.code === 'EADDRINUSE' ? `Port ${PORT} is already in use — stop the other server first.` : err);
  process.exit(1);
});

server.listen(PORT, HOST, () => {
  console.log(`MomKidCare nanny app: http://${HOST}:${PORT}`);
  console.log(`Job feed: ${feed.jobs.length} saved job(s). The Demand & Supply CRM publishes to http://${HOST}:${PORT}/api/jobs`);
});

const shutdown = () => {
  clients.forEach(res => res.end());
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 500).unref();
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
