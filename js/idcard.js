/* ============ MomKidCare – डिजिटल आईडी कार्ड (the ID card screen's download) ============
   Draws the card shown on the screen onto a canvas (banner, logo, photo ring, name, role, details, vendor id) and
   saves it as a PNG, like the certificate (js/courses.js) and the payment receipt (js/earnings.js). The details are
   read from the card itself, so the download always matches what she sees; her number and email follow js/contact.js. */
(() => {
  const SCALE = 3; // the card is laid out in screen px, then drawn 3× for a sharp image
  const CW = 294; // card width on the 390px screen
  const PAD = 24; // soft background around the card
  const F = "'Noto Sans Devanagari', sans-serif";

  const loadImg = src => new Promise((ok, fail) => {
    const img = new Image();
    img.onload = () => ok(img);
    img.onerror = fail;
    img.src = src;
  });

  // words that fit in `max` px; a long email with no spaces is broken anywhere
  function wrap(g, text, max) {
    const lines = [];
    let line = '';
    const push = word => {
      if (g.measureText(word).width <= max) return word;
      let part = '';
      [...word].forEach(ch => {
        if (g.measureText(part + ch).width > max) {
          lines.push(part);
          part = '';
        }
        part += ch;
      });
      return part;
    };
    text.split(/\s+/).filter(Boolean).forEach(word => {
      const next = line ? `${line} ${word}` : word;
      if (g.measureText(next).width <= max) line = next;
      else {
        if (line) lines.push(line);
        line = push(word);
      }
    });
    if (line) lines.push(line);
    return lines.length ? lines : [''];
  }

  async function cardPng() {
    const card = $('#screen-idcard .id-card');
    const name = $('h3', card).textContent.trim();
    const role = $('.id-role', card).textContent.trim();
    const facts = $$('.id-facts dt', card)
      .filter(dt => !dt.classList.contains('hidden'))
      .map(dt => [dt.textContent.trim(), dt.nextElementSibling.textContent.trim()]);
    const vendor = $('.id-vendor', card).textContent.trim();
    const web = $('.id-web', card).textContent.trim();

    await Promise.all(['600 14px', '500 12px', '400 12px'].map(w => document.fonts.load(`${w} 'Noto Sans Devanagari'`, `${name} आईडी कार्ड`)));
    const [banner, logo] = await Promise.all([loadImg($('.id-bg', card).src), loadImg($('.id-logo', card).src)]);

    // lay out the details first: a long address or email takes more than one line
    const measure = document.createElement('canvas').getContext('2d');
    measure.font = `500 12.5px ${F}`;
    const rows = facts.map(([label, value]) => ({ label, lines: wrap(measure, value, CW - 20 - 114) }));
    const LINE = 18;
    const GAP = 12;
    const factsTop = 250;
    const factsH = rows.reduce((h, r) => h + r.lines.length * LINE, 0) + GAP * (rows.length - 1);
    const vendorTop = factsTop + factsH + 26;
    const CH = vendorTop + 44 + 18 + 12 + 20;
    const W = CW + PAD * 2;
    const H = CH + PAD * 2 + 30;

    const cv = document.createElement('canvas');
    cv.width = W * SCALE;
    cv.height = H * SCALE;
    const g = cv.getContext('2d');
    g.scale(SCALE, SCALE);
    const text = (str, font, color, x, y, align = 'left') => {
      g.font = font;
      g.fillStyle = color;
      g.textAlign = align;
      g.fillText(str, x, y);
    };
    const roundPath = (x, y, w, h, r) => {
      g.beginPath();
      if (g.roundRect) g.roundRect(x, y, w, h, r);
      else g.rect(x, y, w, h);
    };

    g.fillStyle = '#EEF2F8';
    g.fillRect(0, 0, W, H);
    g.save();
    g.shadowColor = 'rgba(0, 0, 0, .14)';
    g.shadowBlur = 20;
    g.shadowOffsetY = 6;
    roundPath(PAD, PAD, CW, CH, 14);
    g.fillStyle = '#fff';
    g.fill();
    g.restore();

    g.save();
    g.translate(PAD, PAD);
    roundPath(0, 0, CW, CH, 14);
    g.clip();
    // banner: the image covers 294×120, centred, like object-fit: cover
    g.fillStyle = '#2B2140';
    g.fillRect(0, 0, CW, 120);
    const ratio = CW / 120;
    const iw = banner.naturalWidth;
    const ih = banner.naturalHeight;
    const sw = iw / ih > ratio ? ih * ratio : iw;
    const sh = iw / ih > ratio ? ih : iw / ratio;
    g.drawImage(banner, (iw - sw) / 2, (ih - sh) / 2, sw, sh, 0, 0, CW, 120);
    const lw = 78;
    const lh = (lw * (logo.naturalHeight || 870)) / (logo.naturalWidth || 1970);
    g.drawImage(logo, (CW - lw) / 2, 12, lw, lh);

    // photo ring
    g.beginPath();
    g.arc(CW / 2, 119, 55, 0, Math.PI * 2);
    g.fillStyle = '#fff';
    g.fill();
    g.lineWidth = 2;
    g.strokeStyle = '#3D5FD0';
    g.stroke();

    text(name, `600 14.5px ${F}`, '#333', CW / 2, 199, 'center');
    text(role, `600 14px ${F}`, '#2F5CAB', CW / 2, 220, 'center');

    let y = factsTop;
    rows.forEach(({ label, lines }) => {
      text(label, `400 12.5px ${F}`, '#555', 20, y + 13);
      text(':', `400 12.5px ${F}`, '#555', 102, y + 13);
      lines.forEach((line, i) => text(line, `500 12.5px ${F}`, '#333', 114, y + 13 + i * LINE));
      y += lines.length * LINE + GAP;
    });

    g.fillStyle = '#E5E5E5';
    g.fillRect(26, vendorTop, CW - 52, 1);
    g.fillRect(26, vendorTop + 44, CW - 52, 1);
    text(vendor, `600 15px ${F}`, '#2C4A8C', CW / 2, vendorTop + 28, 'center');
    text(web, `600 9.5px ${F}`, '#2C4A8C', CW / 2, vendorTop + 44 + 18 + 10, 'center');
    g.restore();

    const made = new Date().toLocaleDateString('hi-IN', { day: 'numeric', month: 'long', year: 'numeric' });
    text(`MomKidCare ऐप से डाउनलोड किया गया · ${made}`, `500 9px ${F}`, '#8A93A3', W / 2, H - 16, 'center');
    return new Promise(resolve => cv.toBlob(resolve, 'image/png'));
  }

  const btn = $('#btnIdDownload');
  btn.addEventListener('click', async () => {
    if (btn.disabled) return;
    btn.disabled = true;
    toast('आईडी कार्ड तैयार हो रहा है...');
    try {
      const blob = await cardPng();
      const id = $('#screen-idcard .id-vendor').textContent.split(':').pop().trim().replace(/[^\w-]+/g, '-');
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `MomKidCare-ID-Card-${id}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 10000);
      toast('आईडी कार्ड डाउनलोड हो गया');
    } catch {
      toast('आईडी कार्ड डाउनलोड नहीं हो पाया');
    } finally {
      btn.disabled = false;
    }
  });
})();
