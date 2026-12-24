/* ============ MomKidCare – app flows ============ */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

const DEMO_OTP = '354715';

// Keeps --win-h (window height) current so styles.css can zoom the phone frame to fit the window.
const syncWinHeight = () => document.documentElement.style.setProperty('--win-h', String(window.innerHeight));
syncWinHeight();
window.addEventListener('resize', syncWinHeight);

/* ---------- navigation ---------- */
function showScreen(id) {
  $$('.screen').forEach(s => s.classList.remove('active'));
  const el = $('#' + id);
  el.classList.add('active');
  el.scrollTop = 0;
  el.querySelectorAll('.page-scroll, .dash-scroll, .menu-scroll, .jobs-scroll').forEach(s => (s.scrollTop = 0));
  if (id === 'screen-dashboard') backStack.length = 0;
  updateScreenNav();
  document.dispatchEvent(new CustomEvent('screenshow', { detail: id }));
}

// Screens such as ID card or Profile open from several places, so ‹ goes back to wherever you came from.
const backStack = [];
function openScreen(id) {
  const current = $('.screen.active');
  if (current && current.id !== id) backStack.push(current.id);
  showScreen(id);
}
function goBack(fallback) {
  showScreen(backStack.pop() || fallback);
}

$('#phone').addEventListener('click', e => {
  const back = e.target.closest('[data-back]');
  if (back) return goBack(back.dataset.back);
  const go = e.target.closest('[data-go]');
  if (go) {
    closeSheets();
    return openScreen(go.dataset.go);
  }
  const q = e.target.closest('.faq-q');
  if (q) return q.parentElement.classList.toggle('open');
  if (e.target.closest('[data-soon]')) toast('जल्द आ रहा है');
});
// cards that open a screen are role="link" divs (they hold a button), so Enter opens them too
$('#phone').addEventListener('keydown', e => {
  if (e.key !== 'Enter' || !e.target.matches('[data-go][role="link"]')) return;
  closeSheets();
  openScreen(e.target.dataset.go);
});

/* ---------- toast ---------- */
let toastTimer;
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 1800);
}

/* ---------- splash ---------- */
$('#btnStart').addEventListener('click', () => showScreen('screen-login'));

/* ---------- login ---------- */
const phoneInput = $('#phoneInput');
const agreeChk = $('#agreeChk');
const btnSendOtp = $('#btnSendOtp');

function validateLogin() {
  const ok = /^\d{10}$/.test(phoneInput.value) && agreeChk.checked;
  btnSendOtp.disabled = !ok;
}
phoneInput.addEventListener('input', () => {
  phoneInput.value = phoneInput.value.replace(/\D/g, '').slice(0, 10);
  validateLogin();
});
agreeChk.addEventListener('change', validateLogin);

btnSendOtp.addEventListener('click', () => {
  $('#otpSentTo').textContent = `+91 ${phoneInput.value} पर भेजा गया OTP दर्ज करें`;
  resetOtp();
  showScreen('screen-otp');
  startOtpTimer();
  otpBoxes[0].focus();
});

/* ---------- OTP ---------- */
const otpBoxes = $$('.otp-box');
const otpRow = $('#otpRow');
const otpError = $('#otpError');
const otpAsk = $('#otpAsk');
const otpTimerEl = $('#otpTimer');
const resendLink = $('#resendLink');
let otpInterval;

function startOtpTimer() {
  clearInterval(otpInterval);
  let sec = 49;
  otpTimerEl.textContent = `${sec} सेकंड में पुनः प्रयास करें`;
  otpTimerEl.classList.remove('hidden');
  resendLink.classList.add('hidden');
  otpInterval = setInterval(() => {
    sec--;
    if (sec <= 0) {
      clearInterval(otpInterval);
      otpTimerEl.classList.add('hidden');
      resendLink.classList.remove('hidden');
      return;
    }
    otpTimerEl.textContent = `${sec} सेकंड में पुनः प्रयास करें`;
  }, 1000);
}

function resetOtp() {
  otpBoxes.forEach(b => (b.value = ''));
  otpRow.classList.remove('error');
  otpError.classList.add('hidden');
  otpAsk.classList.remove('hidden');
}

