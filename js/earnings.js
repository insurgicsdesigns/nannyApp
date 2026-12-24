/* ============ MomKidCare – my earnings: summary → payment details (with a downloadable receipt) ============
   As the salary FAQ says, MomKidCare pays the first month of every job into her main bank account; from the
   second month the family pays her directly (bank transfer, UPI or cash) and she confirms it here, so the team
   knows salaries arrive on time. Referral bonuses come from MomKidCare. Until payments are connected, the
   history is a sample: the two jobs in "मेरे नौकरी आवेदन" (js/applications.js), counted up to this month, and
   bonuses for friends from the referral history. Her answers are kept in localStorage (mkc.earnings). */
(() => {
  const KEY = 'mkc.earnings';
  const EARNER = { hi: 'लक्ष्मी', vendor: 'MKC/BD/2315' }; // as on the ID card
  const ctx = { pay: null }; // the payment the detail screen shows
  let type = 'all'; // सभी / सैलरी / बोनस
  let month = null; // a month picked on the chart
  let more = false;

  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const rupees = n => `₹${Math.round(n).toLocaleString('en-IN')}`;
  const pad = n => String(n).padStart(2, '0');
  const monthKey = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
  const monthStart = key => new Date(Number(key.slice(0, 4)), Number(key.slice(5)) - 1, 1);
  const addMonths = (key, n) => {
    const d = monthStart(key);
    d.setMonth(d.getMonth() + n);
    return monthKey(d);
  };
  const daysIn = key => new Date(Number(key.slice(0, 4)), Number(key.slice(5)), 0).getDate();
  const monthHi = key => monthStart(key).toLocaleDateString('hi-IN', { month: 'long' });
  const monthYearHi = key => monthStart(key).toLocaleDateString('hi-IN', { month: 'long', year: 'numeric' });
  const dateHi = t => new Date(t).toLocaleDateString('hi-IN', { day: 'numeric', month: 'long', year: 'numeric' });
  const dayMonthHi = t => new Date(t).toLocaleDateString('hi-IN', { day: 'numeric', month: 'long' });

  /* ---------- the sample work history ---------- */
  // `app` links each job to its application in js/applications.js
  const WORK = [
    { id: 'anjali', app: 'MKC/AP/2025/0712', client: 'अंजलि वर्मा', service: 'Japa', shift: '24 Hrs', area: 'Mayur Vihar, New Delhi', salary: 30000, from: '2026-01', to: '2026-01' },
    { id: 'neha', app: 'MKC/AP/2026/0418', client: 'नेहा शर्मा', service: 'Nanny', shift: '10 Hrs', area: 'Saket, New Delhi', salary: 22000, from: '2026-04', to: null }
  ];
  // months that were not a plain month's salary: unpaid leave days, a festival bonus, how the family paid
  const EXTRA = {
    'neha-2026-06': { leave: 2 },
    'neha-2026-07': { method: 'cash' },
    'neha-2026-08': { leave: 1 },
    'neha-2026-09': { method: 'upi' },
    'neha-2026-10': { bonus: 3000, bonusNote: 'दिवाली बोनस' }
  };
  // friends from the referral history (js/screens.js) who finished their first month of work
  const BONUSES = [
    { id: 'ref-rekha', name: 'रेखा यादव', job: 'बेबी मेड', amount: 500, paidOn: '2026-04-06T11:00' },
    { id: 'ref-kavita', name: 'कविता शर्मा', job: 'जापा', amount: 1000, paidOn: '2026-04-22T11:00' },
    { id: 'ref-sunita', name: 'सुनीता देवी', job: 'नैनी', amount: 1000, paidOn: '2026-05-08T11:00' }
  ];
  const METHOD = { bank: 'बैंक ट्रांसफर', upi: 'UPI', cash: 'नकद (कैश)' };
  const STATE = {
    credited: { hi: 'खाते में जमा', tone: 'green' },
    received: { hi: 'मिल गया', tone: 'green' },
    confirm: { hi: 'पुष्टि करें', tone: 'amber' },
    issue: { hi: 'शिकायत दर्ज', tone: 'red' },
    upcoming: { hi: 'आने वाला', tone: 'blue' }
  };
  const PAID = new Set(['credited', 'received']);
  const TYPES = [['all', 'सभी'], ['salary', 'सैलरी'], ['bonus', 'रेफरल बोनस']];

  const st = (() => {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY));
      if (saved && typeof saved.answers === 'object') return saved;
    } catch {
      // nothing saved yet
    }
    return { answers: {} }; // payment id → { ok, at }: "did the family pay you?"
  })();
  const save = () => {
    try {
      localStorage.setItem(KEY, JSON.stringify(st));
    } catch {
      // storage off (private mode): answers last for this visit only
    }
  };

  // stable made-up reference numbers for the sample payments
  const hash = text => [...text].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);
  const refOf = (id, method) => (method === 'cash' ? '' : `${method === 'upi' ? 'UPI' : 'UTR'} ${String(hash(id)).padStart(10, '0')}${String(hash(`${id}#`) % 100).padStart(2, '0')}`);

  function buildEntries() {
    const now = Date.now();
    const thisMonth = monthKey(new Date());
    const list = [];
    WORK.forEach(work => {
      const last = work.to && work.to < thisMonth ? work.to : thisMonth;
      for (let m = work.from; m <= last; m = addMonths(m, 1)) {
        const id = `${work.id}-${m}`;
        const x = EXTRA[id] || {};
        const first = m === work.from;
        const perDay = Math.round(work.salary / 30);
        const leaveCut = (x.leave || 0) * perDay;
        const next = monthStart(addMonths(m, 1));
        // MomKidCare pays on the 5th; families pay in the first days of the next month
        const date = new Date(next.getFullYear(), next.getMonth(), first ? 5 : 1 + (Number(m.slice(5)) % 3), 10, 30).getTime();
        const method = first ? 'bank' : x.method || 'bank';
        list.push({
          id, kind: 'salary', month: m, work, payer: first ? 'mkc' : 'client', method, date, ref: refOf(id, method),
          amount: work.salary + (x.bonus || 0) - leaveCut,
          breakdown: { base: work.salary, days: daysIn(m), worked: daysIn(m) - (x.leave || 0), leave: x.leave || 0, leaveCut, bonus: x.bonus || 0, bonusNote: x.bonusNote },
          status: m === thisMonth || date > now ? 'upcoming' : first ? 'credited' : null
        });
      }
    });
    // the family's latest payment waits for her to confirm it; earlier ones were confirmed
    const open = list.filter(e => !e.status);
    const latest = open.reduce((a, e) => (a && a.month > e.month ? a : e), null);
    open.forEach(e => {
      const answer = st.answers[e.id];
      e.status = answer ? (answer.ok ? 'received' : 'issue') : e === latest ? 'confirm' : 'received';
    });
    BONUSES.forEach(b => {
      const date = Date.parse(b.paidOn);
      list.push({ id: b.id, kind: 'bonus', month: monthKey(new Date(date)), who: b.name, friendJob: b.job, payer: 'mkc', method: 'bank', date, ref: refOf(b.id, 'bank'), amount: b.amount, status: date > now ? 'upcoming' : 'credited' });
    });
    return list.sort((a, b) => b.date - a.date);
  }

  /* ---------- wording ---------- */
  const titleOf = e => (e.kind === 'salary' ? `${monthHi(e.month)} की सैलरी` : 'रेफरल बोनस');
  const subOf = e => (e.kind === 'salary'
    ? `${e.work.client} · ${e.payer === 'mkc' ? 'MomKidCare से' : 'परिवार से सीधे'}`
    : `${e.who} · MomKidCare से`);
  const chipHTML = e => `<span class="state-chip ${STATE[e.status].tone}">${STATE[e.status].hi}</span>`;
  const whenOf = e => ({
    credited: `${dateHi(e.date)} को खाते में आया`,
    received: `${dateHi(e.date)} को मिला`,
    confirm: `${dateHi(e.date)} को मिलना था · पुष्टि बाकी`,
    issue: `${dateHi(e.date)} को मिलना था · शिकायत दर्ज`,
    upcoming: `${dateHi(e.date)} तक आएगा`
  }[e.status]);
  const jobsApi = () => window.mkcJobs;
  const serviceHi = key => jobsApi()?.serviceOf(key).hi || key;
  const hoursHi = shift => jobsApi()?.hoursOf(shift) || shift;

  // her main account from the bank screen (js/screens.js), with the bank's short name
  const mainBank = () => window.mkcBank?.main() || null;
  const referralsMade = () => {
    try {
      const list = JSON.parse(localStorage.getItem('mkc.referrals'));
      return Array.isArray(list) ? list.length : 0;
    } catch {
      return 0;
    }
  };

  // label / value rows, shared by the payment screen and the receipt
  function factsOf(e) {
    // before a family pays, how they will pay isn't known yet
    const familyLater = e.status === 'upcoming' && e.payer === 'client';
    const where = e.method === 'cash' ? 'परिवार से हाथ में' : e.status === 'upcoming' && e.payer === 'mkc'
      ? (b => (b ? `${b.name} •••• ${b.last4}` : 'बैंक खाता जोड़ें'))(mainBank()) : 'आपके बैंक खाते में';
    return [
      ...(e.kind === 'bonus' ? [['users', 'सहेली', e.who], ['briefcase-outline', 'सहेली की जॉब', e.friendJob]] : []),
      ['profile', e.status === 'upcoming' ? 'भुगतान कौन करेगा' : 'भुगतान किसने किया', e.payer === 'mkc' ? 'MomKidCare' : `${e.work.client} (परिवार)`],
      ['wallet', 'तरीका', familyLater ? 'बैंक ट्रांसफर, UPI या कैश' : METHOD[e.method]],
      ...(familyLater ? [] : [['bank', 'कहाँ', where]]),
      ['calendar', e.status === 'upcoming' ? 'आने की तारीख' : PAID.has(e.status) ? 'भुगतान की तारीख' : 'मिलना था', dateHi(e.date)],
      ...(e.ref && e.status !== 'upcoming' ? [['document', 'रेफरेंस नंबर', e.ref]] : [])
    ];
  }
  function breakdownOf(e) {
    const b = e.breakdown;
    const rows = [
      ['काम का महीना', `${monthYearHi(e.month)} (1–${b.days} ${monthHi(e.month)})`],
      ['काम के दिन', e.status === 'upcoming' ? 'महीना चल रहा है' : `${b.days} में से ${b.worked} दिन`],
      ['तय सैलरी', rupees(b.base)]
    ];
    if (b.bonus) rows.push([b.bonusNote || 'बोनस', `+ ${rupees(b.bonus)}`, 'plus']);
    if (b.leaveCut) rows.push([`छुट्टी (${b.leave} दिन, बिना वेतन)`, `− ${rupees(b.leaveCut)}`, 'minus']);
    rows.push([e.status === 'upcoming' ? 'अनुमानित भुगतान' : 'कुल भुगतान', rupees(e.amount), 'total']);
    return rows;
  }

  /* ---------- screen: my earnings ---------- */
  const askHTML = e => `<div class="card py-ask">
      <div class="pa-top"><span class="pa-ic"><i class="ico i-wallet" aria-hidden="true"></i></span><b>क्या आपको ${esc(titleOf(e))} मिल गई?</b></div>
      <p>${esc(e.work.client)} को ${esc(dayMonthHi(e.date))} को आपको ${rupees(e.amount)} देने थे। पैसे मिलने पर पुष्टि करें, ताकि हम जान सकें कि आपको समय पर भुगतान मिल रहा है।</p>
      <div class="pa-btns">
        <button class="btn crs-cta" data-pay-answer="yes" data-pay-id="${esc(e.id)}"><i class="ico i-check" aria-hidden="true"></i>हाँ, मिल गई</button>
        <button class="btn crs-ghost" data-pay-answer="no" data-pay-id="${esc(e.id)}">नहीं मिली</button>
      </div>
    </div>`;

  const rowHTML = e => `<button class="py-row" data-pay="${esc(e.id)}">
      <span class="py-ic ${e.kind}">${e.kind === 'bonus' ? '<img src="assets/gift-blue.svg" alt="">' : '<i class="ico i-wallet" aria-hidden="true"></i>'}</span>
      <span class="py-txt"><b>${esc(titleOf(e))}</b><small>${esc(subOf(e))}</small></span>
      <span class="py-amt"><b class="${e.status === 'upcoming' ? 'soon' : ''}">${rupees(e.amount)}</b>${chipHTML(e)}</span>
    </button>`;

  const emptyHTML = (title, sub, button) => `<div class="jobs-empty">
      <div class="empty-illus mint"><i class="ico i-wallet" aria-hidden="true"></i></div>
      <h3 class="empty-title">${title}</h3>
      <p class="empty-sub">${sub}</p>
      ${button}
    </div>`;

  function renderHome() {
    const all = buildEntries();
    if (!all.length) {
      // the XD "My earning" screen
      $('#earnHome').innerHTML = `<div class="empty-page">
          <div class="empty-illus mint"><i class="ico i-wallet" aria-hidden="true"></i></div>
          <h3 class="empty-title">अभी कोई डेटा उपलब्ध नहीं है</h3>
          <p class="empty-sub">जैसे ही आप नई जॉब ज्वाइन करेंगे, आप यहाँ अपनी कमाई का डेटा देख पाएंगे।</p>
          <button class="btn primary" data-go="screen-jobs">नई जॉब खोजें</button>
        </div>`;
      return;
    }
    const thisMonth = monthKey(new Date());
    const lastMonth = addMonths(thisMonth, -1);
    const total = all.filter(e => PAID.has(e.status)).reduce((n, e) => n + e.amount, 0);
    const since = all.reduce((a, e) => (e.month < a ? e.month : a), thisMonth);
    const last = all.filter(e => e.month === lastMonth && e.kind === 'salary').reduce((n, e) => n + e.amount, 0);
    const next = all.filter(e => e.status === 'upcoming').sort((a, b) => a.date - b.date)[0];
    const ask = all.find(e => e.status === 'confirm');
    const bank = mainBank();
    const friends = referralsMade();

    const months = Array.from({ length: 6 }, (_, i) => addMonths(thisMonth, i - 5));
    const sums = months.map(m => all.filter(e => e.month === m).reduce((n, e) => n + e.amount, 0));
    const top = Math.max(...sums, 1);

    const shown = all.filter(e => (type === 'all' || e.kind === type) && (!month || e.month === month));
    const groups = [];
    shown.forEach(e => {
      const g = groups.find(x => x.month === e.month);
      if (g) g.items.push(e);
      else groups.push({ month: e.month, items: [e] });
    });
    groups.sort((a, b) => (a.month < b.month ? 1 : -1));
    const limit = more || month ? groups.length : 4;

    $('#earnHome').innerHTML = `
      <div class="earn-hero">
        <div class="eh-top"><span>कुल कमाई</span><i class="ico i-wallet" aria-hidden="true"></i></div>
        <b class="eh-amt en">${rupees(total)}</b>
        <small class="eh-since">${monthYearHi(since)} से MomKidCare के साथ</small>
        <div class="eh-stats">
          <div><small>पिछला महीना (${monthHi(lastMonth)})</small><b class="en">${last ? rupees(last) : '—'}</b></div>
          <div><small>अगला भुगतान${next ? ` · ${dayMonthHi(next.date)}` : ''}</small><b class="en">${next ? rupees(next.amount) : '—'}</b></div>
        </div>
      </div>

      ${ask ? askHTML(ask) : ''}

      <button class="card bank-row${bank ? '' : ' missing'}" data-go="screen-bank">
        <span class="br-ic"><i class="ico ${bank ? 'i-bank' : 'i-warning'}" aria-hidden="true"></i></span>
        <span class="br-txt">${bank
          ? `<small>भुगतान खाता · मुख्य</small><b><span class="en">${esc(bank.name)} •••• ${esc(bank.last4)}</span></b><em>MomKidCare से हर भुगतान इसी खाते में आता है</em>`
          : '<small>भुगतान खाता</small><b>बैंक खाता जोड़ें</b><em>पहले महीने की सैलरी और बोनस पाने के लिए</em>'}</span>
        <span class="chev-r" aria-hidden="true"></span>
      </button>

      <div class="how-strip">
        <div><span class="hs-ic"><i class="ico i-shield-check" aria-hidden="true"></i></span><b>पहला महीना</b><small>MomKidCare से</small></div>
        <i class="hs-arrow chev-r" aria-hidden="true"></i>
        <div><span class="hs-ic"><i class="ico i-users" aria-hidden="true"></i></span><b>दूसरे महीने से</b><small>परिवार से सीधे</small></div>
        <i class="hs-arrow chev-r" aria-hidden="true"></i>
        <div><span class="hs-ic"><i class="ico i-tick-circle" aria-hidden="true"></i></span><b>पुष्टि करें</b><small>पैसे मिलते ही</small></div>
      </div>

      <h5 class="sec-label">पिछले 6 महीने</h5>
      <div class="card ec-card">
        <div class="ec-head"><b>महीने के हिसाब से कमाई</b><small>${month ? 'महीना चुना गया' : 'किसी महीने पर टैप करें'}</small></div>
        <div class="ec-bars">${months.map((m, i) => `<button class="ec-bar${m === month ? ' on' : ''}${m === thisMonth ? ' now' : ''}${sums[i] ? '' : ' zero'}" data-pay-month="${m}" aria-pressed="${m === month}" aria-label="${monthYearHi(m)}: ${rupees(sums[i])}">
            <em class="en">${sums[i] ? sums[i].toLocaleString('en-IN') : '—'}</em>
            <span class="ec-track"><i style="height:${Math.max(4, Math.round((sums[i] / top) * 100))}%"></i></span>
            <small>${monthHi(m)}</small>
          </button>`).join('')}</div>
        <p class="ec-note"><i></i>चालू महीना: अनुमानित कमाई</p>
      </div>

      <h5 class="sec-label">भुगतान की हिस्ट्री</h5>
      <div class="crs-chips" role="group" aria-label="भुगतान का प्रकार">${TYPES.map(([key, name]) => `<button class="chip${key === type ? ' on' : ''}" data-pay-type="${key}" aria-pressed="${key === type}">${name}</button>`).join('')}${month
        ? `<button class="chip on month" data-pay-month="${month}" aria-label="महीने का फ़िल्टर हटाएं">${monthYearHi(month)} ✕</button>` : ''}</div>
      <div class="py-list">${groups.length ? groups.slice(0, limit).map(g => `
        <div class="py-group">
          <div class="pg-head"><b>${monthYearHi(g.month)}</b>${g.items.length > 1 ? `<span class="en">${rupees(g.items.reduce((n, e) => n + e.amount, 0))}</span>` : ''}</div>
          <div class="card pg-card">${g.items.map(rowHTML).join('')}</div>
        </div>`).join('')
        : emptyHTML('कोई भुगतान नहीं मिला', `${month ? `${monthYearHi(month)} में ` : ''}इस तरह का कोई भुगतान नहीं है।`, '<button class="btn primary" data-pay-reset>पूरा हिसाब देखें</button>')}</div>
      ${groups.length > limit || (more && !month && groups.length > 4)
        ? `<button class="more-toggle en${more ? ' open' : ''}" data-pay-more aria-expanded="${more}">${more ? 'View less' : 'View more'} <i class="ico i-chevron-down" aria-hidden="true"></i></button>` : ''}

      <button class="refer-card" data-go="screen-refer">
        <span class="rc-txt"><b>रेफर करें और बोनस कमाएं</b><span>${friends
          ? `आपकी ${friends} नई ${friends === 1 ? 'रेफरल' : 'रेफरल्स'} का बोनस सहेली की जॉब का 1 महीना पूरा होने पर आएगा।`
          : 'हर सहेली की जॉब का 1 महीना पूरा होने पर ₹1000 तक का बोनस पाएं।'}</span></span>
        <img class="rc-gift" src="assets/gift-blue.svg" alt="">
        <span class="chev-r" aria-hidden="true"></span>
      </button>

      <section class="faq plain">
        <h4>अक्सर पूछे जाने वाले प्रश्न</h4>
        <div class="faq-item">
          <button class="faq-q">मुझे सैलरी कैसे और कब मिलेगी?<i class="ico i-chevron-down fc" aria-hidden="true"></i></button>
          <div class="faq-a">पहले महीने की सैलरी आपको हमारे माध्यम से आपके बैंक अकाउंट में ट्रांसफर की जाएगी। इसके बाद, दूसरे महीने से आपकी सैलरी सीधे क्लाइंट द्वारा दी जाएगी, जो बैंक ट्रांसफर या कैश के रूप में हो सकती है।</div>
        </div>
        <div class="faq-item">
          <button class="faq-q">परिवार से मिली सैलरी की पुष्टि क्यों करनी है?<i class="ico i-chevron-down fc" aria-hidden="true"></i></button>
          <div class="faq-a">आपकी पुष्टि से हमें पता चलता है कि आपको पूरी सैलरी समय पर मिल रही है। पैसे न मिलने पर "नहीं मिली" चुनें, हमारी टीम परिवार से बात करेगी।</div>
        </div>
        <div class="faq-item">
          <button class="faq-q">छुट्टी लेने पर सैलरी कैसे कटती है?<i class="ico i-chevron-down fc" aria-hidden="true"></i></button>
          <div class="faq-a">छुट्टी के नियम जॉब शुरू होने से पहले परिवार के साथ तय होते हैं। तय छुट्टियों से ज़्यादा छुट्टी लेने पर उन दिनों की सैलरी कट सकती है, जो हर भुगतान के "सैलरी का हिसाब" में दिखती है।</div>
        </div>
        <div class="faq-item">
          <button class="faq-q">रेफरल बोनस कब मिलता है?<i class="ico i-chevron-down fc" aria-hidden="true"></i></button>
          <div class="faq-a">आपकी सहेली के हमारे साथ कम से कम 1 महीने की जॉब पूरी करने के बाद बोनस आपके मुख्य बैंक खाते में आता है।</div>
        </div>
      </section>`;
  }

  /* ---------- screen: payment details ---------- */
  function renderPayment() {
    const all = buildEntries();
    const e = all.find(x => x.id === ctx.pay) || all.find(x => x.status !== 'upcoming') || all[0];
    if (!e) {
      $('#payDetail').innerHTML = emptyHTML('भुगतान नहीं मिला', 'यह भुगतान अब उपलब्ध नहीं है।', '<button class="btn primary" data-go="screen-earnings">मेरी कमाई देखें</button>');
      return;
    }
    ctx.pay = e.id;
    const work = e.work;
    const app = work && work.app;
    $('#payDetail').innerHTML = `
      <div class="py-hero ${STATE[e.status].tone}">
        <span class="ph-ic ${e.kind}">${e.kind === 'bonus' ? '<img src="assets/gift-blue.svg" alt="">' : '<i class="ico i-wallet" aria-hidden="true"></i>'}</span>
        <small>${esc(e.kind === 'salary' ? `${monthYearHi(e.month)} की सैलरी` : `रेफरल बोनस · ${e.who}`)}</small>
        <b class="en">${rupees(e.amount)}</b>
        ${chipHTML(e)}
        <p>${esc(whenOf(e))}</p>
      </div>

      ${e.status === 'confirm' ? askHTML(e) : ''}
      ${e.status === 'issue' ? `<div class="card py-ask issue">
          <div class="pa-top"><span class="pa-ic"><i class="ico i-warning" aria-hidden="true"></i></span><b>आपने बताया कि यह भुगतान नहीं मिला</b></div>
          <p>हमारी टीम ${esc(work.client)} से बात करेगी और जल्द ही आपको कॉल करेगी। पैसे मिल जाएं तो यहाँ पुष्टि कर दें।</p>
          <div class="pa-btns"><button class="btn crs-cta" data-pay-answer="yes" data-pay-id="${esc(e.id)}"><i class="ico i-check" aria-hidden="true"></i>पैसे मिल गए</button></div>
        </div>` : ''}

      <h5 class="sec-label">भुगतान की जानकारी</h5>
      <div class="card py-facts">
        <dl class="jd-grid">${factsOf(e).map(([ico, label, value]) => `<div class="wide"><dt><span class="jd-fi"><i class="ico i-${ico}" aria-hidden="true"></i></span>${esc(label)}</dt><dd>${esc(value)}</dd></div>`).join('')}</dl>
      </div>

      ${e.kind === 'salary' ? `
      <h5 class="sec-label">सैलरी का हिसाब</h5>
      <div class="card py-break">${breakdownOf(e).map(([label, value, cls]) => `<div class="pb-row ${cls || ''}"><span>${esc(label)}</span><b>${esc(value)}</b></div>`).join('')}</div>

      <button class="card certs-row py-job" data-app="${esc(app)}">
        <span class="cr-ic"><i class="ico i-briefcase-fill" aria-hidden="true"></i></span>
        <span class="cr-txt"><b>${esc(serviceHi(work.service))} · ${esc(hoursHi(work.shift))} · ${esc(work.client)}</b><small>${esc(work.area)} · आवेदन देखें</small></span>
        <span class="chev-r" aria-hidden="true"></span>
      </button>` : `
      <button class="card certs-row py-job" data-go="screen-refer">
        <span class="cr-ic"><img src="assets/gift-blue.svg" alt=""></span>
        <span class="cr-txt"><b>रेफर करें और बोनस कमाएं</b><small>हर सहेली पर ₹1000 तक का बोनस</small></span>
        <span class="chev-r" aria-hidden="true"></span>
      </button>`}

      ${PAID.has(e.status) ? `<button class="btn crs-cta py-receipt" data-pay-receipt><i class="ico i-download" aria-hidden="true"></i>रसीद डाउनलोड करें</button>` : ''}

      <div class="help-pop">
        <h5>भुगतान में कोई समस्या?</h5>
        <div class="hp-card">
          <p>हमारी टीम भुगतान से जुड़े हर सवाल में आपकी मदद करेगी।</p>
          <div class="help-btns">
            <button class="btn yellow xs" data-soon><i class="ico i-chat" aria-hidden="true"></i>चैट करें</button>
            <button class="btn dark xs" data-soon><i class="ico i-phone" aria-hidden="true"></i>कॉल करें</button>
          </div>
          <img class="hp-img" src="SP%20App/Images/woman-wearing-headset-with-smile-her-face.png" alt="सपोर्ट">
        </div>
      </div>`;
  }

  /* ---------- receipt (PNG drawn on a canvas, like the course certificate) ---------- */
  const loadImg = src => new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });

  async function receiptPng(e) {
    const W = 1080;
    const rows = [...factsOf(e).map(([, label, value]) => [label, value]), ...(e.kind === 'salary' ? [null, ...breakdownOf(e)] : [])];
    const H = 820 + rows.length * 76 + 170;
    const cv = document.createElement('canvas');
    cv.width = W;
    cv.height = H;
    const g = cv.getContext('2d');
    const F = "'Noto Sans Devanagari', sans-serif";
    await Promise.all(['700 40px', '600 40px', '500 40px'].map(w => document.fonts.load(`${w} 'Noto Sans Devanagari'`, 'भुगतान रसीद')));
    const logo = await loadImg('assets/mkc-logo-white.svg');
    const text = (str, font, color, x, y, align = 'left', spacing = 0) => {
      g.font = font;
      g.fillStyle = color;
      g.textAlign = align;
      if ('letterSpacing' in g) g.letterSpacing = `${spacing}px`;
      g.fillText(str, x, y);
      if ('letterSpacing' in g) g.letterSpacing = '0px';
    };
    const box = (x, y, w, h, r, fill, stroke) => {
      g.beginPath();
      if (g.roundRect) g.roundRect(x, y, w, h, r);
      else g.rect(x, y, w, h);
      g.fillStyle = fill;
      g.fill();
      if (stroke) {
        g.strokeStyle = stroke;
        g.lineWidth = 2;
        g.stroke();
      }
    };

    g.fillStyle = '#fff';
    g.fillRect(0, 0, W, H);
    const band = g.createLinearGradient(0, 0, W, 280);
    band.addColorStop(0, '#1F8A5B');
    band.addColorStop(1, '#45BE86');
    g.fillStyle = band;
    g.fillRect(0, 0, W, 280);
    const lw = 250;
    const lh = (lw * logo.naturalHeight) / logo.naturalWidth || 108;
    g.drawImage(logo, 70, (280 - lh) / 2, lw, lh);
    text('भुगतान रसीद', `700 58px ${F}`, '#fff', W - 70, 138, 'right');
    text('PAYMENT RECEIPT', `600 26px ${F}`, 'rgba(255,255,255,.85)', W - 70, 188, 'right', 5);

    text('प्राप्तकर्ता', `500 28px ${F}`, '#888', 70, 360);
    text(EARNER.hi, `700 44px ${F}`, '#222', 70, 416);
    text('वेंडर आईडी', `500 28px ${F}`, '#888', W - 70, 360, 'right');
    text(EARNER.vendor, `700 34px ${F}`, '#222', W - 70, 412, 'right');

    box(70, 470, W - 140, 250, 28, '#EFFDF5', '#BFE6D2');
    text(e.kind === 'salary' ? `${monthYearHi(e.month)} की सैलरी` : `रेफरल बोनस · ${e.who}`, `600 34px ${F}`, '#444', W / 2, 545, 'center');
    text(rupees(e.amount), `700 96px ${F}`, '#1E8A55', W / 2, 650, 'center');
    text(STATE[e.status].hi, `600 28px ${F}`, '#2E9E68', W / 2, 700, 'center');

    let y = 800;
    rows.forEach(row => {
      if (!row) {
        text('सैलरी का हिसाब', `700 32px ${F}`, '#333', 70, y + 20);
        y += 76;
        return;
      }
      const [label, value, cls] = row;
      if (cls === 'total') {
        g.fillStyle = '#F3FBF7';
        g.fillRect(56, y - 46, W - 112, 70);
      }
      text(label, `500 30px ${F}`, '#666', 70, y);
      text(value, `${cls === 'total' ? 700 : 600} ${cls === 'total' ? 34 : 30}px ${F}`, cls === 'minus' ? '#C2583F' : cls === 'plus' || cls === 'total' ? '#1E8A55' : '#222', W - 70, y, 'right');
      g.strokeStyle = '#EEF0F3';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(70, y + 30);
      g.lineTo(W - 70, y + 30);
      g.stroke();
      y += 76;
    });
    text('यह रसीद MomKidCare ऐप से बनाई गई है।', `500 26px ${F}`, '#999', W / 2, H - 92, 'center');
    text('www.momkidcare.com', `600 26px ${F}`, '#1E8A55', W / 2, H - 50, 'center');
    return new Promise(resolve => cv.toBlob(resolve, 'image/png'));
  }

  async function downloadReceipt() {
    const e = buildEntries().find(x => x.id === ctx.pay);
    if (!e || !PAID.has(e.status)) return;
    toast('रसीद तैयार हो रही है...');
    try {
      const blob = await receiptPng(e);
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `MomKidCare-receipt-${e.id}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 10000);
      toast('रसीद डाउनलोड हो गई');
    } catch {
      toast('रसीद डाउनलोड नहीं हो पाई');
    }
  }

  // her latest payments, worded for the notifications screen (js/notifications.js)
  window.mkcEarnings = {
    events() {
      const now = Date.now();
      return buildEntries().filter(e => e.status !== 'upcoming' && e.date <= now).slice(0, 4).map(e => {
        const base = { id: `pay-${e.id}-${e.status}`, at: e.date, attrs: `data-pay="${esc(e.id)}"` };
        if (e.status === 'confirm') return { ...base, action: true, icon: 'i-wallet', tone: 'amber', title: `क्या ${titleOf(e)} मिल गई?`, text: `परिवार से मिली ${rupees(e.amount)} की सैलरी की पुष्टि करें।` };
        if (e.status === 'issue') return { ...base, icon: 'i-info', tone: 'red', title: `${titleOf(e)}: शिकायत दर्ज है`, text: 'हमारी टीम जल्द आपसे संपर्क करेगी।' };
        return { ...base, icon: 'i-rupee', tone: 'green', title: `${rupees(e.amount)} ${e.kind === 'salary' ? 'सैलरी' : 'रेफरल बोनस'} ${e.status === 'credited' ? 'आपके खाते में जमा' : 'मिल गई'}`, text: e.kind === 'salary' ? `${titleOf(e)} · ${e.payer === 'mkc' ? 'MomKidCare से' : 'परिवार से'}` : `${e.who} की जॉइनिंग पर` };
      });
    }
  };

  /* ---------- navigation ---------- */
  const isActive = id => $('#' + id).classList.contains('active');
  const rerender = () => {
    if (isActive('screen-earnings')) renderHome();
    if (isActive('screen-payment')) renderPayment();
  };

  document.addEventListener('screenshow', e => {
    if (e.detail === 'screen-earnings') renderHome();
    if (e.detail === 'screen-payment') renderPayment();
  });

  $('#phone').addEventListener('click', e => {
    const hit = sel => e.target.closest(sel);
    let el;
    if ((el = hit('[data-pay-answer]'))) {
      const ok = el.dataset.payAnswer === 'yes';
      st.answers[el.dataset.payId] = { ok, at: Date.now() };
      save();
      rerender();
      return toast(ok ? 'धन्यवाद! भुगतान की पुष्टि हो गई' : 'शिकायत दर्ज हो गई, हमारी टीम जल्द आपसे संपर्क करेगी');
    }
    if ((el = hit('[data-pay-type]'))) {
      type = el.dataset.payType;
      return renderHome();
    }
    if ((el = hit('[data-pay-month]'))) {
      month = month === el.dataset.payMonth ? null : el.dataset.payMonth;
      return renderHome();
    }
    if (hit('[data-pay-reset]')) {
      type = 'all';
      month = null;
      return renderHome();
    }
    if (hit('[data-pay-more]')) {
      more = !more;
      return renderHome();
    }
    if (hit('[data-pay-receipt]')) return downloadReceipt();
    if ((el = hit('[data-pay]'))) {
      ctx.pay = el.dataset.pay;
      if (isActive('screen-payment')) renderPayment();
      else openScreen('screen-payment');
    }
  });
})();
