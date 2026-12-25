(function () {
  const FEEDBACK_MS = 1500;       // feedback time after an answer
  const FEEDBACK_MS_EXPL = 2500;  // when there is an explanation to read (tap the box to skip ahead)

  let quiz = getQuiz();
  if (!quiz || !getStudent()) { location.replace('category.html'); return; }
  if (quiz.finished) { location.replace('result.html'); return; }
  quiz.marks = quiz.marks || []; quiz.answers = quiz.answers || [];
  quiz.streak = quiz.streak || 0; quiz.five = !!quiz.five;

  const save = () => setQuiz(quiz);
  const who = i => ((i + (quiz.off || 0)) % 2 === 0) ? 'boy' : 'girl';
  const charEl = $('#char'), optsEl = $('#opts'), fbEl = $('#fb'), pathEl = $('#path'), ribbon = $('#ribbon');
  let timerId = null, locked = false, warned = false, lowShown = false, bankUsed = false;
  let advId = null, advReady = false, ribId = null, dots = [], lastErr = '';

  preloadChars(['thinking', 'correct', 'oops', 'timelow']);   // no hiccup when the pose changes

  // ---------- server call with a timeout (a slow network can never hang the quiz) ----------
  async function rpc(fn, args, ms) {
    const ctrl = new AbortController();
    const tid = setTimeout(() => ctrl.abort(), ms || 9000);
    try {
      let q = sb.rpc(fn, args);
      if (q.abortSignal) q = q.abortSignal(ctrl.signal);
      return await q;
    } catch (e) {
      return { data: null, error: { message: String((e && e.message) || e) } };
    } finally { clearTimeout(tid); }
  }

  // ---------- progress path: dots + moving crescent moon ----------
  function buildPath() {
    pathEl.style.setProperty('--n', quiz.total);
    pathEl.innerHTML = '<i class="moon">🌙</i>';
    dots = [];
    for (let i = 0; i < quiz.total; i++) { const d = document.createElement('span'); d.className = 'dot'; pathEl.appendChild(d); dots.push(d); }
  }
  function paintPath() {
    dots.forEach((d, i) => {
      const m = quiz.marks[i];
      d.className = 'dot' + (m === 1 ? ' star' : (m === 0 ? ' star soft' : (i === quiz.index ? ' cur' : '')));
    });
    pathEl.style.setProperty('--i', Math.min(quiz.index, quiz.total - 1));
  }

  // ---------- timer (always computed from timestamps, never by counting ticks) ----------
  function timeInfo() {
    const el = (Date.now() - quiz.qStart) / 1000;
    const own = quiz.timePerQ - el;
    const left = own > 0 ? own : quiz.bank - (el - quiz.timePerQ); // own time first, then silently the saved bank
    return { left, el };
  }
  function paint(left) {
    $('#ttext').textContent = fmtTime(left);
    const ratio = Math.max(0, Math.min(1, left / quiz.timePerQ));
    const f = $('#tfill');
    f.style.width = (ratio * 100) + '%';
    f.className = ratio > 0.5 ? '' : (ratio > 0.2 ? 'yellow' : 'red');
  }
  function tick() {
    if (locked) return;
    const t = timeInfo();
    if (t.left <= 0) { timeUp(); return; }
    if (!bankUsed && t.el > quiz.timePerQ && quiz.bank > 0) { bankUsed = true; playSfx('bankUse', 0.5); } // saved seconds added, silently
    paint(t.left);
    const w = who(quiz.index);
    if (t.left > 10.5 && lowShown) { lowShown = false; warned = false; stopSfx('timerWarning'); setChar(charEl, 'thinking', w); }
    if (t.left <= 10 && !lowShown) { lowShown = true; setChar(charEl, 'timelow', w); }
    if (t.left <= 9.2 && !warned) { warned = true; playSfx('timerWarning'); }
  }
  function startTimer() { clearInterval(timerId); tick(); timerId = setInterval(tick, 200); }
  function stopTimer() { clearInterval(timerId); timerId = null; stopSfx('timerWarning'); }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && !locked) tick(); });

  // ---------- answer check (safe to retry: the server keeps the first answer) ----------
  async function submit(qid, key, secs, forever) {
    for (let i = 0; forever || i < 3; i++) {
      const { data, error } = await rpc('submit_answer', {
        p_attempt_id: quiz.attemptId, p_question_id: qid, p_selected_option: key, p_time_taken: secs
      }, 9000);
      if (!error && data) return data;
      lastErr = (error && error.message) || 'No response';
      console.error('[submit_answer]', lastErr);
      if (i === 0) toast('Connection problem… trying again');
      await sleep(900);
    }
    return null;
  }

  // ---------- finishing ----------
  function buildLocalResult(err) {
    let correct = 0;
    const review = quiz.questions.map((q, i) => {
      const a = quiz.answers[i] || {}, r = a.r || {};
      const txt = k => { const o = (q.options || []).find(o => o.key === k); return o ? o.text : ''; };
      const ok = !!r.is_correct; if (ok) correct++;
      return {
        pos: i + 1, question_id: q.id, question_text: q.question_text,
        selected_option: a.key || null, selected_text: a.key ? txt(a.key) : '',
        correct_option: r.correct_option || null, correct_text: r.correct_option ? txt(r.correct_option) : '',
        is_correct: ok, explanation: r.explanation || null
      };
    });
    const total = quiz.total, marks = total * 10, score = correct * 10;
    return {
      local: true, error: err, attempt_id: quiz.attemptId, total_questions: total,
      correct_count: correct, wrong_count: total - correct, score, total_marks: marks,
      percentage: marks ? Math.round(score * 10000 / marks) / 100 : 0, review
    };
  }

  async function finishQuiz() {
    stopSfx('timerWarning');
    const ov = document.createElement('div'); ov.className = 'overlay';
    ov.innerHTML = '<div><span>Calculating your result…</span><small></small></div>';
    $('.stage').appendChild(ov);
    const errEl = ov.querySelector('small');
    let err = '';
    for (let i = 0; i < 3; i++) {
      const { data, error } = await rpc('finish_quiz', { p_attempt_id: quiz.attemptId }, 12000);
      if (!error && data) {
        setResult(data); quiz.finished = true; save(); go('result.html', 150); return;
      }
      err = (error && error.message) || 'Empty response';
      console.error('[finish_quiz]', err);
      errEl.textContent = err;               // the real reason is shown on screen
      await sleep(1500);
    }
    // the server could not calculate: show the result from the answers already checked
    setResult(buildLocalResult(err)); quiz.finished = true; save(); go('result.html', 150);
  }

  // ---------- streak ribbon ----------
  function showRibbon(n) {
    ribbon.textContent = n + ' in a row!';
    ribbon.hidden = false;
    ribbon.classList.remove('show'); void ribbon.offsetWidth; ribbon.classList.add('show');
    clearTimeout(ribId);
    ribId = setTimeout(() => { ribbon.hidden = true; ribbon.classList.remove('show'); }, 1500);
  }

  // ---------- rendering ----------
  function render() {
    const i = quiz.index, q = quiz.questions[i], w = who(i);
    $('#qcount').textContent = 'Question ' + (i + 1) + ' / ' + quiz.total;
    paintPath();
    $('#qtext').textContent = q.question_text;
    const card = $('#qcard'); card.classList.remove('in'); void card.offsetWidth; card.classList.add('in');
    optsEl.innerHTML = '';
    (q.options || []).forEach((o, idx) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'opt'; b.dataset.key = o.key; b.dataset.sfx = 'select'; b.dir = 'auto';
      b.innerHTML = '<span class="let"></span><span class="txt"></span>';
      b.querySelector('.let').textContent = 'ABCD'[idx];
      b.querySelector('.txt').textContent = o.text;
      b.onclick = () => choose(o.key);
      optsEl.appendChild(b);
    });
    fbEl.hidden = true;
    setChar(charEl, 'thinking', w);
    locked = false; warned = false; lowShown = false; bankUsed = false; advReady = false;
  }

  function showFeedback(r, key, timedOut, silent, five) {
    const w = who(quiz.index), ok = !!r.is_correct;
    advReady = true;
    let chosen = null;
    optsEl.querySelectorAll('.opt').forEach(b => {
      b.disabled = true;
      b.classList.remove('picked', 'dim');
      if (b.dataset.key === r.correct_option) { b.classList.add('correct'); if (!ok) b.classList.add('glow'); }
      else if (key && b.dataset.key === key) b.classList.add('wrong');
      else b.classList.add('dim');
      if (key && b.dataset.key === key) chosen = b;
    });
    fbEl.hidden = false;
    fbEl.className = 'fb ' + (ok ? 'ok' : 'no');
    fbEl.innerHTML = '<b></b><span></span><small class="tap">Tap to continue</small>';
    fbEl.querySelector('b').textContent = ok ? "Mashaa'Allah! Correct ✓" : (timedOut ? "Time's up!" : 'Oops, not quite.');
    fbEl.querySelector('span').textContent = r.explanation || '';
    setChar(charEl, ok ? 'correct' : 'oops', w);
    paintPath();

    if (silent) return;
    if (ok && chosen) FX.sparkBurst(chosen, 10);

    // exactly one answer sound
    if (!ok) playSfx('wrong');
    else if (five) { playSfx('resultGood', 0.6); FX.confetti('tiny'); }   // 5 in a row, once per quiz
    else if (quiz.streak >= 4) playSfx('streak3');
    else if (quiz.streak === 3) playSfx('streak2');
    else if (quiz.streak === 2) playSfx('streak1');
    else playSfx('correct');

    // streak badge
    if (ok && quiz.streak >= 2) {
      showRibbon(quiz.streak);
      if (!five) setTimeout(() => playSfx('hint'), 450);
    }
  }
  const fbDuration = r => r.explanation ? FEEDBACK_MS_EXPL : FEEDBACK_MS;

  async function choose(key) {
    if (locked) return;
    locked = true; stopTimer();
    const clickAt = Date.now();
    const q = quiz.questions[quiz.index], t = timeInfo();
    // instant reaction: the chosen option lights up while the server checks it
    optsEl.querySelectorAll('.opt').forEach(b => { b.disabled = true; b.classList.add(b.dataset.key === key ? 'picked' : 'dim'); });

    const r = await submit(q.id, key, Math.round(t.el), false);
    if (!r) {
      // could not check: give the time back and let the student answer again
      quiz.qStart += Date.now() - clickAt; save();
      optsEl.querySelectorAll('.opt').forEach(b => { b.disabled = false; b.classList.remove('picked', 'dim'); });
      toast('Could not check your answer. ' + lastErr, 4000);
      locked = false; startTimer(); return;
    }
    const ok = !!r.is_correct;
    quiz.marks[quiz.index] = ok ? 1 : 0;
    quiz.answers[quiz.index] = { key, r };
    quiz.streak = ok ? quiz.streak + 1 : 0;
    let five = false;
    if (ok && quiz.streak === 5 && !quiz.five) { quiz.five = true; five = true; }
    // time bank: unused seconds are saved (invisible); seconds taken from the bank are removed
    if (t.el <= quiz.timePerQ) {
      const saved = quiz.timePerQ - t.el;
      quiz.bank += saved;
      if (saved >= 3) setTimeout(() => playSfx('bankSave', 0.5), 700);
    } else quiz.bank = Math.max(0, quiz.bank - (t.el - quiz.timePerQ));
    quiz.feedback = { r, key, timedOut: false, at: Date.now() };
    save();
    showFeedback(r, key, false, false, five);
    advId = setTimeout(advance, fbDuration(r));
  }

  async function timeUp() {
    if (locked) return;
    locked = true; stopTimer();
    const q = quiz.questions[quiz.index], t = timeInfo();
    optsEl.querySelectorAll('.opt').forEach(b => { b.disabled = true; b.classList.add('dim'); });
    paint(0);
    playSfx('timeUp');                                   // plays right away
    const r = await submit(q.id, null, Math.round(t.el), true); // skipped = wrong, 0 marks
    quiz.bank = 0; quiz.marks[quiz.index] = 0; quiz.streak = 0;
    quiz.answers[quiz.index] = { key: null, r };
    quiz.feedback = { r, key: null, timedOut: true, at: Date.now() };
    save();
    showFeedback(r, null, true, true, false);            // silent: timeUp already played
    advId = setTimeout(advance, fbDuration(r));
  }

  // moves to the next question (by timer, or when the student taps the feedback box)
  function advance() {
    if (!advReady) return;
    advReady = false; clearTimeout(advId);
    next();
  }
  fbEl.addEventListener('click', advance);

  function next() {
    quiz.index++; quiz.feedback = null;
    if (quiz.index >= quiz.total) { save(); finishQuiz(); return; }
    quiz.qStart = Date.now(); save();
    render(); startTimer();
    // new question sound: A/B alternate, the final question has its own sound
    playSfx(quiz.index === quiz.total - 1 ? 'lastQuestion' : (quiz.index % 2 === 0 ? 'questionA' : 'questionB'));
  }

  $('#quit').onclick = () => {
    if (confirm('Leave this quiz? Your progress will be lost.')) { stopTimer(); clearTimeout(advId); clearQuiz(); clearResult(); go('category.html'); }
  };

  // ---------- animated start / resume after refresh ----------
  async function runStartCountdown() {
    const ov = document.createElement('div');
    ov.className = 'cine';
    ov.setAttribute('role', 'dialog');
    ov.setAttribute('aria-modal', 'true');
    ov.setAttribute('aria-label', 'Quiz countdown');
    ov.innerHTML =
      '<div class="cine-floor"></div><div class="cine-flare"></div>' +
      '<div class="cine-core">' +
        '<svg class="cine-ring" viewBox="0 0 100 100" aria-hidden="true"><circle class="cine-track" cx="50" cy="50" r="46"/><circle class="cine-sweep" cx="50" cy="50" r="46" pathLength="100"/></svg>' +
        '<i class="cine-wave"></i><strong class="cine-num" aria-live="assertive"></strong>' +
      '</div>' +
      '<button class="cine-start" type="button" data-sfx="none">Start quiz</button>' +
      '<div class="cine-flash"></div>';
    $('.stage').appendChild(ov);

    const num = ov.querySelector('.cine-num');
    const startBtn = ov.querySelector('.cine-start');

    // Audio needs a real tap: browsers block autoplay after page navigation.
    await new Promise(resolve => startBtn.addEventListener('click', resolve, { once: true }));
    startBtn.disabled = true;
    try { playSfx('countdown'); } catch (e) {}

    // sfx-countdown.mp3 has one hit at 0s, 1s, 2s and 3s
    const t0 = performance.now();
    const steps = ['3', '2', '1', 'GO!'];
    for (let i = 0; i < steps.length; i++) {
      num.textContent = steps[i];
      ov.classList.remove('beat');
      void ov.offsetWidth; // restart the animations
      ov.dataset.phase = steps[i];
      ov.classList.add('beat');
      await sleep(Math.max(0, t0 + (i + 1) * 1000 - performance.now()));
    }
    ov.classList.add('cine-out');
    await sleep(350);
    ov.remove();
  }

  buildPath();
  if (quiz.index >= quiz.total) { finishQuiz(); return; }
  render();
  if (quiz.feedback) {
    locked = true;
    const fb = quiz.feedback;
    showFeedback(fb.r, fb.key, fb.timedOut, true, false);
    advId = setTimeout(advance, Math.max(400, fbDuration(fb.r) - (Date.now() - fb.at)));
  } else if (!quiz.started || quiz.introPending) {
    // The question timer starts only after the animated intro has finished.
    quiz.started = true;
    quiz.introPending = true;
    quiz.qStart = null;
    save();
    runStartCountdown().then(() => {
      quiz.introPending = false;
      quiz.qStart = Date.now();
      save();
      startTimer();
    });
  } else {
    if (quiz.qStart == null) { quiz.qStart = Date.now(); save(); }
    bankUsed = (Date.now() - quiz.qStart) / 1000 > quiz.timePerQ;
    startTimer();
  }
})();
