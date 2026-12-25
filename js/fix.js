// Gentle visual effects. All effect elements remove themselves when finished.
const FX = (function () {
  const reduced = () => !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const R = (a, b) => a + Math.random() * (b - a);
  const stage = () => document.querySelector('.stage') || document.body;

  function layer() {
    const st = stage();
    let l = st.querySelector('.fxl');
    if (!l) { l = document.createElement('div'); l.className = 'fxl'; st.appendChild(l); }
    return l;
  }
  function autoRemove(el, secs) {
    const kill = () => el.remove();
    el.addEventListener('animationend', kill);
    setTimeout(kill, (secs + 1) * 1000);
  }

  // soft floating bubbles + twinkling sparkles (max 12 elements)
  function ambient() {
    if (reduced()) return;
    const st = stage(), shade = st.querySelector('.shade');
    const l = document.createElement('div'); l.className = 'amb';
    for (let i = 0; i < 6; i++) {
      const b = document.createElement('i'); b.className = 'bub';
      b.style.cssText = `--x:${R(4, 92)}%;--s:${R(14, 34)}px;--t:${R(16, 26)}s;--d:${-R(0, 20)}s`;
      l.appendChild(b);
    }
    for (let i = 0; i < 6; i++) {
      const s = document.createElement('i'); s.className = 'spk';
      s.style.cssText = `left:${R(5, 92)}%;top:${R(6, 70)}%;--s:${R(8, 15)}px;--d:${R(0, 3.5)}s`;
      l.appendChild(s);
    }
    if (shade) shade.after(l); else st.prepend(l);
  }

  // canvas-confetti wrapper (kinds: big = 150 particles, small = 50, tiny = 24)
  function confetti(kind) {
    if (reduced() || typeof window.confetti !== 'function') return;
    const base = { colors: ['#ffc65c', '#ff8fb7', '#3ddc97', '#fff3d6'], ticks: 180, gravity: .9, scalar: .9, zIndex: 100, disableForReducedMotion: true };
    try {
      if (kind === 'big') {
        window.confetti(Object.assign({}, base, { particleCount: 45, angle: 60, spread: 60, origin: { x: 0, y: .75 }, startVelocity: 50 }));
        window.confetti(Object.assign({}, base, { particleCount: 45, angle: 120, spread: 60, origin: { x: 1, y: .75 }, startVelocity: 50 }));
        window.confetti(Object.assign({}, base, { particleCount: 60, spread: 90, origin: { x: .5, y: .3 } }));
      } else if (kind === 'small') {
        window.confetti(Object.assign({}, base, { particleCount: 50, spread: 70, origin: { x: .5, y: .4 } }));
      } else {
        window.confetti(Object.assign({}, base, { particleCount: 24, spread: 55, origin: { x: .5, y: .55 }, startVelocity: 30 }));
      }
    } catch (e) {}
  }

  function balloons(n) {
    if (reduced()) return;
    const l = layer(), cols = ['#ffb8d1', '#b8e6ff', '#c9f2c7', '#ffe6a3', '#d9c7ff', '#ffd1b8'];
    for (let i = 0; i < n; i++) {
      const b = document.createElement('i'), dur = R(10, 14), delay = R(0, 2.5);
      b.className = 'balloon';
      b.style.cssText = `--x:${R(4, 86)}%;--bc:${cols[i % cols.length]};--dur:${dur}s;animation-delay:${delay}s`;
      l.appendChild(b); autoRemove(b, dur + delay);
    }
  }

  // glyphs: [['★','#ffd36b'],['♥','#ffb8d1']]
  function fall(n, glyphs) {
    if (reduced()) return;
    const l = layer();
    for (let i = 0; i < n; i++) {
      const g = glyphs[i % glyphs.length], e = document.createElement('i'), dur = R(7, 11), delay = R(0, 4);
      e.className = 'fall'; e.textContent = g[0]; e.style.color = g[1];
      e.style.cssText += `;--x:${R(3, 92)}%;--s:${R(14, 26)}px;--dur:${dur}s;--dx:${R(-30, 30)}px;animation-delay:${delay}s`;
      l.appendChild(e); autoRemove(e, dur + delay);
    }
  }

  // tiny sparkle burst around an element
  function sparkBurst(el, n) {
    if (!el || reduced()) return;
    n = n || 8;
    if (getComputedStyle(el).position === 'static') el.style.position = 'relative';
    const wrap = document.createElement('span'); wrap.className = 'sb';
    for (let i = 0; i < n; i++) {
      const a = (Math.PI * 2 * i) / n + R(-.3, .3), s = document.createElement('i');
      s.style.setProperty('--dx', (Math.cos(a) * R(50, 120)) + 'px');
      s.style.setProperty('--dy', (Math.sin(a) * R(18, 34)) + 'px');
      wrap.appendChild(s);
    }
    el.appendChild(wrap);
    setTimeout(() => wrap.remove(), 900);
  }

  document.addEventListener('DOMContentLoaded', ambient);
  return { reduced, ambient, confetti, balloons, fall, sparkBurst };
})();