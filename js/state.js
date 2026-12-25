// Shared helpers: session state, navigation, small utilities
const Store = {
  get(k, d = null) { try { const v = sessionStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
  set(k, v) { try { sessionStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
  del(k) { try { sessionStorage.removeItem(k); } catch (e) {} }
};
const K = { student: 'iqq_student', sel: 'iqq_sel', quiz: 'iqq_quiz', result: 'iqq_result' };

const getStudent = () => Store.get(K.student);
const setStudent = s => Store.set(K.student, s);
const getSel = () => Store.get(K.sel);
const setSel = s => Store.set(K.sel, s);
const getQuiz = () => Store.get(K.quiz);
const setQuiz = q => Store.set(K.quiz, q);
const clearQuiz = () => Store.del(K.quiz);
const getResult = () => Store.get(K.result);
const setResult = r => Store.set(K.result, r);
const clearResult = () => Store.del(K.result);

const DIFFICULTY = {
  basic: { label: 'Basic', secs: 60 },
  intermediate: { label: 'Intermediate', secs: 40 },
  advanced: { label: 'Advanced', secs: 30 }
};

function getDeviceId() {
  try {
    let id = localStorage.getItem('iqq_device');
    if (!id) {
      id = (crypto.randomUUID ? crypto.randomUUID() : 'd' + Date.now() + Math.random().toString(36).slice(2));
      localStorage.setItem('iqq_device', id);
    }
    return id;
  } catch (e) { return null; }
}

const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtTime = sec => { sec = Math.max(0, Math.ceil(sec)); return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0'); };
const sleep = ms => new Promise(r => setTimeout(r, ms));

// Page change. whoosh=true plays the "whoosh" sound shortly after a Next/Start tap.
function go(url, delay, whoosh) {
  delay = delay || (whoosh ? 450 : 230);
  if (typeof stopLong === 'function') stopLong();          // stop timerWarning, result sounds etc.
  if (whoosh && typeof playSfx === 'function') setTimeout(() => playSfx('whoosh'), 150);
  const sc = $('.scene');
  if (sc) sc.classList.add('leaving');
  setTimeout(() => { location.href = url; }, delay);
}
window.addEventListener('pageshow', e => { if (e.persisted) { const sc = $('.scene'); if (sc) sc.classList.remove('leaving'); } });

function toast(msg, ms = 2600) {
  const t = document.createElement('div');
  t.className = 'toast'; t.textContent = msg;
  ($('.stage') || document.body).appendChild(t);
  setTimeout(() => t.remove(), ms);
}