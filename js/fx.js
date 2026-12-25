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
    if (!document.querySelector('.scene.quiet')) {
      for (let i = 0; i < 3; i++) {
        const c = document.createElement('i'); c.className = 'cloud';
        c.style.cssText = `top:${6 + i * 22 + R(0, 8)}%;--w:${R(22, 34)}cqw;--t:${R(38, 60)}s;--d:${-R(0, 38)}s`;
        l.appendChild(c);
      }
    }
    for (let i = 0; i < 12; i++) {
      const s = document.createElement('i'); s.className = 'spk';
      s.style.cssText = `left:${R(5, 92)}%;top:${R(6, 70)}%;--s:${R(8, 15)}px;--d:${R(0, 3.5)}s`;
      l.appendChild(s);
    }
    if (shade) shade.after(l); else st.prepend(l);
  }

  // canvas-confetti: gold stars + paper strips (kinds: big, small, tiny)
  function confetti(kind) {
    if (reduced() || typeof window.confetti !== 'function') return;
    const lib = window.confetti;
    const gold = ['#ffd700', '#ffc233', '#ffe58a', '#f5a400'];
    const mix = ['#ffd700', '#ff4fa3', '#8b5cf6', '#22c55e', '#38bdf8', '#ffffff'];
    const fire = o => lib(Object.assign({ zIndex: 100, ticks: 260, disableForReducedMotion: true }, o));
    try {
      const strip = lib.shapeFromPath ? lib.shapeFromPath({ path: 'M0 0 L4 0 L4 14 L0 14 Z' }) : 'square';
      const burst = (x, y, n) => {
        fire({ particleCount: n, spread: 360, startVelocity: 30, gravity: .7, decay: .92, scalar: 1.3, shapes: ['star'], colors: gold, origin: { x, y } });
        fire({ particleCount: n, spread: 100, startVelocity: 42, scalar: 1.1, shapes: [strip, 'circle'], colors: mix, origin: { x, y } });
      };
      if (kind !== 'big') { burst(.5, .4, kind === 'small' ? 40 : 20); return; }
      const cannons = () => [0, 1].forEach(x => fire({ particleCount: 70, angle: x ? 115 : 65, spread: 55, startVelocity: 58, scalar: 1.1, shapes: [strip, 'square', 'circle'], colors: mix, origin: { x, y: .8 } }));
      cannons(); burst(.5, .32, 45);
      setTimeout(() => { burst(.3, .25, 30); burst(.7, .25, 30); }, 600);
      setTimeout(cannons, 1200);
      const end = Date.now() + 3500;
      const rain = setInterval(() => {
        if (Date.now() > end) { clearInterval(rain); return; }
        fire({ particleCount: 6, startVelocity: 0, gravity: .55, drift: R(-.6, .6), ticks: 320, scalar: R(.8, 1.3), shapes: ['star', strip], colors: gold, origin: { x: R(0, 1), y: -.05 } });
      }, 90);
    } catch (e) {}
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
  return { reduced, ambient, confetti, fall, sparkBurst };
})();