/* ============ MomKidCare – live jobs from Demand & Supply ============ */
// Every live demand in the Demand & Supply CRM is listed here as a job; server.js streams the list.
// Applications are kept by js/applications.js (window.mkcApps); window.mkcJobs below lends it the job wording.
(() => {
  const FEED_URL = '/api/jobs/stream';
  const DAY = 86400000;
  const apps = window.mkcApps;

  // In the XD's category order (dashboard tiles). img is in assets/categories; tone is the tile colour.
  const SERVICES = {
    Japa: { hi: 'जापा', tab: 'Japa', img: 'japa.png', tone: 'c1', need: 'शिशु देखभाल के लिए जापा चाहिए' },
    Nanny: { hi: 'नैनी', tab: 'Nanny', img: 'nanny.png', tone: 'c2', need: 'शिशु देखभाल के लिए नैनी चाहिए' },
    Babysitter: { hi: 'बेबीसिटर', tab: 'Babysitter', img: 'babysitter.png', tone: 'c3', need: 'शिशु देखभाल के लिए बेबीसिटर चाहिए' },
    'Baby Maid': { hi: 'बेबी मेड', tab: 'Baby Maid', img: 'babymaid.png', tone: 'c4', need: 'शिशु देखभाल के लिए बेबी मेड चाहिए' },
    MBM: { hi: 'माँ-शिशु मालिश', chip: 'मालिश', tab: 'MBM', img: 'mbm.svg', tone: 'c7', need: 'माँ और शिशु की मालिश के लिए सहायक चाहिए' },
    Maid: { hi: 'मेड', tab: 'Maid', img: 'maid.svg', tone: 'c5', need: 'घर के काम के लिए मेड चाहिए' },
    Cook: { hi: 'कुक', tab: 'Cook', img: 'cook.svg', tone: 'c3', need: 'खाना बनाने के लिए कुक चाहिए' },
    'Patient/Elder Care': { hi: 'बुज़ुर्ग देखभाल', chip: 'बुज़ुर्ग', tab: 'Elder Care', img: 'eldercare.svg', tone: 'c6', need: 'बुज़ुर्ग देखभाल के लिए सहायक चाहिए' }
  };
  const SERVICE_ORDER = Object.keys(SERVICES);
  // "Saket, New Delhi" → tab दिल्ली, card Saket. NCR cities come first, in the XD's order.
  const CITY_HI = {
    'New Delhi': 'दिल्ली', Delhi: 'दिल्ली', Noida: 'नोएडा', 'Greater Noida': 'ग्रेटर नोएडा', Ghaziabad: 'गाज़ियाबाद',
    Faridabad: 'फरीदाबाद', Gurugram: 'गुरुग्राम', Gurgaon: 'गुरुग्राम', Mumbai: 'मुंबई', Bengaluru: 'बेंगलुरु',
    Bangalore: 'बेंगलुरु', Pune: 'पुणे', Hyderabad: 'हैदराबाद', Chennai: 'चेन्नई', Kolkata: 'कोलकाता'
  };
  const CITY_ORDER = ['नोएडा', 'दिल्ली', 'गाज़ियाबाद', 'फरीदाबाद', 'गुरुग्राम'];
  const HOME_CITY = 'दिल्ली';
  const LANGUAGES = {
    Hindi: 'हिंदी', English: 'अंग्रेज़ी', Bengali: 'बंगाली', Marathi: 'मराठी', Telugu: 'तेलुगु', Tamil: 'तमिल', Gujarati: 'गुजराती',
    Kannada: 'कन्नड़', Malayalam: 'मलयालम', Punjabi: 'पंजाबी', Odia: 'ओड़िया', Assamese: 'असमिया', Urdu: 'उर्दू', Nepali: 'नेपाली'
  };
  const EDUCATION = { Any: 'कोई भी', Uneducated: 'ज़रूरी नहीं', '8th Pass': '8वीं पास', '10th Pass': '10वीं पास', '12th Pass': '12वीं पास', Graduate: 'ग्रेजुएट', 'Post Graduate': 'पोस्ट ग्रेजुएट' };
  const FOOD = { Vegetarian: 'शाकाहारी', 'Non-Vegetarian': 'मांसाहारी', Eggetarian: 'अंडा चलेगा', Any: 'कोई भी' };
  const TRAVEL = {
    'Not needed — stays in the city': 'शहर में ही',
    'Yes — outside the city': 'शहर से बाहर भी',
    'Yes — outside the country': 'विदेश भी',
    'Yes — outside the city and country': 'शहर और देश से बाहर भी'
  };
  const BABY_STATUS = { Expecting: 'बच्चा होने वाला है', 'Born + expecting': 'एक बच्चा + एक होने वाला' };

  // Job text comes from the CRM, so it is always escaped before it goes into markup.
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const serviceOf = service => SERVICES[service] || { hi: service || 'नौकरी', tab: service || 'Job', tone: 'c1' };
  // the XD's illustrated category icons; a briefcase for a kind of work the CRM adds later
  const iconHTML = s => (s.img ? `<img src="assets/categories/${s.img}" alt="">` : '<i class="ico i-briefcase-fill" aria-hidden="true"></i>');
  const hoursOf = shift => String(shift || '').replace(/\s*Hrs?\b/i, ' घंटे').replace(/part-time/i, 'पार्ट-टाइम').trim();
  const hrsShort = shift => String(shift || '').replace(/\s*Hrs?\b/i, ' hrs').replace(/part-time/i, 'पार्ट-टाइम').trim();
  const placeOf = job => {
    const parts = String(job.location || '').split(',').map(s => s.trim()).filter(Boolean);
    if (!parts.length) return null;
    const city = parts[parts.length - 1];
    return { city: CITY_HI[city] || city, area: parts.length > 1 ? parts.slice(0, -1).join(', ') : city };
  };
  const inArea = (job, where) => {
    const p = placeOf(job);
    return !!p && p.city === where.city && p.area === where.area;
  };
  const titleOf = job => [serviceOf(job.service).hi, hoursOf(job.shift)].filter(Boolean).join(' · ');
  const rupees = n => `₹${Number(n).toLocaleString('en-IN')}`;
  const payOf = ({ salaryFrom: from, salaryTo: to }) => (from && to && from !== to ? `${rupees(from)} – ${rupees(to)}` : from || to ? rupees(from || to) : '');
  // "6 Month" → "6 महीने", "25-40 Yrs" → "25-40 साल", "2 Years and above" → "2 साल से ऊपर".
  const inHindi = text => String(text || '')
    .replace(/(\d+)\s*Months?\b/gi, (m, n) => `${n} ${n === '1' ? 'महीना' : 'महीने'}`)
    .replace(/\b(Yrs?|Years?)\b/gi, 'साल')
    .replace(/(\d+)\s*Days?\b/gi, '$1 दिन')
    .replace(/\band above\b/i, 'से ऊपर');
  const langOf = text => String(text || '').split(',').map(s => s.trim()).filter(Boolean).map(s => LANGUAGES[s] || s).join(', ');
  const babyOf = job => {
    if (BABY_STATUS[job.babyStatus]) return BABY_STATUS[job.babyStatus];
    const count = Number(job.babyCount) > 1 ? `${job.babyCount} बच्चे` : job.babyCount ? '1 बच्चा' : '';
    return [count, (job.babyAges || []).map(inHindi).join(', ')].filter(Boolean).join(' · ');
  };
  // A start date that has already passed means the family needs someone now.
  const startDateOf = job => {
    const date = job.startDate ? new Date(`${job.startDate}T00:00:00`) : null;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return date && date > today ? date.toLocaleDateString('hi-IN', { day: 'numeric', month: 'long' }) : '';
  };
  const agoOf = iso => {
    const mins = (Date.now() - Date.parse(iso)) / 60000;
    if (!Number.isFinite(mins)) return '';
    if (mins < 1) return 'अभी';
    if (mins < 60) return `${Math.floor(mins)} मिनट पहले`;
    if (mins < 1440) return `${Math.floor(mins / 60)} घंटे पहले`;
    const days = Math.floor(mins / 1440);
    return days === 1 ? 'कल' : `${days} दिन पहले`;
  };
  const isFresh = job => Date.now() - Date.parse(job.postedAt) < DAY;
  const countLabel = n => `${n} ${n === 1 ? 'नौकरी' : 'नौकरियां'}`;

  let jobs = [];
  let filter = 'all'; // kind of work picked on the jobs screen
  let jobCity = null; // city tab picked on the jobs screen (null = सभी शहर)
  let areaFilter = null; // { city, area } picked from a nearby-locations card
  let keepFilters = false; // set while an area card (or "मिलती-जुलती नौकरियां") opens the jobs screen
  let city = null; // selected nearby-locations tab
  let live = false;
  let openId = null;
  const unseen = new Set(); // arrived while the jobs screen wasn't open
  const flash = new Set(); // highlighted once, on the next render

  /* ---------- cards & lists ---------- */
  const isNew = job => isFresh(job) || unseen.has(job.id);
  const cityOf = job => (placeOf(job) || {}).city || null;
  const cityRank = c => (CITY_ORDER.includes(c) ? CITY_ORDER.indexOf(c) : 99);

  // The XD "आपके लिए बेस्ट जॉब" card, used on the dashboard and for every job in the list.
  const jobCardHTML = job => {
    const s = serviceOf(job.service);
    const done = apps.isApplied(job.id);
    const hrs = hrsShort(job.shift);
    const pay = payOf(job).replace(' – ', ' - ');
    return `<article class="best-card${flash.has(job.id) ? ' arrived' : ''}${done ? ' applied' : ''}" data-job="${esc(job.id)}" role="button" tabindex="0">
      <span class="bc-tab en">${esc(s.tab)}</span>
      <div class="bc-top">
        <span class="bc-icn ${s.tone}">${iconHTML(s)}</span>
        <div class="bc-info">
          <h5>${esc(s.need || titleOf(job))}</h5>
          <p class="bc-meta">${hrs ? `<i class="ico i-clock" aria-hidden="true"></i><span>${esc(hrs)}</span>` : ''}${hrs && job.location ? '<i class="sep"></i>' : ''}${job.location ? `<i class="ico i-pin" aria-hidden="true"></i><span class="bc-loc">${esc(job.location)}</span>` : ''}</p>
        </div>
      </div>
      <div class="bc-bottom">
        <div class="bc-sal"><span>महीने की सैलरी</span><b>${esc(pay || job.budget || 'बातचीत से तय')}</b></div>
        <span class="bc-apply">${done ? '<i class="ico i-check" aria-hidden="true"></i>आवेदन किया' : 'अप्लाई करें <span class="chev" aria-hidden="true"></span>'}</span>
      </div>
    </article>`;
  };

  // "नैनी · जापा" — which kinds of work an area has
  const servicesIn = list => [...new Set(list.map(job => serviceOf(job.service).hi))].slice(0, 2).join(' · ');

  function renderNearby() {
    const cities = new Map(); // city → Map(area → jobs)
    jobs.forEach(job => {
      const p = placeOf(job);
      if (!p) return;
      if (!cities.has(p.city)) cities.set(p.city, new Map());
      const areas = cities.get(p.city);
      if (!areas.has(p.area)) areas.set(p.area, []);
      areas.get(p.area).push(job);
    });
    const names = [...cities.keys()].sort((a, b) => cityRank(a) - cityRank(b) || cities.get(b).size - cities.get(a).size);
    if (!names.includes(city)) city = names.includes(HOME_CITY) ? HOME_CITY : names[0] || null;
    $('#cityTabs').innerHTML = names.map(c => `<button class="city-tab${c === city ? ' on' : ''}" role="tab" aria-selected="${c === city}" data-city="${esc(c)}">${esc(c)}</button>`).join('');
    const areas = city ? [...cities.get(city)].sort((a, b) => b[1].length - a[1].length) : [];
    $('#areaCards').innerHTML = areas.length
      ? areas.map(([area, list]) => `<button class="area-card" data-area="${esc(area)}">
          <span class="ac-count">${list.length}</span>
          <img src="SP%20App/Icons/Signin%20Screens/Location.svg" alt="">
          <span class="ac-txt"><b>${esc(area)}</b><span>${esc(servicesIn(list))}</span></span>
          <span class="chev-r" aria-hidden="true"></span>
        </button>`).join('')
      : `<p class="area-empty">${live ? 'आपके आसपास अभी कोई नौकरी नहीं है' : 'नौकरियां लोड नहीं हो पाईं'}</p>`;
  }

  // XD empty state (as on the Courses and My earning screens), smaller to sit inside a list
  const emptyHTML = (title, sub, reset) => `<div class="jobs-empty">
      <div class="empty-illus lavender"><i class="ico ${reset ? 'i-search' : 'i-briefcase-fill'}" aria-hidden="true"></i></div>
      <h3 class="empty-title">${title}</h3>
      <p class="empty-sub">${sub}</p>
      ${reset ? '<button class="btn primary" data-clear-all>सभी नौकरियां देखें</button>' : ''}
    </div>`;
  const noJobsHTML = () => (live
    ? emptyHTML('अभी कोई नौकरी नहीं है', 'नई नौकरी आते ही यहाँ दिखेगी।')
    : emptyHTML('नौकरियां लोड नहीं हो पाईं', 'कृपया थोड़ी देर बाद फिर देखें।'));

  function renderDash() {
    $('#dashJobs').innerHTML = jobs.length ? jobs.slice(0, 3).map(jobCardHTML).join('') : noJobsHTML();
    $('#dashJobsCount').textContent = jobs.length ? `(${jobs.length})` : '';
    renderNearby();
  }

  // Dashboard category tile with the area cards' count bubble; "सभी" shows every kind of work.
  const tileHTML = (key, count) => {
    const on = key === filter;
    const s = key === 'all' ? null : serviceOf(key);
    return `<button class="jcat ${s ? s.tone : 'c0'}${on ? ' on' : ''}${count ? '' : ' none'}" data-filter="${esc(key)}" aria-pressed="${on}">
        <span class="ac-count">${count}</span>
        ${s ? iconHTML(s) : '<i class="ico i-briefcase-fill" aria-hidden="true"></i>'}
        ${esc(s ? s.chip || s.hi : 'सभी')}<small class="en">(${esc(s ? s.tab : 'All')})</small>
      </button>`;
  };

  function renderList() {
    if (areaFilter && !jobs.some(job => inArea(job, areaFilter))) areaFilter = null;
    if (areaFilter) jobCity = areaFilter.city;

    // city tabs, NCR first as on the dashboard
    const perCity = new Map();
    jobs.forEach(job => {
      const c = cityOf(job);
      if (c) perCity.set(c, (perCity.get(c) || 0) + 1);
    });
    if (jobCity && !perCity.has(jobCity)) jobCity = null;
    const cities = [...perCity.keys()].sort((a, b) => cityRank(a) - cityRank(b) || perCity.get(b) - perCity.get(a));
    const tabs = $('#jobCities');
    const tabsX = tabs.scrollLeft;
    tabs.innerHTML = [null, ...cities].map(c => `<button class="city-tab${c === jobCity ? ' on' : ''}" role="tab" aria-selected="${c === jobCity}" data-jcity="${esc(c || '')}">${esc(c || 'सभी शहर')}</button>`).join('');
    tabs.scrollLeft = tabsX;
    // a city picked from a dashboard area card can sit past the edge: bring its tab into view
    const onTab = tabs.querySelector('.on').getBoundingClientRect();
    const box = tabs.getBoundingClientRect();
    const scale = box.width / tabs.offsetWidth || 1; // on-screen px per row px: the desktop phone frame is zoomed
    if (onTab.width && (onTab.left < box.left || onTab.right > box.right)) tabs.scrollLeft += (onTab.left - box.left) / scale - 24;

    // kinds of work: every kind that has a job, counted in the picked city / area
    const here = jobs.filter(job => (areaFilter ? inArea(job, areaFilter) : !jobCity || cityOf(job) === jobCity));
    const kinds = [...new Set([...SERVICE_ORDER, ...jobs.map(job => job.service)])].filter(key => jobs.some(job => job.service === key));
    if (filter !== 'all' && !kinds.includes(filter)) filter = 'all';
    const row = $('#jobFilters');
    const rowX = row.scrollLeft;
    row.innerHTML = tileHTML('all', here.length) + kinds.map(key => tileHTML(key, here.filter(job => job.service === key).length)).join('');
    row.scrollLeft = rowX;

    const list = filter === 'all' ? here : here.filter(job => job.service === filter);
    const kind = filter === 'all' ? '' : `${serviceOf(filter).chip || serviceOf(filter).hi} की `;
    const where = areaFilter ? areaFilter.area : jobCity;
    $('#jobsTitle').innerHTML = `${esc(where ? `${where} में ${kind}नौकरियां` : kind ? `${kind}नौकरियां` : 'सभी नौकरियां')}<span>(${jobs.length ? `${countLabel(list.length)} उपलब्ध` : 'नई नौकरी आते ही यहाँ दिखेगी'})</span>`;
    $('#jobsReset').classList.toggle('hidden', !(areaFilter || jobCity || filter !== 'all'));
    $('#jobsList').innerHTML = list.length ? list.map(jobCardHTML).join('')
      : jobs.length ? emptyHTML('कोई नौकरी नहीं मिली', `${where ? `${esc(where)} में ` : ''}अभी ${esc(kind || '')}कोई नौकरी नहीं है। दूसरा शहर या काम चुनें।`, true)
        : noJobsHTML();
  }

  function render() {
    renderDash();
    renderList();
    const badge = $('#jobsBadge');
    badge.textContent = unseen.size > 9 ? '9+' : String(unseen.size);
    badge.classList.toggle('hidden', !unseen.size);
    $$('[data-live]').forEach(el => {
      el.classList.toggle('off', !live);
      el.textContent = live ? 'लाइव' : 'ऑफ़लाइन';
    });
    flash.clear();
  }

  /* ---------- job detail sheet ---------- */
  const sheet = $('#jobSheet');
  const applyBtn = $('#btnApplyJob');

  // `job` is undefined once the post has been filled or closed in the CRM.
  function syncApply(job) {
    const done = !!job && apps.isApplied(job.id);
    $('#jobSheetClosed').classList.toggle('hidden', !!job);
    applyBtn.disabled = !job || done;
    applyBtn.classList.toggle('done', done);
    applyBtn.innerHTML = !job ? 'नौकरी बंद हो गई'
      : done ? '<i class="ico i-check" aria-hidden="true"></i>आवेदन हो चुका है' : 'आवेदन करें';
  }

  // The job's facts as grey-icon rows (job sheet, application detail). `start` replaces the start date for a
  // job applied to long ago, whose date has passed.
  const factsHTML = (job, start) => [
    ['calendar', 'शुरुआत', start || `${startDateOf(job) || 'तुरंत'}${job.urgent && startDateOf(job) ? ' · अर्जेंट' : ''}`],
    ['clock', 'काम के घंटे', hoursOf(job.shift)],
    ['briefcase-outline', 'अवधि', job.tenure && job.tenure !== 'Open' ? inHindi(job.tenure) : ''],
    ['heart', 'बच्चे', babyOf(job)],
    ['chat', 'भाषा', langOf(job.language)],
    ['profile', 'आपकी उम्र', job.nannyAge && job.nannyAge !== 'Any' ? inHindi(job.nannyAge) : ''],
    ['book', 'पढ़ाई', EDUCATION[job.education] || job.education],
    ['food', 'खाना', FOOD[job.foodPreference] || job.foodPreference],
    ['locate', 'यात्रा', TRAVEL[job.relocation] || job.relocation]
  ].filter(([, , value]) => value)
    .map(([ico, label, value]) => `<div><dt><span class="jd-fi"><i class="ico i-${ico}" aria-hidden="true"></i></span>${label}</dt><dd>${esc(value)}</dd></div>`)
    .join('');

  function openJob(id) {
    const job = jobs.find(j => j.id === id);
    if (!job) return;
    openId = id;
    const s = serviceOf(job.service);
    const ago = agoOf(job.postedAt);
    $('#jobSheetEyebrow').textContent = isNew(job) ? 'नई नौकरी' : 'नौकरी की जानकारी';
    $('#jobSheetTitle').textContent = `${s.hi} (${s.tab})`;
    const note = [job.location, ago && `पोस्ट ${ago}`].filter(Boolean).join(' · ');
    $('#jobSheetNote').textContent = note ? `( ${note} )` : '';
    $('#jobSheetPay').textContent = (payOf(job) || job.budget || 'बातचीत से तय').replace(' – ', ' - ');
    $('#jobSheetFacts').innerHTML = factsHTML(job);
    syncApply(job);
    $('#sheetBackdrop').classList.add('show');
    sheet.classList.add('open');
    sheet.scrollTop = 0;
  }

  applyBtn.addEventListener('click', () => {
    const job = jobs.find(j => j.id === openId);
    if (!job || apps.isApplied(job.id)) return;
    apps.add(job);
    const where = placeOf(job);
    $('#successMsg').textContent = `आपने ${titleOf(job)}${where ? ` (${where.area})` : ''} के लिए सफलतापूर्वक आवेदन कर दिया है। हमारी टीम आपकी प्रोफाइल का रिव्यू करेगी और जल्द ही आपसे संपर्क करेगी।`;
    sheet.classList.remove('open');
    $('#successSheet').classList.add('open');
  });

  // The success sheet's button says "back to dashboard" — honour it when applying from the jobs list too.
  $('#btnBackDash').addEventListener('click', () => {
    if (!$('#screen-dashboard').classList.contains('active')) showScreen('screen-dashboard');
  });

  /* ---------- new-job alert (off when she switches off "नई नौकरियां" in सेटिंग्स) ---------- */
  const alertBox = $('#jobAlert');
  let alertTimer;
  const alertsOn = () => {
    try {
      return (JSON.parse(localStorage.getItem('mkc.notificationPrefs')) || {}).jobs !== false;
    } catch {
      return true;
    }
  };
  function announce(arrived) {
    if (!alertsOn()) return;
    const [first] = arrived;
    $('#jobAlertText').textContent = arrived.length > 1
      ? `${countLabel(arrived.length)} — ${titleOf(first)} और अन्य`
      : [titleOf(first), first.location].filter(Boolean).join(' — ');
    alertBox.dataset.jobId = first.id;
    alertBox.classList.add('show');
    clearTimeout(alertTimer);
    alertTimer = setTimeout(() => alertBox.classList.remove('show'), 7000);
  }
  $('#jobAlertBtn').addEventListener('click', () => {
    alertBox.classList.remove('show');
    closeSheets();
    openScreen('screen-jobs');
    openJob(alertBox.dataset.jobId);
  });

  /* ---------- live feed ---------- */
  function setJobs(next, created) {
    const known = new Set(jobs.map(job => job.id));
    jobs = next.slice().sort((a, b) => String(b.postedAt || '').localeCompare(String(a.postedAt || '')));
    const ids = new Set(jobs.map(job => job.id));
    unseen.forEach(id => { if (!ids.has(id)) unseen.delete(id); });
    const onJobsScreen = $('#screen-jobs').classList.contains('active');
    const arrived = created.filter(id => ids.has(id) && !known.has(id)).map(id => jobs.find(job => job.id === id));
    arrived.forEach(job => {
      flash.add(job.id);
      if (!onJobsScreen) unseen.add(job.id);
    });
    render();
    if (openId && sheet.classList.contains('open')) syncApply(jobs.find(job => job.id === openId));
    if (arrived.length) announce(arrived);
    document.dispatchEvent(new CustomEvent('jobschange'));
  }

  function connect() {
    if (!('EventSource' in window)) return;
    const source = new EventSource(FEED_URL);
    source.addEventListener('jobs', event => {
      let data;
      try {
        data = JSON.parse(event.data);
      } catch {
        return;
      }
      live = true;
      setJobs(Array.isArray(data.jobs) ? data.jobs : [], Array.isArray(data.created) ? data.created : []);
    });
    source.onerror = () => {
      live = false;
      render();
      document.dispatchEvent(new CustomEvent('jobschange'));
      // The browser reconnects by itself unless the server refused the stream outright.
      if (source.readyState === EventSource.CLOSED) setTimeout(connect, 5000);
    };
  }

  const clearFilters = () => {
    areaFilter = null;
    jobCity = null;
    filter = 'all';
  };

  $('#phone').addEventListener('click', event => {
    const card = event.target.closest('[data-job]');
    if (card) return openJob(card.dataset.job);
    const tab = event.target.closest('[data-city]');
    if (tab) {
      city = tab.dataset.city;
      return renderNearby();
    }
    const area = event.target.closest('[data-area]');
    if (area) {
      clearFilters();
      areaFilter = { city, area: area.dataset.area };
      keepFilters = true;
      return openScreen('screen-jobs');
    }
    if (event.target.closest('[data-clear-all]')) {
      clearFilters();
      return renderList();
    }
    const jobsTab = event.target.closest('[data-jcity]');
    if (jobsTab) {
      areaFilter = null;
      jobCity = jobsTab.dataset.jcity || null;
      return renderList();
    }
    const tile = event.target.closest('[data-filter]');
    if (tile) {
      filter = tile.dataset.filter;
      renderList();
    }
  });
  // job cards are <article role="button">: open them from the keyboard too
  $('#phone').addEventListener('keydown', event => {
    const card = event.target.closest('article[data-job]');
    if (card === event.target && (event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault();
      openJob(card.dataset.job);
    }
  });

  document.addEventListener('screenshow', event => {
    if (event.detail !== 'screen-jobs') return;
    // Every visit starts on the full list; an area picked on the dashboard (or the kind of work from an
    // application's "मिलती-जुलती नौकरियां") applies only to the visit that came from it.
    if (!keepFilters) clearFilters();
    keepFilters = false;
    unseen.clear();
    $('#jobFilters').scrollLeft = 0;
    $('#jobCities').scrollLeft = 0;
    render();
  });

  // applying or withdrawing (js/applications.js) changes the cards' "आवेदन किया" tick
  document.addEventListener('appschange', () => {
    render();
    if (openId && sheet.classList.contains('open')) syncApply(jobs.find(job => job.id === openId));
  });

  window.mkcJobs = {
    isLive: () => live,
    list: () => jobs,
    byId: id => jobs.find(job => job.id === id),
    serviceOf, iconHTML, hoursOf, payOf, agoOf, factsHTML, cityOf,
    // "मिलती-जुलती नौकरियां": the jobs screen showing one kind of work
    openJobsFor(service) {
      clearFilters();
      filter = service;
      keepFilters = true;
      closeSheets();
      openScreen('screen-jobs');
    }
  };

  setInterval(render, 60000); // keeps "5 मिनट पहले" and the नई नौकरी label current
  render();
  connect();
})();