otpBoxes.forEach((box, i) => {
  box.addEventListener('input', () => {
    box.value = box.value.replace(/\D/g, '').slice(-1);
    otpRow.classList.remove('error');
    otpError.classList.add('hidden');
    otpAsk.classList.remove('hidden');
    if (box.value && i < otpBoxes.length - 1) otpBoxes[i + 1].focus();
  });
  box.addEventListener('keydown', e => {
    if (e.key === 'Backspace' && !box.value && i > 0) otpBoxes[i - 1].focus();
  });
  box.addEventListener('paste', e => {
    e.preventDefault();
    const digits = (e.clipboardData.getData('text') || '').replace(/\D/g, '').slice(0, 6);
    digits.split('').forEach((d, j) => (otpBoxes[j].value = d));
    otpBoxes[Math.min(digits.length, 5)].focus();
  });
});

resendLink.addEventListener('click', e => {
  e.preventDefault();
  resetOtp();
  startOtpTimer();
  otpBoxes[0].focus();
  toast('OTP दुबारा भेजा गया');
});

$('#btnVerify').addEventListener('click', () => {
  const code = otpBoxes.map(b => b.value).join('');
  if (code.length < 6) {
    otpRow.classList.add('error');
    otpError.classList.remove('hidden');
    otpAsk.classList.add('hidden');
    return;
  }
  const overlay = $('#verifyOverlay');
  overlay.classList.remove('hidden');
  setTimeout(() => {
    overlay.classList.add('hidden');
    if (code === DEMO_OTP) {
      clearInterval(otpInterval);
      locState = 'ask';
      renderLocation();
      showScreen('screen-location');
    } else {
      otpRow.classList.add('error');
      otpError.classList.remove('hidden');
      otpAsk.classList.add('hidden');
      otpTimerEl.classList.add('hidden');
      resendLink.classList.remove('hidden');
    }
  }, 2200);
});

/* ---------- location ---------- */
let locState = 'ask'; // ask -> allow -> (denied)
const locTitle = $('#locTitle');
const locSub = $('#locSub');
const btnLocation = $('#btnLocation');
const btnLocationLabel = $('#btnLocationLabel');

function renderLocation() {
  if (locState === 'ask') {
    locTitle.textContent = 'अपनी Location दर्ज करें';
    locSub.textContent = 'नजदीकी जॉब्स दिखाने के लिए आपकी लोकेशन जरूरी है';
    locSub.classList.remove('hidden');
    btnLocationLabel.textContent = 'लोकेशन चालू करें';
  } else if (locState === 'allow') {
    locTitle.innerHTML = 'अपने आस-पास के काम देखने<br>के लिए आगे बढ़ें';
    locSub.classList.add('hidden');
    btnLocationLabel.textContent = 'Allow Kare';
  } else {
    locTitle.textContent = 'अपनी Location दर्ज करें';
    locSub.textContent = 'लोकेशन की अनुमति बंद है। कृपया सेटिंग्स में जाकर इसे चालू करें"';
    locSub.classList.remove('hidden');
    btnLocationLabel.textContent = 'सेटिंग्स में जाएं';
  }
}

btnLocation.addEventListener('click', () => {
  if (locState === 'ask') {
    locState = 'allow';
    renderLocation();
  } else if (locState === 'allow') {
    btnLocation.disabled = true;
    setTimeout(() => {
      btnLocation.disabled = false;
      showScreen('screen-area');
      $('#areaInput').focus();
    }, 1500);
  } else {
    showScreen('screen-area');
  }
});

/* ---------- area ---------- */
const areaInput = $('#areaInput');
const btnArea = $('#btnArea');
areaInput.addEventListener('input', () => {
  const ok = areaInput.value.trim().length > 1;
  btnArea.disabled = !ok;
  btnArea.classList.toggle('grey', !ok);
  btnArea.classList.toggle('blue', ok);
});
btnArea.addEventListener('click', () => {
  $('#dashArea').textContent = areaInput.value.trim() || 'Karkarduma, Delhi';
  showScreen('screen-dashboard');
});

/* ---------- dashboard ---------- */
$('#btnMenu').addEventListener('click', () => openScreen('screen-menu'));

