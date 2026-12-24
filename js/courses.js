/* ============ MomKidCare – courses: stages → videos → stage test → certificate ============
   Content: js/courses-data.js (lessons, tests) and js/course-media.js (lesson lengths).
   Rules: a video counts once 90% of it has actually been played; a stage's test opens when all of its videos
   are watched; 60% passes; 3 failed tries lock the test for 24 hours; passing every stage test issues the
   course certificate. Progress lives in localStorage (mkc.courses). */
(() => {
  const COURSES = window.MKC_COURSES || [];
  const MEDIA = window.MKC_MEDIA || {};
  const KEY = 'mkc.courses';
  const PASS = 60;
  const MAX_TRIES = 3;
  const COOLDOWN = 24 * 60 * 60 * 1000;
  const WATCHED = 0.9;
  const LEARNER = { hi: 'लक्ष्मी', en: 'Laxmi' };
  const CERT_CODE = { newborn: 'NB', japa: 'JP', babysit: 'BS', babymaid: 'BM' };
  const ctx = { course: null, video: null, stage: null, cert: null }; // what the course screens are showing

  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pct = share => Math.round(share * 100);
  const fmt = sec => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;
  const dateOf = ts => new Date(ts).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  const when = ts => new Date(ts).toLocaleString('hi-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const countdown = until => {
    const s = Math.max(0, Math.ceil((until - Date.now()) / 1000));
    return [s / 3600, (s % 3600) / 60, s % 60].map(n => String(Math.floor(n)).padStart(2, '0')).join(':');
  };
  const shuffle = list => {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };

  /* ---------- saved progress ---------- */
  const st = (() => {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY));
      if (saved && typeof saved === 'object') return { videos: {}, tests: {}, certs: {}, last: null, ...saved };
    } catch {
      // nothing saved yet
    }
    return { videos: {}, tests: {}, certs: {}, last: null };
  })();
  const save = () => {
    try {
      localStorage.setItem(KEY, JSON.stringify(st));
    } catch {
      // storage off (private mode): progress lasts for this visit only
    }
  };

  /* ---------- lookups ---------- */
  const courseById = id => COURSES.find(c => c.id === id);
  const videosOf = course => course.stages.flatMap(s => s.videos);
  const locate = videoId => {
    for (const course of COURSES) {
      for (const [si, stage] of course.stages.entries()) {
        const vi = stage.videos.findIndex(v => v.id === videoId);
        if (vi >= 0) return { course, stage, si, vi, video: stage.videos[vi] };
      }
    }
    return null;
  };
  const locateStage = stageId => {
    for (const course of COURSES) {
      const si = course.stages.findIndex(s => s.id === stageId);
      if (si >= 0) return { course, stage: course.stages[si], si };
    }
    return null;
  };
  const durOf = id => (MEDIA[id] && MEDIA[id].dur) || 40;
  const minutesOf = course => Math.max(1, Math.round(videosOf(course).reduce((n, v) => n + durOf(v.id), 0) / 60));

  /* ---------- progress rules ---------- */
  const isWatched = id => !!(st.videos[id] && st.videos[id].done);
  const watchedShare = id => {
    const v = st.videos[id];
    if (!v) return 0;
    if (v.done) return 1;
    const w = v.w || '';
    return w.length ? (w.match(/1/g) || []).length / w.length : 0;
  };
  const testOf = stageId => {
    const t = (st.tests[stageId] ||= { tries: [], fails: 0, lockedUntil: 0, passed: false, best: 0 });
    // the 24-hour wait is over: three fresh tries
    if (t.lockedUntil && Date.now() >= t.lockedUntil) {
      t.lockedUntil = 0;
      t.fails = 0;
      save();
    }
    return t;
  };
  const stageOpen = (course, si) => si === 0 || testOf(course.stages[si - 1].id).passed;
  const stageVideosDone = stage => stage.videos.every(v => isWatched(v.id));
  const stageShare = stage => (stage.videos.filter(v => isWatched(v.id)).length + (testOf(stage.id).passed ? 1 : 0)) / (stage.videos.length + 1);
  const courseCounts = course => {
    const videos = videosOf(course);
    const seen = videos.filter(v => isWatched(v.id)).length;
    const passed = course.stages.filter(s => testOf(s.id).passed).length;
    return { videos: videos.length, seen, tests: course.stages.length, passed, share: (seen + passed) / (videos.length + course.stages.length) };
  };
  const started = course => videosOf(course).some(v => st.videos[v.id]);
  const testState = stage => {
    const t = testOf(stage.id);
    if (t.passed) return 'passed';
    if (t.lockedUntil) return 'cooldown';
    if (!stageVideosDone(stage)) return 'locked';
    return t.fails ? 'retry' : 'ready';
  };
  // What the learner should do next in a course.
  const nextStep = course => {
    for (const [si, stage] of course.stages.entries()) {
      if (!stageOpen(course, si)) break;
      for (const v of stage.videos) if (!isWatched(v.id)) return { type: 'video', id: v.id, title: v.title, si };
      if (!testOf(stage.id).passed) return { type: 'test', id: stage.id, title: stage.title, si };
    }
    return st.certs[course.id] ? { type: 'cert', id: course.id } : null;
  };

  // Profile → onboarding step "स्किल टेस्ट व ट्रेनिंग"
  window.mkcTrainingStatus = () =>
    Object.keys(st.certs).length ? 'done' : COURSES.some(started) ? 'now' : 'pending';

  /* ---------- shared bits of markup ---------- */
  const bar = (share, cls = '') => `<span class="crs-bar ${cls}"><i style="width:${pct(share)}%"></i></span>`;
  const catChip = course => `<span class="cat-chip" style="--accent:${course.theme.accent}"><img src="assets/categories/${course.icon}.png" alt="">${esc(course.catHi)}</span>`;
  const themeVars = course => `--bg:${course.theme.bg};--soft:${course.theme.soft};--accent:${course.theme.accent}`;
  const photoUrl = course => course.photo.split('/').map(encodeURIComponent).join('/');

  const videoRow = (course, stage, si, v, vi) => {
    const open = stageOpen(course, si);
    const done = isWatched(v.id);
    const share = watchedShare(v.id);
    const note = !open ? 'स्टेज बंद है' : done ? 'देख लिया' : share > 0 ? `${pct(share)}% देखा` : 'अभी शुरू नहीं';
    const playing = ctx.video === v.id && $('#screen-lesson').classList.contains('active');
    return `<button class="vid-row${done ? ' done' : ''}${open ? '' : ' locked'}${playing ? ' playing' : ''}" data-lesson="${v.id}">
      <span class="vr-thumb">
        <img src="assets/courses/posters/${v.id}.jpg" alt="" loading="lazy">
        <span class="vr-dur en">${fmt(durOf(v.id))}</span>
        <span class="vr-prog"><i style="width:${pct(share)}%"></i></span>
        <span class="vr-play"><i class="ico ${open ? 'i-play-solid' : 'i-lock'}" aria-hidden="true"></i></span>
      </span>
      <span class="vr-txt"><small>वीडियो ${vi + 1}${playing ? ' · अभी चल रहा है' : ''}</small><b>${esc(v.title)}</b><em class="${done ? 'ok' : ''}">${done ? '<i class="ico i-check" aria-hidden="true"></i>' : ''}${note}</em></span>
    </button>`;
  };

  const testRow = stage => {
    const t = testOf(stage.id);
    const state = testState(stage);
    const left = MAX_TRIES - t.fails;
    const side = {
      passed: `<span class="tr-chip ok"><i class="ico i-check" aria-hidden="true"></i>पास · ${t.best}%</span>`,
      cooldown: `<span class="tr-chip wait"><i class="ico i-clock" aria-hidden="true"></i><span data-until="${t.lockedUntil}">${countdown(t.lockedUntil)}</span></span>`,
      locked: '<span class="tr-chip off"><i class="ico i-lock" aria-hidden="true"></i>वीडियो पूरे करें</span>',
      retry: `<span class="tr-btn warn">फिर से दें <span class="chev" aria-hidden="true"></span></span>`,
      ready: '<span class="tr-btn">टेस्ट दें <span class="chev" aria-hidden="true"></span></span>'
    }[state];
    const sub = {
      passed: 'आपने यह टेस्ट पास कर लिया है',
      cooldown: '3 प्रयास पूरे · 24 घंटे बाद फिर से',
      locked: `${stage.test.length} प्रश्न · पास होने के लिए ${PASS}%`,
      retry: `${left} प्रयास बाकी · पास होने के लिए ${PASS}%`,
      ready: `${stage.test.length} प्रश्न · पास होने के लिए ${PASS}%`
    }[state];
    return `<button class="test-row ${state}" data-test="${stage.id}">
      <span class="tr-ic"><i class="ico i-quiz" aria-hidden="true"></i></span>
      <span class="tr-txt"><b>स्टेज टेस्ट</b><small>${sub}</small></span>
      ${side}
    </button>`;
  };

  /* ---------- screen: course list ---------- */
  let filter = 'all';
  const CATS = [['all', 'सभी'], ...COURSES.map(c => [c.cat, c.catHi])];

  function renderHome() {
    const certs = Object.keys(st.certs).length;
    const doneCount = COURSES.filter(c => st.certs[c.id]).length;
    const resume = (() => {
      const lastCourse = st.last && courseById(st.last.course);
      const order = lastCourse ? [lastCourse, ...COURSES.filter(c => c !== lastCourse)] : COURSES;
      for (const course of order) {
        if (!started(course) || st.certs[course.id]) continue;
        const step = nextStep(course);
        if (step) return { course, step };
      }
      return null;
    })();
    const list = filter === 'all' ? COURSES : COURSES.filter(c => c.cat === filter);

    $('#coursesHome').innerHTML = `
      <div class="pop-banner crs-hero">
        <div class="pb-txt">
          <h4>सीखें, टेस्ट दें, प्रमाणपत्र पाएं</h4>
          <p>हर कोर्स स्टेज में बँटा है। वीडियो देखें, हर स्टेज का छोटा टेस्ट पास करें और कोर्स का प्रमाणपत्र पाएं।</p>
          <div class="ch-stats">
            <span><b>${COURSES.length}</b>कोर्स</span><span><b>${doneCount}</b>पूरे हुए</span><span><b>${certs}</b>प्रमाणपत्र</span>
          </div>
        </div>
        <img class="pb-img right" src="SP%20App/Images/indian-women-saree-with-notebook-hand.png" alt="">
      </div>

      <div class="how-strip">
        <div><span class="hs-ic"><i class="ico i-play" aria-hidden="true"></i></span><b>वीडियो देखें</b><small>हर स्टेज के वीडियो</small></div>
        <i class="hs-arrow chev-r" aria-hidden="true"></i>
        <div><span class="hs-ic"><i class="ico i-quiz" aria-hidden="true"></i></span><b>टेस्ट दें</b><small>${PASS}% पर पास</small></div>
        <i class="hs-arrow chev-r" aria-hidden="true"></i>
        <div><span class="hs-ic"><i class="ico i-award" aria-hidden="true"></i></span><b>प्रमाणपत्र</b><small>कोर्स पूरा होने पर</small></div>
      </div>
      <p class="rule-note"><i class="ico i-info" aria-hidden="true"></i>हर टेस्ट के ${MAX_TRIES} प्रयास मिलते हैं। तीनों बार ${PASS}% से कम आने पर टेस्ट 24 घंटे बाद फिर से दे सकती हैं।</p>

      ${resume ? `
      <h5 class="sec-label">जारी रखें</h5>
      <button class="card resume-card" ${resume.step.type === 'video' ? `data-lesson="${resume.step.id}"` : `data-test="${resume.step.id}"`}>
        <span class="rc-thumb" style="${themeVars(resume.course)}">
          ${resume.step.type === 'video'
            ? `<img src="assets/courses/posters/${resume.step.id}.jpg" alt=""><span class="vr-play"><i class="ico i-play-solid" aria-hidden="true"></i></span>`
            : '<span class="rc-quiz"><i class="ico i-quiz" aria-hidden="true"></i></span>'}
        </span>
        <span class="rc-body">
          <small>${esc(resume.course.title)}</small>
          <b>${resume.step.type === 'video' ? esc(resume.step.title) : `स्टेज ${resume.step.si + 1} का टेस्ट`}</b>
          <em>स्टेज ${resume.step.si + 1} · ${resume.step.type === 'video' ? 'अगला वीडियो' : 'टेस्ट देने के लिए तैयार'}</em>
          ${bar(courseCounts(resume.course).share)}
        </span>
      </button>` : ''}

      <h5 class="sec-label">सभी कोर्स</h5>
      <div class="crs-chips">${CATS.map(([key, label]) => {
        const c = COURSES.find(x => x.cat === key);
        return `<button class="chip${key === filter ? ' on' : ''}" data-crs-filter="${esc(key)}">${c ? `<img src="assets/categories/${c.icon}.png" alt="">` : ''}${esc(label)}</button>`;
      }).join('')}</div>
      <div class="crs-list">${list.map(courseCard).join('')}</div>

      <button class="card certs-row" data-go="screen-certificates">
        <span class="cr-ic"><i class="ico i-award" aria-hidden="true"></i></span>
        <span class="cr-txt"><b>मेरे प्रमाणपत्र</b><small>${certs ? `${certs} प्रमाणपत्र मिले हैं` : 'कोर्स पूरा करके प्रमाणपत्र पाएं'}</small></span>
        <span class="chev-r" aria-hidden="true"></span>
      </button>`;
  }

  function courseCard(course) {
    const n = courseCounts(course);
    const cert = st.certs[course.id];
    const status = cert
      ? '<span class="cc-badge ok"><i class="ico i-award" aria-hidden="true"></i>प्रमाणपत्र मिला</span>'
      : started(course) ? `<span class="cc-badge">${pct(n.share)}% पूरा</span>` : '<span class="cc-badge new">नया</span>';
    return `<button class="card course-card" data-course="${course.id}" style="${themeVars(course)}">
      <span class="cc-cover"><img src="${photoUrl(course)}" alt=""></span>
      <span class="cc-body">
        ${catChip(course)}
        <b>${esc(course.title)}</b>
        <small>${course.stages.length} स्टेज · ${n.videos} वीडियो · ${minutesOf(course)} मिनट</small>
        <span class="cc-prog">${bar(n.share)}${status}</span>
      </span>
    </button>`;
  }

  /* ---------- screen: course detail ---------- */
  function renderCourse() {
    const course = courseById(ctx.course) || COURSES[0];
    ctx.course = course.id;
    const n = courseCounts(course);
    const step = nextStep(course);
    const cert = st.certs[course.id];
    const cta = cert
      ? `<button class="btn crs-cta" data-cert="${course.id}"><i class="ico i-award" aria-hidden="true"></i>प्रमाणपत्र देखें</button>`
      : step && step.type === 'video'
        ? `<button class="btn crs-cta" data-lesson="${step.id}"><i class="ico i-play-solid" aria-hidden="true"></i>${started(course) ? 'जारी रखें' : 'कोर्स शुरू करें'}</button>`
        : step && step.type === 'test'
          ? `<button class="btn crs-cta" data-test="${step.id}"><i class="ico i-quiz" aria-hidden="true"></i>स्टेज ${step.si + 1} का टेस्ट दें</button>`
          : '';

    $('#courseDetail').innerHTML = `
      <div class="cd-hero" style="${themeVars(course)}">
        <div class="cd-txt">${catChip(course)}<h3>${esc(course.title)}</h3><p class="en">${esc(course.en)}</p></div>
        <img class="cd-photo" src="${photoUrl(course)}" alt="">
      </div>
      <p class="cd-desc">${esc(course.desc)}</p>
      <div class="cd-stats">
        <div><b>${course.stages.length}</b><small>स्टेज</small></div>
        <div><b>${n.videos}</b><small>वीडियो</small></div>
        <div><b>${minutesOf(course)}</b><small>मिनट</small></div>
        <div><b>${n.tests}</b><small>टेस्ट</small></div>
      </div>

      <div class="card cd-progress">
        <div class="cp-top"><b>आपकी प्रगति</b><span>${pct(n.share)}%</span></div>
        ${bar(n.share, 'lg')}
        <small>${n.videos} में से ${n.seen} वीडियो देखे · ${n.tests} में से ${n.passed} टेस्ट पास</small>
        ${cta}
      </div>

      <h5 class="sec-label">कोर्स के स्टेज</h5>
      <ol class="stages">${course.stages.map((stage, si) => {
        const open = stageOpen(course, si);
        const passed = testOf(stage.id).passed;
        const seen = stage.videos.filter(v => isWatched(v.id)).length;
        const cls = passed ? 'done' : open ? 'now' : 'locked';
        const node = passed ? '<i class="ico i-check" aria-hidden="true"></i>' : open ? si + 1 : '<i class="ico i-lock" aria-hidden="true"></i>';
        return `<li class="stage ${cls}">
          <span class="st-node">${node}</span>
          <div class="card st-card">
            <div class="st-head">
              <div><small>स्टेज ${si + 1}</small><b>${esc(stage.title)}</b><span class="en">${esc(stage.en)}</span></div>
              <span class="st-pct">${pct(stageShare(stage))}%</span>
            </div>
            ${bar(stageShare(stage))}
            <p class="st-sub">${stage.videos.length} में से ${seen} वीडियो देखे · ${passed ? 'टेस्ट पास' : 'टेस्ट बाकी'}</p>
            ${open
              ? `<div class="vid-list">${stage.videos.map((v, vi) => videoRow(course, stage, si, v, vi)).join('')}</div>${testRow(stage)}`
              : `<p class="st-lock"><i class="ico i-lock" aria-hidden="true"></i>स्टेज ${si} का टेस्ट पास करने पर यह स्टेज खुलेगा</p>`}
          </div>
        </li>`;
      }).join('')}</ol>

      <div class="card cert-teaser${cert ? ' earned' : ''}">
        <span class="ct-medal"><i class="ico i-award" aria-hidden="true"></i></span>
        <div class="ct-txt">
          <b>${cert ? 'प्रमाणपत्र मिल गया!' : 'कोर्स प्रमाणपत्र'}</b>
          <small>${cert ? `प्रमाणपत्र सं. ${esc(cert.no)} · ${dateOf(cert.at)}` : `सभी ${course.stages.length} स्टेज के टेस्ट पास करने पर आपको MomKidCare का प्रमाणपत्र मिलेगा।`}</small>
        </div>
        <button class="ct-btn" data-cert="${course.id}">${cert ? 'देखें' : 'नमूना देखें'}</button>
      </div>`;
  }

  /* ---------- screen: lesson (video player) ---------- */
  const video = $('#lessonVideo');
  const player = $('#player');
  const seek = $('#plSeek');
  const SPEEDS = [1, 1.25, 1.5, 2];
  let speed = 1;
  let cur = null; // the loaded lesson: { id, seen: ['0'|'1' per second], lastT, savedAt, resumeAt }

  function loadLesson(id) {
    const at = locate(id);
    if (!at) return;
    ctx.video = id;
    ctx.course = at.course.id;
    ctx.stage = at.stage.id;
    st.last = { course: at.course.id, video: id };
    const saved = st.videos[id] || {};
    const n = Math.ceil(durOf(id));
    cur = { id, seen: (saved.w && saved.w.length === n ? saved.w : '0'.repeat(n)).split(''), lastT: null, savedAt: 0, resumeAt: saved.done ? 0 : saved.pos || 0 };
    video.pause();
    video.src = `assets/courses/videos/${id}.mp4`;
    video.poster = `assets/courses/posters/${id}.jpg`;
    video.defaultPlaybackRate = video.playbackRate = speed;
    $('#plDone').classList.add('hidden');
    player.classList.remove('playing', 'started');
    $('#lessonHead').textContent = `स्टेज ${at.si + 1} · वीडियो ${at.vi + 1}`;
    renderLessonInfo();
    syncControls();
    save();
  }

  // Only seconds that really play count — skipping ahead does not finish a video.
  function track() {
    if (!cur) return;
    const t = video.currentTime;
    if (cur.lastT != null && !video.paused && !video.seeking && t >= cur.lastT && t - cur.lastT < 3) {
      for (let s = Math.floor(cur.lastT); s <= Math.min(Math.floor(t), cur.seen.length - 1); s++) cur.seen[s] = '1';
    }
    cur.lastT = t;
    const rec = (st.videos[cur.id] ||= {});
    rec.w = cur.seen.join('');
    rec.pos = t;
    const share = cur.seen.filter(x => x === '1').length / cur.seen.length;
    if (!rec.done && share >= WATCHED) {
      rec.done = true;
      save();
      toast('✓ वीडियो पूरा हुआ, स्टेज की प्रगति बढ़ गई');
      renderLessonInfo();
      window.mkcSyncProfile?.();
    } else if (Date.now() - cur.savedAt > 2000) {
      cur.savedAt = Date.now();
      save();
    }
    const shown = rec.done ? 1 : share;
    const label = $('#lsWatchPct');
    if (label) {
      label.textContent = `${pct(shown)}%`;
      $('#lsWatchBar').style.width = `${pct(shown)}%`;
    }
    syncControls();
  }

  function syncControls() {
    const d = video.duration || (cur ? durOf(cur.id) : 0);
    const t = video.currentTime || 0;
    const p = d ? t / d : 0;
    seek.value = Math.round(p * 1000);
    seek.style.setProperty('--p', `${(p * 100).toFixed(2)}%`);
    $('#plTime').textContent = `${fmt(t)} / ${fmt(d)}`;
    const playing = !video.paused && !video.ended;
    $('#plPlay').innerHTML = `<i class="ico ${playing ? 'i-pause' : 'i-play-solid'}" aria-hidden="true"></i>`;
    $('#plPlay').setAttribute('aria-label', playing ? 'रोकें' : 'चलाएं');
  }

  const togglePlay = () => (video.paused || video.ended ? video.play().catch(() => toast('वीडियो चल नहीं पाया')) : video.pause());

  // What comes after this lesson: next video, the stage test, the next stage, or back to the course.
  function nextAfter(id) {
    const { course, stage, si, vi } = locate(id);
    if (vi < stage.videos.length - 1) return { label: 'अगला वीडियो', attr: `data-lesson="${stage.videos[vi + 1].id}"` };
    if (!testOf(stage.id).passed) {
      const left = stage.videos.find(v => !isWatched(v.id));
      return left ? { label: 'बाकी वीडियो देखें', attr: `data-lesson="${left.id}"` } : { label: 'स्टेज टेस्ट दें', attr: `data-test="${stage.id}"` };
    }
    const next = course.stages[si + 1];
    if (next) return { label: `स्टेज ${si + 2} शुरू करें`, attr: `data-lesson="${next.videos[0].id}"` };
    return st.certs[course.id] ? { label: 'प्रमाणपत्र देखें', attr: `data-cert="${course.id}"` } : { label: 'कोर्स पर लौटें', attr: `data-course="${course.id}"` };
  }

  function showDone() {
    const done = isWatched(cur.id);
    const box = $('#plDone');
    $('b', box).textContent = done ? 'वीडियो पूरा हुआ!' : `आपने ${pct(watchedShare(cur.id))}% देखा — पूरा देखने पर ही गिना जाएगा`;
    box.classList.toggle('short', !done);
    const btn = $('#plNext');
    [...btn.attributes].filter(a => a.name.startsWith('data-')).forEach(a => btn.removeAttribute(a.name));
    if (done) {
      const next = nextAfter(cur.id);
      btn.textContent = '';
      btn.insertAdjacentHTML('beforeend', `${next.label} <span class="chev" aria-hidden="true"></span>`);
      const [name, value] = next.attr.split('=');
      btn.setAttribute(name, value.replace(/"/g, ''));
    }
    btn.classList.toggle('hidden', !done);
    box.classList.remove('hidden');
  }

  video.addEventListener('loadedmetadata', () => {
    if (cur && cur.resumeAt > 2 && cur.resumeAt < video.duration - 3) video.currentTime = cur.resumeAt;
    syncControls();
  });
  video.addEventListener('timeupdate', track);
  video.addEventListener('seeking', () => cur && (cur.lastT = null));
  video.addEventListener('seeked', () => {
    if (cur) cur.lastT = video.currentTime;
    syncControls();
  });
  video.addEventListener('play', () => {
    player.classList.add('playing', 'started');
    $('#plDone').classList.add('hidden');
    if (cur) cur.lastT = video.currentTime;
    syncControls();
  });
  video.addEventListener('pause', () => {
    player.classList.remove('playing');
    save();
    syncControls();
  });
  video.addEventListener('ended', () => {
    track();
    save();
    syncControls();
    showDone();
  });
  video.addEventListener('click', togglePlay);
  $('#plBig').addEventListener('click', togglePlay);
  $('#plPlay').addEventListener('click', togglePlay);
  seek.addEventListener('input', () => {
    if (video.duration) video.currentTime = (seek.value / 1000) * video.duration;
  });
  $('#plSpeed').addEventListener('click', () => {
    speed = SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length];
    video.defaultPlaybackRate = video.playbackRate = speed;
    $('#plSpeed').textContent = `${speed}x`;
  });
  $('#plFull').addEventListener('click', () => {
    const go = player.requestFullscreen || player.webkitRequestFullscreen;
    if (go) go.call(player).catch?.(() => video.webkitEnterFullscreen?.());
    else video.webkitEnterFullscreen?.();
  });
  $('#plReplay').addEventListener('click', () => {
    video.currentTime = 0;
    video.play().catch(() => {});
  });

  function renderLessonInfo() {
    const at = locate(ctx.video);
    if (!at) return;
    const { course, stage, si, vi, video: v } = at;
    const share = watchedShare(v.id);
    const seen = stage.videos.filter(x => isWatched(x.id)).length;
    $('#lessonInfo').innerHTML = `
      <div class="ls-info" style="${themeVars(course)}">
        <div class="ls-chips">${catChip(course)}<span class="ls-step">स्टेज ${si + 1} · वीडियो ${vi + 1}/${stage.videos.length}</span></div>
        <h3>${esc(v.title)}</h3>
        <button class="ls-course" data-course="${course.id}">${esc(course.title)}<span class="chev-r" aria-hidden="true"></span></button>
        <div class="card ls-watch${isWatched(v.id) ? ' done' : ''}">
          <div class="lw-top"><span>${isWatched(v.id) ? '<i class="ico i-check" aria-hidden="true"></i>यह वीडियो पूरा देख लिया' : 'आपने कितना देखा'}</span><b id="lsWatchPct">${pct(share)}%</b></div>
          <span class="crs-bar"><i id="lsWatchBar" style="width:${pct(share)}%"></i></span>
          <small>वीडियो का कम से कम ${pct(WATCHED)}% देखने पर यह पूरा माना जाएगा और स्टेज की प्रगति बढ़ेगी।</small>
        </div>
        <h5 class="sec-label">इस वीडियो में सीखें</h5>
        <ol class="ls-points">${v.slides.map(s => `<li><b>${esc(s.h)}</b><span>${esc(s.t)}</span></li>`).join('')}</ol>
        <h5 class="sec-label">स्टेज ${si + 1}: ${esc(stage.title)}</h5>
        <div class="card ls-stage">
          <div class="st-head"><div><small>स्टेज की प्रगति</small><b>${stage.videos.length} में से ${seen} वीडियो देखे</b></div><span class="st-pct">${pct(stageShare(stage))}%</span></div>
          ${bar(stageShare(stage))}
          <div class="vid-list">${stage.videos.map((x, i) => videoRow(course, stage, si, x, i)).join('')}</div>
          ${testRow(stage)}
        </div>
      </div>`;
  }

  // Shown with no lesson picked (e.g. the ← / → screen arrows): the course's next video.
  function showLesson() {
    if (!ctx.video || !locate(ctx.video)) {
      const course = courseById(ctx.course) || COURSES[0];
      const step = nextStep(course);
      ctx.video = step && step.type === 'video' ? step.id : course.stages[0].videos[0].id;
    }
    if (!cur || cur.id !== ctx.video) loadLesson(ctx.video);
    else renderLessonInfo();
  }

  function leaveLesson() {
    if (!video.paused) video.pause();
    if (fsEl()) document.exitFullscreen?.().catch?.(() => {});
  }
  const fsEl = () => document.fullscreenElement || document.webkitFullscreenElement;

  /* ---------- screen: stage test ---------- */
  const CHECK = '<svg width="13" height="13" viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 12.5l5 5 10-11" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  let quiz = null; // { stageId, items: [{ qi, order }], answers, i, result }
  const needed = stage => Math.ceil((stage.test.length * PASS) / 100);

  function testAt() {
    let at = ctx.stage && locateStage(ctx.stage);
    if (!at) {
      const course = courseById(ctx.course) || COURSES[0];
      const step = nextStep(course);
      at = locateStage(step && step.type === 'test' ? step.id : course.stages[0].id);
    }
    ctx.stage = at.stage.id;
    ctx.course = at.course.id;
    return at;
  }

  function renderTest() {
    const at = testAt();
    if (quiz && quiz.stageId === at.stage.id) return quiz.result ? renderResult(at) : renderQuestion(at);
    renderIntro(at);
  }

  function renderIntro({ course, stage, si }) {
    const t = testOf(stage.id);
    const state = testState(stage);
    const left = MAX_TRIES - t.fails;
    const last = si === course.stages.length - 1;
    const dots = Array.from({ length: MAX_TRIES }, (_, i) => `<i class="${i < t.fails ? 'used' : ''}"></i>`).join('');
    const pending = stage.videos.filter(v => !isWatched(v.id));
    const block = {
      ready: `<button class="btn crs-cta" data-quiz-start><i class="ico i-quiz" aria-hidden="true"></i>टेस्ट शुरू करें</button>`,
      retry: `<button class="btn crs-cta" data-quiz-start><i class="ico i-replay" aria-hidden="true"></i>फिर से टेस्ट दें (${left} प्रयास बाकी)</button>`,
      locked: `<div class="card ti-note">
          <b><i class="ico i-lock" aria-hidden="true"></i>पहले इस स्टेज के सभी वीडियो पूरे देखें</b>
          <p>${pending.length} वीडियो बाकी है। वीडियो पूरे होते ही टेस्ट खुल जाएगा।</p>
          <div class="vid-list">${pending.map(v => videoRow(course, stage, si, v, stage.videos.indexOf(v))).join('')}</div>
        </div>`,
      cooldown: `<div class="card ti-note wait">
          <b><i class="ico i-clock" aria-hidden="true"></i>आपके ${MAX_TRIES} प्रयास पूरे हो गए</b>
          <p>आप <strong data-until="${t.lockedUntil}">${countdown(t.lockedUntil)}</strong> बाद फिर से टेस्ट दे सकती हैं। तब तक वीडियो दोबारा देखकर तैयारी करें।</p>
          <div class="vid-list">${stage.videos.map((v, i) => videoRow(course, stage, si, v, i)).join('')}</div>
        </div>`,
      passed: `<div class="card ti-note ok">
          <b><i class="ico i-check" aria-hidden="true"></i>आप यह टेस्ट ${t.best}% के साथ पास कर चुकी हैं</b>
          <p>${last ? 'यह कोर्स का आख़िरी स्टेज था।' : `स्टेज ${si + 2} आपके लिए खुल गया है।`}</p>
        </div>
        ${st.certs[course.id]
          ? `<button class="btn crs-cta" data-cert="${course.id}"><i class="ico i-award" aria-hidden="true"></i>प्रमाणपत्र देखें</button>`
          : !last ? `<button class="btn crs-cta" data-lesson="${course.stages[si + 1].videos[0].id}"><i class="ico i-play-solid" aria-hidden="true"></i>स्टेज ${si + 2} शुरू करें</button>` : ''}`
    }[state];

    $('#testBody').innerHTML = `
      <div class="ti-head" style="${themeVars(course)}">
        <span class="ti-ic"><i class="ico i-quiz" aria-hidden="true"></i></span>
        <small>${esc(course.title)} · स्टेज ${si + 1}</small>
        <h3>${esc(stage.title)}</h3>
        <p class="en">${esc(stage.en)} · Stage test</p>
      </div>
      <div class="card ti-rules">
        <h5>टेस्ट के नियम</h5>
        <ul>
          <li><i class="ico i-quiz" aria-hidden="true"></i><span><b>${stage.test.length} प्रश्न</b>, हर प्रश्न का एक सही उत्तर चुनें</span></li>
          <li><i class="ico i-check" aria-hidden="true"></i><span>पास होने के लिए कम से कम <b>${PASS}%</b> (${stage.test.length} में से ${needed(stage)} सही)</span></li>
          <li><i class="ico i-replay" aria-hidden="true"></i><span><b>${MAX_TRIES} प्रयास</b>, तीनों बार फेल होने पर टेस्ट <b>24 घंटे बाद</b> फिर से दे सकती हैं</span></li>
          <li><i class="ico i-award" aria-hidden="true"></i><span>${last ? 'यह आख़िरी स्टेज है, पास होने पर <b>कोर्स का प्रमाणपत्र</b> मिलेगा' : `पास होने पर <b>स्टेज ${si + 2}</b> खुल जाएगा`}</span></li>
        </ul>
      </div>
      <div class="card ti-tries">
        <div class="tt-top"><b>प्रयास</b><span class="tt-dots">${dots}</span><em>${state === 'passed' ? 'पास' : state === 'cooldown' ? '0 बाकी' : `${left}/${MAX_TRIES} बाकी`}</em></div>
        ${t.tries.length
          ? `<ul class="tt-list">${t.tries.map((x, i) => `<li class="${x.pass ? 'ok' : 'bad'}"><span>प्रयास ${i + 1}</span><span>${when(x.at)}</span><b>${x.pct}% · ${x.pass ? 'पास' : 'फेल'}</b></li>`).reverse().join('')}</ul>`
          : '<p class="tt-none">अभी तक कोई प्रयास नहीं</p>'}
      </div>
      ${block}`;
  }

  function startQuiz() {
    const { stage } = testAt();
    if (!['ready', 'retry'].includes(testState(stage))) return renderTest();
    quiz = {
      stageId: stage.id,
      items: shuffle(stage.test.map((q, qi) => ({ qi, order: shuffle(q.o.map((_, k) => k)) }))),
      answers: stage.test.map(() => null),
      i: 0,
      result: null
    };
    renderTest();
    $('#screen-test .page-scroll').scrollTop = 0;
  }

  function renderQuestion({ stage, si }) {
    const { i, items, answers } = quiz;
    const q = stage.test[items[i].qi];
    const answered = answers.filter(a => a != null).length;
    $('#testBody').innerHTML = `
      <div class="qz-top"><span>प्रश्न <b>${i + 1}</b> / ${items.length}</span><span class="qz-stage">स्टेज ${si + 1} टेस्ट · पास ${PASS}%</span></div>
      <div class="qz-steps">${items.map((_, k) => `<i class="${k === i ? 'now' : answers[k] != null ? 'done' : ''}"></i>`).join('')}</div>
      <div class="card qz-card">
        <p class="qz-q">${esc(q.q)}</p>
        <div class="qz-opts" role="radiogroup">${items[i].order.map((oi, k) => `
          <button class="qz-opt${answers[i] === k ? ' sel' : ''}" role="radio" aria-checked="${answers[i] === k}" data-opt="${k}"><span class="rad">${CHECK}</span><span>${esc(q.o[oi])}</span></button>`).join('')}
        </div>
      </div>
      <div class="qz-nav">
        <button class="qz-btn ghost" data-quiz-prev ${i === 0 ? 'disabled' : ''}><span class="chev back" aria-hidden="true"></span>पिछला</button>
        ${i < items.length - 1
          ? `<button class="qz-btn" data-quiz-next ${answers[i] == null ? 'disabled' : ''}>अगला <span class="chev" aria-hidden="true"></span></button>`
          : `<button class="qz-btn submit" data-quiz-submit ${answered < items.length ? 'disabled' : ''}>टेस्ट जमा करें</button>`}
      </div>
      <p class="qz-hint">${answered}/${items.length} प्रश्नों के उत्तर दिए</p>`;
  }

  function submitQuiz() {
    const { course, stage } = testAt();
    if (!quiz || quiz.result || quiz.answers.some(a => a == null)) return;
    const review = quiz.items.map((it, k) => {
      const chosen = it.order[quiz.answers[k]];
      return { qi: it.qi, chosen, ok: chosen === stage.test[it.qi].a };
    });
    const correct = review.filter(r => r.ok).length;
    const score = Math.round((correct / review.length) * 100);
    const pass = score >= PASS;
    const t = testOf(stage.id);
    t.tries.push({ pct: score, correct, at: Date.now(), pass });
    let newCert = false;
    if (pass) {
      t.passed = true;
      t.best = Math.max(t.best, score);
      if (!st.certs[course.id] && course.stages.every(s => testOf(s.id).passed)) {
        issueCert(course);
        newCert = true;
      }
    } else {
      t.fails += 1;
      if (t.fails >= MAX_TRIES) t.lockedUntil = Date.now() + COOLDOWN;
    }
    quiz.result = { correct, score, pass, newCert, review };
    save();
    window.mkcSyncProfile?.();
    updateMenuCount();
    renderTest();
    $('#screen-test .page-scroll').scrollTop = 0;
  }

  function renderResult({ course, stage, si }) {
    const r = quiz.result;
    const t = testOf(stage.id);
    const left = MAX_TRIES - t.fails;
    const next = course.stages[si + 1];
    let title, msg, actions;
    if (r.pass) {
      title = 'बधाई हो! आप पास हो गईं';
      msg = r.newCert ? 'आपने इस कोर्स के सभी स्टेज पूरे कर लिए हैं। आपका प्रमाणपत्र तैयार है!' : next ? `स्टेज ${si + 2}: ${esc(next.title)} अब आपके लिए खुल गया है।` : 'आपने यह स्टेज पूरा कर लिया है।';
      actions = (st.certs[course.id]
        ? `<button class="btn crs-cta" data-cert="${course.id}"><i class="ico i-award" aria-hidden="true"></i>प्रमाणपत्र देखें</button>`
        : next ? `<button class="btn crs-cta" data-lesson="${next.videos[0].id}"><i class="ico i-play-solid" aria-hidden="true"></i>स्टेज ${si + 2} शुरू करें</button>` : '')
        + `<button class="btn crs-ghost" data-course="${course.id}">कोर्स पर लौटें</button>`;
    } else if (t.lockedUntil) {
      title = 'इस बार पास नहीं हो पाईं';
      msg = `आपके ${MAX_TRIES} प्रयास पूरे हो गए। आप <strong data-until="${t.lockedUntil}">${countdown(t.lockedUntil)}</strong> बाद फिर से टेस्ट दे सकती हैं।`;
      actions = `<button class="btn crs-cta" data-lesson="${stage.videos[0].id}"><i class="ico i-replay" aria-hidden="true"></i>वीडियो फिर से देखें</button>
        <button class="btn crs-ghost" data-course="${course.id}">कोर्स पर लौटें</button>`;
    } else {
      title = 'इस बार पास नहीं हो पाईं';
      msg = `पास होने के लिए ${PASS}% चाहिए। घबराएं नहीं, आपके पास <b>${left} प्रयास</b> और बाकी हैं।`;
      actions = `<button class="btn crs-cta" data-quiz-start><i class="ico i-replay" aria-hidden="true"></i>फिर से टेस्ट दें (${left} प्रयास बाकी)</button>
        <button class="btn crs-ghost" data-lesson="${stage.videos[0].id}">वीडियो फिर से देखें</button>`;
    }
    $('#testBody').innerHTML = `
      <div class="qr-head ${r.pass ? 'ok' : 'bad'}">
        ${r.newCert ? '<span class="qr-confetti" aria-hidden="true"></span>' : ''}
        <div class="qr-ring" style="--p:${r.score}"><span><b class="en">${r.score}%</b><small>${r.correct}/${r.review.length} सही</small></span></div>
        <h3>${title}</h3>
        <p>${msg}</p>
        <span class="qr-pass">पास होने के लिए ${PASS}% · आपके ${r.score}%</span>
      </div>
      <div class="qr-actions">${actions}</div>
      <h5 class="sec-label">आपके उत्तर</h5>
      <ol class="qr-review">${r.review.map(x => {
        const q = stage.test[x.qi];
        return `<li class="${x.ok ? 'ok' : 'bad'}">
          <span class="qv-mark"><i class="ico ${x.ok ? 'i-check' : 'i-plus'}" aria-hidden="true"></i></span>
          <div><b>${esc(q.q)}</b><span>आपका उत्तर: ${esc(q.o[x.chosen])}</span>${r.pass && !x.ok ? `<span class="qv-right">सही उत्तर: ${esc(q.o[q.a])}</span>` : ''}</div>
        </li>`;
      }).join('')}</ol>
      ${r.pass ? '' : '<p class="qr-tip">सही उत्तर पास होने के बाद दिखेंगे। वीडियो दोबारा देखकर फिर से कोशिश करें।</p>'}`;
  }

  /* ---------- certificate ---------- */
  function issueCert(course) {
    const scores = course.stages.map(s => testOf(s.id).best);
    st.certs[course.id] = {
      no: `MKC/${CERT_CODE[course.id] || 'CR'}/${new Date().getFullYear()}/${1000 + Math.floor(Math.random() * 9000)}`,
      at: Date.now(),
      pct: Math.round(scores.reduce((a, b) => a + b, 0) / scores.length)
    };
  }

  const SIGNATURE = '<svg viewBox="0 0 140 44" aria-hidden="true"><path d="M6 34c8-20 16-28 20-18s-6 20 2 12 12-24 18-16-4 18 4 12 10-14 16-10 0 12 8 8 14-12 22-14 14 6 22 2" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  function certCourse() {
    const course = courseById(ctx.cert) || COURSES.find(c => st.certs[c.id]) || courseById(ctx.course) || COURSES[0];
    ctx.cert = course.id;
    return course;
  }

  function renderCert() {
    const course = certCourse();
    const cert = st.certs[course.id];
    const shown = cert || { no: `MKC/${CERT_CODE[course.id]}/${new Date().getFullYear()}/0000`, at: Date.now(), pct: '—' };
    $('#certBody').innerHTML = `
      <div class="cert${cert ? '' : ' sample'}" style="${themeVars(course)}">
        <div class="cert-frame">
          <img class="cert-logo" src="assets/mkc-logo.svg" alt="MomKidCare">
          <p class="cert-title">प्रमाणपत्र</p>
          <p class="cert-sub en">CERTIFICATE OF COMPLETION</p>
          <p class="cert-line">यह प्रमाणित किया जाता है कि</p>
          <p class="cert-name">${LEARNER.hi}</p>
          <p class="cert-line">ने MomKidCare का प्रशिक्षण कोर्स सफलतापूर्वक पूरा किया है</p>
          <h3 class="cert-course">${esc(course.title)}</h3>
          <p class="cert-course-en en">${esc(course.en)}</p>
          <div class="cert-meta">
            <div><small>अंक</small><b class="en">${shown.pct}${cert ? '%' : ''}</b></div>
            <div><small>दिनांक</small><b class="en">${dateOf(shown.at)}</b></div>
            <div><small>प्रमाणपत्र सं.</small><b class="en">${esc(shown.no)}</b></div>
          </div>
          <div class="cert-foot">
            <span class="cert-seal"><i class="ico i-award" aria-hidden="true"></i><small class="en">MKC</small></span>
            <span class="cert-sign">${SIGNATURE}<small>प्रशिक्षण प्रमुख<br><span class="en">Training Head, MomKidCare</span></small></span>
          </div>
        </div>
        ${cert ? '' : '<span class="cert-mark">नमूना</span>'}
      </div>
      ${cert
        ? `<div class="cert-actions">
            <button class="btn crs-cta" data-cert-download><i class="ico i-download" aria-hidden="true"></i>डाउनलोड करें</button>
            <button class="btn crs-ghost" data-cert-share><i class="ico i-share" aria-hidden="true"></i>शेयर करें</button>
          </div>
          <p class="cert-note">यह प्रमाणपत्र "मेरे प्रमाणपत्र" में हमेशा सेव रहेगा।</p>`
        : `<div class="card cert-lock">
            <b><i class="ico i-lock" aria-hidden="true"></i>यह सिर्फ़ एक नमूना है</b>
            <p>"${esc(course.title)}" के सभी ${course.stages.length} स्टेज टेस्ट पास करने पर आपका असली प्रमाणपत्र यहाँ मिलेगा।</p>
            ${bar(courseCounts(course).share)}
            <button class="btn crs-cta" data-course="${course.id}">कोर्स पर जाएं</button>
          </div>`}`;
  }

  // The downloadable certificate: the same design drawn on a canvas (A4 portrait) so it works offline.
  const loadImg = src => new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
  async function certPng(course, cert) {
    const W = 1240, H = 1754;
    const cv = document.createElement('canvas');
    cv.width = W;
    cv.height = H;
    const g = cv.getContext('2d');
    const F = "'Noto Sans Devanagari', sans-serif";
    await Promise.all(['800 80px', '700 40px', '600 40px', '500 40px'].map(w => document.fonts.load(`${w} 'Noto Sans Devanagari'`, 'प्रमाणपत्र')));
    const logo = await loadImg('assets/mkc-logo.svg');
    const ink = '#3D49A6', gold = '#D9A441', accent = course.theme.accent;
    const center = (text, font, color, y, spacing = 0) => {
      g.font = font;
      g.fillStyle = color;
      g.textAlign = 'center';
      if ('letterSpacing' in g) g.letterSpacing = `${spacing}px`;
      g.fillText(text, W / 2, y);
      if ('letterSpacing' in g) g.letterSpacing = '0px';
    };
    const wrap = (text, font, color, y, max, lh) => {
      g.font = font;
      const lines = [];
      let line = '';
      for (const word of text.split(' ')) {
        const tryLine = line ? `${line} ${word}` : word;
        if (g.measureText(tryLine).width > max && line) {
          lines.push(line);
          line = word;
        } else line = tryLine;
      }
      lines.push(line);
      lines.forEach((l, i) => center(l, font, color, y + i * lh));
      return y + (lines.length - 1) * lh;
    };

    g.fillStyle = '#fff';
    g.fillRect(0, 0, W, H);
    const wash = g.createLinearGradient(0, 0, 0, H);
    wash.addColorStop(0, course.theme.bg);
    wash.addColorStop(0.45, '#FFFFFF');
    wash.addColorStop(1, course.theme.bg);
    g.fillStyle = wash;
    g.fillRect(36, 36, W - 72, H - 72);
    g.strokeStyle = ink;
    g.lineWidth = 12;
    g.strokeRect(56, 56, W - 112, H - 112);
    g.strokeStyle = gold;
    g.lineWidth = 3;
    g.strokeRect(84, 84, W - 168, H - 168);
    for (const [x, y] of [[84, 84], [W - 84, 84], [84, H - 84], [W - 84, H - 84]]) {
      g.beginPath();
      g.arc(x, y, 26, 0, Math.PI * 2);
      g.fillStyle = gold;
      g.fill();
      g.beginPath();
      g.arc(x, y, 12, 0, Math.PI * 2);
      g.fillStyle = '#fff';
      g.fill();
    }

    const lw = 380, lh = (lw * logo.naturalHeight) / logo.naturalWidth || 164;
    g.drawImage(logo, (W - lw) / 2, 150, lw, lh);
    center('प्रमाणपत्र', `800 120px ${F}`, ink, 470);
    center('CERTIFICATE OF COMPLETION', `600 34px ${F}`, gold, 530, 8);
    center('यह प्रमाणित किया जाता है कि', `500 40px ${F}`, '#555', 650);
    center(LEARNER.hi, `800 112px ${F}`, '#222', 800);
    g.strokeStyle = gold;
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(W / 2 - 280, 840);
    g.lineTo(W / 2 + 280, 840);
    g.stroke();
    let y = wrap('ने MomKidCare का प्रशिक्षण कोर्स सफलतापूर्वक पूरा किया है', `500 40px ${F}`, '#555', 920, 900, 56);
    y = wrap(course.title, `800 66px ${F}`, accent, y + 110, 1000, 84);
    center(course.en, `500 36px ${F}`, '#777', y + 64);

    const cols = [['अंक', `${cert.pct}%`], ['दिनांक', dateOf(cert.at)], ['प्रमाणपत्र सं.', cert.no]];
    const top = y + 150;
    g.fillStyle = 'rgba(255,255,255,.9)';
    g.strokeStyle = '#E3E6F2';
    g.lineWidth = 2;
    g.beginPath();
    g.roundRect ? g.roundRect(150, top, W - 300, 170, 24) : g.rect(150, top, W - 300, 170);
    g.fill();
    g.stroke();
    cols.forEach(([label, value], i) => {
      const cx = 150 + ((W - 300) / 3) * (i + 0.5);
      g.textAlign = 'center';
      g.font = `500 30px ${F}`;
      g.fillStyle = '#888';
      g.fillText(label, cx, top + 66);
      g.font = `700 ${i === 2 ? 32 : 40}px ${F}`;
      g.fillStyle = '#2E2E2E';
      g.fillText(value, cx, top + 122);
    });

    const fy = H - 300;
    g.beginPath();
    g.arc(300, fy, 92, 0, Math.PI * 2);
    g.fillStyle = ink;
    g.fill();
    g.beginPath();
    g.arc(300, fy, 74, 0, Math.PI * 2);
    g.strokeStyle = gold;
    g.lineWidth = 4;
    g.stroke();
    g.fillStyle = '#fff';
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? 22 : 50, a = -Math.PI / 2 + (i * Math.PI) / 5;
      g.lineTo(300 + r * Math.cos(a), fy - 10 + r * Math.sin(a));
    }
    g.closePath();
    g.fill();
    g.font = `700 24px ${F}`;
    g.textAlign = 'center';
    g.fillText('MKC', 300, fy + 62);

    g.strokeStyle = ink;
    g.lineWidth = 4;
    g.lineCap = 'round';
    g.beginPath();
    const sx = 760, sy = fy - 20;
    g.moveTo(sx, sy + 30);
    [[40, -40], [70, 10], [100, -30], [130, 20], [170, -20], [200, 15], [240, -10], [280, 5], [320, -5]].forEach(([dx, dy], i, a) => {
      const [px, py] = i ? a[i - 1] : [0, 30];
      g.quadraticCurveTo(sx + (px + dx) / 2, sy + dy - 25, sx + dx, sy + dy);
    });
    g.stroke();
    g.strokeStyle = '#999';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(720, fy + 40);
    g.lineTo(1100, fy + 40);
    g.stroke();
    g.fillStyle = '#555';
    g.font = `600 30px ${F}`;
    g.fillText('प्रशिक्षण प्रमुख', 910, fy + 88);
    g.font = `500 24px ${F}`;
    g.fillText('Training Head, MomKidCare', 910, fy + 124);
    center('www.momkidcare.com', `500 26px ${F}`, '#999', H - 130);
    return new Promise(resolve => cv.toBlob(resolve, 'image/png'));
  }

  async function downloadCert() {
    const course = certCourse();
    const cert = st.certs[course.id];
    if (!cert) return;
    toast('प्रमाणपत्र तैयार हो रहा है...');
    try {
      const blob = await certPng(course, cert);
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `MomKidCare-certificate-${course.id}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 10000);
      toast('प्रमाणपत्र डाउनलोड हो गया');
    } catch {
      toast('प्रमाणपत्र डाउनलोड नहीं हो पाया');
    }
  }

  async function shareCert() {
    const course = certCourse();
    const cert = st.certs[course.id];
    if (!cert) return;
    const text = `मैंने MomKidCare का "${course.title}" कोर्स पूरा कर लिया है! प्रमाणपत्र सं. ${cert.no}`;
    try {
      if (navigator.share) {
        const file = new File([await certPng(course, cert)], `MomKidCare-certificate-${course.id}.png`, { type: 'image/png' });
        await navigator.share(navigator.canShare?.({ files: [file] }) ? { files: [file], text } : { text });
      } else {
        await navigator.clipboard.writeText(text);
        toast('संदेश कॉपी हो गया, अब इसे कहीं भी भेजें');
      }
    } catch (err) {
      if (err && err.name !== 'AbortError') toast('शेयर नहीं हो पाया');
    }
  }

  /* ---------- screen: my certificates ---------- */
  function renderCertList() {
    const earned = COURSES.filter(c => st.certs[c.id]);
    const pending = COURSES.filter(c => !st.certs[c.id]);
    $('#certList').innerHTML = `
      <div class="pop-banner certs-hero">
        <div class="pb-txt">
          <h4>${earned.length ? `आपके ${earned.length} प्रमाणपत्र` : 'अभी कोई प्रमाणपत्र नहीं'}</h4>
          <p>${earned.length ? 'हर पूरा किया गया कोर्स आपके काम का भरोसा बढ़ाता है।' : 'कोई भी कोर्स पूरा करें और अपना पहला प्रमाणपत्र पाएं।'}</p>
        </div>
        <span class="ch-medal"><i class="ico i-award" aria-hidden="true"></i><b class="en">${earned.length}</b></span>
      </div>
      ${earned.map(c => {
        const cert = st.certs[c.id];
        return `<button class="card cert-card" data-cert="${c.id}" style="${themeVars(c)}">
          <span class="cf-medal"><i class="ico i-award" aria-hidden="true"></i></span>
          <span class="cf-txt"><b>${esc(c.title)}</b><small class="en">${esc(cert.no)}</small><em>${dateOf(cert.at)} · अंक ${cert.pct}%</em></span>
          <span class="chev-r" aria-hidden="true"></span>
        </button>`;
      }).join('')}
      ${pending.length ? `<h5 class="sec-label">इन कोर्स को पूरा करके प्रमाणपत्र पाएं</h5>
      ${pending.map(c => {
        const n = courseCounts(c);
        return `<button class="card cert-card locked" data-course="${c.id}" style="${themeVars(c)}">
          <span class="cf-medal"><i class="ico i-lock" aria-hidden="true"></i></span>
          <span class="cf-txt"><b>${esc(c.title)}</b><small>${n.tests - n.passed} स्टेज टेस्ट बाकी · ${pct(n.share)}% पूरा</small>${bar(n.share)}</span>
          <span class="chev-r" aria-hidden="true"></span>
        </button>`;
      }).join('')}` : ''}`;
  }

  function updateMenuCount() {
    const n = Object.keys(st.certs).length;
    const el = $('#menuCertCount');
    if (el) {
      el.textContent = n || '';
      el.classList.toggle('hidden', !n);
    }
  }

  /* ---------- navigation ---------- */
  const RENDER = {
    'screen-courses': renderHome,
    'screen-course': renderCourse,
    'screen-lesson': showLesson,
    'screen-test': renderTest,
    'screen-certificate': renderCert,
    'screen-certificates': renderCertList
  };
  const isActive = id => $('#' + id).classList.contains('active');
  const go = id => (isActive(id) ? RENDER[id]() : openScreen(id));

  document.addEventListener('screenshow', e => {
    if (e.detail !== 'screen-lesson') leaveLesson();
    RENDER[e.detail]?.();
  });

  function openLesson(id) {
    const at = locate(id);
    if (!at) return;
    if (!stageOpen(at.course, at.si)) return toast(`पहले स्टेज ${at.si} का टेस्ट पास करें`);
    closeSheets();
    ctx.video = id;
    if (isActive('screen-lesson')) {
      loadLesson(id);
      $('#screen-lesson .page-scroll').scrollTop = 0;
    } else openScreen('screen-lesson');
  }

  function openTest(stageId) {
    const at = locateStage(stageId);
    if (!at) return;
    if (!stageOpen(at.course, at.si)) return toast(`पहले स्टेज ${at.si} का टेस्ट पास करें`);
    // a test left half-way is picked up again; otherwise start from the rules page
    if (!(quiz && quiz.stageId === stageId && !quiz.result)) quiz = null;
    ctx.stage = stageId;
    ctx.course = at.course.id;
    go('screen-test');
  }

  $('#phone').addEventListener('click', e => {
    const t = e.target;
    const hit = sel => t.closest(sel);
    let el;
    if ((el = hit('[data-crs-filter]'))) {
      filter = el.dataset.crsFilter;
      return renderHome();
    }
    if ((el = hit('[data-lesson]'))) return openLesson(el.dataset.lesson);
    if ((el = hit('[data-test]'))) return openTest(el.dataset.test);
    if ((el = hit('[data-cert]'))) {
      ctx.cert = el.dataset.cert;
      return go('screen-certificate');
    }
    if ((el = hit('[data-course]'))) {
      ctx.course = el.dataset.course;
      return go('screen-course');
    }
    if (hit('[data-quiz-start]')) return startQuiz();
    if ((el = hit('[data-opt]')) && quiz && !quiz.result) {
      quiz.answers[quiz.i] = +el.dataset.opt;
      return renderTest();
    }
    if (hit('[data-quiz-next]') && quiz) {
      quiz.i = Math.min(quiz.i + 1, quiz.items.length - 1);
      return renderTest();
    }
    if (hit('[data-quiz-prev]') && quiz) {
      quiz.i = Math.max(quiz.i - 1, 0);
      return renderTest();
    }
    if (hit('[data-quiz-submit]')) return submitQuiz();
    if (hit('[data-cert-download]')) return downloadCert();
    if (hit('[data-cert-share]')) shareCert();
  });

  // live 24-hour countdowns; when one runs out the screen shows the fresh tries
  setInterval(() => {
    const screen = $('.crs-screen.active');
    if (!screen) return;
    let expired = false;
    $$('[data-until]', screen).forEach(el => {
      const until = +el.dataset.until;
      if (Date.now() >= until) expired = true;
      el.textContent = countdown(until);
    });
    if (expired) RENDER[screen.id]?.();
  }, 1000);

  updateMenuCount();
  window.mkcSyncProfile?.();
})();
