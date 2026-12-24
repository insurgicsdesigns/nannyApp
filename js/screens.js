/* ============ MomKidCare – screens from the XD: profile, reviews, settings, ID card, insurance, bank, refer ============ */
(() => {
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const store = {
    get(key, fallback) {
      try {
        const value = JSON.parse(localStorage.getItem(key));
        return value ?? fallback;
      } catch {
        return fallback;
      }
    },
    set(key, value) {
      try {
        localStorage.setItem(key, JSON.stringify(value));
      } catch {
        // Storage can be off (private mode); changes then last for this visit only.
      }
    }
  };
  // "24 oct, 26" as on the XD's uploaded files; "01 Apr 2026" as in the referral history
  const shortDate = (d = new Date()) => {
    const [day, mon] = d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' }).split(' ');
    return `${day} ${mon.toLowerCase()}, ${String(d.getFullYear()).slice(2)}`;
  };
  const longDate = (d = new Date()) => d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  const MAX_FILE = 5 * 1024 * 1024;

  /* ---------- bottom sheets ---------- */
  function openSheet(id) {
    closeSheets();
    const sheet = $('#' + id);
    $('#sheetBackdrop').classList.add('show');
    sheet.classList.add('open');
    sheet.scrollTop = 0;
    sheet.querySelector('.ts-body')?.scrollTo(0, 0);
  }
  $('#phone').addEventListener('click', e => {
    const opener = e.target.closest('[data-sheet-open]');
    if (opener) openSheet(opener.dataset.sheetOpen);
  });

  /* ---------- review & points tabs ---------- */
  $$('.seg-tabs').forEach(tabs => tabs.addEventListener('click', e => {
    const tab = e.target.closest('[data-tab]');
    if (!tab) return;
    $$('[data-tab]', tabs).forEach(t => {
      const on = t === tab;
      t.classList.toggle('on', on);
      t.setAttribute('aria-selected', on);
      $('#' + t.dataset.tab).classList.toggle('hidden', !on);
    });
  }));

  /* ---------- settings: notification preferences ---------- */
  const PREFS_KEY = 'mkc.notificationPrefs';
  const prefs = store.get(PREFS_KEY, {});
  $$('[data-pref]').forEach(input => {
    if (typeof prefs[input.dataset.pref] === 'boolean') input.checked = prefs[input.dataset.pref];
    input.addEventListener('change', () => {
      prefs[input.dataset.pref] = input.checked;
      store.set(PREFS_KEY, prefs);
      toast(`${input.dataset.prefLabel || 'नोटिफिकेशन'} ${input.checked ? 'चालू' : 'बंद'} कर दिए गए`);
    });
  });

  /* ---------- ID card: current client details ---------- */
  const moreBtn = $('#clientMoreBtn');
  moreBtn.addEventListener('click', () => {
    const open = $('#clientMore').classList.toggle('hidden') === false;
    moreBtn.setAttribute('aria-expanded', open);
    moreBtn.classList.toggle('open', open);
    moreBtn.firstChild.textContent = open ? 'View less details ' : 'View more details ';
  });

  /* ---------- profile: document uploads ---------- */
  $$('[data-doc-upload]').forEach(input => input.addEventListener('change', () => {
    const file = input.files[0];
    if (!file) return;
    if (file.size > MAX_FILE) {
      input.value = '';
      return toast('फ़ाइल 5MB से छोटी होनी चाहिए');
    }
    const row = input.closest('.doc-row');
    row.classList.add('sent');
    $('.dr-status', row).innerHTML = `<i class="ico i-tick-circle" aria-hidden="true"></i>अपलोड हो गया <em class="en">• ${esc(shortDate())}</em>`;
    input.parentElement.lastChild.textContent = 'बदलें';
    toast('दस्तावेज़ अपलोड हो गया, वेरिफिकेशन जल्द होगा');
  }));

  /* ---------- profile steps follow the bank account and the training courses ---------- */
  const STEP_TEXT = { done: 'पूरा हुआ ( Done )', now: 'प्रक्रिया में है ( In progress )', pending: 'बाकी है ( Pending )' };
  function setStep(li, state) {
    li.classList.toggle('done', state === 'done');
    li.classList.toggle('now', state === 'now');
    $('span', li).textContent = STEP_TEXT[state];
  }
  function syncProfileSteps(hasBank) {
    const steps = $$('.pf-steps li');
    setStep(steps[steps.length - 1], hasBank ? 'done' : 'pending');
    // "स्किल टेस्ट व ट्रेनिंग": in progress once a course is started, done with the first certificate (js/courses.js)
    setStep(steps[steps.length - 2], window.mkcTrainingStatus ? window.mkcTrainingStatus() : 'pending');
    const done = steps.filter(li => li.classList.contains('done')).length;
    const pct = Math.round((done / steps.length) * 100);
    $('.pf-track span').style.width = `${pct}%`;
    $('.pf-bar b').textContent = `${pct}%`;
    $('.pf-status small').textContent = `${done}/${steps.length} स्टेप्स पूरे हुए`;
  }
  window.mkcSyncProfile = () => syncProfileSteps(accounts.length > 0);

  /* ---------- bank account (XD: Bank-1 form → Bank-2 primary → Bank-3 two accounts) ---------- */
  const BANK_KEY = 'mkc.bankAccounts';
  const MAX_ACCOUNTS = 2;
  const TYPE = { saving: 'बचत खाता (Savings)', current: 'चालू खाता (Current)' };
  const form = $('#bankForm');
  const saveBtn = $('#btnBankSave');
  const bankErr = $('#bankErr');
  let accounts = store.get(BANK_KEY, []).filter(a => a && a.id && a.number);
  let formOpen = !accounts.length;
  let editing = null; // id of the account being edited
  let draftProofs = [];
  const fileUrls = new Map(); // proof id → object URL, for this visit only

  const saveAccounts = () => store.set(BANK_KEY, accounts.map(a => ({ ...a, proofs: a.proofs.map(({ id, name, date, verified }) => ({ id, name, date, verified })) })));
  const digits = value => String(value || '').replace(/\D/g, '');
  const grouped = value => digits(value).replace(/(\d{4})(?=\d)/g, '$1 ');
  const field = name => form.elements[name];

  // the bank, from the first four letters of the IFSC code: [name, short name]
  const BANKS = {
    SBIN: ['State Bank of India', 'SBI'], PUNB: ['Punjab National Bank', 'PNB'], BARB: ['Bank of Baroda', 'Bank of Baroda'],
    HDFC: ['HDFC Bank', 'HDFC Bank'], ICIC: ['ICICI Bank', 'ICICI Bank'], UTIB: ['Axis Bank', 'Axis Bank'], KKBK: ['Kotak Mahindra Bank', 'Kotak Bank'],
    CNRB: ['Canara Bank', 'Canara Bank'], UBIN: ['Union Bank of India', 'Union Bank'], IDIB: ['Indian Bank', 'Indian Bank'], BKID: ['Bank of India', 'Bank of India'],
    CBIN: ['Central Bank of India', 'Central Bank'], IOBA: ['Indian Overseas Bank', 'IOB'], UCBA: ['UCO Bank', 'UCO Bank'], MAHB: ['Bank of Maharashtra', 'Bank of Maharashtra'],
    PSIB: ['Punjab & Sind Bank', 'Punjab & Sind Bank'], IDFB: ['IDFC First Bank', 'IDFC First Bank'], YESB: ['Yes Bank', 'Yes Bank'], INDB: ['IndusInd Bank', 'IndusInd Bank'],
    FDRL: ['Federal Bank', 'Federal Bank'], RATN: ['RBL Bank', 'RBL Bank'], AUBL: ['AU Small Finance Bank', 'AU Bank'], IPOS: ['India Post Payments Bank', 'IPPB'],
    AIRP: ['Airtel Payments Bank', 'Airtel Payments Bank'], PYTM: ['Paytm Payments Bank', 'Paytm Bank'], FINO: ['Fino Payments Bank', 'Fino Bank'],
    SIBL: ['South Indian Bank', 'South Indian Bank'], KARB: ['Karnataka Bank', 'Karnataka Bank'], KVBL: ['Karur Vysya Bank', 'Karur Vysya Bank'],
    CIUB: ['City Union Bank', 'City Union Bank'], JAKA: ['Jammu & Kashmir Bank', 'J&K Bank'], ESFB: ['Equitas Small Finance Bank', 'Equitas Bank'],
    UJVN: ['Ujjivan Small Finance Bank', 'Ujjivan Bank']
  };
  const bankOf = ifsc => BANKS[String(ifsc || '').slice(0, 4).toUpperCase()] || null;
  const IFSC_OK = /^[A-Z]{4}0[A-Z0-9]{6}$/;

  // "मेरी कमाई" shows the main account (js/earnings.js)
  window.mkcBank = {
    main: () => {
      const a = accounts[0];
      if (!a) return null;
      const bank = bankOf(a.ifsc);
      return { name: bank ? bank[1] : 'बैंक खाता', last4: a.number.slice(-4) };
    }
  };

  const shownNumbers = new Set(); // accounts whose full number is on screen
  const EYE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="3" fill="none" stroke="currentColor" stroke-width="2"/></svg>';
  const EYE_OFF = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="3" fill="none" stroke="currentColor" stroke-width="2"/><path d="M4 4l16 16" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
  // The team ticks a proof once it has checked it (XD Bank-1: "verified" proofs can't be deleted).
  const proofState = a => (a.proofs.some(p => p.verified) ? 'ok' : a.proofs.length ? 'wait' : 'none');
  const PROOF_NOTE = {
    ok: ['i-tick-circle', 'बैंक प्रूफ वेरिफाइड है'],
    wait: ['i-clock-outline', 'बैंक प्रूफ की जांच हो रही है'],
    none: ['i-warning', 'चेक या पासबुक की फोटो अपलोड करना बाकी है']
  };

  // XD Bank-2 / Bank-3: the dark card for the main account, a light one for the other; actions in a bar below
  const accountHTML = (a, primary) => {
    const bank = bankOf(a.ifsc);
    const open = shownNumbers.has(a.id);
    const state = proofState(a);
    const [icon, note] = PROOF_NOTE[state];
    return `
    <div class="acct${primary ? '' : ' other'}">
      <div class="acct-card">
        <div class="ac-top">
          <span class="ac-logo"><i class="ico i-bank" aria-hidden="true"></i></span>
          <span class="ac-bank"><b class="en">${esc(bank ? bank[0] : 'Bank Account')}</b><small>${TYPE[a.type] || TYPE.saving}</small></span>
          ${primary ? '<span class="ac-tag"><i class="ico i-check" aria-hidden="true"></i>मुख्य खाता</span>' : ''}
        </div>
        <div class="ac-num">
          <small>खाता संख्या ( A/C No. )</small>
          <span class="ac-num-row">
            <b>${open ? esc(grouped(a.number)) : `•••• •••• ${esc(a.number.slice(-4))}`}</b>
            <button type="button" class="ac-eye" data-bank-eye="${esc(a.id)}" aria-pressed="${open}" aria-label="${open ? 'खाता संख्या छिपाएं' : 'पूरी खाता संख्या दिखाएं'}">${open ? EYE_OFF : EYE}</button>
          </span>
        </div>
        <div class="ac-foot">
          <span><small>खाताधारक का नाम</small><b>${esc(a.holder)}</b></span>
          <span class="r"><small>IFSC CODE</small><b class="en">${esc(a.ifsc)}</b></span>
        </div>
      </div>
      <div class="ac-panel">
        <p class="ac-proof ${state}"><i class="ico ${icon}" aria-hidden="true"></i>${note}</p>
        ${a.address ? `<p class="ac-addr"><i class="ico i-pin" aria-hidden="true"></i>${esc(a.address)}</p>` : ''}
        <div class="ac-btns">
          ${primary ? '' : `<button type="button" data-bank-primary="${esc(a.id)}"><i class="ico i-tick-circle" aria-hidden="true"></i>मुख्य बनाएं</button>`}
          <button type="button" data-bank-edit="${esc(a.id)}"><i class="ico i-edit" aria-hidden="true"></i>बदलें</button>
          ${state === 'none'
            ? `<button type="button" data-bank-edit="${esc(a.id)}"><i class="ico i-upload" aria-hidden="true"></i>प्रूफ जोड़ें</button>`
            : `<button type="button" data-bank-file="${esc(a.id)}"><i class="ico i-download" aria-hidden="true"></i>प्रूफ फ़ाइल</button>`}
          <button type="button" class="ac-del" data-bank-del="${esc(a.id)}"><i class="ico i-delete" aria-hidden="true"></i><span>हटाएं</span></button>
        </div>
      </div>
    </div>`;
  };

  const proofHTML = p => {
    const url = fileUrls.get(p.id);
    const thumb = url && p.isImg ? `<img src="${url}" alt="">` : '<i class="ico i-document" aria-hidden="true"></i>';
    return `<div class="proof-row">
      <span class="pr-thumb">${thumb}</span>
      <span class="pr-txt"><b class="en">${esc(p.name)}</b><span><em class="en">• ${esc(p.date)}</em>${p.verified ? '<i class="pr-ok"><i class="ico i-check" aria-hidden="true"></i>वेरिफाइड</i>' : ''}</span></span>
      <button type="button" class="pr-btn" data-proof-open="${esc(p.id)}" aria-label="डाउनलोड"><i class="ico i-download" aria-hidden="true"></i></button>
      ${p.verified ? '' : `<button type="button" class="pr-btn del" data-proof-del="${esc(p.id)}" aria-label="हटाएं"><i class="ico i-delete" aria-hidden="true"></i></button>`}
    </div>`;
  };

  function renderProofs() {
    $('#proofWrap').classList.toggle('hidden', !draftProofs.length);
    $('#proofList').innerHTML = draftProofs.map(proofHTML).join('');
  }

  function renderBank() {
    const has = accounts.length > 0;
    $('#bankAccounts').classList.toggle('hidden', !has || formOpen);
    form.classList.toggle('hidden', has && !formOpen);
    $('#btnBankCancel').classList.toggle('hidden', !has);
    $('#btnAddBank').classList.toggle('maxed', accounts.length >= MAX_ACCOUNTS);
    $('#bankCount').textContent = `${accounts.length}/${MAX_ACCOUNTS} खाते जोड़े गए`;
    $('#bankPrimary').innerHTML = has ? accountHTML(accounts[0], true) : '';
    const others = accounts.slice(1);
    $('#bankOthers').innerHTML = others.length
      ? `<h5 class="sec-label ba-other">अन्य बैंक खाते (OTHER ACCOUNTS)</h5>${others.map(a => accountHTML(a, false)).join('')}`
      : '';
    // the form says whether it adds the first account, another one, or changes one
    $('#bankFormTitle').textContent = editing ? 'बैंक खाता बदलें' : has ? 'नया बैंक खाता जोड़ें' : 'अपना बैंक खाता जोड़ें';
    $('#bankFormSub').textContent = editing ? 'जानकारी बदलें और सेव करें।' : 'खाते की जानकारी भरें और चेक या पासबुक की फोटो अपलोड करें।';
    saveBtn.textContent = editing ? 'बदलाव सेव करें' : 'बैंक डिटेल्स सेव करें';
    syncProfileSteps(has);
  }

  function resetForm() {
    form.reset();
    draftProofs = [];
    bankErr.classList.add('hidden');
    renderProofs();
    syncSave();
  }

  function openForm(account) {
    resetForm();
    editing = account ? account.id : null;
    if (account) {
      field('type').value = account.type;
      field('holder').value = account.holder;
      field('number').value = grouped(account.number);
      field('ifsc').value = account.ifsc;
      field('address').value = account.address || '';
      draftProofs = account.proofs.map(p => ({ ...p }));
      renderProofs();
    }
    formOpen = true;
    renderBank();
    syncSave();
    $('#screen-bank .page-scroll').scrollTop = 0;
  }

  // a line under the account number and IFSC fields while she types; IFSC names the bank
  const hint = (el, cls, html) => {
    el.className = `f-hint${cls ? ` ${cls}` : ''}`;
    el.innerHTML = html;
  };
  function syncHints() {
    const n = digits(field('number').value).length;
    hint($('#numHint'), n >= 9 ? 'ok' : '', !n ? '' : n >= 9 ? `<i class="ico i-check" aria-hidden="true"></i>${n} अंक` : `${n} अंक · खाता संख्या 9 से 18 अंकों की होती है`);
    const ifsc = field('ifsc').value.trim();
    const bank = bankOf(ifsc);
    if (ifsc.length === 11) {
      hint($('#ifscHint'), IFSC_OK.test(ifsc) ? 'ok' : 'bad', IFSC_OK.test(ifsc)
        ? `<i class="ico i-check" aria-hidden="true"></i><span class="en">${esc(bank ? bank[0] : 'IFSC code ठीक है')}</span>`
        : 'यह IFSC कोड सही नहीं लगता, पासबुक में देखकर लिखें');
    } else {
      hint($('#ifscHint'), bank ? 'info' : '', bank ? `<span class="en">${esc(bank[0])}</span>` : ifsc ? `${ifsc.length}/11 अक्षर` : '');
    }
  }

  // XD Bank-1 vs Bank-1-1: the save button turns blue once every required field has a value
  function syncSave() {
    saveBtn.disabled = !(field('type').value && field('holder').value.trim() && digits(field('number').value) && field('ifsc').value.trim());
    form.classList.toggle('filled', !!field('type').value);
    syncHints();
  }
  form.addEventListener('input', e => {
    if (e.target === field('number')) field('number').value = grouped(field('number').value).slice(0, 22);
    if (e.target === field('ifsc')) field('ifsc').value = field('ifsc').value.toUpperCase().replace(/[^A-Z0-9]/g, '');
    bankErr.classList.add('hidden');
    syncSave();
  });
  form.addEventListener('change', syncSave);

  const showBankErr = msg => {
    bankErr.textContent = msg;
    bankErr.classList.remove('hidden');
  };
  form.addEventListener('submit', e => {
    e.preventDefault();
    const number = digits(field('number').value);
    const ifsc = field('ifsc').value.trim();
    const holder = field('holder').value.trim();
    if (holder.length < 2) return showBankErr('कृपया खाताधारक का पूरा नाम लिखें।');
    if (number.length < 9 || number.length > 18) return showBankErr('खाता संख्या 9 से 18 अंकों की होनी चाहिए।');
    if (!IFSC_OK.test(ifsc)) return showBankErr('कृपया सही IFSC कोड लिखें (जैसे SBIN0001234)।');
    if (accounts.some(a => a.number === number && a.id !== editing)) return showBankErr('यह खाता पहले से जोड़ा हुआ है।');
    const data = { type: field('type').value, holder, number, ifsc, address: field('address').value.trim(), proofs: draftProofs };
    if (editing) {
      Object.assign(accounts.find(a => a.id === editing), data);
    } else {
      accounts.push({ id: `ba${Date.now()}`, ...data });
    }
    saveAccounts();
    formOpen = false;
    editing = null;
    resetForm();
    renderBank();
    toast('बैंक डिटेल्स सेव हो गईं');
  });

  $('#btnBankCancel').addEventListener('click', () => {
    formOpen = false;
    editing = null;
    resetForm();
    renderBank();
  });

  // "Maximum of 2 accounts can be added" (XD note)
  $('#btnAddBank').addEventListener('click', () => {
    if (accounts.length >= MAX_ACCOUNTS) return toast('अधिकतम 2 बैंक खाते जोड़े जा सकते हैं');
    openForm(null);
  });

  $('#bankProof').addEventListener('change', e => {
    [...e.target.files].forEach(file => {
      if (file.size > MAX_FILE) return toast('फ़ाइल 5MB से छोटी होनी चाहिए');
      const id = `pf${Date.now()}${Math.random().toString(36).slice(2, 6)}`;
      fileUrls.set(id, URL.createObjectURL(file));
      draftProofs.push({ id, name: file.name, date: shortDate(), verified: false, isImg: file.type.startsWith('image/') });
    });
    e.target.value = '';
    renderProofs();
  });

  let armedDelete = null;
  let armTimer;
  $('#screen-bank').addEventListener('click', e => {
    const eye = e.target.closest('[data-bank-eye]');
    if (eye) {
      const id = eye.dataset.bankEye;
      if (!shownNumbers.delete(id)) shownNumbers.add(id);
      return renderBank();
    }

    const edit = e.target.closest('[data-bank-edit]');
    if (edit) return openForm(accounts.find(a => a.id === edit.dataset.bankEdit));

    const primary = e.target.closest('[data-bank-primary]');
    if (primary) {
      const i = accounts.findIndex(a => a.id === primary.dataset.bankPrimary);
      accounts.unshift(...accounts.splice(i, 1));
      saveAccounts();
      renderBank();
      return toast('मुख्य खाता बदल दिया गया');
    }

    // delete asks for a second tap instead of a browser dialog
    const del = e.target.closest('[data-bank-del]');
    if (del) {
      const id = del.dataset.bankDel;
      if (armedDelete !== id) {
        armedDelete = id;
        del.classList.add('armed');
        del.lastElementChild.textContent = 'पक्का?';
        clearTimeout(armTimer);
        armTimer = setTimeout(() => {
          armedDelete = null;
          del.classList.remove('armed');
          del.lastElementChild.textContent = 'हटाएं';
        }, 3000);
        return toast('खाता हटाने के लिए फिर से टैप करें');
      }
      armedDelete = null;
      clearTimeout(armTimer);
      accounts = accounts.filter(a => a.id !== id);
      shownNumbers.delete(id);
      saveAccounts();
      formOpen = !accounts.length;
      renderBank();
      return toast('बैंक खाता हटा दिया गया');
    }

    const file = e.target.closest('[data-bank-file]');
    if (file) {
      const account = accounts.find(a => a.id === file.dataset.bankFile);
      const url = account?.proofs.map(p => fileUrls.get(p.id)).find(Boolean);
      // files picked on this visit open here; saved ones are already with the team for checking
      return url ? window.open(url, '_blank') : toast(account?.proofs.length ? 'प्रूफ फ़ाइल जांच के लिए हमारी टीम के पास है' : 'इस खाते का कोई प्रूफ अपलोड नहीं है');
    }

    const open = e.target.closest('[data-proof-open]');
    if (open) {
      const url = fileUrls.get(open.dataset.proofOpen);
      return url ? window.open(url, '_blank') : toast('यह फ़ाइल अभी उपलब्ध नहीं है');
    }

    const delProof = e.target.closest('[data-proof-del]');
    if (delProof) {
      draftProofs = draftProofs.filter(p => p.id !== delProof.dataset.proofDel);
      renderProofs();
    }
  });

  renderBank();

  /* ---------- refer & earn (XD: Refer-1 … Refer-4) ---------- */
  const REFER_KEY = 'mkc.referrals';
  const SAMPLE_REFERRALS = [
    { name: 'सुनीता देवी', date: '01 Apr 2026' },
    { name: 'कविता शर्मा', date: '18 Mar 2026' },
    { name: 'रेखा यादव', date: '02 Mar 2026' },
    { name: 'पूजा कुमारी', date: '20 Feb 2026' },
    { name: 'मीना गुप्ता', date: '11 Feb 2026' },
    { name: 'अनीता सिंह', date: '28 Jan 2026' }
  ];
  // XD note: a number that is already registered with MomKidCare can't be referred
  const REGISTERED = new Set(['9909035673', '9898757889', '8989875899', '9818848581']);
  let referrals = [...store.get(REFER_KEY, []), ...SAMPLE_REFERRALS];
  referrals.forEach(r => r.phone && REGISTERED.add(r.phone));
  let referOpen = false;
  const referBtn = $('#referMoreBtn');

  function renderReferrals() {
    const shown = referOpen ? referrals : referrals.slice(0, 1);
    $('#referList').innerHTML = shown.map(r => `<div class="card ref-card">
        <div class="rf-top"><span class="rf-ic"><i class="ico i-user-fill" aria-hidden="true"></i></span><span><b>${esc(r.name)}</b><small>साइन-अप: <span class="en">${esc(r.date)}</span></small></span></div>
        <p class="rf-status"><i class="ico i-tick-circle" aria-hidden="true"></i>आपने सफलतापूर्वक इन्हें रेफर किया</p>
      </div>`).join('');
    $('#referCount').textContent = referrals.length;
    referBtn.classList.toggle('hidden', referrals.length < 2);
    referBtn.classList.toggle('open', referOpen);
    referBtn.setAttribute('aria-expanded', referOpen);
    referBtn.firstChild.textContent = referOpen ? 'View less ' : 'View more ';
  }
  referBtn.addEventListener('click', () => {
    referOpen = !referOpen;
    renderReferrals();
  });

  const refName = $('#refName');
  const refPhone = $('#refPhone');
  const refErr = $('#refErr');
  const refSubmit = $('#btnReferSubmit');
  const syncRefer = () => {
    refPhone.value = refPhone.value.replace(/\D/g, '').slice(0, 10);
    refSubmit.disabled = !(refName.value.trim() && refPhone.value.length === 10);
    refErr.classList.add('hidden');
  };
  refName.addEventListener('input', syncRefer);
  refPhone.addEventListener('input', syncRefer);
  $('#referForm').addEventListener('submit', e => {
    e.preventDefault();
    const name = refName.value.trim();
    const phone = refPhone.value;
    const fail = msg => {
      refErr.textContent = msg;
      refErr.classList.remove('hidden');
    };
    if (name.length < 2) return fail('कृपया सहेली का पूरा नाम लिखें।');
    if (!/^[6-9]\d{9}$/.test(phone)) return fail('कृपया सही 10 अंकों का मोबाइल नंबर लिखें।');
    if (REGISTERED.has(phone)) return fail('यह नंबर पहले से MomKidCare पर रजिस्टर्ड है, इसे रेफर नहीं किया जा सकता।');
    REGISTERED.add(phone);
    const saved = store.get(REFER_KEY, []);
    const entry = { name, phone, date: longDate() };
    store.set(REFER_KEY, [entry, ...saved]);
    referrals.unshift(entry);
    renderReferrals();
    $('#referForm').reset();
    syncRefer();
    openSheet('referSuccessSheet');
  });

  renderReferrals();
})();
