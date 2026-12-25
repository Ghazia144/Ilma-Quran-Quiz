// All character file names live here. Change names in one place only.
const CHAR_DIR = 'assets/characters/';
const CHAR_FILES = {
  welcome:  ['boy-b1-welcome',  'girl-g1-welcome'],
  pointing: ['boy-b2-pointing', 'girl-g2-pointing'],
  thinking: ['boy-b3-thinking', 'girl-g3-thinking'],
  idea:     ['boy-b4-idea',     'girl-g4-idea'],
  correct:  ['boy-b5-correct',  'girl-g5-correct'],
  oops:     ['boy-b7-oops',     'girl-g7-oops'],
  timelow:  ['boy-b8-timelow',  'girl-g8-timelow'],
  book:     ['boy-b12-book',    'girl-g12-book'],
  trophy:    'duo-d4-trophy',
  highfive:  'duo-d2-highfive',
  encourage: 'duo-d7-encourage'
};
// A boy or a girl is chosen randomly on each page visit
const PAGE_WHO = Math.random() < 0.5 ? 'boy' : 'girl';

function getCharacter(pose, who) {
  const f = CHAR_FILES[pose];
  if (!f) return '';
  if (typeof f === 'string') return CHAR_DIR + f + '.webp';
  const w = who || PAGE_WHO;
  return CHAR_DIR + f[w === 'girl' ? 1 : 0] + '.webp';
}

// Sets an <img> with one gentle pop-in; hides it silently if the file is missing
function setChar(img, pose, who) {
  if (!img) return;
  const src = getCharacter(pose, who);
  const pop = () => { img.classList.remove('pop', 'happy'); void img.offsetWidth; img.classList.add('pop'); };
  img.alt = '';
  img.draggable = false;
  img.onerror = () => { img.style.display = 'none'; };
  img.onload = () => { img.style.display = ''; pop(); };
  if (img.getAttribute('src') === src) { img.style.display = ''; pop(); }
  else img.src = src;
}

// Loads and decodes poses in advance (both boy and girl) so changing a pose never stutters
function preloadChars(poses) {
  poses.forEach(p => {
    ['boy', 'girl'].forEach(w => {
      const src = getCharacter(p, w);
      if (!src) return;
      const im = new Image();
      im.decoding = 'async';
      im.src = src;
      if (im.decode) im.decode().catch(() => {});
    });
  });
}