// Builds the course lesson videos from js/courses-data.js (run it again after editing a lesson's slides).
//   node scripts/make-course-videos.js            → every video
//   node scripts/make-course-videos.js nb1 jp3    → only these
// Each slide: Hindi narration (macOS voice "Lekha") + a slide picture rendered in headless Chromium; slides are joined
// with crossfades, a moving progress bar and the narration into assets/courses/videos/<id>.mp4 (H.264/AAC, plays in
// VS Code's browser, Chrome, Safari/iOS and Android) plus assets/courses/posters/<id>.jpg. Lengths → js/course-media.js.
// Needs: macOS `say` with the Lekha (hi_IN) voice, ffmpeg with libx264 (FFMPEG=/path/to/ffmpeg, default `ffmpeg`),
// playwright-core with its Chromium (PLAYWRIGHT_CORE=/path/to/playwright-core), and the app running (node server.js).
'use strict';
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const os = require('os');
const { chromium } = require(process.env.PLAYWRIGHT_CORE || 'playwright-core');

const APP = path.resolve(__dirname, '..');
const SERVER = process.env.APP_URL || 'http://127.0.0.1:8080/';
const TMP = path.join(os.tmpdir(), 'mkc-course-videos');
const OUT_VID = path.join(APP, 'assets/courses/videos');
const OUT_POS = path.join(APP, 'assets/courses/posters');
const MEDIA_JS = path.join(APP, 'js/course-media.js');
const FF = process.env.FFMPEG || 'ffmpeg';
const FPS = 15;
const XF = 0.45; // crossfade seconds
const LEAD = 0.3; // silence before each narration
const TAIL = 0.7; // silence after each narration
const END_HOLD = 1.2; // last slide stays a little longer
const RATE = 158; // Lekha speaking rate (words per minute)
const REUSE = process.env.REUSE === '1'; // re-encode from slides/narration already in TMP

require(path.join(APP, 'js/courses-data.js'));
const COURSES = globalThis.MKC_COURSES;

fs.mkdirSync(TMP, { recursive: true });
fs.mkdirSync(OUT_VID, { recursive: true });
fs.mkdirSync(OUT_POS, { recursive: true });

/* ---------- audio ---------- */
function readWav(file) {
  const b = fs.readFileSync(file);
  let p = 12, fmt, data;
  while (p < b.length) {
    const id = b.toString('ascii', p, p + 4), size = b.readUInt32LE(p + 4);
    if (id === 'fmt ') fmt = { channels: b.readUInt16LE(p + 10), rate: b.readUInt32LE(p + 12), bits: b.readUInt16LE(p + 22) };
    if (id === 'data') data = b.subarray(p + 8, p + 8 + size);
    p += 8 + size + (size & 1);
  }
  if (!fmt || fmt.channels !== 1 || fmt.bits !== 16) throw new Error(`unexpected wav format in ${file}`);
  return { rate: fmt.rate, pcm: data };
}
function writeWav(file, rate, pcm) {
  const h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVE', 8);
  h.write('fmt ', 12); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22);
  h.writeUInt32LE(rate, 24); h.writeUInt32LE(rate * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34);
  h.write('data', 36); h.writeUInt32LE(pcm.length, 40);
  fs.writeFileSync(file, Buffer.concat([h, pcm]));
}
function speak(text, file) {
  execFileSync('say', ['-v', 'Lekha', '-r', String(RATE), '--file-format=WAVE', '--data-format=LEI16@22050', '-o', file, text]);
  return readWav(file);
}

/* ---------- slides ---------- */
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const url = p => SERVER + p.split('/').map(encodeURIComponent).join('/');
const FONT_LINK = '<link href="https://fonts.googleapis.com/css2?family=Noto+Sans+Devanagari:wght@400;500;600;700;800&family=Noto+Color+Emoji&display=block" rel="stylesheet">';

const BASE_CSS = `
*{box-sizing:border-box;margin:0;padding:0}
html,body{width:1280px;height:720px;overflow:hidden}
body{position:relative;font-family:'Noto Sans Devanagari',sans-serif;color:#2E2E2E;background:var(--bg)}
.emo{font-family:'Noto Color Emoji',sans-serif;line-height:1}
.loops{position:absolute;width:300px;height:300px;background:url('${url('SP App/Icons/Signin Screens/Group 5082.svg')}') center/contain no-repeat}
.loops.a{left:-110px;top:-120px}
.loops.b{right:-90px;bottom:-110px;transform:rotate(160deg)}
.top{position:absolute;left:64px;right:64px;top:40px;display:flex;align-items:center;justify-content:space-between;z-index:2}
.top img{height:50px}
.pill{max-width:640px;padding:9px 22px;border-radius:999px;background:#fff;box-shadow:0 4px 14px rgba(0,0,0,.06);font-size:21px;font-weight:600;color:#555;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pill b{color:var(--accent);font-weight:700}
.track{position:absolute;left:0;right:0;bottom:0;height:8px;background:rgba(0,0,0,.07)}
`;

