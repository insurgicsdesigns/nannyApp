/* ============ MomKidCare – her contact details (Profile → संपर्क जानकारी) ============
   One saved record of her mobile number and email. The profile rows open a sheet to change them: a new number is
   confirmed with an OTP sent to it (the same demo OTP as the login, js/app.js); an email is checked for its form.
   Everywhere they show — the menu, the profile, the ID card — follows the saved record. */
(() => {
  const KEY = 'mkc.contact';
  const DEFAULT = { phone: '9909035673', email: '' };
  const OTP_WAIT = 30; // seconds before she can ask for the OTP again
  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i;

  let contact = { ...DEFAULT };
  try {
    contact = { ...DEFAULT, ...JSON.parse(localStorage.getItem(KEY)) };
  } catch {
    // nothing saved yet
  }
  const save = () => {
    try {
      localStorage.setItem(KEY, JSON.stringify(contact));
    } catch {
      // storage off (private mode): lasts for this visit only
    }
  };

  function paint() {
    $$('[data-contact-phone]').forEach(el => (el.textContent = `+91 ${contact.phone}`));
    $('#idPhone').textContent = contact.phone;
    const email = $('#ctEmail');
    email.textContent = contact.email || 'अभी नहीं जोड़ा गया';
    email.classList.toggle('en', !!contact.email);
    email.classList.toggle('ct-empty', !contact.email);
    $('#ctEmailAct').textContent = contact.email ? 'बदलें' : 'जोड़ें';
    $('#idEmail').textContent = contact.email;
    $$('[data-id-email]').forEach(el => el.classList.toggle('hidden', !contact.email));
  }

  const openSheet = id => {
    closeSheets();
    $('#sheetBackdrop').classList.add('show');
    $('#' + id).classList.add('open');
  };

  /* ---------- mobile number: new number → OTP → saved ---------- */
  const newPhone = $('#newPhone');
  const btnOtp = $('#btnPhoneOtp');
  const numErr = $('#newPhoneErr');
  const boxes = $$('#phoneOtpRow .ct-otp-box');
  const otpRow = $('#phoneOtpRow');
  const otpErr = $('#phoneOtpErr');
  const timerEl = $('#phoneOtpTimer');
  const resend = $('#phoneOtpResend');
  const btnVerify = $('#btnPhoneVerify');
  let pending = '';
  let timer = 0;

  const step = name => {
    $('#phoneStepNum').classList.toggle('hidden', name !== 'num');
    $('#phoneStepOtp').classList.toggle('hidden', name !== 'otp');
  };
  const phoneProblem = v => {
    if (v.length < 10) return '';
    if (!/^[6-9]/.test(v)) return 'मोबाइल नंबर 6, 7, 8 या 9 से शुरू होना चाहिए';
    if (v === contact.phone) return 'यह आपका अभी का नंबर है, कोई नया नंबर डालें';
    return '';
  };
  newPhone.addEventListener('input', () => {
    newPhone.value = newPhone.value.replace(/\D/g, '').slice(0, 10);
    const problem = phoneProblem(newPhone.value);
    numErr.textContent = problem;
    btnOtp.disabled = newPhone.value.length < 10 || !!problem;
  });
  newPhone.addEventListener('keydown', e => e.key === 'Enter' && !btnOtp.disabled && btnOtp.click());

  function startTimer() {
    clearInterval(timer);
    let left = OTP_WAIT;
    const tick = () => (timerEl.textContent = `${left} सेकंड में OTP दोबारा भेज सकती हैं`);
    tick();
    timerEl.classList.remove('hidden');
    resend.classList.add('hidden');
    timer = setInterval(() => {
      left--;
      if (left > 0) return tick();
      clearInterval(timer);
      timerEl.classList.add('hidden');
      resend.classList.remove('hidden');
    }, 1000);
  }
  function clearOtp() {
    boxes.forEach(b => (b.value = ''));
    otpRow.classList.remove('error');
    otpErr.textContent = '';
  }
  const showOtpError = text => {
    otpRow.classList.add('error');
    otpErr.textContent = text;
  };

  btnOtp.addEventListener('click', () => {
    pending = newPhone.value;
    $('#phoneOtpTo').innerHTML = `<b class="en">+91 ${pending}</b> पर भेजा गया 6 अंकों का OTP दर्ज करें`;
    clearOtp();
    step('otp');
    startTimer();
    setTimeout(() => boxes[0].focus(), 50);
    toast('OTP भेजा गया');
  });
  resend.addEventListener('click', () => {
    clearOtp();
    startTimer();
    boxes[0].focus();
    toast('OTP दोबारा भेजा गया');
  });
  $('#phoneBack').addEventListener('click', () => {
    clearInterval(timer);
    step('num');
    newPhone.focus();
  });

  boxes.forEach((box, i) => {
    box.addEventListener('input', () => {
      box.value = box.value.replace(/\D/g, '').slice(-1);
      otpRow.classList.remove('error');
      otpErr.textContent = '';
      if (box.value && i < boxes.length - 1) boxes[i + 1].focus();
    });
    box.addEventListener('keydown', e => {
      if (e.key === 'Backspace' && !box.value && i > 0) boxes[i - 1].focus();
      if (e.key === 'Enter') btnVerify.click();
    });
    box.addEventListener('paste', e => {
      e.preventDefault();
      const digits = (e.clipboardData.getData('text') || '').replace(/\D/g, '').slice(0, boxes.length);
      digits.split('').forEach((d, j) => (boxes[j].value = d));
      boxes[Math.min(digits.length, boxes.length - 1)].focus();
    });
  });

  btnVerify.addEventListener('click', () => {
    if (btnVerify.disabled) return;
    const code = boxes.map(b => b.value).join('');
    if (code.length < boxes.length) return showOtpError('पूरा 6 अंकों का OTP डालें');
    btnVerify.disabled = true;
    btnVerify.textContent = 'जांच हो रही है…';
    setTimeout(() => {
      btnVerify.disabled = false;
      btnVerify.textContent = 'पुष्टि करें';
      if (code !== DEMO_OTP) return showOtpError('अमान्य OTP, कृपया पुनः प्रयास करें');
      clearInterval(timer);
      contact.phone = pending;
      save();
      paint();
      closeSheets();
      toast('मोबाइल नंबर बदल दिया गया');
    }, 900);
  });

  /* ---------- email ---------- */
  const emailInput = $('#emailInput');
  const btnEmail = $('#btnEmailSave');
  const emailErr = $('#emailErr');
  function checkEmail() {
    const v = emailInput.value.trim();
    const ok = EMAIL_RE.test(v);
    emailErr.textContent = v && !ok && v.includes('@') && v.split('@')[1].includes('.') ? 'सही ईमेल आईडी डालें, जैसे name@gmail.com' : '';
    btnEmail.disabled = !ok || v === contact.email;
    return ok;
  }
  emailInput.addEventListener('input', checkEmail);
  emailInput.addEventListener('blur', () => {
    const v = emailInput.value.trim();
    if (v && !EMAIL_RE.test(v)) emailErr.textContent = 'सही ईमेल आईडी डालें, जैसे name@gmail.com';
  });
  emailInput.addEventListener('keydown', e => e.key === 'Enter' && !btnEmail.disabled && btnEmail.click());
  btnEmail.addEventListener('click', () => {
    if (!checkEmail()) return;
    const added = !contact.email;
    contact.email = emailInput.value.trim();
    save();
    paint();
    closeSheets();
    toast(added ? 'ईमेल जोड़ दिया गया' : 'ईमेल बदल दिया गया');
  });

  /* ---------- the profile rows ---------- */
  $$('[data-contact-edit]').forEach(row => row.addEventListener('click', () => {
    if (row.dataset.contactEdit === 'phone') {
      clearInterval(timer);
      newPhone.value = '';
      numErr.textContent = '';
      btnOtp.disabled = true;
      step('num');
      openSheet('phoneSheet');
      setTimeout(() => newPhone.focus(), 350);
    } else {
      emailInput.value = contact.email;
      $('#emailSheetTitle').textContent = contact.email ? 'ईमेल आईडी बदलें' : 'ईमेल आईडी जोड़ें';
      checkEmail();
      emailErr.textContent = '';
      openSheet('emailSheet');
      setTimeout(() => emailInput.focus(), 350);
    }
  }));

  paint();
})();
