(function () {
  if (!getStudent()) { location.replace('details.html'); return; }

  async function getData() {
    let r = getResult();
    if (r) return r;
    const q = getQuiz();
    if (!q || !q.attemptId) return null;
    const { data, error } = await sb.rpc('finish_quiz', { p_attempt_id: q.attemptId });
    if (error || !data) { console.error('[finish_quiz]', error && error.message); return null; }
    setResult(data); return data;
  }

  function countUp(el, to, ms, done) {
    if (to <= 0 || FX.reduced()) { el.textContent = to; done(); return; }
    const t0 = performance.now();
    (function f(now) {
      const p = Math.min(1, (now - t0) / ms);
      el.textContent = Math.round(to * p);
      if (p < 1) requestAnimationFrame(f); else { el.textContent = to; done(); }
    })(t0);
  }

  (async function () {
    const d = await getData();
    if (!d) {
      $('#msg').textContent = 'Could not load your result.';
      const b = document.createElement('button'); b.className = 'btn'; b.type = 'button'; b.textContent = 'New Category';
      b.onclick = () => { clearQuiz(); clearResult(); go('category.html'); };
      $('.page').appendChild(b); return;
    }
    if (d.local) {
      console.error('[result] shown from this device only. Server error:', d.error);
      toast('Result could not be saved online.', 6000);
    }
    const pct = Number(d.percentage) || 0;
    const score = Number(d.score) || 0, marks = Number(d.total_marks) || 0;
    const correct = Number(d.correct_count) || 0, wrong = Number(d.wrong_count != null ? d.wrong_count : (d.total_questions - correct));
    const hi = pct >= 80, mid = pct >= 50 && !hi;
    const duo = $('#char');

    setChar(duo, hi ? 'trophy' : (mid ? 'highfive' : 'encourage'));
    $('#msg').textContent = hi ? "Mashaa'Allah, well done!" : (mid ? 'Good effort, keep practicing!' : "Don't worry, try again!");
    $('#tm').textContent = marks; $('#cc').textContent = correct; $('#wc').textContent = wrong;
    $('#box').hidden = false;

    // 1) whoosh on arrival (may be blocked until the first tap, e.g. iPhone)
    try { playSfx('whoosh'); } catch (e) {}

    // soft stars and hearts for a gentle result
    if (!hi && !mid) FX.fall(8, [['✦', '#fff3d6'], ['♥', '#ffb8d1'], ['★', '#ffe9a6']]);

    // 3) finale: confetti + exactly one result sound
    function finale() {
      if (hi) {
        $('#rays').hidden = false; $('#banner').hidden = false;
        FX.confetti('big'); playSfx('confetti');
        playSfx('resultWin');
        if (pct >= 90) playSfx('magic');
        if (pct >= 100) playSfx('resultGood', 0.5);
        FX.balloons(8);
        FX.fall(8, [['★', '#ffd36b'], ['✦', '#fff3d6']]);
        duo.classList.remove('pop'); void duo.offsetWidth; duo.classList.add('happy'); // one happy bounce
      } else if (mid) {
        FX.confetti('small'); playSfx('confetti');
        playSfx('resultGood');
        FX.balloons(3);
      } else {
        playSfx('resultLow');
      }
    }

    // 2) stars pop in one by one (star1, star2, star3)
    const stars = [...document.querySelectorAll('.star')];
    const earned = hi ? 3 : (mid ? 2 : 1);
    let pcDone = false, scDone = false, started = false;
    function showStars() {
      if (!(pcDone && scDone) || started) return;
      started = true;
      stars.slice(0, earned).forEach((s, i) => setTimeout(() => {
        s.classList.add('on');
        playSfx('star' + (i + 1));
        FX.sparkBurst(s, 7);
        if (i === earned - 1) setTimeout(finale, 800);
      }, 550 * (i + 1)));
    }

    // score counts up, "coin" plays once at the start
    setTimeout(() => {
      playSfx('coin');
      countUp($('#sc'), score, 1400, () => { scDone = true; showStars(); });
      countUp($('#pc'), Math.round(pct), 1400, () => { pcDone = true; showStars(); });
    }, 450);

    $('#again').onclick = () => { clearQuiz(); clearResult(); go('setup.html'); };
    $('#newcat').onclick = () => { clearQuiz(); clearResult(); Store.del(K.sel); go('category.html'); };
  })();
})();