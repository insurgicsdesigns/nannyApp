/* ============ MomKidCare – सूचनाएं (the dashboard bell) ============
   Built from what is happening in the app: new jobs in the live feed (js/jobs.js), her application updates
   (js/applications.js), payments (js/earnings.js), training (js/courses.js) and documents still due for KYC
   (js/kyc.js). Alert types switched off in Settings are left out. Tapping one marks it read and opens what it is
   about; anything older than 3 days counts as read, unless it still needs her. The bell's red dot shows while something is unread. */
(() => {
  const KEY = 'mkc.notifications';
  const DAY = 864e5;
  const FRESH = 3 * DAY;
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const TABS = [['all', 'सभी'], ['jobs', 'नौकरियां'], ['applications', 'आवेदन'], ['payments', 'भुगतान'], ['other', 'अन्य']];
  const TAB_OF = { jobs: 'jobs', applications: 'applications', payments: 'payments', training: 'other', account: 'other' };
  // the Settings → Alert Types switches (js/screens.js); account notices (KYC) can't be switched off
  const PREF_LABEL = { jobs: 'नई नौकरियों', applications: 'आवेदन और इंटरव्यू', payments: 'भुगतान', training: 'ट्रेनिंग' };

  let filter = 'all';
  let read = new Set();
  try {
    read = new Set(JSON.parse(localStorage.getItem(KEY))?.read || []);
  } catch {
    // nothing read yet
  }
  const save = () => {
    try {
      localStorage.setItem(KEY, JSON.stringify({ read: [...read].slice(-300) }));
    } catch {
      // storage off (private mode): lasts for this visit only
    }
  };
  const prefs = () => {
    try {
      return JSON.parse(localStorage.getItem('mkc.notificationPrefs')) || {};
    } catch {
      return {};
    }
  };

  // a reminder's time: 9 in the morning, today once it is past 9, else yesterday
  const morning = () => {
    const d = new Date();
    d.setHours(9, 0, 0, 0);
    if (d > Date.now()) d.setDate(d.getDate() - 1);
    return d.getTime();
  };
  const dayKey = t => new Date(t).toDateString();

  function gather() {
    const now = Date.now();
    const out = [];
    const jobs = window.mkcJobs;
    if (jobs) {
      jobs.list()
        .filter(job => !window.mkcApps?.isApplied(job.id))
        .sort((a, b) => (Date.parse(b.postedAt) || 0) - (Date.parse(a.postedAt) || 0))
        .slice(0, 3)
        .forEach(job => {
          const pay = jobs.payOf(job);
          out.push({
            type: 'jobs', id: `job-${job.id}`, at: Date.parse(job.postedAt) || now, icon: 'i-briefcase-fill', tone: 'blue',
            title: `नई नौकरी: ${jobs.serviceOf(job.service).hi} · ${jobs.hoursOf(job.shift)}`,
            text: [job.location, pay && `${pay} महीना`].filter(Boolean).join(' · '),
            attrs: `data-job="${esc(job.id)}"`
          });
        });
    }
    (window.mkcApps?.events?.() || []).forEach(e => out.push({ type: 'applications', ...e }));
    (window.mkcEarnings?.events?.() || []).forEach(e => out.push({ type: 'payments', ...e }));

    const training = window.mkcTrainingStatus?.();
    if (training && training !== 'done') {
      const at = morning();
      out.push({
        type: 'training', id: `training-${training}-${dayKey(at)}`, at, icon: 'i-play-solid', tone: 'violet',
        title: training === 'now' ? 'अपनी ट्रेनिंग पूरी करें' : 'अपनी ट्रेनिंग शुरू करें',
        text: training === 'now' ? 'जहाँ छोड़ा था, वहीं से आगे बढ़ें और प्रमाणपत्र पाएं।' : 'छोटे वीडियो देखें, टेस्ट पास करें और प्रमाणपत्र पाएं।',
        attrs: 'data-go="screen-courses"'
      });
    }
    const pending = window.mkcKyc?.pending() || [];
    if (pending.length) {
      out.push({
        type: 'account', id: `kyc-${pending.join('|')}`, at: morning(), icon: 'i-shield-check', tone: 'amber',
        title: 'आपकी KYC अधूरी है', text: `बाकी: ${pending.join(', ')}। KYC पूरी होने पर प्रोफाइल वेरिफाइड होती है।`,
        attrs: 'data-go="screen-kyc"'
      });
    }

    const off = prefs();
    return out
      .filter(n => off[n.type] !== false)
      .map(n => ({ ...n, at: Math.min(n.at, now) }))
      .sort((a, b) => b.at - a.at);
  }
  // a notice that still needs her (a salary to confirm) stays new until she opens it
  const isUnread = n => !read.has(n.id) && (n.action || Date.now() - n.at < FRESH);

  const agoOf = t => {
    const mins = (Date.now() - t) / 60000;
    if (mins < 1) return 'अभी';
    if (mins < 60) return `${Math.floor(mins)} मिनट पहले`;
    if (mins < 1440) return `${Math.floor(mins / 60)} घंटे पहले`;
    const days = Math.floor(mins / 1440);
    if (days === 1) return 'कल';
    if (days < 7) return `${days} दिन पहले`;
    return new Date(t).toLocaleDateString('hi-IN', { day: 'numeric', month: 'long', year: 'numeric' });
  };
  const groupOf = t => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    if (t >= today.getTime()) return 'आज';
    if (t >= today.getTime() - DAY) return 'कल';
    if (t >= today.getTime() - 6 * DAY) return 'इस हफ़्ते';
    return 'पहले';
  };

  const itemHTML = n => {
    const unread = isUnread(n);
    return `<button class="nt-item${unread ? ' unread' : ''}" data-nt="${esc(n.id)}" ${n.attrs || ''}>
        <span class="nt-ic ${n.tone}"><i class="ico ${n.icon}" aria-hidden="true"></i></span>
        <span class="nt-txt"><b>${esc(n.title)}</b><small>${esc(n.text)}</small><em>${agoOf(n.at)}</em></span>
        ${unread ? '<i class="nt-dot" aria-label="नई"></i>' : ''}
      </button>`;
  };

  function render() {
    const all = gather();
    const shown = filter === 'all' ? all : all.filter(n => TAB_OF[n.type] === filter);
    const unread = all.filter(isUnread).length;
    const off = Object.keys(PREF_LABEL).filter(k => prefs()[k] === false);
    const groups = [];
    shown.forEach(n => {
      const label = groupOf(n.at);
      const last = groups[groups.length - 1];
      if (last && last.label === label) last.items.push(n);
      else groups.push({ label, items: [n] });
    });

    $('#notifBody').innerHTML = `
      <div class="nt-top">
        <span class="nt-count">${unread ? `<b class="en">${unread}</b> नई ${unread === 1 ? 'सूचना' : 'सूचनाएं'}` : 'कोई नई सूचना नहीं'}</span>
        <button class="nt-all" data-nt-all${unread ? '' : ' disabled'}><i class="ico i-check" aria-hidden="true"></i>सब पढ़ लिया</button>
      </div>
      <div class="nt-tabs" role="tablist">${TABS.map(([key, label]) => {
        const n = key === 'all' ? unread : all.filter(x => TAB_OF[x.type] === key && isUnread(x)).length;
        return `<button class="nt-tab${filter === key ? ' on' : ''}" role="tab" aria-selected="${filter === key}" data-nt-filter="${key}">${label}${n ? `<span class="en">${n}</span>` : ''}</button>`;
      }).join('')}</div>
      ${off.length ? `<button class="nt-off" data-go="screen-settings"><i class="ico i-bell" aria-hidden="true"></i><span>${off.map(k => PREF_LABEL[k]).join(', ')} की सूचनाएं बंद हैं। सेटिंग्स में चालू करें</span><span class="chev-r" aria-hidden="true"></span></button>` : ''}
      ${groups.length ? groups.map(gr => `<h5 class="nt-group">${gr.label}</h5><div class="card nt-list">${gr.items.map(itemHTML).join('')}</div>`).join('')
        : `<div class="nt-empty"><span class="nt-empty-ic"><i class="ico i-bell" aria-hidden="true"></i></span><b>यहाँ अभी कोई सूचना नहीं है</b><small>नई नौकरियां, आवेदन और भुगतान की सूचनाएं यहाँ दिखेंगी।</small></div>`}
      <p class="nt-foot">3 दिन से पुरानी सूचनाएं अपने आप पढ़ी हुई मानी जाती हैं, जब तक उन पर आपका कोई काम बाकी न हो।</p>`;
  }

  function paintBell() {
    const unread = gather().filter(isUnread).length;
    const dot = $('#bellDot');
    dot.classList.toggle('hidden', !unread);
    $('#screen-dashboard .icon-btn.bell').setAttribute('aria-label', unread ? `सूचनाएं, ${unread} नई` : 'सूचनाएं');
  }

  $('#notifBody').addEventListener('click', e => {
    const tab = e.target.closest('[data-nt-filter]');
    if (tab) {
      filter = tab.dataset.ntFilter;
      return render();
    }
    if (e.target.closest('[data-nt-all]')) {
      gather().forEach(n => read.add(n.id));
      save();
      render();
      paintBell();
      return toast('सभी सूचनाएं पढ़ ली गईं');
    }
    // the item's own data-job / data-app / data-pay / data-go is handled by the other modules on #phone
    const item = e.target.closest('[data-nt]');
    if (item) {
      read.add(item.dataset.nt);
      save();
      item.classList.remove('unread');
      item.querySelector('.nt-dot')?.remove();
      paintBell();
    }
  });

  document.addEventListener('screenshow', e => {
    if (e.detail === 'screen-notifications') render();
    if (e.detail === 'screen-dashboard') paintBell();
  });
  ['jobschange', 'appschange'].forEach(type => document.addEventListener(type, () => {
    paintBell();
    if ($('#screen-notifications').classList.contains('active')) render();
  }));
  paintBell();
})();
