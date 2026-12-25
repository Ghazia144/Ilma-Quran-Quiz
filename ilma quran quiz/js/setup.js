(function () {
  const st = getStudent(), sel = getSel();
  if (!st) { location.replace('details.html'); return; }
  if (!sel || !sel.category_id) { location.replace('category.html'); return; }

  setChar($('#char'), 'book');
  $('#catname').textContent = sel.category_name || '';
  $('#back').onclick = () => go('category.html');

  const COUNTS = [5, 10, 15, 20];
  let avail = { basic: 0, intermediate: 0, advanced: 0 };
  let count = sel.count || 0, level = sel.difficulty || '';
  const cEl = $('#counts'), lEl = $('#levels'), msg = $('#msg'), start = $('#start'), sum = $('#sum');

  COUNTS.forEach(n => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'choice'; b.dataset.sfx = 'select'; b.dataset.n = n; b.textContent = n;
    b.onclick = () => { count = n; update(); };
    cEl.appendChild(b);
  });
  Object.keys(DIFFICULTY).forEach(k => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'choice'; b.dataset.sfx = 'select'; b.dataset.k = k;
    b.innerHTML = '<span></span><small></small>';
    b.firstChild.textContent = DIFFICULTY[k].label;
    b.onclick = () => { level = k; update(); };
    lEl.appendChild(b);
  });

  function update() {
    msg.textContent = '';
    lEl.querySelectorAll('.choice').forEach(b => {
      const k = b.dataset.k, a = avail[k] || 0;
      b.disabled = a < COUNTS[0];
      b.querySelector('small').textContent = DIFFICULTY[k].secs + 's per question · ' + (a < COUNTS[0] ? 'not enough questions' : a + ' available');
      b.setAttribute('aria-pressed', String(level === k));
    });
    if (level && (avail[level] || 0) < COUNTS[0]) level = '';
    cEl.querySelectorAll('.choice').forEach(b => {
      const n = Number(b.dataset.n);
      b.disabled = !!level && n > (avail[level] || 0);
      b.setAttribute('aria-pressed', String(count === n));
    });
    if (level && count > (avail[level] || 0)) { count = 0; msg.textContent = 'That level has fewer questions. Pick a smaller number.'; cEl.querySelectorAll('.choice').forEach(b => b.setAttribute('aria-pressed', 'false')); }

    const ok = !!level && count > 0;
    sum.hidden = !ok;
    if (ok) {
      $('#sQ').textContent = count;
      $('#sT').textContent = fmtTime(count * DIFFICULTY[level].secs);
      $('#sM').textContent = count * 10;
    }
    start.disabled = !ok;
  }

  async function loadCounts() {
    const { data, error } = await sb.rpc('count_questions', { p_category_id: sel.category_id });
    if (error) { msg.textContent = 'Could not load questions. Check your internet and refresh.'; return; }
    (data || []).forEach(r => { avail[String(r.difficulty || '').toLowerCase()] = Number(r.question_count) || 0; });
    update();
  }

  start.onclick = async () => {
    if (start.disabled) return;
    start.disabled = true; start.textContent = 'Preparing…';
    const { data, error } = await sb.rpc('start_quiz', {
      p_student_name: st.name, p_state: st.state, p_age: st.age, p_course: st.course,
      p_category_id: sel.category_id, p_difficulty: level, p_question_count: count, p_device_id: getDeviceId()
    });
    if (error || !data || !data.attempt_id) {
      toast('Could not start the quiz. Please try again.');
      start.textContent = 'Start Quiz'; update(); return;
    }
    setSel({ category_id: sel.category_id, category_name: sel.category_name, count, difficulty: level });
    clearResult();
    setQuiz({
      attemptId: data.attempt_id, timePerQ: data.time_per_q, total: data.total_questions, questions: data.questions,
      index: 0, qStart: null, bank: 0, feedback: null, finished: false, started: false, off: Math.random() < 0.5 ? 0 : 1,
      marks: [], streak: 0, five: false
    });
    go('quiz.html', null, true);   // pop (button) then whoosh
  };

  update();
  loadCounts();
})();