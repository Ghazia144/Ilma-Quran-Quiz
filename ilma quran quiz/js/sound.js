// Sound engine (Web Audio, with HTMLAudio fallback). Uses SOUND_CONFIG from js/sounds-config.js.
// playSfx(name, volumeMultiplier?)  stopSfx(name)  stopAllSfx(exceptName?)  stopLong()
(function () {
  const CFG = (typeof SOUND_CONFIG !== 'undefined') ? SOUND_CONFIG : null;
  if (!CFG) console.warn('[sound] SOUND_CONFIG not found. Is js/sounds-config.js loaded?');
  let muted = false;
  try { muted = localStorage.getItem('iqq_muted') === '1'; } catch (e) {}
  const AC = window.AudioContext || window.webkitAudioContext;
  let ctx = null, preloaded = false;
  const bufs = {}, loading = {}, failed = {}, live = {}, htmlCache = {};
  const KEEP = ['tap', 'select', 'pop', 'back', 'whoosh', 'mute']; // short sounds that may continue during page change
  let music = null;

  // sounds this page needs first (the rest load after them, one by one)
  const PAGE = (location.pathname.split('/').pop() || 'index.html').toLowerCase();
  const PRI = {
    'details.html':  ['select', 'pop', 'whoosh', 'tap', 'back'],
    'category.html': ['welcome', 'select', 'whoosh', 'back', 'tap', 'pop'],
    'setup.html':    ['select', 'pop', 'whoosh', 'back', 'tap', 'quizStart'],
    'quiz.html':     ['countdown', 'select', 'quizStart', 'questionA', 'questionB', 'correct', 'wrong', 'streak1', 'streak2', 'streak3', 'timerWarning', 'timeUp', 'bankSave', 'bankUse', 'hint', 'lastQuestion', 'back', 'tap', 'whoosh', 'resultGood'],
    'result.html':   ['whoosh', 'coin', 'star1', 'star2', 'star3', 'confetti', 'resultWin', 'resultGood', 'resultLow', 'magic', 'pop', 'back', 'tap']
  };

  const url = n => { const b = CFG.BASE_PATH || ''; return (b && !b.endsWith('/') ? b + '/' : b) + CFG.SOUNDS[n].file; };
  const vol = (n, m) => {
    const mv = CFG.MASTER_VOLUME == null ? 1 : CFG.MASTER_VOLUME, v = CFG.SOUNDS[n].volume == null ? 1 : CFG.SOUNDS[n].volume;
    return Math.max(0, Math.min(1, mv * v * (m == null ? 1 : m)));
  };
  function getCtx() {
    if (ctx || !AC) return ctx;
    try { ctx = new AC(); } catch (e) { ctx = null; }
    return ctx;
  }
  function loadBuf(n) {
    if (bufs[n]) return Promise.resolve(bufs[n]);
    if (loading[n]) return loading[n];
    const c = getCtx(); if (!c) return Promise.reject(new Error('no ctx'));
    loading[n] = fetch(url(n))
      .then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.arrayBuffer(); })
      .then(ab => new Promise((res, rej) => { const p = c.decodeAudioData(ab, res, rej); if (p && p.catch) p.catch(rej); }))
      .then(b => { bufs[n] = b; return b; })
      .catch(e => { failed[n] = true; console.warn('[sound] could not load', url(n)); throw e; });
    return loading[n];
  }
  function startBuf(n, m, rate) {
    const src = ctx.createBufferSource(); src.buffer = bufs[n]; if (rate) src.playbackRate.value = rate;
    const g = ctx.createGain(); g.gain.value = vol(n, m);
    src.connect(g); g.connect(ctx.destination);
    (live[n] = live[n] || []).push(src);
    src.onended = () => { const a = live[n]; if (a) { const i = a.indexOf(src); if (i > -1) a.splice(i, 1); } };
    src.start(0);
  }
  function htmlPlay(n, m, rate) {
    let a = htmlCache[n];
    if (!a) { a = new Audio(url(n)); htmlCache[n] = a; }
    a.volume = vol(n, m); if (rate) a.playbackRate = rate;
    try { a.currentTime = 0; } catch (e) {}
    const p = a.play(); if (p && p.catch) p.catch(() => {});
  }

  function playSfx(n, m, rate) {
    try {
      if (!CFG || !CFG.SOUNDS || !CFG.SOUNDS[n]) { console.warn('[sound] event not in SOUND_CONFIG:', n); return; }
      if (muted && n !== 'mute') return;
      const t = Date.now(), c = getCtx();
      if (!c || failed[n]) { htmlPlay(n, m, rate); return; }
      const run = () => {
        if (Date.now() - t > 1500) return;                 // too old (was blocked) - skip
        if (muted && n !== 'mute') return;
        if (bufs[n]) { try { startBuf(n, m, rate); } catch (e) { htmlPlay(n, m, rate); } }
        else loadBuf(n).then(() => { if (Date.now() - t < 1500 && !(muted && n !== 'mute')) startBuf(n, m, rate); }).catch(() => htmlPlay(n, m, rate));
      };
      if (c.state === 'running') run();
      else { const p = c.resume(); if (p && p.then) p.then(() => { if (c.state === 'running') run(); }).catch(() => {}); }
    } catch (e) {}
  }
  function stopSfx(n) {
    const a = live[n]; if (a) { a.slice().forEach(s => { try { s.stop(); } catch (e) {} }); live[n] = []; }
    const h = htmlCache[n]; if (h) { try { h.pause(); h.currentTime = 0; } catch (e) {} }
  }
  function stopAllSfx(except) {
    new Set([].concat(Object.keys(live), Object.keys(htmlCache))).forEach(n => { if (n !== except) stopSfx(n); });
  }
  function stopLong() {
    new Set([].concat(Object.keys(live), Object.keys(htmlCache))).forEach(n => { if (KEEP.indexOf(n) < 0) stopSfx(n); });
  }

  const musicOn = !!(CFG && CFG.MUSIC_ENABLED);
  function playMusic() {
    if (!musicOn || muted) return;
    if (!music) { const m = CFG.SOUNDS && CFG.SOUNDS.music; if (!m) return; music = new Audio(url('music')); music.loop = true; music.volume = 0.25; }
    const p = music.play(); if (p && p.catch) p.catch(() => {});
  }
  function stopMusic() { if (music) { try { music.pause(); } catch (e) {} } }

  // one sound at a time (small gaps) so the page never freezes while decoding
  function preload() {
    if (preloaded || !CFG || !CFG.SOUNDS) return;
    preloaded = true;
    const all = Object.keys(CFG.SOUNDS).filter(n => n !== 'music');
    const first = (PRI[PAGE] || []).filter(n => all.indexOf(n) > -1);
    const order = first.concat(all.filter(n => first.indexOf(n) < 0));
    let i = 0;
    (function nxt() {
      if (i >= order.length) return;
      loadBuf(order[i++]).catch(() => {}).then(() => setTimeout(nxt, 60));
    })();
  }
  function unlock() {
    const c = getCtx();
    if (c) {
      if (c.state !== 'running') c.resume().catch(() => {});
      try { const b = c.createBuffer(1, 1, 22050), s = c.createBufferSource(); s.buffer = b; s.connect(c.destination); s.start(0); } catch (e) {} // iOS unlock
    }
    preload();
    playMusic();
  }
  document.addEventListener('pointerdown', unlock, true);
  document.addEventListener('keydown', unlock, true);
  window.addEventListener('pagehide', () => stopAllSfx());

  // Default tap sound for every button. data-sfx="name" picks another sound, data-sfx="none" = silent.
  document.addEventListener('click', e => {
    const el = e.target.closest('button,[data-sfx]');
    if (!el || el.disabled || el.id === 'muteBtn') return;
    const n = el.dataset.sfx || 'tap';
    if (n !== 'none') playSfx(n);
  });

  function setupMuteButton() {
    const b = document.createElement('button');
    b.id = 'muteBtn'; b.className = 'mute'; b.type = 'button';
    const paint = () => { b.textContent = muted ? '🔇' : '🔊'; b.setAttribute('aria-label', muted ? 'Sound off' : 'Sound on'); };
    paint();
    b.addEventListener('click', () => {
      const c = getCtx(); if (c && c.state !== 'running') c.resume().catch(() => {});
      if (!muted) { playSfx('mute'); muted = true; stopAllSfx('mute'); stopMusic(); }
      else { muted = false; playSfx('mute'); playMusic(); }
      try { localStorage.setItem('iqq_muted', muted ? '1' : '0'); } catch (e) {}
      paint();
    });
    (document.querySelector('.stage') || document.body).appendChild(b);
  }
  function init() { setupMuteButton(); setTimeout(() => { if (CFG && getCtx()) preload(); }, 400); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();

  window.playSfx = playSfx; window.stopSfx = stopSfx; window.stopAllSfx = stopAllSfx; window.stopLong = stopLong;
  window.playMusic = playMusic; window.stopMusic = stopMusic;
})();