function introHTML(course, stage, si, video, vi) {
  return `<!doctype html><html><head><meta charset="utf-8">${FONT_LINK}<style>${BASE_CSS}
  .circle{position:absolute;right:70px;bottom:-40px;width:560px;height:560px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#fff 0,var(--soft) 55%,var(--accent) 140%)}
  .ring{position:absolute;right:40px;bottom:-70px;width:620px;height:620px;border-radius:50%;border:3px solid var(--accent);opacity:.25}
  .photo{position:absolute;right:110px;bottom:0;max-height:640px;max-width:480px;filter:drop-shadow(0 12px 24px rgba(0,0,0,.12))}
  .txt{position:absolute;left:80px;top:178px;width:600px;z-index:2}
  .eyebrow{display:inline-block;padding:8px 18px;border-radius:8px;background:var(--accent);color:#fff;font-size:22px;font-weight:700;letter-spacing:.5px}
  .course{margin-top:22px;font-size:26px;font-weight:600;color:#666}
  h1{margin-top:6px;font-size:64px;line-height:1.22;font-weight:800;color:#262626}
  .meta{margin-top:26px;display:flex;gap:12px;flex-wrap:wrap}
  .meta span{padding:8px 18px;border-radius:999px;background:#fff;font-size:22px;font-weight:600;color:#555;box-shadow:0 4px 14px rgba(0,0,0,.06)}
  </style></head><body style="--bg:${course.theme.bg};--soft:${course.theme.soft};--accent:${course.theme.accent}">
  <div class="loops a"></div><div class="ring"></div><div class="circle"></div>
  <img class="photo" src="${url(course.photo)}">
  <div class="top"><img src="${url('assets/mkc-logo.svg')}"></div>
  <div class="txt">
    <span class="eyebrow">MomKidCare ट्रेनिंग</span>
    <p class="course">${esc(course.title)}</p>
    <h1>${esc(video.title)}</h1>
    <div class="meta"><span>स्टेज ${si + 1} · वीडियो ${vi + 1}</span><span>${esc(stage.title)}</span></div>
  </div>
  <div class="track"></div></body></html>`;
}

function slideHTML(course, video, slide, k, n) {
  return `<!doctype html><html><head><meta charset="utf-8">${FONT_LINK}<style>${BASE_CSS}
  .txt{position:absolute;left:80px;top:150px;width:660px}
  .step{display:inline-flex;align-items:center;gap:10px;padding:8px 18px;border-radius:999px;background:var(--accent);color:#fff;font-size:22px;font-weight:700}
  h2{margin-top:22px;font-size:62px;line-height:1.22;font-weight:800;color:#262626}
  p{margin-top:22px;font-size:38px;line-height:1.55;font-weight:500;color:#4A4A4A}
  .art{position:absolute;right:96px;top:150px;width:400px;height:400px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#fff 0,#fff 30%,var(--soft) 100%);box-shadow:0 18px 40px rgba(0,0,0,.08);display:grid;place-items:center}
  .art::before{content:"";position:absolute;inset:-22px;border-radius:50%;border:3px dashed var(--accent);opacity:.35}
  .art .emo{font-size:200px}
  .dot{position:absolute;border-radius:50%;background:var(--accent)}
  .d1{width:26px;height:26px;right:110px;top:140px;opacity:.55}.d2{width:14px;height:14px;right:520px;top:520px;opacity:.4}.d3{width:18px;height:18px;right:80px;top:540px;opacity:.3}
  </style></head><body style="--bg:${course.theme.bg};--soft:${course.theme.soft};--accent:${course.theme.accent}">
  <div class="loops a"></div><div class="loops b"></div>
  <div class="top"><img src="${url('assets/mkc-logo.svg')}"><span class="pill"><b>${k}/${n}</b> &nbsp;${esc(video.title)}</span></div>
  <div class="txt"><span class="step">स्टेप ${k}</span><h2>${esc(slide.h)}</h2><p>${esc(slide.t)}</p></div>
  <div class="art"><span class="emo">${slide.e}</span></div>
  <i class="dot d1"></i><i class="dot d2"></i><i class="dot d3"></i>
  <div class="track"></div></body></html>`;
}

async function renderSlide(page, html, file, emoji) {
  await page.setContent(html, { waitUntil: 'networkidle' });
  await page.evaluate(async e => {
    await document.fonts.load('800 60px "Noto Sans Devanagari"', 'नमस्ते');
    if (e) await document.fonts.load('200px "Noto Color Emoji"', e);
    await document.fonts.ready;
    await Promise.all([...document.images].map(i => (i.complete ? 0 : new Promise(r => (i.onload = i.onerror = r)))));
  }, emoji || '');
  await page.screenshot({ path: file });
}

