/* ============ MomKidCare – the About section's legal screens and the settings extras ============
   नियम और शर्तें: the Service Provider Agreement (js/terms-data.js). प्राइवेसी पॉलिसी: written from that agreement's
   data clauses, each point naming the clause it comes from. ऐप अनुमतियां: the browser's own permission states.
   अकाउंट डिलीट करें: a request that closes the account after the agreement's 30 days' notice (clause 11.1) and can be
   taken back until then. App info: the build she is running and a check for a newer one. */
(() => {
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  // agreement text: escaped, with its **bold** parts kept
  const rich = text => esc(text).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
  const isActive = id => $('#' + id).classList.contains('active');
  const hiDate = d => new Date(d).toLocaleDateString('hi-IN', { day: 'numeric', month: 'long', year: 'numeric' });
  const wait = ms => new Promise(done => setTimeout(done, ms));
  const DAY = 864e5;
  const store = {
    get(key, fallback) {
      try {
        return JSON.parse(localStorage.getItem(key)) ?? fallback;
      } catch {
        return fallback;
      }
    },
    set(key, value) {
      try {
        localStorage.setItem(key, JSON.stringify(value));
      } catch {
        // storage off (private mode): lasts for this visit only
      }
    },
    drop(key) {
      try {
        localStorage.removeItem(key);
      } catch {
        // nothing saved to remove
      }
    }
  };
  const OFFICE = window.MKC_OFFICE || { phone: 'tel:+911143060808', phoneText: '011 4306 0808', web: 'https://www.momkidcare.com', webText: 'www.momkidcare.com', address: '2nd Floor, Plot No. 2, Hargobind Enclave, Vikas Marg, Karkarduma, Delhi – 110092' };
  const markHTML = kind => `<span class="mk ${kind}"><i class="ico ${kind === 'do' ? 'i-check' : 'i-plus'}" aria-hidden="true"></i></span>`;
  const HELP = `<div class="help-pop">
      <h5>क्या आपको मदद चाहिए?</h5>
      <div class="hp-card">
        <p>हमारे जॉब सलाहकार आपकी मदद करने के लिए तैयार हैं।</p>
        <div class="help-btns">
          <button class="btn yellow xs" data-soon><i class="ico i-chat" aria-hidden="true"></i>चैट करें</button>
          <a class="btn dark xs" href="${OFFICE.phone}"><i class="ico i-phone" aria-hidden="true"></i>कॉल करें</a>
        </div>
        <img class="hp-img" src="SP%20App/Images/woman-wearing-headset-with-smile-her-face.png" alt="सपोर्ट">
      </div>
    </div>`;

  /* ================= नियम और शर्तें ================= */
  function blockHTML(b) {
    if (b.h) return `<h6 class="tc-h">${rich(b.h)}</h6>`;
    const list = b.ul ? `<ul class="tc-ul">${b.ul.map(item => (Array.isArray(item)
      ? `<li>${rich(item[0])}<ul>${item[1].map(sub => `<li>${rich(sub)}</li>`).join('')}</ul></li>`
      : `<li>${rich(item)}</li>`)).join('')}</ul>` : '';
    const text = b.t ? `<p>${rich(b.t)}</p>` : '';
    return b.n
      ? `<div class="tc-clause"><span class="tc-no en">${esc(b.n)}</span><div class="tc-txt">${text}${list}</div></div>`
      : `<div class="tc-para">${text}${list}</div>`;
  }

  function renderTerms() {
    const T = window.MKC_TERMS;
    if (!T) return;
    const sections = T.parts.filter(p => /^\d+$/.test(p.tag)).length;
    const annexes = T.parts.filter(p => p.annex).length;
    $('#termsBody').innerHTML = `
      <div class="lg-hero tc-hero">
        <span class="lg-hero-ic"><i class="ico i-document" aria-hidden="true"></i></span>
        <div>
          <h4>${esc(T.title)}</h4>
          <p class="en">${esc(T.en)}</p>
          <small>MOMKIDCARE® और सेवा प्रदाता के बीच</small>
        </div>
      </div>
      <div class="tc-facts">
        <span><b class="en">${sections}</b>धाराएं</span>
        <span><b class="en">${annexes}</b>परिशिष्ट</span>
        <span><b>दिल्ली</b>न्याय क्षेत्र</span>
      </div>
      <p class="rule-note blue tc-signed"><i class="ico i-check" aria-hidden="true"></i>ऑनबोर्डिंग के समय आपने यह अनुबंध डिजिटल हस्ताक्षर से स्वीकार किया है। नीचे इसकी सभी शर्तें हैं।</p>

      <h5 class="sec-label">मुख्य बातें</h5>
      <div class="card tc-key">${T.keyPoints.map(k => `<button class="tc-key-row" data-tc-open="${k.ref}">
          <span class="pk-ic ${k.tone}"><i class="ico ${k.icon}" aria-hidden="true"></i></span>
          <span class="tk-txt">${esc(k.text)}<small>${esc(k.where)}</small></span>
          <span class="chev-r" aria-hidden="true"></span>
        </button>`).join('')}</div>

      <div class="tc-bar"><h5 class="sec-label">पूरा अनुबंध</h5><button class="tc-all" id="tcAll" aria-expanded="false">सब खोलें</button></div>
      <div class="tc-parts">${T.parts.map(p => `<section class="card tc-part${p.annex ? ' annex' : ''}" id="tc-${p.id}">
          <button class="tc-head" aria-expanded="false" aria-controls="tcb-${p.id}">
            <span class="tc-tag">${p.icon ? `<i class="ico ${p.icon}" aria-hidden="true"></i>` : esc(p.tag)}</span>
            <span class="tc-title">${esc(p.title)}<small class="en">${esc(p.en)}</small></span>
            <i class="ico i-chevron-down tc-chev" aria-hidden="true"></i>
          </button>
          <div class="tc-body" id="tcb-${p.id}" hidden>${p.blocks.map(blockHTML).join('')}</div>
        </section>`).join('')}</div>

      <p class="tc-law"><i class="ico i-info" aria-hidden="true"></i>${esc(T.law)}</p>
      <div class="tc-foot">
        <img src="assets/mkc-logo.svg" alt="MomKidCare">
        <b class="en">${esc(T.company)}</b>
        <small class="en">${esc(T.office)}</small>
        <small class="en">${esc(T.footnote)}</small>
      </div>
      ${HELP}`;
  }

  function openPart(part, open) {
    const head = $('.tc-head', part);
    head.setAttribute('aria-expanded', open);
    part.classList.toggle('open', open);
    $('.tc-body', part).hidden = !open;
  }
  function paintAllButton() {
    const parts = $$('#termsBody .tc-part');
    const allOpen = parts.length > 0 && parts.every(p => p.classList.contains('open'));
    const btn = $('#tcAll');
    if (!btn) return;
    btn.textContent = allOpen ? 'सब बंद करें' : 'सब खोलें';
    btn.setAttribute('aria-expanded', allOpen);
  }
  $('#termsBody').addEventListener('click', e => {
    const head = e.target.closest('.tc-head');
    if (head) {
      const part = head.closest('.tc-part');
      openPart(part, !part.classList.contains('open'));
      return paintAllButton();
    }
    const key = e.target.closest('[data-tc-open]');
    if (key) {
      const part = $('#tc-' + key.dataset.tcOpen);
      openPart(part, true);
      paintAllButton();
      part.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    if (e.target.closest('#tcAll')) {
      const parts = $$('#termsBody .tc-part');
      const open = !parts.every(p => p.classList.contains('open'));
      parts.forEach(p => openPart(p, open));
      paintAllButton();
    }
  });

  /* ================= प्राइवेसी पॉलिसी ================= */
  // [icon, title, what, the agreement clauses it comes from]
  const COLLECTED = [
    ['i-user-outline', 'पहचान और पता', 'नाम, उम्र, फोटो, मोबाइल नंबर और पता। पहचान का सत्यापन आधार/पैन या वीडियो KYC से होता है।', 'धारा 2.2, 7'],
    ['i-award', 'योग्यता और अनुभव', 'शिक्षा, अनुभव, प्रमाणपत्र, इंटरव्यू, काम का आकलन और साइकोमेट्रिक मूल्यांकन।', 'धारा 2.2, 4.10'],
    ['i-shield-check', 'जांच और सत्यापन', 'बैकग्राउंड जांच (अपराध संबंधी जांच सहित), ज़रूरत पड़ने पर पुलिस सत्यापन, शिक्षा व आयु का सत्यापन और नियमों पर सहमति का वीडियो।', 'धारा 2.2'],
    ['i-bank', 'बैंक खाता', 'भुगतान के लिए आपका सत्यापित बैंक खाता। किसी और के खाते में भुगतान लेना हो, तो खाताधारक आपका सत्यापित रक्त संबंधी हो और उसकी हस्ताक्षरित घोषणा दें।', 'धारा 6.1, 6.2'],
    ['i-pin', 'लोकेशन', 'ऐप से आपकी लाइव लोकेशन (GPS)।', 'धारा 2.6, 4.4, 4.6'],
    ['i-call', 'बातचीत और रिकॉर्डिंग', 'MomKidCare के साथ कॉल और बातचीत की रिकॉर्डिंग, और सेवा की पुष्टि के लिए वॉइस/वीडियो रिकॉर्डिंग।', 'धारा 3.2, 4.5'],
    ['i-calendar', 'ऐप पर आपका काम', 'उपस्थिति, ड्यूटी चेकलिस्ट, छुट्टी और आवेदन; MBM में सत्र के OTP और सत्र से पहले व बाद की फोटो।', 'धारा 4.11']
  ];
  const USES = [
    ['आपकी प्रोफाइल परिवारों को दिखाने के लिए', 'धारा 2.5, 7'],
    ['आपकी पहचान और जानकारी के सत्यापन के लिए', 'धारा 2.2, 4.4'],
    ['असाइनमेंट की निगरानी, सत्यापन और उसे आसान बनाने के लिए', 'धारा 2.6'],
    ['सेवा की गुणवत्ता, प्रशिक्षण और फॉलो-अप के लिए', 'धारा 4.4, 4.5'],
    ['आपको भुगतान भेजने और TDS/GST जैसी कानूनी कटौतियों के लिए', 'धारा 6'],
    ['कानूनी नियमों के पालन (compliance) के लिए', 'धारा 7']
  ];
  const PROFILE = [
    ['ऑनबोर्डिंग पूरी होने पर आपकी प्रोफाइल MomKidCare के सार्वजनिक प्लेटफ़ॉर्म पर प्रकाशित होती है और Clients को दिखती है।', 'धारा 2.5'],
    ['प्रोफाइल Google या दूसरे सर्च इंजन पर भी दिख सकती है; वहां उसकी रैंकिंग और क्रम MomKidCare के नियंत्रण में नहीं है।', 'धारा 4.7'],
    ['प्रोफाइल डेटा (टेक्स्ट, फोटो, विवरण, रेटिंग) के अधिकार MomKidCare के पास रहते हैं, जो इसे सेवाओं की सूची और प्रचार के लिए इस्तेमाल कर सकता है।', 'धारा 4.8'],
    ['गलत, भ्रामक या नियमों के ख़िलाफ़ जानकारी MomKidCare बदल या हटा सकता है।', 'धारा 4.9, 9']
  ];
  const FAMILY = [
    ['परिवार की व्यक्तिगत, चिकित्सीय, वित्तीय और पारिवारिक जानकारी गोपनीय रखें।', 'धारा 10.1'],
    ['यह जानकारी किसी तीसरे व्यक्ति को न बताएं, न किसी और काम में इस्तेमाल करें; यह नियम अनुबंध खत्म होने के बाद भी लागू रहता है।', 'धारा 8'],
    ['जानकारी के गलत इस्तेमाल का पता चले, तो तुरंत MomKidCare को लिखित में बताएं।', 'धारा 8'],
    ['गोपनीयता तोड़ने पर अनुबंध तुरंत खत्म हो सकता है और कानूनी कार्रवाई हो सकती है।', 'धारा 10.2']
  ];
  const refHTML = ref => `<em class="lg-ref">${ref}</em>`;
  const secHead = (icon, tone, title) => `<h4><span class="cn-ic ${tone}"><i class="ico ${icon}" aria-hidden="true"></i></span>${title}</h4>`;

  function renderPrivacy() {
    $('#privacyBody').innerHTML = `
      <div class="lg-hero pv-hero">
        <span class="lg-hero-ic green"><i class="ico i-shield-check" aria-hidden="true"></i></span>
        <div>
          <h4>आपकी जानकारी, आपका भरोसा</h4>
          <p>MomKidCare नैनी ऐप आपकी कौन-सी जानकारी लेता है, उसका इस्तेमाल कैसे होता है और आपके पास क्या विकल्प हैं।</p>
        </div>
      </div>
      <p class="rule-note blue"><i class="ico i-info" aria-hidden="true"></i>यह नीति आपके सेवा प्रदाता अनुबंध की शर्तों पर आधारित है। हर बात के साथ अनुबंध की धारा लिखी है।</p>

      <section class="card cn-sec lg-sec">
        ${secHead('i-documents', 'blue', 'कौन-सी जानकारी ली जाती है')}
        <div class="pv-items">${COLLECTED.map(([icon, title, what, ref]) => `<div class="pv-item">
            <span class="pv-ic"><i class="ico ${icon}" aria-hidden="true"></i></span>
            <span class="pv-txt"><b>${title}</b><small>${what}</small>${refHTML(ref)}</span>
          </div>`).join('')}</div>
      </section>

      <section class="card cn-sec lg-sec">
        ${secHead('i-info', 'green', 'जानकारी का इस्तेमाल किस लिए')}
        <ul>${USES.map(([text, ref]) => `<li>${markHTML('do')}<span>${text} ${refHTML(ref)}</span></li>`).join('')}</ul>
      </section>

      <section class="card cn-sec lg-sec">
        ${secHead('i-users', 'blue', 'आपकी प्रोफाइल किसे दिखती है')}
        <ul class="lg-dots">${PROFILE.map(([text, ref]) => `<li><span>${text} ${refHTML(ref)}</span></li>`).join('')}</ul>
      </section>

      <section class="card cn-sec lg-sec">
        ${secHead('i-pin', 'rose', 'लोकेशन')}
        <p class="lg-p">काम के दौरान ऐप से निरंतर लोकेशन ट्रैकिंग आपके अनुबंध का हिस्सा है। इससे असाइनमेंट की निगरानी, सत्यापन और आपकी सुरक्षा में मदद मिलती है। ${refHTML('धारा 2.6, 4.4, 4.6')}</p>
        <button class="lg-link" data-go="screen-permissions"><i class="ico i-locate" aria-hidden="true"></i>ऐप अनुमतियां देखें<span class="chev-r" aria-hidden="true"></span></button>
      </section>

      <section class="card cn-sec lg-sec">
        ${secHead('i-call', 'blue', 'कॉल और रिकॉर्डिंग')}
        <p class="lg-p">MomKidCare के साथ होने वाली बातचीत गुणवत्ता, प्रशिक्षण और सत्यापन के लिए रिकॉर्ड की जा सकती है। किसी असाइनमेंट के लिए दी गई आपकी मौखिक सहमति की रिकॉर्डिंग उसके प्रमाण के रूप में रखी जा सकती है। ${refHTML('धारा 3.2, 4.5')}</p>
      </section>

      <section class="card cn-sec lg-sec">
        ${secHead('i-chat', 'green', 'आपसे संपर्क')}
        <p class="lg-p">MomKidCare आपसे कॉल, SMS, WhatsApp, ईमेल या दूसरे इलेक्ट्रॉनिक माध्यमों से संपर्क कर सकता है। ${refHTML('धारा 7')} किन बातों की सूचना मिले, यह आप सेटिंग्स में चुन सकती हैं।</p>
        <button class="lg-link" data-go="screen-settings"><i class="ico i-bell" aria-hidden="true"></i>सूचना सेटिंग्स<span class="chev-r" aria-hidden="true"></span></button>
      </section>

      <section class="card cn-sec lg-sec">
        ${secHead('i-shield', 'blue', 'जानकारी की सुरक्षा')}
        <ul class="lg-dots">
          <li><span>आपकी जानकारी सूचना प्रौद्योगिकी अधिनियम 2000 (Information Technology Act, 2000) और लागू डेटा संरक्षण नियमों के अनुसार रखी और प्रोसेस की जाती है। ${refHTML('धारा 2.4, 7')}</span></li>
          <li><span>अपना OTP किसी को न बताएं। किसी और का रूप धारण करना या गलत जानकारी देना मना है। ${refHTML('धारा 4.3')}</span></li>
        </ul>
      </section>

      <section class="card cn-sec lg-sec">
        ${secHead('i-heart', 'rose', 'परिवारों की जानकारी: आपकी ज़िम्मेदारी')}
        <ul>${FAMILY.map(([text, ref]) => `<li>${markHTML('do')}<span>${text} ${refHTML(ref)}</span></li>`).join('')}</ul>
      </section>

      <h5 class="sec-label">आपके विकल्प</h5>
      <div class="card ab-perks">
        <button class="ab-perk" data-go="screen-settings">
          <span class="pk-ic violet"><i class="ico i-bell" aria-hidden="true"></i></span>
          <span class="pk-txt"><b>सूचना सेटिंग्स</b><small>कौन-सी सूचनाएं मिलें, यह चुनें</small></span>
          <span class="chev-r" aria-hidden="true"></span>
        </button>
        <button class="ab-perk" data-go="screen-permissions">
          <span class="pk-ic blue"><i class="ico i-locate" aria-hidden="true"></i></span>
          <span class="pk-txt"><b>ऐप अनुमतियां</b><small>लोकेशन, कैमरा, माइक्रोफ़ोन और नोटिफिकेशन</small></span>
          <span class="chev-r" aria-hidden="true"></span>
        </button>
        <button class="ab-perk" data-go="screen-profile">
          <span class="pk-ic green"><i class="ico i-edit" aria-hidden="true"></i></span>
          <span class="pk-txt"><b>अपनी जानकारी देखें</b><small>प्रोफाइल और दस्तावेज़</small></span>
          <span class="chev-r" aria-hidden="true"></span>
        </button>
        <button class="ab-perk" data-go="screen-delete">
          <span class="pk-ic rose"><i class="ico i-delete" aria-hidden="true"></i></span>
          <span class="pk-txt"><b>अकाउंट डिलीट करें</b><small>30 दिन के नोटिस के साथ अनुरोध भेजें</small></span>
          <span class="chev-r" aria-hidden="true"></span>
        </button>
      </div>

      <h5 class="sec-label">संपर्क करें</h5>
      <div class="card support-card ab-contact">
        <a class="sp-row" href="${OFFICE.phone}"><i class="ico i-phone" aria-hidden="true"></i><span class="sp-sep"></span><span class="sp-txt"><b>कस्टमर केयर</b><span class="en">${OFFICE.phoneText}</span></span><span class="chev-r" aria-hidden="true"></span></a>
        <a class="sp-row" href="${OFFICE.web}" target="_blank" rel="noopener"><i class="ico i-info" aria-hidden="true"></i><span class="sp-sep"></span><span class="sp-txt"><b>वेबसाइट</b><span class="en">${OFFICE.webText}</span></span><span class="chev-r" aria-hidden="true"></span></a>
        <div class="sp-row"><i class="ico i-pin" aria-hidden="true"></i><span class="sp-sep"></span><span class="sp-txt"><b class="en">Insurgics Health Solution Pvt. Ltd.</b><span class="en">${OFFICE.address}</span></span></div>
      </div>

      <button class="card certs-row lg-terms" data-go="screen-terms">
        <span class="cr-ic"><i class="ico i-document" aria-hidden="true"></i></span>
        <span class="cr-txt"><b>पूरा अनुबंध पढ़ें</b><small>नियम और शर्तें · सेवा प्रदाता अनुबंध</small></span>
        <span class="chev-r" aria-hidden="true"></span>
      </button>`;
  }

  /* ================= ऐप अनुमतियां ================= */
  const PERMS = [
    { key: 'geolocation', icon: 'i-pin', title: 'लोकेशन', en: 'Location', must: true, why: 'आस-पास की नौकरियां दिखाने, काम पर आपकी उपस्थिति और असाइनमेंट के सत्यापन के लिए। अनुबंध के अनुसार काम के दौरान लोकेशन ट्रैकिंग चालू रखना ज़रूरी है (धारा 2.6, 4.6)।' },
    { key: 'camera', icon: 'i-camera', title: 'कैमरा', en: 'Camera', why: 'KYC, दस्तावेज़ और प्रोफाइल फोटो के लिए, और MBM में सत्र से पहले व बाद की फोटो के लिए (धारा 2.2, 4.11)।' },
    { key: 'microphone', icon: 'i-mic', title: 'माइक्रोफ़ोन', en: 'Microphone', why: 'वीडियो KYC, क्लाइंट के साथ वीडियो इंटरव्यू और सहमति के वीडियो के लिए (धारा 2.2, 4.11)।' },
    { key: 'notifications', icon: 'i-bell', title: 'नोटिफिकेशन', en: 'Notifications', why: 'नई नौकरी, इंटरव्यू और भुगतान की सूचना समय पर पाने के लिए।' }
  ];
  const STATE = {
    granted: { tone: 'green', label: 'चालू है' },
    denied: { tone: 'red', label: 'बंद है' },
    prompt: { tone: 'grey', label: 'अभी नहीं दी' },
    unknown: { tone: 'grey', label: 'पता नहीं' }
  };
  const permState = {};
  const watched = new Set();

  async function readPerm(key) {
    try {
      const status = await navigator.permissions.query({ name: key });
      if (!watched.has(key)) {
        watched.add(key);
        status.addEventListener('change', refreshPerms); // changed in the browser's own settings
      }
      return status.state;
    } catch {
      if (key === 'notifications' && 'Notification' in window) return Notification.permission === 'default' ? 'prompt' : Notification.permission;
      return 'unknown';
    }
  }
  async function refreshPerms() {
    const states = await Promise.all(PERMS.map(p => readPerm(p.key)));
    PERMS.forEach((p, i) => (permState[p.key] = states[i]));
    paintPermSummary();
    if (isActive('screen-permissions')) renderPerms();
  }
  async function askPerm(key) {
    try {
      if (key === 'geolocation') {
        await new Promise((ok, fail) => navigator.geolocation.getCurrentPosition(ok, fail, { timeout: 15000, maximumAge: 60000 }));
      } else if (key === 'camera' || key === 'microphone') {
        const stream = await navigator.mediaDevices.getUserMedia(key === 'camera' ? { video: true } : { audio: true });
        stream.getTracks().forEach(track => track.stop());
      } else if (key === 'notifications') {
        await Notification.requestPermission();
      }
    } catch {
      // she said no, or the device has no such hardware: the state read below shows which
    }
    await refreshPerms();
    const p = PERMS.find(x => x.key === key);
    toast(permState[key] === 'granted' ? `${p.title} की अनुमति मिल गई` : `${p.title} की अनुमति नहीं मिली`);
  }

  function paintPermSummary() {
    const el = $('#permSummary');
    if (!el || !Object.keys(permState).length) return;
    const on = PERMS.filter(p => permState[p.key] === 'granted').length;
    const noLocation = permState.geolocation !== 'granted';
    el.textContent = noLocation ? 'लोकेशन की अनुमति चालू नहीं है' : `${PERMS.length} में से ${on} ${on === 1 ? 'अनुमति चालू है' : 'अनुमतियां चालू हैं'}`;
    el.classList.toggle('warn', noLocation);
  }

  function renderPerms() {
    const on = PERMS.filter(p => permState[p.key] === 'granted').length;
    $('#permBody').innerHTML = `
      <div class="lg-hero pm-hero">
        <span class="lg-hero-ic"><i class="ico i-locate" aria-hidden="true"></i></span>
        <div><h4>आपकी अनुमति, आपका नियंत्रण</h4><p>ये अनुमतियां ऐप की ज़रूरी सुविधाओं के लिए हैं। इनकी स्थिति यहाँ देखें और ज़रूरत हो तो चालू करें।</p></div>
      </div>
      <div class="pm-count">
        <span><b class="en">${on}/${PERMS.length}</b> अनुमतियां चालू हैं</span>
        <span class="pm-bar"><i style="width:${(on / PERMS.length) * 100}%"></i></span>
      </div>
      ${PERMS.map(p => {
        const state = permState[p.key] || 'unknown';
        const s = STATE[state];
        return `<section class="card pm-card ${state}">
          <div class="pm-top">
            <span class="pm-ic"><i class="ico ${p.icon}" aria-hidden="true"></i></span>
            <span class="pm-name"><b>${p.title} <span class="en">(${p.en})</span></b>${p.must ? '<em>ज़रूरी</em>' : ''}</span>
            <span class="st-pill ${s.tone}">${state === 'granted' ? '<i class="ico i-check" aria-hidden="true"></i>' : ''}${s.label}</span>
          </div>
          <p class="pm-why">${p.why}</p>
          ${state === 'granted' ? '' : state === 'denied'
            ? '<p class="pm-hint"><i class="ico i-info" aria-hidden="true"></i>यह अनुमति बंद है। फ़ोन या ब्राउज़र की सेटिंग्स में जाकर इसे चालू करें, फिर यहाँ लौटें।</p>'
            : `<button class="btn pm-ask" data-perm-ask="${p.key}"><i class="ico ${p.icon}" aria-hidden="true"></i>अनुमति दें</button>`}
        </section>`;
      }).join('')}
      <p class="rule-note blue"><i class="ico i-info" aria-hidden="true"></i>किसी अनुमति को बंद करना हो तो फ़ोन या ब्राउज़र की सेटिंग्स में जाएं। ज़रूरी अनुमति बंद होने पर उससे जुड़ी सुविधाएं ठीक से काम नहीं करेंगी।</p>
      <button class="card certs-row lg-terms" data-go="screen-privacy">
        <span class="cr-ic"><i class="ico i-shield-check" aria-hidden="true"></i></span>
        <span class="cr-txt"><b>आपकी जानकारी कैसे इस्तेमाल होती है</b><small>प्राइवेसी पॉलिसी</small></span>
        <span class="chev-r" aria-hidden="true"></span>
      </button>`;
  }
  $('#permBody').addEventListener('click', e => {
    const ask = e.target.closest('[data-perm-ask]');
    if (!ask || ask.disabled) return;
    ask.disabled = true;
    ask.lastChild.textContent = 'पूछा जा रहा है…';
    askPerm(ask.dataset.permAsk);
  });

  /* ================= अकाउंट डिलीट करें ================= */
  const DEL_KEY = 'mkc.accountDeletion';
  const NOTICE_DAYS = 30; // clause 11.1: at least 30 days' written notice
  const REASONS = [
    'मुझे दूसरी जगह काम मिल गया है',
    'अभी काम नहीं करना चाहती',
    'मेरे इलाके में नौकरियां कम हैं',
    'सैलरी या भुगतान से जुड़ी परेशानी',
    'ऐप इस्तेमाल करना मुश्किल लगता है',
    'कोई और कारण'
  ];
  const RADIO_SVG = '<svg width="12" height="12" viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 12.5l5 5 10-11" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const form = { reason: -1, note: '', agreed: false };
  let undoTimer = 0;

  const pending = () => store.get(DEL_KEY, null);
  const closesOn = from => new Date(new Date(from).getTime() + NOTICE_DAYS * DAY);
  const who = () => ({
    initial: $('#screen-menu .avatar > span')?.textContent.trim() || 'L',
    name: $('#screen-menu .p-name h4')?.textContent.trim() || '',
    phone: $('#screen-menu .p-name p')?.textContent.trim() || ''
  });

  function paintDeletePills() {
    const on = !!pending();
    $$('[data-delete-pill]').forEach(pill => pill.classList.toggle('hidden', !on));
  }

  function formHTML() {
    const me = who();
    return `
      <div class="dl-banner">
        <span class="dl-ic"><i class="ico i-delete" aria-hidden="true"></i></span>
        <div><h4>अकाउंट डिलीट करना चाहती हैं?</h4><p>आगे बढ़ने से पहले नीचे दी गई बातें ज़रूर पढ़ लें।</p></div>
      </div>
      <div class="card dl-who">
        <div class="avatar"><span>${esc(me.initial)}</span><i class="st-dot"></i></div>
        <span class="dl-who-txt"><b>${esc(me.name)}</b><small class="en">${esc(me.phone)}</small></span>
        <span class="st-pill green">सक्रिय</span>
      </div>

      <h5 class="sec-label">डिलीट करने पर क्या होगा</h5>
      <ul class="card sv-list dl-list">
        <li>${markHTML('dont')}<span>आपकी प्रोफाइल परिवारों को दिखना बंद हो जाएगी और नई नौकरियां व उनकी सूचनाएं नहीं मिलेंगी।</span></li>
        <li>${markHTML('dont')}<span>ऐप में आपके नौकरी आवेदन, कमाई का हिसाब, कोर्स की प्रगति और प्रमाणपत्र नहीं दिखेंगे।</span></li>
        <li>${markHTML('dont')}<span>चिकित्सा बीमा जैसे MomKidCare के लाभ बंद हो जाएंगे। <em class="lg-ref">परिशिष्ट A, 2.4</em></span></li>
        <li>${markHTML('dont')}<span>दोबारा जुड़ने के लिए फिर से पंजीकरण और ऑनबोर्डिंग करनी होगी। <em class="lg-ref">धारा 2.1, 2.2</em></span></li>
      </ul>

      <h5 class="sec-label">ध्यान दें</h5>
      <div class="card dl-notes">
        <div class="dl-note"><span class="pk-ic violet"><i class="ico i-calendar" aria-hidden="true"></i></span><span><b>30 दिन का नोटिस</b>अनुरोध भेजने के 30 दिन बाद आपका अकाउंट बंद होगा। तब तक आप अनुरोध वापस ले सकती हैं। <em class="lg-ref">धारा 11.1</em></span></div>
        <div class="dl-note"><span class="pk-ic amber"><i class="ico i-briefcase-fill" aria-hidden="true"></i></span><span><b>चल रहा काम बीच में न छोड़ें</b>बिना वैध कारण जॉब बीच में छोड़ने पर ₹1,000 से ₹4,000 तक का कल्याण शुल्क लग सकता है। <em class="lg-ref">परिशिष्ट A, 1.3</em></span></div>
        <div class="dl-note"><span class="pk-ic green"><i class="ico i-bank" aria-hidden="true"></i></span><span><b>बकाया भुगतान</b>बकाया भुगतान आपके सत्यापित बैंक खाते में ही भेजा जाएगा, इसलिए खाते की जानकारी सही रखें। <em class="lg-ref">धारा 6.1</em><button class="lg-inline" data-go="screen-bank">बैंक खाता देखें ›</button></span></div>
        <div class="dl-note"><span class="pk-ic rose"><i class="ico i-shield" aria-hidden="true"></i></span><span><b>गोपनीयता बनी रहेगी</b>परिवारों की जानकारी गोपनीय रखने का नियम अकाउंट बंद होने के बाद भी लागू रहेगा। <em class="lg-ref">धारा 8</em></span></div>
      </div>

      <h5 class="sec-label">डिलीट करने से पहले</h5>
      <div class="card ab-perks">
        <a class="ab-perk" href="${OFFICE.phone}">
          <span class="pk-ic blue"><i class="ico i-phone" aria-hidden="true"></i></span>
          <span class="pk-txt"><b>कुछ दिनों का ब्रेक चाहिए?</b><small>अकाउंट बंद करने से पहले हमारी टीम से बात करें</small></span>
          <span class="chev-r" aria-hidden="true"></span>
        </a>
        <button class="ab-perk" data-go="screen-settings">
          <span class="pk-ic violet"><i class="ico i-bell" aria-hidden="true"></i></span>
          <span class="pk-txt"><b>बहुत ज़्यादा सूचनाएं आती हैं?</b><small>सेटिंग्स में सिर्फ़ ज़रूरी सूचनाएं चालू रखें</small></span>
          <span class="chev-r" aria-hidden="true"></span>
        </button>
      </div>

      <h5 class="sec-label" id="dlReasonLabel">अकाउंट क्यों डिलीट करना चाहती हैं?</h5>
      <div class="card dl-reasons" role="radiogroup" aria-labelledby="dlReasonLabel">
        ${REASONS.map((r, i) => `<button class="dl-reason${i === form.reason ? ' on' : ''}" role="radio" aria-checked="${i === form.reason}" data-dl-reason="${i}"><span class="rad">${RADIO_SVG}</span>${r}</button>`).join('')}
        <textarea id="dlNote" maxlength="300" rows="3" placeholder="कुछ और बताना चाहें? (ज़रूरी नहीं)" aria-label="कुछ और बताना चाहें">${esc(form.note)}</textarea>
      </div>

      <label class="dl-agree"><input type="checkbox" id="dlAgree"${form.agreed ? ' checked' : ''}><span class="box">${RADIO_SVG}</span><span>मैंने ऊपर दी गई सभी बातें पढ़ ली हैं और 30 दिन बाद अपना अकाउंट बंद करवाना चाहती हूँ।</span></label>
      <button class="btn danger dl-send" id="dlSend"${form.reason < 0 || !form.agreed ? ' disabled' : ''}><i class="ico i-delete" aria-hidden="true"></i>डिलीट करने का अनुरोध भेजें</button>
      <p class="dl-why-off" id="dlWhyOff">${form.reason < 0 ? 'आगे बढ़ने के लिए कारण चुनें' : !form.agreed ? 'आगे बढ़ने के लिए ऊपर दिया गया बॉक्स चुनें' : ''}</p>
      <button class="dl-cancel" data-back="screen-menu">रद्द करें, वापस जाएं</button>`;
  }

  function pendingHTML(req) {
    const end = closesOn(req.requestedAt);
    const left = Math.max(0, Math.ceil((end.getTime() - Date.now()) / DAY));
    return `
      <div class="card dl-status">
        <span class="dl-st-ic"><i class="ico i-clock" aria-hidden="true"></i></span>
        <h4>अकाउंट डिलीट करने का अनुरोध मिल गया</h4>
        <p>आपका अकाउंट <b>${hiDate(end)}</b> को बंद हो जाएगा।</p>
        <div class="dl-days"><b class="en">${left}</b><span>दिन बाकी</span></div>
      </div>

      <h5 class="sec-label">आगे क्या होगा</h5>
      <ol class="card dl-steps">
        <li class="done"><b>अनुरोध भेजा</b><small>${hiDate(req.requestedAt)} · कारण: ${esc(REASONS[req.reason] || '')}</small></li>
        <li class="now"><b>हिसाब पूरा होगा</b><small>बकाया भुगतान आपके सत्यापित बैंक खाते में भेजा जाएगा (धारा 6.1)। चल रहा काम बीच में न छोड़ें (परिशिष्ट A, 1.3)।</small></li>
        <li><b>अकाउंट बंद होगा</b><small>${hiDate(end)} · प्रोफाइल परिवारों को दिखना बंद हो जाएगी</small></li>
      </ol>
      <p class="rule-note blue"><i class="ico i-info" aria-hidden="true"></i>मन बदल गया? ${hiDate(end)} से पहले अनुरोध वापस ले लें, आपका अकाउंट पहले की तरह चलता रहेगा।</p>
      <button class="btn blue dl-undo" id="dlUndo"><i class="ico i-replay" aria-hidden="true"></i><span>अनुरोध वापस लें</span></button>
      ${HELP}`;
  }

  function renderDelete() {
    clearTimeout(undoTimer);
    const req = pending();
    $('#deleteBody').innerHTML = req ? pendingHTML(req) : formHTML();
    paintDeletePills();
  }
  function paintSend() {
    const btn = $('#dlSend');
    if (!btn) return;
    btn.disabled = form.reason < 0 || !form.agreed;
    $('#dlWhyOff').textContent = form.reason < 0 ? 'आगे बढ़ने के लिए कारण चुनें' : !form.agreed ? 'आगे बढ़ने के लिए ऊपर दिया गया बॉक्स चुनें' : '';
  }

  $('#deleteBody').addEventListener('click', e => {
    const reason = e.target.closest('[data-dl-reason]');
    if (reason) {
      form.reason = Number(reason.dataset.dlReason);
      $$('[data-dl-reason]').forEach(b => {
        const on = b === reason;
        b.classList.toggle('on', on);
        b.setAttribute('aria-checked', on);
      });
      return paintSend();
    }
    if (e.target.closest('#dlSend')) {
      $('#deleteSheetMsg').innerHTML = `आपका अकाउंट <b>${hiDate(closesOn(Date.now()))}</b> को बंद हो जाएगा। तब तक आप ऐप इस्तेमाल कर सकती हैं और चाहें तो अनुरोध वापस ले सकती हैं।`;
      closeSheets();
      $('#sheetBackdrop').classList.add('show');
      $('#deleteSheet').classList.add('open');
      return;
    }
    const undo = e.target.closest('#dlUndo');
    if (undo) {
      // two taps, like removing a bank account: the first one asks
      if (!undo.classList.contains('armed')) {
        undo.classList.add('armed');
        undo.lastChild.textContent = 'पक्का? दोबारा टैप करें';
        clearTimeout(undoTimer);
        undoTimer = setTimeout(() => {
          undo.classList.remove('armed');
          undo.lastChild.textContent = 'अनुरोध वापस लें';
        }, 4000);
        return;
      }
      store.drop(DEL_KEY);
      Object.assign(form, { reason: -1, note: '', agreed: false });
      renderDelete();
      $('#screen-delete .page-scroll').scrollTop = 0;
      toast('अनुरोध वापस ले लिया गया, आपका अकाउंट चालू रहेगा');
    }
  });
  $('#deleteBody').addEventListener('input', e => {
    if (e.target.id === 'dlNote') form.note = e.target.value;
  });
  $('#deleteBody').addEventListener('change', e => {
    if (e.target.id !== 'dlAgree') return;
    form.agreed = e.target.checked;
    paintSend();
  });
  $('#btnDeleteYes').addEventListener('click', () => {
    if (form.reason < 0 || !form.agreed) return;
    store.set(DEL_KEY, { requestedAt: new Date().toISOString(), reason: form.reason, note: form.note.trim() });
    closeSheets();
    renderDelete();
    $('#screen-delete .page-scroll').scrollTop = 0;
    toast('अकाउंट डिलीट करने का अनुरोध भेज दिया गया');
  });

  /* ================= App info: version and update check ================= */
  // A newer build = any of the app's own files changed on the server since this page loaded.
  const APP_VERSION = '1.0.0';
  let loadedBuild = null;
  const appFiles = () => [
    'index.html',
    ...$$('link[rel="stylesheet"]').map(l => l.getAttribute('href')).filter(href => href.startsWith('css/')),
    ...$$('script[src]').map(s => s.getAttribute('src')).filter(src => src.startsWith('js/'))
  ];
  const hash = text => {
    let h = 0x811c9dc5; // FNV-1a
    for (let i = 0; i < text.length; i++) {
      h ^= text.charCodeAt(i);
      h = Math.imul(h, 0x01000193);
    }
    return (h >>> 0).toString(16).padStart(8, '0');
  };
  async function fingerprint() {
    try {
      const texts = await Promise.all(appFiles().map(async file => {
        const res = await fetch(file, { cache: 'no-store' });
        if (!res.ok) throw new Error(file);
        return res.text();
      }));
      return hash(texts.join('\u0000'));
    } catch {
      return null; // offline or the server is down
    }
  }
  function setUpdateStatus(kind, text) {
    const el = $('#updateStatus');
    el.className = `ai-status ${kind}`;
    const icon = { ok: 'i-tick-circle', new: 'i-download', error: 'i-warning', checking: 'i-clock-outline' }[kind] || 'i-clock-outline';
    el.innerHTML = `<i class="ico ${icon}" aria-hidden="true"></i><span>${text}</span>`;
  }
  $('#appVersion').textContent = APP_VERSION;
  window.addEventListener('load', async () => {
    await wait(600);
    loadedBuild = await fingerprint();
    $('#appBuild').textContent = loadedBuild ? loadedBuild.slice(0, 6) : '—';
  });
  $('#btnCheckUpdate').addEventListener('click', async () => {
    const btn = $('#btnCheckUpdate');
    if (btn.dataset.ready) return location.reload(); // "अभी अपडेट करें"
    if (btn.disabled) return;
    btn.disabled = true;
    btn.classList.add('busy');
    setUpdateStatus('checking', 'अपडेट की जांच हो रही है…');
    const [now] = await Promise.all([fingerprint(), wait(900)]);
    btn.disabled = false;
    btn.classList.remove('busy');
    if (!now) return setUpdateStatus('error', 'जांच नहीं हो पाई। इंटरनेट देखकर फिर से कोशिश करें।');
    if (!loadedBuild) loadedBuild = now;
    if (now === loadedBuild) return setUpdateStatus('ok', 'आपका ऐप अप-टू-डेट है · अभी जांचा गया');
    setUpdateStatus('new', 'नया अपडेट उपलब्ध है');
    btn.dataset.ready = '1';
    btn.lastChild.textContent = 'अभी अपडेट करें';
    btn.classList.add('ready');
  });

  /* ================= navigation ================= */
  const RENDER = {
    'screen-terms': renderTerms,
    'screen-privacy': renderPrivacy,
    'screen-permissions': () => {
      renderPerms();
      refreshPerms();
    },
    'screen-delete': renderDelete,
    'screen-settings': () => {
      refreshPerms();
      paintDeletePills();
    },
    'screen-menu': paintDeletePills
  };
  document.addEventListener('screenshow', e => RENDER[e.detail]?.());
  paintDeletePills();
  refreshPerms();
})();
