/* ============ MomKidCare – "आपके लिए जरूरी कार्य" (Action for you): the dashboard's task cards ============
   The KYC card from the XD comes first. After it, a card shows only while its task is still open: adding a bank
   account (js/screens.js), finishing a training course (js/courses.js) and an interview coming up
   (js/applications.js). The row moves on to the next card every 3 seconds and comes round to the first again; it
   waits while she touches it or moves through it with the keyboard, while another screen is open and while the app
   is in the background. Loaded last: it reads the other modules when it draws the cards. */
(() => {
  const EVERY = 3000;
  const track = $('#actionTrack');
  const dotsEl = $('#actionDots');
  const kyc = $('[data-card="kyc"]', track);
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* ---------- the cards ---------- */
  const goButton = (attr, label) => `<button class="kyc-go" ${attr}>${label} <span class="chev" aria-hidden="true"></span></button>`;
  const slideHTML = ({ id, title, text, button, photo }) => `<div class="ac-slide" data-card="${id}">
      <div class="kyc-card ac-${id}">
        <div class="kyc-txt">
          <h5>${title}</h5>
          <p>${text}</p>
          ${button}
        </div>
        <img class="ac-photo" src="${photo}" alt="">
      </div>
    </div>`;

  // in this order after the KYC card; each one shows while open() says its task is still to do
  const CARDS = [
    {
      id: 'bank',
      open: () => !window.mkcBank?.main(),
      html: () => slideHTML({
        id: 'bank',
        title: 'बैंक खाता जोड़ें',
        text: 'सैलरी और रेफरल बोनस<br>सीधे आपके खाते में पाएं',
        button: goButton('data-go="screen-bank"', 'खाता जोड़ें'),
        photo: 'assets/action-bank.png'
      })
    },
    {
      id: 'training',
      open: () => window.mkcTrainingStatus?.() !== 'done',
      html: () => {
        const started = window.mkcTrainingStatus?.() === 'now';
        return slideHTML({
          id: 'training',
          title: 'अपनी ट्रेनिंग पूरी करें',
          text: started ? 'जहाँ छोड़ा था, वहीं से आगे<br>बढ़ें और प्रमाणपत्र पाएं' : 'वीडियो देखें, टेस्ट पास करें<br>और प्रमाणपत्र पाएं',
          button: goButton('data-go="screen-courses"', started ? 'आगे बढ़ें' : 'कोर्स देखें'),
          photo: 'assets/action-training.png'
        });
      }
    },
    {
      id: 'interview',
      open: () => !!window.mkcApps?.nextInterview(),
      html: () => {
        const iv = window.mkcApps.nextInterview();
        const day = ['आज', 'कल', 'परसों'].includes(iv.day) ? iv.day : `${iv.day} को`;
        return slideHTML({
          id: 'interview',
          title: `${esc(day)} आपका इंटरव्यू है`,
          text: `${esc(iv.service)} · ${esc(iv.time)}<br>${iv.video ? 'वीडियो कॉल पर' : esc(iv.place)}`,
          button: goButton(`data-app="${esc(iv.id)}"`, 'जानकारी देखें'),
          photo: 'assets/action-interview.png'
        });
      }
    }
  ];

  /* ---------- the row ---------- */
  let count = 1; // cards in the row; the copy of the first card at the end isn't counted
  let current = 0; // the card on screen
  let drawn = null; // the extra cards' markup, so the row is only redrawn when it changes
  let timer = 0;
  let byHer = false; // the last move was hers (swipe, wheel, dot): once the row stops she gets 3 fresh seconds
  const held = new Set(); // 'touch' / 'focus': she is using the row

  const slides = () => [...track.children];
  const width = () => track.clientWidth || 1;
  const at = () => Math.round(track.scrollLeft / width()); // the copy of the first card counts as `count`
  const move = (i, smooth) => track.scrollTo({ left: i * width(), behavior: smooth && !reduceMotion.matches ? 'smooth' : 'auto' });

  function render() {
    const html = CARDS.filter(card => card.open()).map(card => card.html()).join('');
    if (html === drawn) return;
    const showing = slides()[current]?.dataset.card;
    drawn = html;
    slides().forEach(slide => slide !== kyc && slide.remove());
    kyc.insertAdjacentHTML('afterend', html);
    count = slides().length;
    // A copy of the first card after the last one: the row moves on from the last card onto it and then jumps
    // back to the real first card, which looks the same, so it always turns the same way.
    if (count > 1) {
      const copy = kyc.cloneNode(true);
      copy.dataset.card = 'kyc-copy';
      copy.setAttribute('aria-hidden', 'true');
      copy.inert = true;
      track.append(copy);
    }
    slides().slice(0, count).forEach((slide, i) => {
      slide.setAttribute('role', 'group');
      slide.setAttribute('aria-roledescription', 'slide');
      slide.setAttribute('aria-label', `${i + 1} / ${count}`);
    });
    const kept = slides().slice(0, count).findIndex(slide => slide.dataset.card === showing);
    current = kept >= 0 ? kept : Math.min(current, count - 1);
    move(current, false);
    dotsEl.classList.toggle('hidden', count < 2);
    dotsEl.innerHTML = slides().slice(0, count).map((slide, i) =>
      `<button type="button" data-ac-dot="${i}" aria-label="कार्ड ${i + 1}: ${esc($('h5', slide).textContent)}"></button>`).join('');
    paintDots();
  }

  function paintDots() {
    [...dotsEl.children].forEach((dot, i) => {
      dot.classList.toggle('on', i === current);
      dot.setAttribute('aria-current', i === current ? 'true' : 'false');
    });
  }

  /* ---------- turning by itself ---------- */
  const canTurn = () => count > 1 && !held.size && !document.hidden && $('#screen-dashboard').classList.contains('active');
  function schedule() {
    clearTimeout(timer);
    if (canTurn()) timer = setTimeout(turn, EVERY);
  }
  function turn() {
    if (!canTurn()) return;
    byHer = false;
    let i = at();
    if (i >= count) {
      move(0, false);
      i = 0;
    }
    move(i + 1, true);
    schedule(); // the next turn comes 3 seconds after this one starts
  }

  // The row came to rest. On the copy of the first card it jumps to the real one (they look the same).
  // Hidden (another screen open), the row has no width: it keeps the card it was on.
  let settleTimer = 0;
  function settled() {
    clearTimeout(settleTimer);
    if (!track.clientWidth) return;
    if (count > 1 && at() >= count) move(0, false);
    current = at() % count;
    paintDots();
    if (byHer) {
      byHer = false;
      schedule();
    }
  }
  track.addEventListener('scroll', () => {
    if (!track.clientWidth) return;
    const i = at() % count;
    if (i !== current) {
      current = i;
      paintDots();
    }
    clearTimeout(settleTimer);
    settleTimer = setTimeout(settled, 140); // browsers without the scrollend event
  }, { passive: true });
  track.addEventListener('scrollend', settled);

  /* ---------- waiting for her ---------- */
  const hold = why => {
    held.add(why);
    clearTimeout(timer);
  };
  const release = why => {
    if (held.delete(why)) schedule();
  };
  track.addEventListener('pointerdown', () => {
    byHer = true;
    hold('touch');
  });
  ['pointerup', 'pointercancel'].forEach(type => window.addEventListener(type, () => release('touch')));
  // a sideways swipe on a trackpad or mouse wheel
  track.addEventListener('wheel', e => {
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
    byHer = true;
    schedule();
  }, { passive: true });
  // moving through the cards with the keyboard (a tap or click doesn't stop it)
  track.addEventListener('focusin', e => {
    if (e.target.matches(':focus-visible')) hold('focus');
  });
  track.addEventListener('focusout', e => {
    if (!track.contains(e.relatedTarget)) release('focus');
  });

  dotsEl.addEventListener('click', e => {
    const dot = e.target.closest('[data-ac-dot]');
    if (!dot) return;
    byHer = true;
    move(Number(dot.dataset.acDot), true);
    schedule();
  });

  document.addEventListener('visibilitychange', () => (document.hidden ? clearTimeout(timer) : schedule()));
  document.addEventListener('screenshow', e => {
    if (e.detail !== 'screen-dashboard') return clearTimeout(timer);
    // a task may have been done on another screen (bank account saved, certificate earned)
    render();
    if (!track.contains(document.activeElement)) held.delete('focus');
    move(current, false); // the row was hidden, which loses its place
    schedule();
  });
  // an interview was set up, moved or withdrawn
  document.addEventListener('appschange', render);

  render();
})();
