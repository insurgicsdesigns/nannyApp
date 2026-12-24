/* ============ MomKidCare – KYC जानकारी (version 1: information only) ============
   The dashboard's "अपनी KYC अपडेट करें" card opens this. Version 1 explains what KYC is, where her documents stand,
   how verification works and what each document is for; in-app upload and video KYC come in version 2, so until then
   the team takes the documents. Document states are read from the profile's document list, so both screens always
   agree. Each rule names its clause in the Service Provider Agreement (js/terms-data.js). */
(() => {
  const OFFICE = window.MKC_OFFICE || { phone: 'tel:+911143060808', phoneText: '011 4306 0808', address: '2nd Floor, Plot No. 2, Hargobind Enclave, Vikas Marg, Karkarduma, Delhi – 110092', map: 'https://www.google.com/maps/search/?api=1&query=Hargobind+Enclave+Vikas+Marg+Karkarduma+Delhi+110092' };
  const ref = text => `<em class="lg-ref">${text}</em>`;
  const icon = name => `<i class="ico ${name}" aria-hidden="true"></i>`;
  const mark = `<span class="mk do">${icon('i-check')}</span>`;

  // `name` must match the document's title in the profile's document list
  const DOCS = [
    {
      key: 'aadhaar', name: 'आधार कार्ड', en: 'Aadhaar Card', icon: 'i-idcard', tone: 'blue', required: true,
      why: 'आपकी पहचान और पते की पुष्टि के लिए। यह KYC का सबसे ज़रूरी दस्तावेज़ है।', whyRef: 'धारा 2.2',
      accepted: ['आधार कार्ड, आगे और पीछे दोनों तरफ़ की साफ़ फोटो', 'ई-आधार (UIDAI से डाउनलोड किया हुआ)'],
      how: 'आधार OTP या वीडियो KYC से आपकी पहचान की पुष्टि होती है।', howRef: 'धारा 2.2, 4.4',
      tip: 'आधार से जुड़ा मोबाइल नंबर अपने पास रखें, क्योंकि OTP उसी नंबर पर आता है।'
    },
    {
      key: 'pan', name: 'पैन कार्ड', en: 'PAN Card', icon: 'i-card', tone: 'violet', required: true,
      why: 'पहचान की पुष्टि और भुगतान से जुड़े टैक्स नियमों (जैसे TDS) के पालन के लिए।', whyRef: 'धारा 2.2, 6',
      accepted: ['पैन कार्ड, जिसमें फोटो, नाम और पैन नंबर साफ़ दिखें', 'ई-पैन'],
      how: 'हमारी टीम पैन की जानकारी को आपके बाकी दस्तावेज़ों से मिलाकर जांचती है।',
      tip: 'पैन, आधार और बैंक खाते में आपका नाम एक जैसा होना चाहिए।'
    },
    {
      key: 'police', name: 'पुलिस वेरिफिकेशन', en: 'Police Verification', icon: 'i-shield', tone: 'green', required: false,
      why: 'यह बैकग्राउंड जांच का हिस्सा है और ज़रूरत पड़ने पर माँगा जाता है। इससे परिवारों का भरोसा और बढ़ता है।', whyRef: 'धारा 2.2',
      accepted: ['आपके इलाके के पुलिस थाने से मिला सत्यापन प्रमाणपत्र', 'राज्य पुलिस की वेबसाइट या ऐप से बना सत्यापन प्रमाणपत्र'],
      how: 'बैकग्राउंड जांच में आपकी जानकारी की पुष्टि होती है, जिसमें अपराध संबंधी जांच भी शामिल है।', howRef: 'धारा 2.2',
      tip: 'अभी यह ज़रूरी नहीं (Optional) है। बनवाने में मदद चाहिए तो हमारी टीम से बात करें।'
    },
    {
      key: 'medical', name: 'मेडिकल सर्टिफिकेट', en: 'Medical Certificate', icon: 'i-health-card', tone: 'rose', required: true,
      why: 'माँ और नवजात की देखभाल के लिए आपका स्वस्थ होना ज़रूरी है। यह परिवारों को भरोसा देता है कि आप काम के लिए फ़िट हैं।',
      accepted: ['किसी रजिस्टर्ड डॉक्टर से बना हाल का फ़िटनेस सर्टिफिकेट', 'जिस पर डॉक्टर का नाम, रजिस्ट्रेशन नंबर और मुहर साफ़ दिखे'],
      how: 'हमारी टीम सर्टिफिकेट और डॉक्टर की जानकारी की जांच करती है।',
      tip: 'सर्टिफिकेट हाल ही में बना होना चाहिए, पुराना सर्टिफिकेट मान्य नहीं होगा।'
    }
  ];

  const STATE = {
    ok: { tone: 'green', label: 'वेरिफाइड', line: date => `वेरिफाइड${date ? ` • <span class="en">${date}</span>` : ''}` },
    sent: { tone: 'amber', label: 'जांच जारी', line: () => 'जमा हो गया, हमारी टीम जांच कर रही है' },
    todo: { tone: 'grey', label: 'बाकी है', line: () => 'अभी जमा नहीं हुआ' }
  };

  function stateOf(doc) {
    const row = $$('#screen-profile .doc-row').find(r => $('.dr-txt b', r)?.textContent.trim() === doc.name);
    if (!row) return { s: 'todo' };
    const date = $('.dr-status em', row)?.textContent.replace('•', '').trim();
    if (row.classList.contains('ok')) return { s: 'ok', date };
    if (row.classList.contains('sent')) return { s: 'sent' };
    return { s: 'todo' };
  }
  const pill = s => `<span class="st-pill ${STATE[s].tone}">${s === 'ok' ? icon('i-check') : ''}${STATE[s].label}</span>`;

  const HELP = `<div class="help-pop">
      <h5>क्या आपको मदद चाहिए?</h5>
      <div class="hp-card">
        <p>हमारे जॉब सलाहकार आपकी मदद करने के लिए तैयार हैं।</p>
        <div class="help-btns">
          <button class="btn yellow xs" data-soon>${icon('i-chat')}चैट करें</button>
          <a class="btn dark xs" href="${OFFICE.phone}">${icon('i-phone')}कॉल करें</a>
        </div>
        <img class="hp-img" src="SP%20App/Images/woman-wearing-headset-with-smile-her-face.png" alt="सपोर्ट">
      </div>
    </div>`;

  const WHY = [
    ['ऑनबोर्डिंग के लिए पहचान और पते की पुष्टि ज़रूरी है।', 'धारा 2.2'],
    ['आपका आवेदन सत्यापन के नतीजों के आधार पर ही स्वीकार होता है।', 'धारा 2.3'],
    ['ऑनबोर्डिंग पूरी होने पर आपकी प्रोफाइल परिवारों को दिखने लगती है।', 'धारा 2.5'],
    ['मेडिकल बीमा जैसे लाभ ऑनबोर्ड हुई सेवा प्रदाताओं के लिए हैं।', 'परिशिष्ट A, 2.1']
  ];
  const STEPS = [
    ['दस्तावेज़ जमा करें', 'ऑनलाइन या MomKidCare टीम के ज़रिए।', 'धारा 2.1'],
    ['पहचान की पुष्टि', 'आधार OTP या वीडियो KYC से।', 'धारा 2.2, 4.4'],
    ['बैकग्राउंड जांच', 'अपराध संबंधी जांच और ज़रूरत पड़ने पर पुलिस सत्यापन।', 'धारा 2.2'],
    ['KYC पूरी', 'दस्तावेज़ों पर "वेरिफाइड" का निशान लग जाता है और प्रोफाइल परिवारों को दिखने लगती है।', 'धारा 2.5']
  ];
  const TIPS = [
    'फोटो साफ़ हो, चारों कोने दिखें और कोई हिस्सा कटा न हो।',
    'सभी दस्तावेज़ों में आपका नाम एक जैसा हो।',
    'असली (original) दस्तावेज़ संभालकर रखें, जांच के समय दिखाने पड़ सकते हैं।',
    `अपना OTP या दस्तावेज़ किसी अनजान व्यक्ति को न भेजें। MomKidCare का नंबर <b class="en">${OFFICE.phoneText}</b> है।`
  ];
  const FAQ = [
    ['क्या KYC के लिए कोई पैसा देना होगा?', `नहीं। MomKidCare पर ऑनबोर्डिंग और क्लाइंट पाना पूरी तरह निःशुल्क है, कोई प्लेसमेंट शुल्क नहीं लिया जाता। ${ref('परिशिष्ट A, 1.1')}`],
    ['क्या मेरे दस्तावेज़ परिवारों को दिखेंगे?', `नहीं। परिवारों को आपकी प्रोफाइल में नाम, फोटो, योग्यता और शहर जैसी जानकारी दिखती है, आपके दस्तावेज़ नहीं। दस्तावेज़ सिर्फ़ सत्यापन और कानूनी पालन के लिए इस्तेमाल होते हैं। ${ref('धारा 7')}`],
    ['क्या पुलिस वेरिफिकेशन ज़रूरी है?', `अभी यह ज़रूरी नहीं (Optional) है। अनुबंध के अनुसार ज़रूरत पड़ने पर इसे माँगा जा सकता है। ${ref('धारा 2.2')}`],
    ['अगर कोई दस्तावेज़ सही न हो तो?', `हमारी टीम आपसे संपर्क करके बताएगी कि क्या ठीक करना है। सत्यापन पूरा न होने पर आवेदन रुक सकता है। ${ref('धारा 2.3')}`],
    ['KYC में मदद कहाँ मिलेगी?', `हमें <a href="${OFFICE.phone}" class="en">${OFFICE.phoneText}</a> पर कॉल करें या हमारे ऑफिस आएं: <span class="en">${OFFICE.address}</span>`]
  ];

  function render() {
    const states = DOCS.map(stateOf);
    const required = DOCS.filter(d => d.required);
    const verified = required.filter(d => states[DOCS.indexOf(d)].s === 'ok').length;
    const pending = required.filter(d => states[DOCS.indexOf(d)].s !== 'ok').map(d => d.name);
    const complete = !pending.length;

    $('#kycBody').innerHTML = `
      <div class="lg-hero ky-hero">
        <span class="lg-hero-ic">${icon('i-shield-check')}</span>
        <div>
          <h4>KYC क्या है?</h4>
          <p>KYC (Know Your Customer) यानी आपकी पहचान की पुष्टि। इससे परिवारों को भरोसा होता है कि उनके बच्चे की देखभाल एक सत्यापित और भरोसेमंद व्यक्ति कर रही है।</p>
        </div>
      </div>

      <section class="card ky-status">
        <div class="ky-st-top">
          <span class="ky-st-txt"><b>आपकी KYC स्थिति</b><small>${complete ? 'सभी ज़रूरी दस्तावेज़ वेरिफाइड हैं' : `बाकी: ${pending.join(', ')}`}</small></span>
          <span class="st-pill ${complete ? 'green' : 'amber'}">${complete ? `${icon('i-check')}पूरी है` : 'अधूरी है'}</span>
        </div>
        <div class="pm-count ky-count">
          <span><b class="en">${verified}/${required.length}</b> ज़रूरी दस्तावेज़ वेरिफाइड</span>
          <span class="pm-bar"><i style="width:${(verified / required.length) * 100}%"></i></span>
        </div>
        <div class="ky-docs">${DOCS.map((d, i) => `
          <button class="ky-doc" data-kyc-doc="${d.key}">
            <span class="pk-ic ${d.tone}">${icon(d.icon)}</span>
            <span class="ky-doc-txt"><b>${d.name}${d.required ? '' : ' <em class="en">(Optional)</em>'}</b><small>${STATE[states[i].s].line(states[i].date)}</small></span>
            ${pill(states[i].s)}
            <span class="chev-r" aria-hidden="true"></span>
          </button>`).join('')}
        </div>
        <p class="ky-hint">${icon('i-info')}किसी दस्तावेज़ पर टैप करके उसकी पूरी जानकारी देखें</p>
      </section>

      <p class="rule-note blue ky-soon">${icon('i-info')}<span>ऐप में पूरी KYC (वीडियो KYC सहित) की सुविधा जल्द आ रही है। तब तक दस्तावेज़ जमा करने या KYC में मदद के लिए हमारी टीम से संपर्क करें।</span></p>

      <section class="card cn-sec lg-sec">
        <h4><span class="cn-ic green">${icon('i-heart')}</span>KYC क्यों ज़रूरी है</h4>
        <ul>${WHY.map(([text, r]) => `<li>${mark}<span>${text} ${ref(r)}</span></li>`).join('')}</ul>
      </section>

      <section class="card cn-sec lg-sec">
        <h4><span class="cn-ic blue">${icon('i-documents')}</span>KYC कैसे होती है</h4>
        <ol class="ky-steps">${STEPS.map(([title, text, r], i) => `<li>
          <span class="ky-no en">${i + 1}</span>
          <span class="ky-step-txt"><b>${title}</b><small>${text} ${ref(r)}</small></span>
        </li>`).join('')}</ol>
      </section>

      <section class="card cn-sec lg-sec">
        <h4><span class="cn-ic amber">${icon('i-warning')}</span>ध्यान रखें</h4>
        <ul class="lg-dots">${TIPS.map(t => `<li><span>${t}</span></li>`).join('')}</ul>
      </section>

      <button class="card certs-row lg-terms" data-go="screen-privacy">
        <span class="cr-ic">${icon('i-lock')}</span>
        <span class="cr-txt"><b>आपके दस्तावेज़ सुरक्षित हैं</b><small>IT Act 2000 के अनुसार रखे जाते हैं · प्राइवेसी पॉलिसी</small></span>
        <span class="chev-r" aria-hidden="true"></span>
      </button>
      <button class="card certs-row lg-terms ky-profile" data-go="screen-profile">
        <span class="cr-ic">${icon('i-user-outline')}</span>
        <span class="cr-txt"><b>ऑनबोर्डिंग स्टेटस देखें</b><small>प्रोफाइल में सभी स्टेप्स और दस्तावेज़</small></span>
        <span class="chev-r" aria-hidden="true"></span>
      </button>

      <section class="faq plain">
        <h4>अक्सर पूछे जाने वाले प्रश्न</h4>
        ${FAQ.map(([q, a]) => `<div class="faq-item">
          <button class="faq-q">${q}${icon('i-chevron-down fc')}</button>
          <div class="faq-a">${a}</div>
        </div>`).join('')}
      </section>

      ${HELP}`;
  }

  function openDoc(key) {
    const doc = DOCS.find(d => d.key === key);
    if (!doc) return;
    const st = stateOf(doc);
    $('#kycDocBody').innerHTML = `
      <div class="ky-sh-top">
        <span class="pk-ic ${doc.tone}">${icon(doc.icon)}</span>
        <span class="ky-sh-name"><h3 id="kycDocTitle">${doc.name}</h3><small class="en">${doc.en}${doc.required ? '' : ' · Optional'}</small></span>
        ${pill(st.s)}
      </div>
      <p class="ky-sh-state ${st.s}">${STATE[st.s].line(st.date)}</p>
      <h6 class="ky-sh-h">यह क्यों ज़रूरी है</h6>
      <p class="ky-sh-p">${doc.why}${doc.whyRef ? ` ${ref(doc.whyRef)}` : ''}</p>
      <h6 class="ky-sh-h">क्या मान्य है</h6>
      <ul class="ky-sh-list">${doc.accepted.map(a => `<li>${mark}<span>${a}</span></li>`).join('')}</ul>
      <h6 class="ky-sh-h">जांच कैसे होती है</h6>
      <p class="ky-sh-p">${doc.how}${doc.howRef ? ` ${ref(doc.howRef)}` : ''}</p>
      <p class="rule-note ky-tip">${icon('i-bolt')}<span>${doc.tip}</span></p>`;
    closeSheets();
    $('#sheetBackdrop').classList.add('show');
    $('#kycDocSheet').classList.add('open');
  }

  $('#kycBody').addEventListener('click', e => {
    const row = e.target.closest('[data-kyc-doc]');
    if (row) openDoc(row.dataset.kycDoc);
  });
  // required documents not yet verified (the notifications screen, js/notifications.js)
  window.mkcKyc = { pending: () => DOCS.filter(d => d.required && stateOf(d).s !== 'ok').map(d => d.name) };

  document.addEventListener('screenshow', e => e.detail === 'screen-kyc' && render());
  render();
})();
