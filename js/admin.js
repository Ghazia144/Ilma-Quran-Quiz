// Ilma Quran Quiz - admin panel (one file, page chosen by <body data-page>)
(async function () {
  const $ = (s, r = document) => r.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const page = document.body.dataset.page, app = $('#app'), dlg = $('#dlg');
  const LEVELS = ['basic', 'intermediate', 'advanced'], KEYS = ['A', 'B', 'C', 'D'];
  const opts = (list, sel, all) => (all ? `<option value="">${all}</option>` : '') +
    list.map(([v, t]) => `<option value="${esc(v)}"${String(v) === String(sel) ? ' selected' : ''}>${esc(t)}</option>`).join('');
  const must = ({ data, error }) => { if (error) throw error; return data; };
  // Supabase returns at most 1000 rows per request
  async function all(make) {
    let out = [];
    for (let from = 0; ; from += 1000) {
      const d = must(await make().range(from, from + 999));
      out = out.concat(d);
      if (d.length < 1000) return out;
    }
  }
  const fail = e => alert(e.message || e);
  const isAdmin = async () => (await sb.rpc('is_admin')).data === true;
  const { data: { session } } = await sb.auth.getSession();

  if (page === 'login') {
    if (session && await isAdmin()) return location.replace('dashboard.html');
    app.innerHTML = `<form class="card login"><h2>Admin Login</h2><input type="email" placeholder="Email" required><p></p><input type="password" placeholder="Password" required><p class="err"></p><button class="main">Login</button><p><button type="button" id="new">First time? Create account</button></p></form>`;
    $('#new').onclick = async () => {
      const [email, password] = $$('input').map(i => i.value), msg = $('.err');
      if (!$('form').reportValidity()) return;
      if (password.length < 8) return msg.textContent = 'Use at least 8 characters for the password.';
      const { error } = await sb.auth.signUp({ email, password, options: { emailRedirectTo: location.href } });
      msg.textContent = error ? error.message : 'Check your email, click the confirm link, then login here.';
    };
    $('form').onsubmit = async e => {
      e.preventDefault();
      const [email, password] = $$('input').map(i => i.value), msg = $('.err');
      const { error } = await sb.auth.signInWithPassword({ email, password });
      if (error) return msg.textContent = error.message;
      if (!await isAdmin()) { await sb.auth.signOut(); return msg.textContent = 'This account is not an admin (check 02_admin.sql).'; }
      location.replace('dashboard.html');
    };
    return;
  }
  if (!session || !await isAdmin()) return location.replace('login.html');
  app.innerHTML = `<nav>${['dashboard', 'questions', 'scores', 'account'].map(p => `<a href="${p}.html" class="${p === page ? 'on' : ''}">${p[0].toUpperCase() + p.slice(1)}</a>`).join('')}<button id="out">Logout</button></nav><section id="view">Loading…</section>`;
  $('#out').onclick = async () => { await sb.auth.signOut(); location.replace('login.html'); };

     const nav = $('nav'), menu = document.createElement('div'), burger = document.createElement('button');
  menu.className = 'menu';
  menu.append(...nav.children);
  burger.id = 'burger';
  burger.type = 'button';
  burger.textContent = '☰';
  burger.setAttribute('aria-label', 'Menu');
  nav.innerHTML = '<div class="brand"><span><img src="../assets/logo.svg" alt="Ilma Quran logo"></span><b>Ilma Quran Quiz Panel</b></div>';
  nav.append(menu, burger);
  const toggle = open => {
    nav.classList.toggle('open', open);
    burger.textContent = open ? '✕' : '☰';
    burger.setAttribute('aria-expanded', open);
  };
  burger.onclick = () => toggle(!nav.classList.contains('open'));
  nav.addEventListener('click', e => { if (e.target === nav) toggle(false); });
  
  const view = $('#view');

  try {
    const cats = must(await sb.from('categories').select('id,name').order('sort_order'));
    const catName = Object.fromEntries(cats.map(c => [c.id, c.name]));
    const catList = cats.map(c => [c.id, c.name]), lvList = LEVELS.map(l => [l, l]);
    ({ dashboard, questions, scores, account })[page]({ cats, catName, catList, lvList });
  } catch (e) { view.textContent = e.message; }

  async function account() {
    const me = session.user.email.toLowerCase();
    view.innerHTML = `<form class="card" id="pw"><h3>Change password</h3><div class="row"><input type="password" minlength="8" placeholder="New password" required><input type="password" minlength="8" placeholder="Repeat new password" required><button class="main">Change</button></div></form>
      <div class="card"><h3>Who can open this panel</h3><div id="list"></div><form class="row" id="adm"><input type="email" placeholder="New admin email" required><button class="main">Add admin</button></form>
      <p>After adding an email, that person opens the login page and taps "First time? Create account".</p></div>`;
    $('#pw').onsubmit = async e => {
      e.preventDefault();
      const [a, b] = [...e.target.querySelectorAll('input')].map(i => i.value);
      if (a !== b) return alert('The two passwords do not match.');
      const { error } = await sb.auth.updateUser({ password: a });
      if (error) return fail(error);
      e.target.reset(); alert('Password changed.');
    };
    async function load() {
      const { data, error } = await sb.rpc('list_admins');
      if (error) return fail(error);
      $('#list').innerHTML = data.map(x => `<p>${esc(x)} ${x === me ? '(you)' : `<button class="bad" data-e="${esc(x)}">Remove</button>`}</p>`).join('');
    }
    $('#list').onclick = async e => {
      const email = e.target.dataset.e;
      if (!email || !confirm('Remove access for ' + email + '?')) return;
      const { error } = await sb.rpc('remove_admin', { p_email: email });
      if (error) return fail(error);
      load();
    };
    $('#adm').onsubmit = async e => {
      e.preventDefault();
      const { error } = await sb.rpc('add_admin', { p_email: e.target.querySelector('input').value });
      if (error) return fail(error);
      e.target.reset(); load();
    };
    await load();
  }

  async function dashboard({ cats }) {
    const [qs, at] = await Promise.all([
      all(() => sb.from('questions').select('category_id,difficulty').eq('active', true).order('id')),
      all(() => sb.from('attempts').select('percentage,status').order('id'))]);
    const done = at.filter(a => a.status === 'completed');
    const avg = done.length ? Math.round(done.reduce((s, a) => s + Number(a.percentage), 0) / done.length) + '%' : '-';
    view.innerHTML = `<div class="stats"><div class="card">Total attempts<b>${at.length}</b></div><div class="card">Average score (completed)<b>${avg}</b></div></div>
      <p>Active questions. Red means fewer than 20.</p><div class="wrap"><table><tr><th>Category</th>${LEVELS.map(l => `<th>${l}</th>`).join('')}</tr>
      ${cats.map(c => `<tr><td>${esc(c.name)}</td>${LEVELS.map(l => { const n = qs.filter(q => q.category_id === c.id && String(q.difficulty).toLowerCase() === l).length; return `<td class="${n < 20 ? 'low' : ''}">${n}</td>`; }).join('')}</tr>`).join('')}</table></div>`;
  }

  // The database check rules may want "a" or "A", "basic" or "Basic": try each until one is accepted
  async function write(rows, run) {
    const cap = s => s[0].toUpperCase() + s.slice(1);
    let res;
    for (const ans of [s => s.toUpperCase(), s => s.toLowerCase()])
      for (const lv of [s => s.toLowerCase(), cap]) {
        res = await run(rows.map(r => ({ ...r, correct_option: ans(r.correct_option), difficulty: lv(r.difficulty) })));
        if (res.error?.code !== '23514') return res;
      }
    return res;
  }

  async function questions({ catName, catList, lvList }) {
    let rows = [];
    view.innerHTML = `<div class="row"><select id="fc">${opts(catList, '', 'All categories')}</select><select id="fl">${opts(lvList, '', 'All levels')}</select>
      <select id="fa">${opts([['true', 'Active'], ['false', 'Inactive']], '', 'Any status')}</select><input id="fs" placeholder="Search question"><button class="main" id="add">Add question</button>
      <label>CSV upload <input type="file" id="csv" accept=".csv"></label></div><div id="prev"></div><p id="n"></p><div class="wrap"><table id="t"></table></div>`;
    const load = async () => { rows = await all(() => sb.from('questions').select('*').order('id', { ascending: false })); draw(); };
    function draw() {
      const c = $('#fc').value, l = $('#fl').value, a = $('#fa').value, s = $('#fs').value.trim().toLowerCase();
      const list = rows.filter(q => (!c || String(q.category_id) === c) && (!l || String(q.difficulty).toLowerCase() === l) && (!a || String(q.active) === a) && q.question_text.toLowerCase().includes(s));
      $('#n').textContent = `${list.length} of ${rows.length} questions`;
      $('#t').innerHTML = `<tr><th>Question</th><th>Category</th><th>Level</th><th>Answer</th><th>Active</th><th></th></tr>` + list.map(q => `<tr data-id="${q.id}"><td dir="auto">${esc(q.question_text)}</td><td>${esc(catName[q.category_id])}</td><td>${esc(q.difficulty)}</td><td dir="auto">${esc(q.correct_option)}. ${esc(q['option_' + String(q.correct_option).trim().toLowerCase()])}</td><td><input type="checkbox" ${q.active ? 'checked' : ''}></td><td><button data-a="edit">Edit</button> <button class="bad" data-a="del">Delete</button></td></tr>`).join('');
    }
    $$('#fc,#fl,#fa,#fs').forEach(el => el.oninput = draw);
    const find = el => rows.find(q => String(q.id) === el.closest('tr').dataset.id);
    $('#t').onchange = async e => {
      const q = find(e.target), { error } = await sb.from('questions').update({ active: e.target.checked }).eq('id', q.id);
      if (error) fail(error); else q.active = e.target.checked;
      draw();
    };
    $('#t').onclick = async e => {
      const act = e.target.dataset.a; if (!act) return;
      const q = find(e.target);
      if (act === 'edit') return form(q);
      if (!confirm('Delete this question permanently?')) return;
      const { error } = await sb.from('questions').delete().eq('id', q.id);
      if (error) return fail(error.code === '23503' ? 'Students have already answered this question. Untick Active to hide it instead.' : error);
      load();
    };
    function form(q = { active: true, difficulty: 'basic', correct_option: 'A' }) {
      const area = (n, t, req) => `<label>${t}<textarea name="${n}" dir="auto" ${req ? 'required' : ''}>${esc(q[n])}</textarea></label>`;
      dlg.innerHTML = `<form><label>Category<select name="category_id">${opts(catList, q.category_id)}</select></label><label>Level<select name="difficulty">${opts(lvList, String(q.difficulty).toLowerCase())}</select></label>
        ${area('question_text', 'Question', 1)}${KEYS.map(k => area('option_' + k.toLowerCase(), 'Option ' + k, k < 'C')).join('')}
        <label>Correct option<select name="correct_option">${opts(KEYS.map(k => [k, k]), String(q.correct_option).trim().toUpperCase())}</select></label>${area('explanation', 'Explanation')}
        <div class="row"><button class="main">Save</button><button type="button" id="x">Cancel</button></div></form>`;
      dlg.showModal();
      $('#x').onclick = () => dlg.close();
      $('form', dlg).onsubmit = async e => {
        e.preventDefault();
        const v = Object.fromEntries([...new FormData(e.target)].map(([k, x]) => [k, x.trim() || null]));
        if (!v.question_text || !v['option_' + v.correct_option.toLowerCase()]) return alert('Question and the correct option cannot be empty.');
        const { error } = await write([v], ([row]) => q.id ? sb.from('questions').update(row).eq('id', q.id) : sb.from('questions').insert({ ...row, active: true }));
        if (error) return fail(error);
        dlg.close(); load();
      };
    }
    $('#add').onclick = () => form();
    $('#csv').onchange = async e => {
      const file = e.target.files[0]; if (!file) return;
      const [head = [], ...body] = parseCSV(await file.text()); e.target.value = '';
      const cols = head.map(h => h.trim().toLowerCase());
      const need = ['category', 'difficulty', 'question', 'option_a', 'option_b', 'option_c', 'option_d', 'correct_option', 'explanation'];
      const missing = need.filter(n => !cols.includes(n));
      if (missing.length) return alert('Missing columns: ' + missing.join(', '));
      const norm = s => String(s).trim().replace(/\s+/g, ' ').toLowerCase();
      const seen = new Set(rows.map(q => q.category_id + '|' + norm(q.question_text)));
      const good = [], bad = []; let dup = 0;
      body.forEach((r, i) => {
        const g = n => (r[cols.indexOf(n)] || '').trim();
        const cat = catList.find(c => norm(c[1]) === norm(g('category'))), lv = norm(g('difficulty')), ans = g('correct_option').toUpperCase(), why = [];
        if (!cat) why.push('unknown category');
        if (!LEVELS.includes(lv)) why.push('bad difficulty');
        if (!g('question')) why.push('empty question');
        if (!g('option_a') || !g('option_b')) why.push('option A and B required');
        if (!KEYS.includes(ans) || !g('option_' + ans.toLowerCase())) why.push('bad correct_option');
        if (why.length) return bad.push(`Row ${i + 2}: ${why.join(', ')}`);
        const key = cat[0] + '|' + norm(g('question'));
        if (seen.has(key)) return dup++;
        seen.add(key);
        good.push({ category_id: cat[0], difficulty: lv, question_text: g('question'), option_a: g('option_a'), option_b: g('option_b'), option_c: g('option_c') || null, option_d: g('option_d') || null, correct_option: ans, explanation: g('explanation') || null, active: true });
      });
      const box = $('#prev');
      box.innerHTML = `<div class="card"><b>${good.length} ready, ${dup} duplicates skipped, ${bad.length} rows with errors</b><div class="err">${bad.map(esc).join('<br>')}</div>
        <ul>${good.slice(0, 5).map(q => `<li dir="auto">${esc(q.question_text)} (${esc(catName[q.category_id])}, ${q.difficulty}, ${q.correct_option})</li>`).join('')}</ul>
        <button class="main" id="go" ${good.length ? '' : 'disabled'}>Import ${good.length}</button> <button id="no">Close</button></div>`;
      $('#no').onclick = () => box.innerHTML = '';
      $('#go').onclick = async ev => {
        ev.target.disabled = true; let done = 0, err = '';
        for (let i = 0; i < good.length && !err; i += 200) {
          const part = good.slice(i, i + 200), { error } = await write(part, list => sb.from('questions').insert(list));
          if (error) err = error.message; else done += part.length;
        }
        box.innerHTML = `<div class="card">Imported ${done}, duplicates skipped ${dup}, error rows ${bad.length}. <span class="err">${esc(err)}</span></div>`;
        load();
      };
    };
    await load();
  }

  function parseCSV(text) {
    const rows = [[]]; let cell = '', quoted = false;
    text = text.replace(/^\uFEFF/, '');
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (quoted) { if (c !== '"') cell += c; else if (text[i + 1] === '"') { cell += '"'; i++; } else quoted = false; }
      else if (c === '"') quoted = true;
      else if (c === ',') { rows.at(-1).push(cell); cell = ''; }
      else if (c === '\n') { rows.at(-1).push(cell); cell = ''; rows.push([]); }
      else if (c !== '\r') cell += c;
    }
    rows.at(-1).push(cell);
    return rows.filter(r => r.some(x => x.trim()));
  }

  async function scores({ catName, catList, lvList }) {
    const SIZE = 25; let pg = 0, sort = 'started_at', asc = false, run = 0;
    const COLS = [['student_name', 'Student'], ['state', 'State'], ['age', 'Age'], ['course', 'Course'], ['category_id', 'Category'], ['difficulty', 'Level'], ['score', 'Score'], ['percentage', '%'], ['status', 'Status'], ['started_at', 'Date']];
    view.innerHTML = `<div class="row"><select id="fc">${opts(catList, '', 'All categories')}</select><select id="fl">${opts(lvList, '', 'All levels')}</select>
      <select id="fst">${opts([['completed', 'Completed'], ['in_progress', 'In progress']], '', 'Any status')}</select>
      <label>From <input type="date" id="d1"></label><label>To <input type="date" id="d2"></label><input id="fs" placeholder="Search student"><button class="main" id="exp">Export CSV</button></div>
      <div class="wrap"><table id="t"></table></div><div class="row"><button id="pv">Previous</button><span id="n"></span><button id="nx">Next</button></div>`;
    function query() {
      let q = sb.from('attempts').select('*', { count: 'exact' });
      const c = $('#fc').value, l = $('#fl').value, st = $('#fst').value, d1 = $('#d1').value, d2 = $('#d2').value, s = $('#fs').value.trim();
      if (c) q = q.eq('category_id', c);
      if (l) q = q.eq('difficulty', l);
      if (st) q = q.eq('status', st);
      if (d1) q = q.gte('started_at', new Date(d1 + 'T00:00:00').toISOString());
      if (d2) q = q.lte('started_at', new Date(d2 + 'T23:59:59.999').toISOString());
      if (s) q = q.ilike('student_name', `%${s.replace(/[%_\\]/g, '\\$&')}%`);
      return q.order(sort, { ascending: asc }).order('id');
    }
    const cell = (a, k) => k === 'category_id' ? catName[a[k]] : k === 'started_at' ? new Date(a[k]).toLocaleString() : k === 'score' ? `${a.score}/${a.total_marks}` : a[k];
    let list = [];
    async function load() {
      const mine = ++run, { data, count, error } = await query().range(pg * SIZE, pg * SIZE + SIZE - 1);
      if (mine !== run) return;
      if (error) return fail(error);
      list = data;
      $('#t').innerHTML = `<tr>${COLS.map(([k, t]) => `<th data-s="${k}">${t}${k === sort ? (asc ? ' ▲' : ' ▼') : ''}</th>`).join('')}</tr>` +
        data.map(a => `<tr class="click" data-id="${a.id}">${COLS.map(([k]) => `<td dir="auto">${esc(cell(a, k))}</td>`).join('')}</tr>`).join('');
      const pages = Math.max(1, Math.ceil(count / SIZE));
      $('#n').textContent = `Page ${pg + 1} of ${pages} (${count} attempts)`;
      $('#pv').disabled = !pg; $('#nx').disabled = pg + 1 >= pages;
    }
    $$('#fc,#fl,#fst,#d1,#d2,#fs').forEach(el => el.oninput = () => { pg = 0; load(); });
    $('#pv').onclick = () => { pg--; load(); };
    $('#nx').onclick = () => { pg++; load(); };
    $('#t').onclick = async e => {
      const th = e.target.closest('th');
      if (th) { asc = th.dataset.s === sort ? !asc : true; sort = th.dataset.s; pg = 0; return load(); }
      const tr = e.target.closest('tr.click'); if (!tr) return;
      try {
        const a = list.find(x => x.id === tr.dataset.id);
        const ans = must(await sb.from('attempt_answers').select('*').eq('attempt_id', a.id).order('pos'));
        const qs = must(await sb.from('questions').select('*').in('id', ans.map(x => x.question_id)));
        const text = (q, k) => k && q ? `${k}. ${q['option_' + k.trim().toLowerCase()]}` : 'Not answered';
        dlg.innerHTML = `<h3>${esc(a.student_name)}: ${a.score}/${a.total_marks}</h3>` + ans.map(x => { const q = qs.find(y => y.id === x.question_id); return `<div class="card" dir="auto"><b>${x.pos}. ${esc(q?.question_text)}</b><br>${x.is_correct ? '✅' : '❌'} ${esc(text(q, x.selected_option))}<br>Correct: ${esc(text(q, q?.correct_option))}</div>`; }).join('') + '<form method="dialog"><button>Close</button></form>';
        dlg.showModal();
      } catch (err) { fail(err); }
    };
    $('#exp').onclick = async () => {
      try {
        const data = await all(query);
        // a leading = + - @ would run as a formula in Excel
        const q = v => { v = String(v ?? ''); if (/^[=+\-@\t\r]/.test(v)) v = "'" + v; return `"${v.replace(/"/g, '""')}"`; };
        const csv = [COLS.map(c => q(c[1])), ...data.map(a => COLS.map(([k]) => q(cell(a, k))))].join('\r\n');
        const link = document.createElement('a');
        link.href = URL.createObjectURL(new Blob(['\uFEFF' + csv], { type: 'text/csv' }));
        link.download = 'scores.csv'; link.click();
      } catch (err) { fail(err); }
    };
    load();
  }
})();
