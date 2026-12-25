(function () {
  if (!getStudent()) { location.replace('details.html'); return; }
  setChar($('#char'), 'pointing');
  $('#back').onclick = () => go('details.html');

  const list = $('#list');
  const GRADS = [['#ff9a62', '#ff6b8b'], ['#7c83ff', '#a35bff'], ['#27c6a0', '#2a8fd6'], ['#ffb347', '#ff7a3d'], ['#ff6fae', '#c85bff']];

  async function load() {
    list.innerHTML = '<div class="loader"><img alt="" src="assets/categories/4.png"><span>Loading…</span></div>';
    const { data, error } = await sb.from('categories').select('id,name,sort_order').order('sort_order', { ascending: true });
    if (error || !data || !data.length) {
      list.innerHTML = '';
      const p = document.createElement('p'); p.className = 'note'; p.textContent = error ? 'Could not load categories. Check your internet.' : 'No categories yet.';
      const b = document.createElement('button'); b.className = 'btn ghost'; b.type = 'button'; b.textContent = 'Try Again'; b.onclick = load;
      list.append(p, b);
      return;
    }
    list.innerHTML = '';
    data.forEach((c, i) => {
      const g = GRADS[i % GRADS.length];
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'cat'; b.dataset.sfx = 'select';
      b.style.setProperty('--c1', g[0]); b.style.setProperty('--c2', g[1]);
      b.style.animationDelay = (i * 90) + 'ms';   // cards pop in one after another
      b.innerHTML = '<span class="ic"></span><span class="nm"></span><span class="go">›</span>';
      b.querySelector('.ic').innerHTML = '<img alt="" src="assets/categories/' + (i % 5 + 1) + '.png">';
      b.querySelector('.nm').textContent = c.name;
      b.onclick = () => {
        b.classList.add('sel');                    // soft glow on the chosen card
        setSel({ category_id: c.id, category_name: c.name }); clearQuiz(); clearResult();
        go('setup.html', 380);
      };
      list.appendChild(b);
    });
    try { playSfx('welcome'); } catch (e) {}       // categories finished loading (may be blocked on iPhone)
  }
  load();
})();