const NAV_TO = { jobs: 'screen-jobs', idcard: 'screen-idcard', courses: 'screen-courses', profile: 'screen-profile' };
$$('.nav-item').forEach(item =>
  item.addEventListener('click', () => {
    const to = NAV_TO[item.dataset.nav];
    if (!to) return;
    // as in the XD, the tapped tab lights up, then its screen opens
    $$('.nav-item').forEach(n => n.classList.toggle('active', n === item));
    setTimeout(() => {
      openScreen(to);
      $$('.nav-item').forEach(n => n.classList.toggle('active', n.dataset.nav === 'home'));
    }, 160);
  })
);

/* ---------- apply sheets ---------- */
const START_OPTS = ['तुरंत', '1 हफ्ते में', '15 दिनों में', '1 महीने में'];
const CAT_OPTS = ['जापा', 'नैनी', 'बेबीसिटर', 'बेबी मेड', 'माँ-शिशु मालिश'];

const SHEET_CONFIG = {
  cat: (hi, en) => ({
    title: `${hi} ${en}`,
    category: hi,
    qs: [
      { label: 'आपको कितने घंटे काम करना है?', opts: ['10 घंटे', '24 घंटे'], sel: 0 },
      { label: 'आप काम कब से शुरू कर सकती हैं?', opts: START_OPTS, sel: 1 },
      { label: 'आप कहाँ काम करना चाहती हैं?', opts: ['दिल्ली NCR', 'दिल्ली NCR के बाहर'], sel: 0 }
    ]
  }),
  h24: () => ({
    title: '24 घंटे के लिए',
    category: null,
    hours: '24 घंटे',
    qs: [
      { label: 'आप किस क्षेत्र में काम देख रही हैं?', opts: CAT_OPTS, sel: 0 },
      { label: 'आप काम कब से शुरू कर सकती हैं?', opts: START_OPTS, sel: 1 },
      { label: 'आप कहाँ काम करना चाहती हैं?', opts: ['दिल्ली NCR', 'दिल्ली NCR के बाहर'], sel: 0 }
    ]
  }),
  h10: () => ({
    title: '10 घंटे के लिए',
    category: null,
    hours: '10 घंटे',
    qs: [
      { label: 'आप किस क्षेत्र में काम देख रही हैं?', opts: CAT_OPTS, sel: 1 },
      { label: 'आप काम कब से शुरू कर सकती हैं?', opts: START_OPTS, sel: 1 },
      { label: 'आप कहाँ काम करना चाहती हैं?', opts: ['दिल्ली NCR', 'मेरे अपने शहर में'], sel: 0 }
    ]
  })
};

let currentSheet = null;
const backdrop = $('#sheetBackdrop');
const applySheet = $('#applySheet');
const successSheet = $('#successSheet');

const CHECK_SVG =
  '<svg width="14" height="14" viewBox="0 0 24 24"><path d="M4.5 12.5l5 5 10-11" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>';

function buildQuestions(cfg) {
  const wrap = $('#sheetQuestions');
  wrap.innerHTML = '';
  cfg.qs.forEach((q, qi) => {
    const g = document.createElement('div');
    g.className = 'q-group';
    g.innerHTML = `<p class="q-label">${q.label}</p>`;
    const opts = document.createElement('div');
    opts.className = 'opts';
    q.opts.forEach((o, oi) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'opt' + (oi === q.sel ? ' sel' : '');
      b.innerHTML = `<span class="rad">${CHECK_SVG}</span>${o}`;
      b.addEventListener('click', () => {
        q.sel = oi;
        $$('.opt', opts).forEach(x => x.classList.remove('sel'));
        b.classList.add('sel');
      });
      opts.appendChild(b);
    });
    g.appendChild(opts);
    wrap.appendChild(g);
  });
}

function openApplySheet(cfg) {
  currentSheet = cfg;
  $('#sheetTitle').textContent = cfg.title;
  buildQuestions(cfg);
  backdrop.classList.add('show');
  applySheet.classList.add('open');
  applySheet.scrollTop = 0;
}

function closeSheets() {
  backdrop.classList.remove('show');
  $$('.sheet').forEach(s => s.classList.remove('open'));
}

$$('.cat').forEach(c =>
  c.addEventListener('click', () => openApplySheet(SHEET_CONFIG.cat(c.dataset.cat, c.dataset.catEn)))
);
$$('.jobtype-card').forEach(j =>
  j.addEventListener('click', () => openApplySheet(SHEET_CONFIG[j.dataset.sheet]()))
);