/* ---------- encode ---------- */
function encode(id, pngs, durations, wav, accent) {
  const n = pngs.length;
  const total = durations.reduce((s, d) => s + d, 0) - XF * (n - 1);
  const args = ['-y', '-hide_banner', '-loglevel', 'error'];
  pngs.forEach((p, i) => args.push('-loop', '1', '-framerate', String(FPS), '-t', durations[i].toFixed(3), '-i', p));
  args.push('-i', wav);
  let f = pngs.map((_, i) => `[${i}:v]format=yuv420p,setsar=1,settb=AVTB,fps=${FPS}[s${i}]`).join(';');
  let last = 's0', acc = durations[0];
  for (let i = 1; i < n; i++) {
    f += `;[${last}][s${i}]xfade=transition=fade:duration=${XF}:offset=${(acc - XF).toFixed(3)}[x${i}]`;
    last = `x${i}`;
    acc += durations[i] - XF;
  }
  const T = total.toFixed(3);
  f += `;color=c=${accent}:s=1280x8:r=${FPS}:d=${T}[bar];[${last}][bar]overlay=x='-w+W*t/${T}':y=712:eval=frame:shortest=1,scale=960:540:flags=lanczos,format=yuv420p[vb]`;
  args.push('-filter_complex', f);
  args.push('-map', '[vb]', '-map', `${n}:a`, '-c:v', 'libx264', '-preset', 'medium', '-crf', '25', '-tune', 'stillimage', '-pix_fmt', 'yuv420p',
    '-c:a', 'aac', '-b:a', '64k', '-ac', '1', '-ar', '44100', '-movflags', '+faststart', '-t', T, path.join(OUT_VID, `${id}.mp4`));
  execFileSync(FF, args, { stdio: 'inherit' });
  execFileSync(FF, ['-y', '-hide_banner', '-loglevel', 'error', '-i', pngs[0], '-vf', 'scale=640:-1', '-q:v', '4', path.join(OUT_POS, `${id}.jpg`)]);
  return total;
}

/* ---------- main ---------- */
(async () => {
  const only = process.argv.slice(2);
  const media = fs.existsSync(MEDIA_JS)
    ? JSON.parse(fs.readFileSync(MEDIA_JS, 'utf8').replace(/^[\s\S]*?=\s*/, '').replace(/;\s*$/, ''))
    : {};
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
  for (const course of COURSES) {
    for (const [si, stage] of course.stages.entries()) {
      for (const [vi, video] of stage.videos.entries()) {
        if (only.length && !only.includes(video.id)) continue;
        const t0 = Date.now();
        const dir = path.join(TMP, video.id);
        fs.mkdirSync(dir, { recursive: true });
        const parts = [{ html: introHTML(course, stage, si, video, vi), say: `इस वीडियो में हम सीखेंगे: ${video.title}` }]
          .concat(video.slides.map((s, k) => ({ html: slideHTML(course, video, s, k + 1, video.slides.length), say: `${s.h}। ${s.t}`, e: s.e })));
        const pngs = [], durations = [], clips = [];
        for (const [k, part] of parts.entries()) {
          const png = path.join(dir, `s${k}.png`);
          const wavFile = path.join(dir, `s${k}.wav`);
          const reuse = REUSE && fs.existsSync(png) && fs.existsSync(wavFile);
          if (!reuse) await renderSlide(page, part.html, png, part.e);
          const clip = reuse ? readWav(wavFile) : speak(part.say, wavFile);
          const sec = clip.pcm.length / 2 / clip.rate;
          pngs.push(png);
          clips.push(clip);
          durations.push(LEAD + sec + TAIL + (k < parts.length - 1 ? XF : END_HOLD));
        }
        // one narration track: each clip starts LEAD after its slide appears
        const rate = clips[0].rate;
        const total = durations.reduce((s, d) => s + d, 0) - XF * (parts.length - 1);
        const pcm = Buffer.alloc(Math.ceil(total * rate) * 2);
        let start = 0;
        clips.forEach((c, k) => {
          c.pcm.copy(pcm, Math.round((start + LEAD) * rate) * 2);
          start += durations[k] - XF;
        });
        const wav = path.join(dir, 'narration.wav');
        writeWav(wav, rate, pcm);
        const dur = encode(video.id, pngs, durations, wav, course.theme.accent);
        media[video.id] = { dur: Math.round(dur * 10) / 10 };
        const kb = f => Math.round(fs.statSync(path.join(OUT_VID, f)).size / 1024);
        console.log(`${video.id.padEnd(4)} ${dur.toFixed(1).padStart(5)}s  mp4 ${kb(video.id + '.mp4')}KB  (${((Date.now() - t0) / 1000).toFixed(1)}s)`);
      }
    }
  }
  await browser.close();
  const sorted = Object.fromEntries(Object.entries(media).sort(([a], [b]) => a.localeCompare(b)));
  fs.writeFileSync(MEDIA_JS, `/* generated by scripts/make-course-videos.js: lesson length in seconds */\nwindow.MKC_MEDIA = ${JSON.stringify(sorted, null, 2)};\n`);
})().catch(e => {
  console.error(e);
  process.exit(1);
});
