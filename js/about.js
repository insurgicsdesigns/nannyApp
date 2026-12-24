/* ============ MomKidCare – About MKC: who we are → each kind of work → safety & code of conduct ============
   Company facts come from momkidcare.com (about page, the Japa & Nanny page and its FAQs, news); the numbers
   are the ones the dashboard already shows. Open jobs for each kind of work come from the live feed (js/jobs.js). */
(() => {
  const ctx = { service: 'Nanny' }; // the kind of work the service screen shows
  const jobsApi = () => window.mkcJobs;
  const rupees = n => `₹${Number(n).toLocaleString('en-IN')}`;
  const isActive = id => $('#' + id).classList.contains('active');

  const OFFICE = {
    phone: 'tel:+911143060808',
    phoneText: '011 4306 0808',
    whatsapp: 'https://wa.me/911143060808',
    web: 'https://www.momkidcare.com',
    webText: 'www.momkidcare.com',
    address: '2nd Floor, Plot No. 2, Hargobind Enclave, Vikas Marg, Karkarduma, Delhi – 110092',
    map: 'https://www.google.com/maps/search/?api=1&query=Hargobind+Enclave+Vikas+Marg+Karkarduma+Delhi+110092'
  };
  window.MKC_OFFICE = OFFICE; // the privacy policy and the other legal screens (js/legal.js) list the same contacts

  // the four kinds of work and the baby's age for each, as on momkidcare.com; duties from its FAQs
  const SERVICES = [
    {
      key: 'Japa', hi: 'जापा', en: 'Japa', img: 'japa.png', tone: 'c1', age: '0–2 महीने का शिशु', title: 'माँ और नवजात की देखभाल',
      about: 'जापा डिलीवरी के बाद के शुरुआती दिनों में नवजात शिशु और माँ, दोनों की देखभाल करती है। बहुत से परिवार 24 घंटे की जापा रखते हैं, ताकि रात में भी मदद मिल सके।',
      duties: ['नवजात को नहलाना और मालिश करना', 'डायपर बदलना और दूध के बाद डकार दिलाना', 'शिशु के कपड़े और ज़रूरी सामान संभालना', 'डिलीवरी के बाद माँ के आराम और रोज़ के कामों में मदद', 'रात में शिशु की देखभाल (24 घंटे वाले काम में)'],
      note: 'शिशु को खिलाने, मालिश और नहलाने के तरीके परिवार और डॉक्टर की सलाह के अनुसार ही अपनाएं।'
    },
    {
      key: 'Nanny', hi: 'नैनी', en: 'Nanny', img: 'nanny.png', tone: 'c2', age: '3 महीने से 2 साल तक का बच्चा', title: 'बच्चे की रोज़ की देखभाल',
      about: 'नैनी बच्चे की हर दिन की देखभाल करती है: खाना, नहलाना, साफ़-सफ़ाई, सुलाना और उम्र के हिसाब से खेल। ज़्यादातर परिवार 10 या 12 घंटे की नैनी रखते हैं, कुछ 24 घंटे की।',
      duties: ['बच्चे को खाना खिलाना', 'डायपर बदलना और नहलाना', 'साफ़-सफ़ाई और हाइजीन का ध्यान रखना', 'बच्चे को सुलाने में मदद करना', 'उम्र के अनुसार खेल और बातचीत', 'बच्चे का सामान तैयार और व्यवस्थित रखना'],
      note: 'काम की ज़िम्मेदारियां जॉब शुरू करने से पहले परिवार के साथ साफ़-साफ़ तय करें।'
    },
    {
      key: 'Babysitter', hi: 'बेबीसिटर', en: 'Babysitter', img: 'babysitter.png', tone: 'c3', age: '2 साल से बड़े बच्चे', title: 'बच्चे की देखरेख और सुरक्षा',
      about: 'बेबीसिटर बड़े बच्चों की देखरेख करती है, जैसे माता-पिता के काम पर रहने के दौरान या स्कूल के बाद। काम कुछ घंटों से लेकर पूरे दिन तक का होता है।',
      duties: ['बच्चे की निगरानी और सुरक्षा', 'नाश्ता या खाना देना', 'कपड़े बदलना और साफ़-सफ़ाई', 'खेल और बच्चे की रोज़ की दिनचर्या', 'स्कूल के बाद माता-पिता के लौटने तक देखभाल'],
      note: 'होमवर्क कराना या ट्यूशन बेबीसिटिंग में शामिल नहीं होता। ज़रूरत हो तो परिवार से अलग से बात करें।'
    },
    {
      key: 'Baby Maid', hi: 'बेबी मेड', en: 'Baby Maid', img: 'babymaid.png', tone: 'c4', age: '3 साल से बड़े बच्चे', title: 'बच्चे से जुड़े कामों में मदद',
      about: 'बेबी मेड बच्चे से जुड़े रोज़ के कामों में मदद करती है, जैसे बच्चे के कपड़े, बोतल और बर्तन, खिलौने और बच्चे के आसपास की सफ़ाई।',
      duties: ['बच्चे के कपड़े धोना और संभालना', 'बोतल, बर्तन और खिलौनों की सफ़ाई', 'नहलाने और खिलाने में मदद', 'बच्चे का सामान व्यवस्थित रखना', 'बच्चे के आसपास साफ़-सफ़ाई रखना'],
      note: 'घर के बाकी काम भी शामिल हैं या नहीं, यह जॉब से पहले परिवार के साथ तय करें।'
    }
  ];
  const serviceByKey = key => SERVICES.find(s => s.key === key);

  // what MomKidCare gives a caregiver; each row opens the screen for it
  const PERKS = [
    { go: 'screen-courses', icon: 'i-play', tone: 'violet', title: 'ट्रेनिंग और प्रमाणपत्र', sub: 'वीडियो कोर्स, स्टेज टेस्ट और MomKidCare प्रमाणपत्र' },
    { go: 'screen-jobs', icon: 'i-briefcase-fill', tone: 'blue', title: 'वेरिफाइड परिवारों की नौकरियां', sub: 'हर नौकरी की पूरी जानकारी और सैलरी पहले से' },
    { go: 'screen-earnings', icon: 'i-wallet', tone: 'green', title: 'समय पर भुगतान', sub: 'पहले महीने की सैलरी MomKidCare से सीधे बैंक खाते में' },
    { go: 'screen-insurance', icon: 'i-health-card', tone: 'rose', title: 'चिकित्सा बीमा', sub: 'अचानक आए मेडिकल खर्चों से सुरक्षा' },
    { go: 'screen-idcard', icon: 'i-idcard-outline', tone: 'amber', title: 'पहचान और सम्मान', sub: 'MomKidCare का आईडी कार्ड, आपके काम की पहचान' },
    { go: 'screen-refer', icon: 'gift', tone: 'sky', title: 'रेफरल बोनस', sub: 'सहेली को जोड़ें, ₹1000 तक बोनस पाएं' }
  ];

  const HOW = [
    ['प्रोफाइल बनाएं', 'ऐप पर अपनी जानकारी, अनुभव और पसंद का काम भरें।'],
    ['4 स्टेप जांच', 'दस्तावेज़, इंटरव्यू और बैकग्राउंड वेरिफिकेशन के बाद ही आपकी प्रोफाइल परिवारों को दिखती है।'],
    ['ट्रेनिंग और प्रमाणपत्र', 'कोर्स पूरे करें, इससे अच्छी नौकरी मिलने की संभावना बढ़ती है।'],
    ['नौकरी और कमाई', 'पसंद की नौकरी पर आवेदन करें, परिवार से मिलें और काम शुरू करें।']
  ];

  const BADGES = [
    { title: 'Startup India', sub: 'भारत सरकार की स्टार्टअप इंडिया पहल में रजिस्टर्ड', when: 'नवंबर 2019' },
    { title: 'Domestic Workers Sector Skill Council', sub: 'NSDC के तहत घरेलू कामगारों की ट्रेनिंग और सर्टिफिकेशन के लिए रजिस्टर्ड', when: 'फ़रवरी 2022' }
  ];

  // the code of conduct: do = ✓, dont = ✕
  const CONDUCT = [
    {
      icon: 'i-heart', tone: 'rose', title: 'बच्चे की सुरक्षा',
      items: [
        ['dont', 'बच्चे को नहलाते समय, बिस्तर या सोफ़े पर और पानी के पास एक पल के लिए भी अकेला न छोड़ें।'],
        ['dont', 'बच्चे को कभी ज़ोर से न हिलाएं और न ही मारें।'],
        ['do', 'शिशु को पीठ के बल सुलाएं; पालने में तकिया, भारी कंबल या खिलौने न रखें।'],
        ['do', 'बच्चे को छूने, खाना बनाने और खिलाने से पहले हाथ धोएं।'],
        ['do', 'दवा, तेल या कोई नई चीज़ सिर्फ़ माता-पिता या डॉक्टर के कहने पर ही दें।'],
        ['do', 'छोटी चीज़ें, दवाइयां और सफ़ाई के केमिकल बच्चे की पहुँच से दूर रखें।']
      ]
    },
    {
      icon: 'i-users', tone: 'blue', title: 'परिवार के साथ व्यवहार',
      items: [
        ['do', 'समय पर पहुँचें; छुट्टी चाहिए तो परिवार और MomKidCare को पहले से बताएं।'],
        ['do', 'घर के नियमों, खान-पान और परिवार की पसंद का सम्मान करें।'],
        ['dont', 'परिवार की निजी बातें, फोटो या वीडियो किसी से शेयर न करें।'],
        ['dont', 'बच्चे की फोटो या वीडियो सोशल मीडिया पर न डालें।'],
        ['dont', 'परिवार का कोई सामान या पैसा बिना पूछे न लें; हर लेन-देन का हिसाब रखें।']
      ]
    },
    {
      icon: 'i-shield-check', tone: 'green', title: 'आपकी अपनी सुरक्षा',
      items: [
        ['do', 'काम पर अपना MomKidCare आईडी कार्ड हमेशा साथ रखें।'],
        ['do', 'काम, समय, हफ्ते की छुट्टी और सैलरी जॉब शुरू होने से पहले साफ़-साफ़ तय करें।'],
        ['do', 'किसी भी दुर्व्यवहार, ज़बरदस्ती या असुरक्षित माहौल की जानकारी तुरंत MomKidCare टीम को दें।'],
        ['do', 'जॉब पसंद न आए या कोई परेशानी हो, तो हमारी टीम से चैट या कॉल पर बात करें।']
      ]
    },
    {
      icon: 'i-warning', tone: 'red', title: 'आपात स्थिति में', calls: true,
      items: [
        ['do', 'बच्चे को चोट लगे या तबीयत बिगड़े, तो तुरंत माता-पिता को फोन करें।'],
        ['do', 'गंभीर हालत में 112 पर कॉल करें, यह पुलिस, एम्बुलेंस और फायर के लिए एक ही नंबर है।'],
        ['do', 'पहले ही दिन परिवार के इमरजेंसी नंबर और पास के अस्पताल की जानकारी ले लें।'],
        ['do', 'घटना के बाद MomKidCare टीम को भी पूरी जानकारी दें।']
      ]
    }
  ];

  const courseOf = key => (window.MKC_COURSES || []).find(c => c.cat === key);
  const photoUrl = course => course.photo.split('/').map(encodeURIComponent).join('/');
  const openJobs = key => (jobsApi()?.list() || []).filter(job => job.service === key);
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

  /* ---------- screen: about MomKidCare ---------- */
  function renderHome() {
    $('#aboutHome').innerHTML = `
      <div class="pop-banner ab-hero">
        <div class="pb-txt">
          <img class="ab-logo" src="assets/mkc-logo.svg" alt="MomKidCare">
          <h4>स्वस्थ मातृत्व में आपका साथी</h4>
          <p>माँ और बच्चे की देखभाल का भरोसेमंद प्लेटफ़ॉर्म।</p>
          <span class="ab-pill">महिलाओं के लिए, महिलाओं द्वारा</span>
        </div>
        <img class="pb-img right" src="assets/about-hero.png" alt="">
      </div>
      <div class="ab-stats">
        <div><b class="en">5000+</b><small>जॉब्स दी गईं</small></div>
        <div><b class="en">10000+</b><small>परिवारों की सेवा (NCR)</small></div>
        <div><b class="en">100%</b><small>वेरिफाइड जॉब्स</small></div>
      </div>

      <h5 class="sec-label">हम कौन हैं</h5>
      <div class="card ab-card">
        <p>MomKidCare गर्भावस्था से लेकर बच्चे के बड़े होने तक, माँ और बच्चे की देखभाल में मदद करने वाला प्लेटफ़ॉर्म है। दिल्ली NCR में हम प्रशिक्षित और वेरिफाइड नैनी, जापा, बेबीसिटर और बेबी मेड को उन परिवारों से जोड़ते हैं जिन्हें भरोसेमंद देखभाल चाहिए।</p>
        <div class="ab-vm">
          <div><span class="vm-ic"><i class="ico i-star" aria-hidden="true"></i></span><span><b>हमारा विज़न</b><small>एक ऐसा भरोसेमंद माहौल, जहाँ हर महिला अपनी और अपने बच्चे की सेहत के बारे में पूरी जानकारी के साथ, खुद और बिना किसी दबाव के फ़ैसले ले सके।</small></span></div>
          <div><span class="vm-ic"><i class="ico i-heart" aria-hidden="true"></i></span><span><b>हमारा मिशन</b><small>वेरिफाइड और अनुभवी एक्सपर्ट्स को एक जगह लाकर हर महिला को सुरक्षित और आसान मदद देना।</small></span></div>
        </div>
      </div>

      <h5 class="sec-label">हमारी सेवाएं</h5>
      <div class="ab-services">${SERVICES.map(s => {
        const n = openJobs(s.key).length;
        return `<button class="ab-svc ${s.tone}" data-about-service="${s.key}">
          ${n ? `<span class="sv-count">${n} ${n === 1 ? 'नौकरी' : 'नौकरियां'}</span>` : ''}
          <img src="assets/categories/${s.img}" alt="">
          <b>${s.hi} <span class="en">(${s.en})</span></b>
          <small>${s.age}</small>
          <span class="sv-more">पूरी जानकारी <span class="chev-r" aria-hidden="true"></span></span>
        </button>`;
      }).join('')}</div>
      <p class="ab-line">मेड, कुक और बुज़ुर्ग देखभाल की नौकरियां भी ऐप पर आती हैं।</p>

      <div class="pop-banner ab-why">
        <img class="pb-img left" src="assets/about-caregiver.png" alt="">
        <div class="pb-txt"><h4>MomKidCare के साथ काम क्यों करें?</h4><p>हुनर, पहचान, सही सैलरी और सुरक्षित माहौल, सब एक जगह।</p></div>
      </div>
      <div class="card ab-perks">${PERKS.map(p => `<button class="ab-perk" data-go="${p.go}">
          <span class="pk-ic ${p.tone}">${p.icon === 'gift' ? '<img src="assets/gift-blue.svg" alt="">' : `<i class="ico ${p.icon}" aria-hidden="true"></i>`}</span>
          <span class="pk-txt"><b>${p.title}</b><small>${p.sub}</small></span>
          <span class="chev-r" aria-hidden="true"></span>
        </button>`).join('')}</div>

      <div class="card how-card ab-how">
        <h4>MomKidCare कैसे काम करता है?</h4>
        <ol>${HOW.map(([title, sub]) => `<li><b>${title}</b><span>${sub}</span></li>`).join('')}</ol>
      </div>
      <p class="rule-note blue"><i class="ico i-info" aria-hidden="true"></i>MomKidCare एक एग्रीगेटर प्लेटफ़ॉर्म है, प्लेसमेंट एजेंसी नहीं। हम आपकी प्रोफाइल परिवारों तक पहुँचाते हैं; जॉब मिलने पर काम का रिश्ता सीधे आपके और परिवार के बीच होता है।</p>

      <h5 class="sec-label">पहचान और उपलब्धियां</h5>
      <div class="ab-badges">${BADGES.map(b => `<div class="card ab-badge">
          <span class="bd-ic"><i class="ico i-award" aria-hidden="true"></i></span>
          <span class="bd-txt"><b class="en">${b.title}</b><small>${b.sub}</small><em>${b.when}</em></span>
        </div>`).join('')}</div>

      <button class="card certs-row ab-safety" data-go="screen-conduct">
        <span class="cr-ic"><i class="ico i-shield-check" aria-hidden="true"></i></span>
        <span class="cr-txt"><b>सुरक्षा और आचार संहिता</b><small>हर जॉब में इन नियमों का पालन करें</small></span>
        <span class="chev-r" aria-hidden="true"></span>
      </button>

      <h5 class="sec-label">नीतियां और शर्तें</h5>
      <div class="card ab-perks">
        <button class="ab-perk" data-go="screen-terms">
          <span class="pk-ic blue"><i class="ico i-document" aria-hidden="true"></i></span>
          <span class="pk-txt"><b>नियम और शर्तें</b><small>सेवा प्रदाता अनुबंध की सभी धाराएं</small></span>
          <span class="chev-r" aria-hidden="true"></span>
        </button>
        <button class="ab-perk" data-go="screen-privacy">
          <span class="pk-ic green"><i class="ico i-shield-check" aria-hidden="true"></i></span>
          <span class="pk-txt"><b>प्राइवेसी पॉलिसी</b><small>आपकी जानकारी कैसे इस्तेमाल और सुरक्षित होती है</small></span>
          <span class="chev-r" aria-hidden="true"></span>
        </button>
      </div>

      <h5 class="sec-label">संपर्क करें</h5>
      <div class="card support-card ab-contact">
        <a class="sp-row" href="${OFFICE.phone}"><i class="ico i-phone" aria-hidden="true"></i><span class="sp-sep"></span><span class="sp-txt"><b>कस्टमर केयर</b><span class="en">${OFFICE.phoneText}</span></span><span class="chev-r" aria-hidden="true"></span></a>
        <a class="sp-row" href="${OFFICE.whatsapp}" target="_blank" rel="noopener"><i class="ico i-chat" aria-hidden="true"></i><span class="sp-sep"></span><span class="sp-txt"><b>व्हाट्सऐप</b><span class="en">+91 11 4306 0808</span></span><span class="chev-r" aria-hidden="true"></span></a>
        <a class="sp-row" href="${OFFICE.web}" target="_blank" rel="noopener"><i class="ico i-info" aria-hidden="true"></i><span class="sp-sep"></span><span class="sp-txt"><b>वेबसाइट</b><span class="en">${OFFICE.webText}</span></span><span class="chev-r" aria-hidden="true"></span></a>
        <a class="sp-row" href="${OFFICE.map}" target="_blank" rel="noopener"><i class="ico i-pin" aria-hidden="true"></i><span class="sp-sep"></span><span class="sp-txt"><b>ऑफ़िस</b><span class="en">${OFFICE.address}</span></span><span class="chev-r" aria-hidden="true"></span></a>
      </div>

      <div class="ab-foot">
        <img src="assets/mkc-logo.svg" alt="MomKidCare">
        <p>MomKidCare नैनी ऐप</p>
        <small class="en">© ${new Date().getFullYear()} Insurgics Health Solution Pvt. Ltd.</small>
      </div>`;
  }

  /* ---------- screen: one kind of work ---------- */
  function renderService() {
    const s = serviceByKey(ctx.service) || SERVICES[1];
    ctx.service = s.key;
    const course = courseOf(s.key);
    const theme = course ? course.theme : { bg: '#EEF4FD', soft: '#D6E6FA', accent: '#1B7FF6' };
    const api = jobsApi();
    const jobs = openJobs(s.key);
    const froms = jobs.map(j => j.salaryFrom).filter(Boolean);
    const tos = jobs.map(j => j.salaryTo || j.salaryFrom).filter(Boolean);
    const low = froms.length ? Math.min(...froms) : 0;
    const high = tos.length ? Math.max(...tos) : 0;
    const cities = [...new Set(jobs.map(j => api?.cityOf(j)).filter(Boolean))];
    const shifts = [...new Set(jobs.map(j => api?.hoursOf(j.shift)).filter(Boolean))];

    $('#serviceBody').innerHTML = `
      <div class="ap-top sv-top" style="--bg:${theme.bg};--soft:${theme.soft};--accent:${theme.accent}">
        <div class="ap-top-txt">
          <span class="cat-chip"><img src="assets/categories/${s.img}" alt="">${s.hi}<span class="en">(${s.en})</span></span>
          <h3>${s.title}</h3>
          <p><i class="ico i-heart" aria-hidden="true"></i>${s.age}</p>
        </div>
        ${course ? `<img class="ap-photo" src="${photoUrl(course)}" alt="">` : ''}
      </div>

      <div class="card sv-live">
        <div class="sv-live-top"><i class="live-dot" aria-hidden="true"></i><b>${jobs.length ? `अभी ${jobs.length} ${jobs.length === 1 ? 'नौकरी खुली है' : 'नौकरियां खुली हैं'}` : 'अभी कोई नौकरी खुली नहीं है'}</b></div>
        ${jobs.length ? `<dl class="sv-facts">
            ${low ? `<div><dt>महीने की सैलरी</dt><dd class="en">${low === high ? rupees(low) : `${rupees(low)} – ${rupees(high)}`}</dd></div>` : ''}
            ${cities.length ? `<div><dt>शहर</dt><dd>${cities.slice(0, 3).join(', ')}${cities.length > 3 ? ` और ${cities.length - 3}` : ''}</dd></div>` : ''}
          </dl>` : '<p class="sv-empty">आवेदन कर दें, इस काम की नई नौकरी आते ही हमारी टीम आपसे संपर्क करेगी।</p>'}
        ${jobs.length ? `<button class="btn crs-cta" data-jobs-for="${s.key}"><i class="ico i-search" aria-hidden="true"></i>${s.hi} की नौकरियां देखें</button>` : ''}
        <button class="btn ${jobs.length ? 'crs-ghost' : 'crs-cta'}" data-about-apply="${s.key}"><i class="ico i-documents" aria-hidden="true"></i>${s.hi} के काम के लिए आवेदन करें</button>
      </div>

      <h5 class="sec-label">यह काम क्या है?</h5>
      <p class="sv-about">${s.about}</p>

      <h5 class="sec-label">काम में क्या शामिल है</h5>
      <ul class="card sv-list">${s.duties.map(d => `<li>${markHTML('do')}<span>${d}</span></li>`).join('')}</ul>
      <p class="rule-note"><i class="ico i-info" aria-hidden="true"></i>${s.note}</p>

      <h5 class="sec-label">काम के घंटे</h5>
      <div class="sv-hours">
        <div><b class="en">10</b><span>घंटे</span><small>पार्ट-टाइम, रोज़ घर लौटकर</small></div>
        <div><b class="en">24</b><span>घंटे</span><small>फुल-टाइम, परिवार के घर पर रहकर</small></div>
      </div>
      ${shifts.length ? `<p class="sv-shifts"><i class="ico i-clock" aria-hidden="true"></i>अभी खुली नौकरियों में: ${shifts.join(' · ')}</p>` : ''}

      <div class="card ti-rules sv-ask">
        <h5>जॉब से पहले परिवार के साथ ये बातें तय करें</h5>
        <ul>
          <li><i class="ico i-documents" aria-hidden="true"></i><span>काम की पूरी ज़िम्मेदारियां</span></li>
          <li><i class="ico i-clock" aria-hidden="true"></i><span>काम का समय, आराम और हफ्ते की छुट्टी</span></li>
          <li><i class="ico i-heart" aria-hidden="true"></i><span>बच्चे की दिनचर्या: खाना, नहाना और सोना</span></li>
          <li><i class="ico i-warning" aria-hidden="true"></i><span>बच्चे की एलर्जी, दवाइयां और इमरजेंसी नंबर</span></li>
          <li><i class="ico i-food" aria-hidden="true"></i><span>खाने और रहने की व्यवस्था (24 घंटे वाले काम में)</span></li>
        </ul>
      </div>

      ${course ? `<h5 class="sec-label">इस काम की ट्रेनिंग</h5>
      <button class="card certs-row sv-course" data-course="${course.id}">
        <span class="cr-ic"><i class="ico i-play" aria-hidden="true"></i></span>
        <span class="cr-txt"><b>${course.title}</b><small>${course.stages.length} स्टेज · वीडियो, टेस्ट और प्रमाणपत्र</small></span>
        <span class="chev-r" aria-hidden="true"></span>
      </button>` : ''}

      <h5 class="sec-label">दूसरी सेवाएं</h5>
      <div class="crs-chips">${SERVICES.filter(x => x !== s).map(x => `<button class="chip" data-about-service="${x.key}"><img src="assets/categories/${x.img}" alt="">${x.hi}</button>`).join('')}</div>`;
  }

  /* ---------- screen: safety & code of conduct ---------- */
  function renderConduct() {
    $('#conductBody').innerHTML = `
      <div class="cn-banner">
        <span class="cn-shield"><i class="ico i-shield-check" aria-hidden="true"></i></span>
        <div><h4>बच्चे की सुरक्षा सबसे पहले</h4><p>ये नियम आपको, बच्चे को और परिवार को सुरक्षित रखते हैं। हर जॉब में इनका पालन करें।</p></div>
      </div>
      <p class="cn-legend">${markHTML('do')}ऐसा करें <span class="cn-gap"></span>${markHTML('dont')}ऐसा न करें</p>
      ${CONDUCT.map(sec => `<section class="card cn-sec">
          <h4><span class="cn-ic ${sec.tone}"><i class="ico ${sec.icon}" aria-hidden="true"></i></span>${sec.title}</h4>
          <ul>${sec.items.map(([kind, text]) => `<li>${markHTML(kind)}<span>${text}</span></li>`).join('')}</ul>
          ${sec.calls ? `<div class="cn-calls">
              <a class="cn-call sos" href="tel:112"><i class="ico i-phone" aria-hidden="true"></i>112 पर कॉल करें</a>
              <a class="cn-call" href="${OFFICE.phone}"><i class="ico i-call" aria-hidden="true"></i>MomKidCare को कॉल करें</a>
            </div>` : ''}
        </section>`).join('')}

      <button class="card certs-row cn-course" data-course="babysit">
        <span class="cr-ic"><i class="ico i-play" aria-hidden="true"></i></span>
        <span class="cr-txt"><b>आपात स्थिति में क्या करें, यह सीखें</b><small>बेबीसिटिंग कोर्स · सुरक्षा और आपात स्थिति</small></span>
        <span class="chev-r" aria-hidden="true"></span>
      </button>

      ${HELP}`;
  }

  /* ---------- navigation ---------- */
  const RENDER = { 'screen-about': renderHome, 'screen-service': renderService, 'screen-conduct': renderConduct };
  document.addEventListener('screenshow', e => RENDER[e.detail]?.());
  // open jobs per kind of work follow the live feed
  document.addEventListener('jobschange', () => {
    if (isActive('screen-about')) renderHome();
    if (isActive('screen-service')) renderService();
  });

  $('#phone').addEventListener('click', e => {
    const svc = e.target.closest('[data-about-service]');
    if (svc) {
      ctx.service = svc.dataset.aboutService;
      if (!isActive('screen-service')) return openScreen('screen-service');
      renderService();
      $('#screen-service .page-scroll').scrollTop = 0;
      return;
    }
    // the dashboard's apply sheet for this kind of work (js/app.js); it lands in "मेरे नौकरी आवेदन"
    const apply = e.target.closest('[data-about-apply]');
    if (apply) {
      const s = serviceByKey(apply.dataset.aboutApply);
      if (s) openApplySheet(SHEET_CONFIG.cat(s.hi, `(${s.en})`));
    }
  });
})();
