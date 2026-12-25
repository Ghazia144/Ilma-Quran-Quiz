(function () {
  const COURSES = ['Noor of Seerahh', 'Quran Reading', 'Quran Translation', 'Quran Memorization', 'Tajwid o Tarteel',
    'Islam for Kids', '40-Hadith & Storytelling', 'Basics of Islam', 'Tafsir ul Quran', 'Qaida For Beginners'];
  const f = $('#f'), nameEl = $('#name'), stt = $('#state'), age = $('#age'), course = $('#course'),
        next = $('#next'), ageHint = $('#ageHint'), meter = $('#meter');
  const fld = { name: nameEl.closest('.fld'), state: stt.closest('.fld'), age: age.closest('.fld'), course: course.closest('.fld') };

  setChar($('#char'), 'welcome');
  COURSES.forEach(c => { const o = document.createElement('option'); o.value = c; o.textContent = c; course.appendChild(o); });

  const s = getStudent();
  if (s) { nameEl.value = s.name || ''; stt.value = s.state || ''; age.value = s.age || ''; course.value = s.course || ''; }

  function ageOk() { const a = Number(age.value); return age.value !== '' && Number.isInteger(a) && a >= 5 && a <= 80; }
  function check() {
    const ok = {
      name: nameEl.value.trim().length >= 2,
      state: stt.value.trim().length >= 2,
      age: ageOk(),
      course: course.value !== ''
    };
    let n = 0;
    Object.keys(ok).forEach(k => { fld[k].classList.toggle('good', ok[k]); if (ok[k]) n++; });
    meter.style.width = (n / 4 * 100) + '%';
    ageHint.textContent = (age.value !== '' && !ageOk()) ? 'Age must be between 5 and 80.' : '';
    next.disabled = n < 4;
  }
  f.addEventListener('input', check);
  f.addEventListener('change', check);
  course.addEventListener('change', () => { try { playSfx('select'); } catch (e) {} });
  check();

  f.addEventListener('submit', e => {
    e.preventDefault();
    if (next.disabled) return;
    setStudent({ name: nameEl.value.trim(), state: stt.value.trim(), age: Number(age.value), course: course.value });
    Store.del(K.sel); clearQuiz(); clearResult();
    go('category.html', null, true);   // pop (button) then whoosh
  });
})();