// the dashboard's Hindi categories → the service names jobs and applications use
const SERVICE_OF = { 'जापा': 'Japa', 'नैनी': 'Nanny', 'बेबीसिटर': 'Babysitter', 'बेबी मेड': 'Baby Maid', 'माँ-शिशु मालिश': 'MBM' };

$('#btnSubmitApply').addEventListener('click', () => {
  if (!currentSheet) return;
  const pick = q => q.opts[q.sel];
  // category sheets ask for the hours first; the 24 / 10 hour sheets ask for the category first
  const cat = currentSheet.category || pick(currentSheet.qs[0]);
  const hours = currentSheet.hours || pick(currentSheet.qs[0]);
  const [start, where] = currentSheet.qs.slice(1).map(pick);
  // listed in "मेरे नौकरी आवेदन" (js/applications.js)
  window.mkcApps?.addGeneral({
    service: SERVICE_OF[cat] || cat,
    hours: hours.replace(' घंटे', ' Hrs'),
    answers: [['काम के घंटे', hours], ['काम कब से शुरू कर सकती हैं', start], ['कहाँ काम करना चाहती हैं', where]]
  });
  $('#successMsg').textContent =
    `आपने ${cat} के लिए सफलतापूर्वक आवेदन कर दिया है। हमारी टीम आपकी प्रोफाइल का रिव्यू करेगी और जल्द ही आपसे संपर्क करेगी।`;
  applySheet.classList.remove('open');
  successSheet.classList.add('open');
});

$('#btnBackDash').addEventListener('click', closeSheets);
backdrop.addEventListener('click', closeSheets);
$$('[data-close]').forEach(x => x.addEventListener('click', closeSheets));

/* ---------- menu / settings: log out, after she confirms in #logoutSheet ---------- */
function logout() {
  phoneInput.value = '';
  agreeChk.checked = false;
  validateLogin();
  resetOtp();
  areaInput.value = '';
  btnArea.disabled = true;
  btnArea.classList.add('grey');
  btnArea.classList.remove('blue');
  backStack.length = 0;
  showScreen('screen-login');
}
$$('[data-logout]').forEach(row => row.addEventListener('click', () => {
  closeSheets();
  backdrop.classList.add('show');
  $('#logoutSheet').classList.add('open');
}));
$('#btnLogoutYes').addEventListener('click', () => {
  closeSheets();
  logout();
  toast('आप लॉग आउट हो गई हैं');
});

/* ---------- screen arrows: click ‹ › or press ← / → ---------- */
const screens = $$('.screen');
const navPrev = $('#navPrev');
const navNext = $('#navNext');
const activeIndex = () => screens.findIndex(s => s.classList.contains('active'));

function updateScreenNav() {
  const i = activeIndex();
  navPrev.disabled = i <= 0;
  navNext.disabled = i >= screens.length - 1;
}

// Open these screens fresh, the same way the normal flow does.
const ON_ARROW_ENTER = {
  'screen-otp': () => { resetOtp(); startOtpTimer(); },
  'screen-location': () => { locState = 'ask'; renderLocation(); }
};

function stepScreen(dir) {
  // Let a running step (OTP verify / location fetch) finish, or its timer would jump back afterwards.
  if (!$('#verifyOverlay').classList.contains('hidden') || btnLocation.disabled) return;
  const target = screens[activeIndex() + dir];
  if (!target) return;
  closeSheets();
  ON_ARROW_ENTER[target.id]?.();
  backStack.length = 0;
  showScreen(target.id);
}

navPrev.addEventListener('click', () => stepScreen(-1));
navNext.addEventListener('click', () => stepScreen(1));

const TEXT_FIELD = 'input:not([type=checkbox]):not([type=radio]), textarea, select';
document.addEventListener('keydown', e => {
  if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
  if (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey || e.isComposing) return;
  const t = e.target;
  // In a field that already has text, the arrows keep moving the cursor.
  if (t.isContentEditable || (t.matches(TEXT_FIELD) && t.value !== '')) return;
  e.preventDefault();
  stepScreen(e.key === 'ArrowRight' ? 1 : -1);
});

updateScreenNav();
