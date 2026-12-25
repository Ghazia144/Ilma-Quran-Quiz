// Neon countdown: 3, 2, 1, GO! (1.5 seconds each).
// Put your pictures in assets/countdown/ as 3.png, 2.png, 1.png, go.png.
// A missing picture falls back to the neon number.
const STEP_MS = 1500; // time per number; sfx-countdown-slow.mp3 matches it
const COUNTDOWN_STEPS = [['3', '3'], ['2', '2'], ['1', '1'], ['GO!', 'go']];
const COUNTDOWN_IMGS = {};
COUNTDOWN_STEPS.forEach(([, file]) => {
  const im = new Image();
  im.onload = () => { COUNTDOWN_IMGS[file] = im.src; };
  im.src = 'assets/countdown/' + file + '.png?v=5';
});

async function runCountdown() {
  const ov = document.createElement('div');
  ov.className = 'cine';
  ov.setAttribute('role', 'dialog');
  ov.setAttribute('aria-modal', 'true');
  ov.setAttribute('aria-label', 'Quiz countdown');
  ov.innerHTML = '<img class="cine-img" alt="" hidden><strong class="cine-num" aria-live="assertive"></strong>';
  $('.stage').appendChild(ov);
  const num = ov.querySelector('.cine-num'), img = ov.querySelector('.cine-img');

  playSfx('countdown');
  const t0 = performance.now();
  for (let i = 0; i < COUNTDOWN_STEPS.length; i++) {
    const [label, file] = COUNTDOWN_STEPS[i], src = COUNTDOWN_IMGS[file];
    num.textContent = label;
    img.hidden = !src;
    if (src) { img.src = src; img.alt = label; }
    ov.classList.toggle('has-img', !!src);
    ov.classList.remove('beat');
    void ov.offsetWidth; // restart the animations
    ov.dataset.phase = label;
    ov.classList.add('beat');
    await sleep(Math.max(0, t0 + (i + 1) * STEP_MS - performance.now()));
  }
}
