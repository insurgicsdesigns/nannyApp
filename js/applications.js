/* ============ MomKidCare – my job applications: list → application detail with its status timeline ============
   Applying to a job (js/jobs.js) or to a kind of work from the dashboard sheets (js/app.js) adds an application
   here. Each one keeps a copy of the job, so it can still be read after the job closes in Demand & Supply; they
   are saved in localStorage (mkc.applications). The later steps (interview, selection) are set by the MomKidCare
   team, so until that is connected the sample applications below show them. Loaded before js/jobs.js, which
   asks isApplied() while it draws the job cards. */
(() => {
  const KEY = 'mkc.applications';
  const OLD_KEY = 'mkc.appliedJobs'; // jobs.js used to save only the ids of applied jobs
  const ctx = { app: null }; // the application the detail screen shows
  let filter = 'all';

  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const jobsApi = () => window.mkcJobs; // js/jobs.js: job wording, icons and the live feed
  const time = value => (typeof value === 'number' ? value : Date.parse(value));
  const dateHi = t => new Date(time(t)).toLocaleDateString('hi-IN', { day: 'numeric', month: 'long', year: 'numeric' });
  const dayPart = h => (h < 5 ? 'रात' : h < 12 ? 'सुबह' : h < 16 ? 'दोपहर' : h < 20 ? 'शाम' : 'रात');
  const timeHi = t => {
    const d = new Date(time(t));
    return `${dayPart(d.getHours())} ${d.getHours() % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')} बजे`;
  };
  const when = t => `${dateHi(t)}, ${timeHi(t)}`;
  const daysAway = t => {
    const a = new Date(time(t));
    const b = new Date();
    a.setHours(0, 0, 0, 0);
    b.setHours(0, 0, 0, 0);
    return Math.round((a - b) / 86400000);
  };
  // an interview coming up: "आज", "कल", "परसों" or "23 दिसंबर"
  const dayHi = t => ['आज', 'कल', 'परसों'][daysAway(t)] || new Date(time(t)).toLocaleDateString('hi-IN', { day: 'numeric', month: 'long' });

  /* ---------- statuses and steps ---------- */
  const STATUS = {
    review: { hi: 'रिव्यू में', tone: 'blue', group: 'active' },
    interview: { hi: 'इंटरव्यू तय', tone: 'amber', group: 'active' },
    joined: { hi: 'जॉब मिली', tone: 'green', group: 'won' },
    done: { hi: 'काम पूरा हुआ', tone: 'green', group: 'won' },
    rejected: { hi: 'चयन नहीं हुआ', tone: 'red', group: 'closed' },
    closed: { hi: 'नौकरी बंद', tone: 'grey', group: 'closed' },
    withdrawn: { hi: 'वापस लिया', tone: 'grey', group: 'closed' }
  };
  const GROUPS = [['all', 'सभी'], ['active', 'प्रक्रिया में'], ['won', 'जॉब मिली'], ['closed', 'बंद']];
  const STEPS = [
    { key: 'applied', hi: 'आवेदन जमा हुआ', about: 'आपका आवेदन MomKidCare टीम तक पहुँच गया है।' },
    { key: 'review', hi: 'प्रोफाइल रिव्यू', about: 'टीम आपका अनुभव, दस्तावेज़ और रिव्यू इस नौकरी की ज़रूरतों से मिलाती है।' },
    { key: 'interview', hi: 'परिवार से इंटरव्यू', about: 'परिवार आपसे अपने घर पर या वीडियो कॉल पर मिलता है।' },
    { key: 'joined', hi: 'जॉब शुरू', about: 'चयन होने पर आप तय तारीख से काम शुरू करती हैं।' }
  ];

  /* ---------- sample applications (the later steps) ---------- */
  // The interview is always coming up, so its dates count from today. Neha Sharma is the current client on the
  // ID card and Anjali Verma reviewed Laxmi; js/earnings.js pays both jobs and links back to these ids.
  const fromToday = (days, h, m = 0) => {
    const d = new Date();
    d.setDate(d.getDate() + days);
    d.setHours(h, m, 0, 0);
    return d.getTime();
  };
  const isoDay = t => {
    const d = new Date(t);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };
  const sampleJob = fields => ({
    title: '', postedAt: '', budget: '', urgent: false, language: 'Hindi', nannyAge: '25-45 Yrs', education: '10th Pass',
    foodPreference: 'Vegetarian', relocation: 'Not needed — stays in the city', babyCount: '1', babyStatus: 'Born', babyAges: [], ...fields
  });
  const SAMPLES = [
    {
      id: 'MKC/AP/2026/0957', kind: 'job', status: 'interview',
      job: sampleJob({ id: 'SAMPLE-BS-NOIDA', service: 'Babysitter', shift: '10 Hrs', location: 'Sector 50, Noida', salaryFrom: 19000, salaryTo: 22000, startDate: isoDay(fromToday(10, 9)), tenure: '1 Yr', babyAges: ['2 - 3 Years'] }),
      at: fromToday(-4, 18, 20),
      done: { review: fromToday(-2, 12, 5) },
      interview: { at: fromToday(1, 11), mode: 'home', with: 'रितिका अग्रवाल', role: 'बच्चे की माँ', place: 'टावर B, फ्लैट 1204, Sector 50, Noida' }
    },
    {
      id: 'MKC/AP/2026/0418', kind: 'job', status: 'joined', client: 'नेहा शर्मा',
      job: sampleJob({ id: 'SAMPLE-NN-SAKET', service: 'Nanny', shift: '10 Hrs', location: 'Saket, New Delhi', salaryFrom: 22000, salaryTo: 22000, startDate: '2026-04-01', tenure: '1 Yr', babyAges: ['0 - 6 Months'] }),
      at: '2026-03-20T11:30',
      done: { review: '2026-03-21T15:10', interview: '2026-03-24T16:00', joined: '2026-04-01T09:00' }
    },
    {
      id: 'MKC/AP/2026/0233', kind: 'job', status: 'rejected',
      job: sampleJob({ id: 'SAMPLE-JP-GK', service: 'Japa', shift: '24 Hrs', location: 'Greater Kailash, New Delhi', salaryFrom: 30000, salaryTo: 34000, startDate: '2026-02-25', tenure: '3 Month', language: 'Hindi, English', babyStatus: 'Expecting' }),
      at: '2026-02-10T09:40',
      done: { review: '2026-02-11T13:20', interview: '2026-02-13T17:00' },
      decidedAt: '2026-02-15T12:00',
      note: 'परिवार ने ऐसी जापा को चुना जिन्हें अंग्रेज़ी बोलने का ज़्यादा अनुभव था।'
    },
    {
      id: 'MKC/AP/2025/0712', kind: 'job', status: 'done', client: 'अंजलि वर्मा',
      job: sampleJob({ id: 'SAMPLE-JP-MAYUR', service: 'Japa', shift: '24 Hrs', location: 'Mayur Vihar, New Delhi', salaryFrom: 30000, salaryTo: 30000, startDate: '2026-01-01', tenure: '1 Month', nannyAge: '30-50 Yrs', education: 'Any', foodPreference: 'Any', babyAges: ['0 - 1 Month'] }),
      at: '2025-12-18T10:15',
      done: { review: '2025-12-19T12:00', interview: '2025-12-22T11:00', joined: '2026-01-01T09:00' },
      ended: '2026-01-31T18:00'
    }
  ];

  /* ---------- saved applications ---------- */
  const read = key => {
    try {
      return JSON.parse(localStorage.getItem(key));
    } catch {
      return null;
    }
  };
  const saved = read(KEY);
  const st = {
    list: Array.isArray(saved?.list) ? saved.list.filter(a => a && a.id && (a.jobId || a.general)) : [],
    samples: saved?.samples && typeof saved.samples === 'object' ? saved.samples : {} // a withdrawn sample
  };
  const save = () => {
    try {
      localStorage.setItem(KEY, JSON.stringify(st));
      localStorage.removeItem(OLD_KEY);
    } catch {
      // storage off (private mode): applications last for this visit only
    }
  };

  const samples = () => SAMPLES.map(a => ({ ...a, sample: true, ...st.samples[a.id] }));
  const all = () => [...st.list, ...samples()];
  // an application can be shown once it has its job's details (old saved ids get them from the live feed)
  const visible = () => all().filter(a => a.job || a.general).sort((a, b) => time(b.at) - time(a.at));
  const byId = id => all().find(a => a.id === id);
  const newId = () => {
    let id;
    do id = `MKC/AP/${new Date().getFullYear()}/${1000 + Math.floor(Math.random() * 9000)}`;
    while (all().some(a => a.id === id));
    return id;
  };

  if (!saved) {
    const old = read(OLD_KEY);
    if (Array.isArray(old)) {
      old.filter(id => typeof id === 'string').forEach(jobId => st.list.push({ id: newId(), kind: 'job', jobId, job: null, at: null, status: 'review' }));
    }
  }

  // A job that left the live feed while its application was still being reviewed has been closed by the family.
  const jobLive = app => app.kind === 'job' && !app.sample && !!jobsApi()?.byId(app.jobId);
  const statusOf = app => {
    if (app.status === 'review' && app.kind === 'job' && !app.sample && jobsApi()?.isLive() && !jobLive(app)) return 'closed';
    return app.status;
  };
  const groupOf = app => STATUS[statusOf(app)].group;
  // the soonest interview still to come: "आने वाला इंटरव्यू" here and a card on the dashboard (js/actions.js)
  const upcoming = () => visible()
    .filter(a => statusOf(a) === 'interview' && a.interview && time(a.interview.at) > Date.now())
    .sort((a, b) => time(a.interview.at) - time(b.interview.at))[0] || null;

  const DEFAULT_THEME = { bg: '#EEF4FD', soft: '#D6E6FA', accent: '#1B7FF6' };
  const serviceKey = app => (app.kind === 'general' ? app.general.service : app.job.service);
  const shiftOf = app => (app.kind === 'general' ? app.general.hours : app.job.shift);
  // job wording and icon from jobs.js; colours and photo from the matching course (js/courses-data.js)
  const svcOf = app => {
    const key = serviceKey(app);
    const s = jobsApi()?.serviceOf(key) || { hi: key, tab: key, tone: 'c1' };
    const course = (window.MKC_COURSES || []).find(c => c.cat === key);
    return { key, ...s, course, theme: course ? course.theme : DEFAULT_THEME };
  };
  const hoursOf = app => jobsApi()?.hoursOf(shiftOf(app)) || shiftOf(app) || '';
  const titleOf = (app, svc) => [svc.hi, hoursOf(app)].filter(Boolean).join(' · ');
  const placeOf = app => (app.kind === 'general' ? 'सामान्य आवेदन · कोई भी नई नौकरी' : app.job.location);

  /* ---------- shared bits of markup ---------- */
  const chipHTML = s => `<span class="state-chip ${STATUS[s].tone}">${STATUS[s].hi}</span>`;
  // done / now / stop / todo for each of the four steps
  function stepStates(app, s) {
    if (s === 'joined' || s === 'done') return STEPS.map(() => 'done');
    const at = { review: 1, interview: 2, closed: 1, rejected: 2, withdrawn: app.from === 'interview' ? 2 : 1 }[s];
    const mark = s === 'review' || s === 'interview' ? 'now' : 'stop';
    return STEPS.map((step, i) => (i < at ? 'done' : i === at ? mark : 'todo'));
  }
  const segHTML = states => `<span class="ap-seg" aria-hidden="true">${states.map(x => `<i class="${x}"></i>`).join('')}</span>`;

  function stepNote(app, s, i, state) {
    const d = app.done || {};
    if (i === 0) return when(app.at);
    if (state === 'done') {
      if (i === 3) return s === 'done' ? `${dateHi(d.joined)} – ${dateHi(app.ended)}` : `${dateHi(d.joined)} से काम चल रहा है`;
      return d[STEPS[i].key] ? when(d[STEPS[i].key]) : 'पूरा हुआ';
    }
    if (state === 'now') return i === 2 && app.interview ? `${dayHi(app.interview.at)}, ${timeHi(app.interview.at)}` : 'अभी चल रहा है';
    if (state === 'stop') {
      if (s === 'closed') return 'परिवार ने नौकरी बंद कर दी';
      return s === 'rejected' ? `चयन नहीं हुआ · ${dateHi(app.decidedAt)}` : `आपने आवेदन वापस लिया · ${dateHi(app.withdrawnAt)}`;
    }
    return 'बाकी है';
  }

  function lineOf(app, s) {
    const line = {
      review: () => {
        const ago = jobsApi()?.agoOf(new Date(time(app.at)).toISOString());
        return `${ago ? `${ago} आवेदन किया · ` : ''}प्रोफाइल रिव्यू चल रहा है`;
      },
      interview: () => (app.interview ? `इंटरव्यू: ${dayHi(app.interview.at)}, ${timeHi(app.interview.at)}` : 'इंटरव्यू तय हुआ'),
      joined: () => `${dateHi(app.done.joined)} से काम चल रहा है`,
      done: () => `${dateHi(app.done.joined)} – ${dateHi(app.ended)}`,
      rejected: () => `${dateHi(app.decidedAt)} को फ़ैसला हुआ`,
      closed: () => 'परिवार ने यह नौकरी बंद कर दी',
      withdrawn: () => `${dateHi(app.withdrawnAt)} को वापस लिया`
    };
    return line[s]();
  }

  const HELP = `<div class="help-pop">
      <h5>क्या आपको मदद चाहिए?</h5>
      <div class="hp-card">
        <p>हमारे जॉब सलाहकार आपकी मदद करने के लिए तैयार हैं।</p>
        <div class="help-btns">
          <button class="btn yellow xs" data-soon><i class="ico i-chat" aria-hidden="true"></i>चैट करें</button>
          <button class="btn dark xs" data-soon><i class="ico i-phone" aria-hidden="true"></i>कॉल करें</button>
        </div>
        <img class="hp-img" src="SP%20App/Images/woman-wearing-headset-with-smile-her-face.png" alt="सपोर्ट">
      </div>
    </div>`;

  /* ---------- screen: my applications ---------- */
  function cardHTML(app) {
    const s = statusOf(app);
    const svc = svcOf(app);
    return `<button class="card ap-card" data-app="${esc(app.id)}">
      <span class="ap-icn ${esc(svc.tone)}">${jobsApi()?.iconHTML(svc) || ''}</span>
      <span class="ap-body">
        <span class="ap-row"><b>${esc(titleOf(app, svc))}</b>${chipHTML(s)}</span>
        <small><i class="ico i-pin" aria-hidden="true"></i>${esc(placeOf(app))}</small>
        ${segHTML(stepStates(app, s))}
        <em>${esc(lineOf(app, s))}</em>
      </span>
    </button>`;
  }

  const emptyHTML = (title, sub, button) => `<div class="jobs-empty ap-empty">
      <div class="empty-illus lavender"><i class="ico i-documents" aria-hidden="true"></i></div>
      <h3 class="empty-title">${title}</h3>
      <p class="empty-sub">${sub}</p>
      ${button}
    </div>`;

  function renderHome() {
    const list = visible();
    const count = group => list.filter(a => groupOf(a) === group).length;
    const shown = filter === 'all' ? list : list.filter(a => groupOf(a) === filter);
    const next = upcoming();
    const open = jobsApi()?.list().length || 0;
    const label = GROUPS.find(([key]) => key === filter)[1];

    $('#appsHome').innerHTML = `
      <div class="pop-banner ap-hero">
        <div class="pb-txt">
          <h4>आपके नौकरी आवेदन</h4>
          <p>हर आवेदन की स्थिति यहाँ देखें, रिव्यू से लेकर जॉब शुरू होने तक।</p>
          <div class="ch-stats">
            <span><b>${list.length}</b>आवेदन</span><span><b>${count('active')}</b>प्रक्रिया में</span><span><b>${count('won')}</b>जॉब मिली</span>
          </div>
        </div>
        <img class="pb-img right" src="assets/applications-hero.png" alt="">
      </div>

      <div class="how-strip">
        <div><span class="hs-ic"><i class="ico i-documents" aria-hidden="true"></i></span><b>आवेदन करें</b><small>पसंद की नौकरी चुनें</small></div>
        <i class="hs-arrow chev-r" aria-hidden="true"></i>
        <div><span class="hs-ic"><i class="ico i-users" aria-hidden="true"></i></span><b>इंटरव्यू</b><small>परिवार से मिलें</small></div>
        <i class="hs-arrow chev-r" aria-hidden="true"></i>
        <div><span class="hs-ic"><i class="ico i-briefcase-fill" aria-hidden="true"></i></span><b>जॉब शुरू</b><small>काम और कमाई</small></div>
      </div>
      <p class="rule-note blue"><i class="ico i-info" aria-hidden="true"></i>हर आवेदन का रिव्यू MomKidCare टीम करती है। अगले कदम के लिए हम आपको कॉल या व्हाट्सऐप करेंगे।</p>

      ${next ? `
      <h5 class="sec-label">आने वाला इंटरव्यू</h5>
      <button class="card iv-teaser" data-app="${esc(next.id)}">
        <span class="iv-date"><small>${new Date(time(next.interview.at)).toLocaleDateString('hi-IN', { month: 'long' })}</small><b class="en">${new Date(time(next.interview.at)).getDate()}</b></span>
        <span class="iv-txt">
          <small>${esc(titleOf(next, svcOf(next)))}</small>
          <b>${dayHi(next.interview.at)}, ${timeHi(next.interview.at)}</b>
          <em><i class="ico i-pin" aria-hidden="true"></i>${esc(next.job.location)} · ${next.interview.mode === 'video' ? 'वीडियो कॉल' : 'परिवार के घर पर'}</em>
        </span>
        <span class="chev-r" aria-hidden="true"></span>
      </button>` : ''}

      <h5 class="sec-label">सभी आवेदन</h5>
      <div class="crs-chips" role="group" aria-label="आवेदन की स्थिति">${GROUPS.map(([key, name]) => {
        const n = key === 'all' ? list.length : count(key);
        return `<button class="chip${key === filter ? ' on' : ''}" data-app-filter="${key}" aria-pressed="${key === filter}">${name} <small class="en">${n}</small></button>`;
      }).join('')}</div>
      <div class="ap-list">${shown.length ? shown.map(cardHTML).join('')
        : list.length ? emptyHTML(`"${label}" में कोई आवेदन नहीं`, 'दूसरी स्थिति चुनें या सभी आवेदन देखें।', '<button class="btn primary" data-app-filter="all">सभी आवेदन देखें</button>')
          : emptyHTML('अभी कोई आवेदन नहीं है', 'पसंद की नौकरी पर आवेदन करें, उसकी स्थिति यहाँ दिखेगी।', '<button class="btn primary" data-go="screen-jobs">नई जॉब खोजें</button>')}</div>

      <button class="card certs-row ap-find" data-go="screen-jobs">
        <span class="cr-ic"><i class="ico i-search" aria-hidden="true"></i></span>
        <span class="cr-txt"><b>नई नौकरियां देखें</b><small>${open ? `${open} ${open === 1 ? 'नौकरी' : 'नौकरियां'} आवेदन के लिए खुली हैं` : 'नई नौकरी आते ही यहाँ दिखेगी'}</small></span>
        <span class="chev-r" aria-hidden="true"></span>
      </button>

      <section class="faq plain">
        <h4>अक्सर पूछे जाने वाले प्रश्न</h4>
        <div class="faq-item">
          <button class="faq-q">आवेदन करने के बाद क्या होता है?<i class="ico i-chevron-down fc" aria-hidden="true"></i></button>
          <div class="faq-a">हमारी टीम आपकी प्रोफाइल को नौकरी की ज़रूरतों से मिलाती है। प्रोफाइल सही लगने पर परिवार के साथ आपका इंटरव्यू तय किया जाता है और आपको कॉल या व्हाट्सऐप पर बताया जाता है।</div>
        </div>
        <div class="faq-item">
          <button class="faq-q">इंटरव्यू कैसे होता है?<i class="ico i-chevron-down fc" aria-hidden="true"></i></button>
          <div class="faq-a">इंटरव्यू आमतौर पर परिवार के घर पर या वीडियो कॉल पर होता है। परिवार आपके अनुभव, काम के तरीके और समय के बारे में पूछता है। अपना आधार कार्ड और MomKidCare आईडी कार्ड साथ रखें।</div>
        </div>
        <div class="faq-item">
          <button class="faq-q">क्या मैं एक से ज़्यादा नौकरियों के लिए आवेदन कर सकती हूँ?<i class="ico i-chevron-down fc" aria-hidden="true"></i></button>
          <div class="faq-a">हाँ, आप कई नौकरियों के लिए आवेदन कर सकती हैं। किसी एक नौकरी में चयन होने पर बाकी आवेदनों के बारे में हमारी टीम आपसे बात करेगी।</div>
        </div>
        <div class="faq-item">
          <button class="faq-q">आवेदन वापस कैसे लें?<i class="ico i-chevron-down fc" aria-hidden="true"></i></button>
          <div class="faq-a">आवेदन खोलें और नीचे "आवेदन वापस लें" पर दो बार टैप करें। नौकरी खुली रहने तक आप उस पर फिर से आवेदन कर सकती हैं।</div>
        </div>
      </section>`;
  }

  /* ---------- screen: application detail ---------- */
  const btnHTML = ({ attrs, icon, label }, ghost) =>
    `<button class="btn ${ghost ? 'crs-ghost' : 'crs-cta'}" ${attrs}><i class="ico ${icon}" aria-hidden="true"></i>${label}</button>`;

  function statusCopy(app, s, svc) {
    const iv = app.interview;
    const similar = { attrs: `data-jobs-for="${esc(svc.key)}"`, icon: 'i-search', label: 'मिलती-जुलती नौकरियां देखें' };
    const course = svc.course && { attrs: `data-course="${esc(svc.course.id)}"`, icon: 'i-play', label: 'कोर्स करके तैयारी करें' };
    const idCard = { attrs: 'data-go="screen-idcard"', icon: 'i-idcard-outline', label: 'आईडी कार्ड देखें' };
    const earnings = { attrs: 'data-go="screen-earnings"', icon: 'i-wallet', label: 'मेरी कमाई देखें' };
    if (s === 'review' && app.kind === 'general') {
      return {
        title: 'आपकी प्रोफाइल का रिव्यू हो रहा है',
        text: `आपने ${svc.hi} के काम के लिए आवेदन किया है। ${svc.hi} की कोई नई नौकरी आते ही हमारी टीम आपकी प्रोफाइल उससे मिलाएगी और आपको कॉल या व्हाट्सऐप करेगी।`,
        ctas: [{ attrs: `data-jobs-for="${esc(svc.key)}"`, icon: 'i-search', label: `${svc.hi} की खुली नौकरियां देखें` }]
      };
    }
    const copy = {
      review: () => ({
        title: 'आपकी प्रोफाइल का रिव्यू हो रहा है',
        text: 'हमारी टीम आपकी प्रोफाइल को इस नौकरी की ज़रूरतों से मिला रही है। अगला कदम तय होते ही आपको कॉल या व्हाट्सऐप किया जाएगा। पूरी प्रोफाइल से चयन की संभावना बढ़ती है।',
        ctas: [{ attrs: 'data-go="screen-profile"', icon: 'i-profile', label: 'प्रोफाइल पूरी करें' }]
      }),
      interview: () => ({
        title: 'परिवार के साथ इंटरव्यू तय हो गया है',
        text: iv ? `${iv.with} (${iv.role}) आपसे ${dayHi(iv.at)}, ${timeHi(iv.at)} ${iv.mode === 'video' ? 'वीडियो कॉल पर' : 'अपने घर पर'} मिलेंगी। पता और तैयारी की बातें नीचे देखें।` : 'इंटरव्यू की जानकारी हमारी टीम आपको कॉल पर देगी।',
        ctas: [course ? { ...course, label: 'इंटरव्यू की तैयारी: कोर्स देखें' } : null, idCard].filter(Boolean)
      }),
      joined: () => ({
        title: 'बधाई हो! आपको यह जॉब मिल गई',
        text: `आप ${dateHi(app.done.joined)} से ${app.client} के यहाँ काम कर रही हैं। हर महीने की सैलरी और भुगतान "मेरी कमाई" में दिखते हैं।`,
        ctas: [earnings, idCard]
      }),
      done: () => ({
        title: 'काम सफलतापूर्वक पूरा हुआ',
        text: `आपने ${dateHi(app.done.joined)} से ${dateHi(app.ended)} तक ${app.client} के यहाँ काम किया। परिवार का रिव्यू आपकी प्रोफाइल में जुड़ गया है।`,
        ctas: [{ attrs: 'data-go="screen-reviews"', icon: 'i-star', label: 'रिव्यू देखें' }, earnings]
      }),
      rejected: () => ({
        title: 'इस बार चयन नहीं हो पाया',
        text: `${app.note || ''} निराश न हों, आपके लिए और भी नौकरियां हैं।`.trim(),
        ctas: [similar, course].filter(Boolean)
      }),
      closed: () => ({
        title: 'यह नौकरी अब उपलब्ध नहीं है',
        text: 'परिवार को सहायक मिल गया है या उन्होंने यह नौकरी बंद कर दी है। आप मिलती-जुलती नई नौकरियों पर आवेदन कर सकती हैं।',
        ctas: [similar]
      }),
      withdrawn: () => ({
        title: 'आपने यह आवेदन वापस ले लिया',
        text: jobLive(app)
          ? `आपने ${dateHi(app.withdrawnAt)} को आवेदन वापस लिया। यह नौकरी अभी खुली है, आप चाहें तो फिर से आवेदन कर सकती हैं।`
          : `आपने ${dateHi(app.withdrawnAt)} को आवेदन वापस लिया। आप मिलती-जुलती नई नौकरियां देख सकती हैं।`,
        ctas: [jobLive(app) ? { attrs: `data-job="${esc(app.jobId)}"`, icon: 'i-documents', label: 'फिर से आवेदन करें' } : similar]
      })
    };
    return copy[s]();
  }

  function interviewHTML(app) {
    const iv = app.interview;
    const d = new Date(time(iv.at));
    return `
      <h5 class="sec-label">इंटरव्यू की जानकारी</h5>
      <div class="card iv-card">
        <div class="iv-head">
          <span class="iv-date"><small>${d.toLocaleDateString('hi-IN', { month: 'long' })}</small><b class="en">${d.getDate()}</b></span>
          <span class="iv-when"><b>${dayHi(iv.at)}, ${timeHi(iv.at)}</b><small>${iv.mode === 'video' ? 'वीडियो कॉल पर' : 'परिवार के घर पर'} · लगभग 30 मिनट</small></span>
        </div>
        <dl class="jd-grid iv-facts">
          <div class="wide"><dt><span class="jd-fi"><i class="ico i-profile" aria-hidden="true"></i></span>किससे मिलना है</dt><dd>${esc(iv.with)} (${esc(iv.role)})</dd></div>
          <div class="wide"><dt><span class="jd-fi"><i class="ico i-pin" aria-hidden="true"></i></span>पता</dt><dd>${esc(iv.place)}</dd></div>
        </dl>
      </div>
      <div class="card ti-rules iv-tips">
        <h5>इंटरव्यू के लिए ज़रूरी बातें</h5>
        <ul>
          <li><i class="ico i-clock" aria-hidden="true"></i><span>समय से <b>10 मिनट पहले</b> पहुँचें।</span></li>
          <li><i class="ico i-idcard-outline" aria-hidden="true"></i><span>अपना <b>आधार कार्ड</b> और <b>MomKidCare आईडी कार्ड</b> साथ रखें।</span></li>
          <li><i class="ico i-chat" aria-hidden="true"></i><span>बच्चे की दिनचर्या, खाने और सोने के समय के बारे में पूछें।</span></li>
          <li><i class="ico i-heart" aria-hidden="true"></i><span>अपने पिछले काम के अनुभव और सीखे गए कोर्स के बारे में बताएं।</span></li>
        </ul>
      </div>`;
  }

  // the job as it was when she applied (a general application shows her answers instead)
  function jobInfoHTML(app, s) {
    const api = jobsApi();
    if (app.kind === 'general') {
      const ICONS = ['clock', 'calendar', 'pin'];
      return `
        <h5 class="sec-label">आपके जवाब</h5>
        <div class="card ap-job">
          <dl class="jd-grid">${app.general.answers.map(([label, value], i) => `<div class="wide"><dt><span class="jd-fi"><i class="ico i-${ICONS[i] || 'info'}" aria-hidden="true"></i></span>${esc(label)}</dt><dd>${esc(value)}</dd></div>`).join('')}</dl>
        </div>`;
    }
    const job = app.job;
    const start = job.startDate && (app.sample || s !== 'review') ? new Date(`${job.startDate}T00:00:00`).toLocaleDateString('hi-IN', { day: 'numeric', month: 'long', year: 'numeric' }) : null;
    return `
      <h5 class="sec-label">नौकरी की जानकारी</h5>
      <div class="card ap-job">
        <div class="jd-sal"><span>महीने की सैलरी</span><b>${esc((api?.payOf(job) || job.budget || 'बातचीत से तय').replace(' – ', ' - '))}</b></div>
        <dl class="jd-grid">${api ? api.factsHTML(job, start) : ''}</dl>
        ${jobLive(app) && s !== 'withdrawn' ? `<button class="btn crs-ghost" data-job="${esc(app.jobId)}"><i class="ico i-briefcase-outline" aria-hidden="true"></i>नौकरी का पूरा विवरण देखें</button>` : ''}
      </div>`;
  }

  let armed = null; // the application whose "वापस लें" was tapped once
  let armTimer;

  function renderDetail() {
    const app = byId(ctx.app) || visible()[0];
    if (!app || !(app.job || app.general)) {
      $('#appDetail').innerHTML = emptyHTML('आवेदन नहीं मिला', 'यह आवेदन अब उपलब्ध नहीं है।', '<button class="btn primary" data-go="screen-applications">सभी आवेदन देखें</button>');
      return;
    }
    ctx.app = app.id;
    const s = statusOf(app);
    const svc = svcOf(app);
    const states = stepStates(app, s);
    const copy = statusCopy(app, s, svc);
    const nowAt = states.findIndex(x => x === 'now' || x === 'stop');
    const theme = `--bg:${svc.theme.bg};--soft:${svc.theme.soft};--accent:${svc.theme.accent}`;
    const canWithdraw = s === 'review' || s === 'interview';

    $('#appDetail').innerHTML = `
      <div class="ap-top" style="${theme}">
        <div class="ap-top-txt">
          <span class="cat-chip">${jobsApi()?.iconHTML(svc) || ''}${esc(svc.hi)}<span class="en">(${esc(svc.tab)})</span></span>
          <h3>${esc(app.kind === 'general' ? `${svc.hi} का काम` : svc.need || titleOf(app, svc))}</h3>
          <p>${hoursOf(app) ? `<i class="ico i-clock" aria-hidden="true"></i>${esc(hoursOf(app))}<i class="sep"></i>` : ''}${app.kind === 'general'
            ? 'सामान्य आवेदन' : `<span class="at-loc"><i class="ico i-pin" aria-hidden="true"></i><span>${esc(app.job.location)}</span></span>`}</p>
          <small>आवेदन सं. <span class="en">${esc(app.id)}</span></small>
        </div>
        ${svc.course ? `<img class="ap-photo" src="${svc.course.photo.split('/').map(encodeURIComponent).join('/')}" alt="">`
          : `<span class="ap-art">${jobsApi()?.iconHTML(svc) || ''}</span>`}
      </div>

      <div class="card ap-status ${STATUS[s].tone}">
        <div class="as-top"><span>आवेदन की स्थिति</span>${chipHTML(s)}</div>
        ${segHTML(states)}
        <small class="as-step">${nowAt < 0 ? 'सभी स्टेप पूरे हुए' : `स्टेप ${nowAt + 1}/${STEPS.length} · ${STEPS[nowAt].hi}`}</small>
        <h4>${esc(copy.title)}</h4>
        <p>${esc(copy.text)}</p>
        <div class="as-ctas">${copy.ctas.map((c, i) => btnHTML(c, i > 0)).join('')}</div>
      </div>

      ${s === 'interview' && app.interview ? interviewHTML(app) : ''}

      <h5 class="sec-label">आवेदन की प्रगति</h5>
      <ol class="pf-steps ap-timeline">${STEPS.map((step, i) => `<li class="${states[i]}">
          <b>${step.hi}</b><span>${esc(stepNote(app, s, i, states[i]))}</span><p>${step.about}</p>
        </li>`).join('')}</ol>

      ${jobInfoHTML(app, s)}

      ${canWithdraw ? `<button class="ap-withdraw${armed === app.id ? ' armed' : ''}" data-app-withdraw="${esc(app.id)}"><i class="ico i-delete" aria-hidden="true"></i><span>${armed === app.id ? 'पक्का? फिर से टैप करें' : 'आवेदन वापस लें'}</span></button>
      <p class="ap-note">आवेदन वापस लेने पर परिवार को आपकी प्रोफाइल नहीं दिखेगी।</p>` : ''}

      ${HELP}`;
  }

  /* ---------- changes ---------- */
  const isActive = id => $('#' + id).classList.contains('active');
  function rerender() {
    if (isActive('screen-applications')) renderHome();
    if (isActive('screen-application')) renderDetail();
  }
  function updateMenuCount() {
    const n = visible().filter(a => groupOf(a) === 'active').length;
    const el = $('#menuAppCount');
    if (el) {
      el.textContent = n || '';
      el.classList.toggle('hidden', !n);
    }
  }
  function changed(id) {
    save();
    updateMenuCount();
    rerender();
    // the success sheet's "आवेदन देखें" opens the application just made
    if (id) $('#btnSeeApp')?.setAttribute('data-app', id);
    document.dispatchEvent(new CustomEvent('appschange'));
  }

  function withdraw(el) {
    const id = el.dataset.appWithdraw;
    if (armed !== id) {
      armed = id;
      el.classList.add('armed');
      el.lastElementChild.textContent = 'पक्का? फिर से टैप करें';
      clearTimeout(armTimer);
      armTimer = setTimeout(() => {
        armed = null;
        el.classList.remove('armed');
        el.lastElementChild.textContent = 'आवेदन वापस लें';
      }, 3000);
      return toast('आवेदन वापस लेने के लिए फिर से टैप करें');
    }
    armed = null;
    clearTimeout(armTimer);
    const app = byId(id);
    if (!app) return;
    const change = { status: 'withdrawn', from: app.status, withdrawnAt: Date.now() };
    if (app.sample) st.samples[id] = change;
    else Object.assign(st.list.find(a => a.id === id), change);
    changed();
    toast('आपका आवेदन वापस ले लिया गया');
  }

  window.mkcApps = {
    isApplied: jobId => st.list.some(a => a.jobId === jobId && a.status !== 'withdrawn'),
    // a job from the live feed (js/jobs.js); applying again after withdrawing re-opens the same application
    add(job) {
      const copy = JSON.parse(JSON.stringify(job));
      let app = st.list.find(a => a.jobId === job.id);
      if (app) {
        Object.assign(app, { job: copy, at: Date.now(), status: 'review' });
        delete app.from;
        delete app.withdrawnAt;
      } else {
        app = { id: newId(), kind: 'job', jobId: job.id, job: copy, at: Date.now(), status: 'review' };
        st.list.push(app);
      }
      changed(app.id);
    },
    // a kind of work from the dashboard sheets (js/app.js): { service, hours, answers: [[question, answer], …] }
    addGeneral(general) {
      let app = st.list.find(a => a.kind === 'general' && a.status === 'review' && a.general.service === general.service && a.general.hours === general.hours);
      if (app) Object.assign(app, { general, at: Date.now() });
      else {
        app = { id: newId(), kind: 'general', general, at: Date.now(), status: 'review' };
        st.list.push(app);
      }
      changed(app.id);
    },
    // her application updates, worded for the notifications screen (js/notifications.js), newest first
    events() {
      const out = [];
      const add = (app, step, at, fields) => at && out.push({ id: `app-${app.id}-${step}`, at: time(at), attrs: `data-app="${esc(app.id)}"`, ...fields });
      visible().forEach(app => {
        const svc = svcOf(app).hi;
        const where = placeOf(app);
        const s = statusOf(app);
        if (s === 'review') add(app, 'review', app.at, { icon: 'i-documents', tone: 'blue', title: 'आवेदन जमा हो गया', text: `${svc} · ${where}। टीम जल्द आपकी प्रोफाइल देखेगी।` });
        if (s === 'interview' && app.interview) {
          const iv = app.interview;
          add(app, 'interview', app.done?.review || app.at, { icon: 'i-calendar', tone: 'amber', title: 'इंटरव्यू तय हो गया', text: `${svc} · ${dayHi(iv.at)}, ${timeHi(iv.at)} · ${iv.mode === 'video' ? 'वीडियो कॉल पर' : iv.place || where}` });
        }
        if (s === 'joined') add(app, 'joined', app.done?.joined, { icon: 'i-award', tone: 'green', title: 'बधाई! आपको जॉब मिल गई', text: `${svc} · ${where}${app.client ? ` · ${app.client}` : ''}` });
        if (s === 'done') add(app, 'done', app.ended, { icon: 'i-tick-circle', tone: 'green', title: 'काम पूरा हुआ', text: `${svc} · ${where}। अच्छे काम के लिए धन्यवाद!` });
        if (s === 'rejected') add(app, 'rejected', app.decidedAt, { icon: 'i-info', tone: 'red', title: 'इस बार चयन नहीं हुआ', text: `${svc} · ${where}। निराश न हों, नई नौकरियों पर आवेदन करती रहें।` });
        if (s === 'closed') add(app, 'closed', app.at, { icon: 'i-info', tone: 'grey', title: 'यह नौकरी बंद हो गई', text: `${svc} · ${where}। मिलती-जुलती नई नौकरियां देखें।` });
      });
      return out;
    },
    // the next interview, worded for the dashboard card: { id, day: "कल", time: "सुबह 11:00 बजे", service, place, video }
    nextInterview() {
      const app = upcoming();
      if (!app) return null;
      return {
        id: app.id,
        day: dayHi(app.interview.at),
        time: timeHi(app.interview.at),
        service: svcOf(app).hi,
        place: app.job?.location || '',
        video: app.interview.mode === 'video'
      };
    }
  };

  /* ---------- navigation ---------- */
  document.addEventListener('screenshow', e => {
    if (e.detail === 'screen-applications') renderHome();
    if (e.detail === 'screen-application') renderDetail();
  });

  // the live feed changed (js/jobs.js): old saved ids get their job's details, closed jobs show as closed
  document.addEventListener('jobschange', () => {
    let filled = false;
    st.list.forEach(app => {
      if (app.job || !app.jobId) return;
      const job = jobsApi().byId(app.jobId);
      if (!job) return;
      app.job = JSON.parse(JSON.stringify(job));
      app.at = app.at || Date.now();
      filled = true;
    });
    if (filled) save();
    updateMenuCount();
    rerender();
  });

  $('#phone').addEventListener('click', e => {
    const hit = sel => e.target.closest(sel);
    let el;
    if ((el = hit('[data-app-filter]'))) {
      filter = el.dataset.appFilter;
      return renderHome();
    }
    if ((el = hit('[data-app-withdraw]'))) return withdraw(el);
    if ((el = hit('[data-jobs-for]'))) return jobsApi()?.openJobsFor(el.dataset.jobsFor);
    if ((el = hit('[data-app]'))) {
      ctx.app = el.dataset.app;
      closeSheets();
      if (isActive('screen-application')) {
        renderDetail();
        $('#screen-application .page-scroll').scrollTop = 0;
      } else openScreen('screen-application');
    }
  });

  updateMenuCount();
})();
