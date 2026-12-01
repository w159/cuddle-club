window.PP = window.PP || {};
// Core: state, sound, speech, rewards, stickers, UI helpers, router, health, parent corner.
// Nothing here touches the DOM until PP.boot() runs.
(() => {
const KEY = 'cuddle-club-v2', OLD_KEY = 'kitty-cuddle-club';
const STAT_KEYS = ['food', 'clean', 'fun', 'sleep'];
const SLOTS = ['hat', 'face', 'neck', 'body'];
const AGE_LEVEL = { '3-4': 1, '5-6': 2, '7-9': 3 };
const SKILLS = ['count', 'letters', 'math', 'memory', 'pattern', 'shapes', 'music'];
const TABS = [['home', '🏠', 'Pets'], ['care', '🍼', 'Care'], ['dress', '👗', 'Dress Up'], ['games', '🎮', 'Games'], ['garden', '🌻', 'Garden'], ['park', '🛝', 'Park'], ['shop', '🛍️', 'Shop'], ['stickers', '⭐', 'Stickers']];
const SUB_TAB = { adopt: 'home', design: 'home', game: 'games', photo: 'care' };

PP.SCREENS = PP.SCREENS || {};

// ---------- helpers ----------
PP.$ = (sel, root = document) => root.querySelector(sel);
PP.$$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
PP.rand = (lo, hi) => lo + Math.floor(Math.random() * (hi - lo + 1));
PP.pick = a => a[Math.floor(Math.random() * a.length)];
PP.shuffle = a => { const r = a.slice(); for (let i = r.length - 1; i > 0; i--) { const j = PP.rand(0, i); [r[i], r[j]] = [r[j], r[i]]; } return r; };
PP.esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
PP.clamp = (v, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, v));

// ---------- state ----------
let blockSave = false;
const today = () => { const d = new Date(), p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
const levelsFor = band => Object.fromEntries(SKILLS.map(k => [k, AGE_LEVEL[band] || 2]));
const fresh = () => ({
  v: 2, pets: [], cur: null, hearts: 0, owned: [], room: { theme: 'pink', decor: {} }, pantry: {},
  garden: Array(6).fill(null), stickers: [], counts: {}, skill: levelsFor('5-6'),
  settings: { sound: true, music: true, voice: true, ageBand: '5-6', breakMins: 20, childName: 'Briar', dadName: 'Daddy', sillySounds: true },
  daily: { last: '' }, art: [], t: Date.now(),
});
const basicPet = species => ({
  id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), species, name: 'Mittens', age: 'baby',
  fur: '#f4a259', fur2: '#fbf7f2', pattern: 'solid', eyes: '#4caf50', hat: 'none', face: 'none', neck: 'none', body: 'none',
  outfit: '#ff5c8a', stats: { food: 80, clean: 80, fun: 80, sleep: 80 }, love: 0, born: Date.now(),
});
const newPet = species => PP.newPet ? PP.newPet(species) : basicPet(species);

function fixPet(p) {
  const species = p.species || 'cat', pet = Object.assign(newPet(species), p, { species });
  const stats = p.stats || {};
  pet.stats = Object.fromEntries(STAT_KEYS.map(k => [k, Number.isFinite(stats[k]) ? PP.clamp(stats[k]) : 80]));
  pet.love = Number(pet.love) || 0;
  delete pet.napping;
  return pet;
}

function migrate(old) {
  const s = fresh();
  s.hearts = Number(old.hearts) || 0;
  s.t = old.t || Date.now();
  s.settings.sound = !old.mute;
  s.pets = old.cats.filter(Boolean).map(c => {
    const p = Object.assign({}, c, { species: 'cat', age: c.age === 'kitten' ? 'baby' : 'grown', love: 0, born: Date.now() });
    SLOTS.forEach(slot => {
      const list = PP.ITEMS && PP.ITEMS[slot];
      if (!p[slot] || (list && !list.some(i => i.id === p[slot]))) p[slot] = 'none';
      // v1 items were free, so whatever a cat is wearing stays unlocked
      if (p[slot] !== 'none' && !s.owned.includes(p[slot])) s.owned.push(p[slot]);
    });
    return p;
  });
  s.cur = old.cur;
  return s;
}

// Gentle decay for time away: at most 30 points, and never pushes a stat below 15.
function applyAway(ms) {
  const drop = Math.min(30, Math.max(0, ms) / 60000 * 0.5);
  PP.S.pets.forEach(p => STAT_KEYS.forEach(k => { const v = p.stats[k]; p.stats[k] = Math.max(Math.min(v, 15), v - drop); }));
}

function read(key) {
  let raw = null;
  try { raw = localStorage.getItem(key); return raw ? JSON.parse(raw) : null; }
  catch (e) {
    // keep a copy of an unreadable save instead of silently overwriting it
    try { if (raw) localStorage.setItem(key + '-bad', raw); } catch (e2) {}
    return null;
  }
}

function load() {
  let saved = read(KEY);
  if (!saved || !Array.isArray(saved.pets)) {
    const old = read(OLD_KEY);
    saved = old && Array.isArray(old.cats) ? migrate(old) : null;
  }
  const base = fresh(), s = Object.assign(base, saved || {});
  const d = fresh();
  ['settings', 'skill', 'room', 'daily'].forEach(k => { s[k] = Object.assign(d[k], s[k]); });
  s.room.decor = s.room.decor || {};
  ['owned', 'stickers', 'art'].forEach(k => { if (!Array.isArray(s[k])) s[k] = []; });
  ['counts', 'pantry'].forEach(k => { if (!s[k] || typeof s[k] !== 'object') s[k] = {}; });
  s.garden = Array.from({ length: 6 }, (_, i) => (Array.isArray(s.garden) && s.garden[i]) || null);
  s.hearts = Math.max(0, Number(s.hearts) || 0);
  s.pets = s.pets.filter(p => p && typeof p === 'object').map(fixPet);
  if (!s.pets.length) s.pets.push(Object.assign(newPet('cat'), { name: 'Mittens' }));
  if (!s.pets.some(p => p.id === s.cur)) s.cur = s.pets[0].id;
  PP.S = s;
  applyAway(Date.now() - (s.t || Date.now()));
  save();
}

// Short form for the header pill so a big heart count never widens the page: 999, 1.2k, 100k, 1.5m.
function shortCount(n) {
  if (n < 1000) return String(n);
  const [div, unit] = n < 1e6 ? [1e3, 'k'] : [1e6, 'm'];
  const v = Math.floor(n / div * 10) / 10;
  return (v >= 100 ? Math.floor(v) : v) + unit;
}
function paintHearts() {
  const el = PP.$('#hearts-n');
  if (!el || !PP.S) return;
  el.textContent = shortCount(PP.S.hearts);
  const pill = PP.$('#hearts');
  if (pill) pill.title = 'Hearts: ' + PP.S.hearts;
}
// Returns true when the save reached localStorage, so callers can undo a change that did not fit.
function save() {
  if (blockSave || !PP.S) return false;
  PP.S.t = Date.now();
  let ok = true;
  try { localStorage.setItem(KEY, JSON.stringify(PP.S)); } catch (e) { ok = false; console.warn('Cuddle Club could not save', e); }
  paintHearts();
  return ok;
}
PP.save = save;
PP.cur = () => PP.S.pets.find(p => p.id === PP.S.cur) || PP.S.pets[0];
PP.bump = (pet, key, delta) => { pet.stats[key] = PP.clamp(pet.stats[key] + delta); };
PP.moodOf = pet => pet.napping ? 'sleep' : STAT_KEYS.some(k => pet.stats[k] < 25) ? 'sad' : 'happy';
PP.owns = (id, cost) => cost === 0 || PP.S.owned.includes(id);

// ---------- sound (WebAudio, synthesized) ----------
let ac = null, musicTimer = 0, bar = 0;
const settings = () => (PP.S && PP.S.settings) || {};
function audio() {
  try {
    const A = window.AudioContext || window.webkitAudioContext;
    if (!ac && A) ac = new A();
    if (ac && ac.state === 'suspended') ac.resume();
  } catch (e) {}
  return ac;
}
function tone(f1, f2, dur, type = 'sine', vol = 0.12, delay = 0, isMusic = false) {
  if (!isMusic && !settings().sound) return;
  if (!audio()) return;
  try {
    const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + delay;
    o.type = type;
    o.frequency.setValueAtTime(f1, t);
    o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    g.gain.setValueAtTime(0.001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.03, dur / 4));
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(ac.destination);
    o.start(t); o.stop(t + dur + 0.02);
  } catch (e) {}
}
const NOTES = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51];
const VOICES = {
  cat: () => { tone(650, 1100, 0.15, 'triangle'); tone(1100, 480, 0.35, 'triangle', 0.12, 0.14); },
  dog: () => [0, 0.22].forEach(d => { tone(380, 150, 0.13, 'square', 0.07, d); tone(220, 110, 0.13, 'sawtooth', 0.06, d); }),
  bunny: () => [0, 0.12].forEach(d => tone(1200, 1900, 0.09, 'sine', 0.09, d)),
  bird: () => [0, 0.11, 0.22].forEach((d, i) => { tone(2100 + i * 200, 3000, 0.05, 'sine', 0.07, d); tone(3000, 2400, 0.05, 'sine', 0.07, d + 0.05); }),
  bear: () => [0, 0.16, 0.32].forEach((d, i) => tone(150 - i * 12, 95, 0.22, 'sawtooth', 0.05, d)),
  fox: () => [0, 0.18].forEach(d => tone(600, 1500, 0.1, 'triangle', 0.12, d)),
};
PP.sfx = {
  pop: () => tone(500, 900, 0.08),
  chime: () => { tone(880, 880, 0.18); tone(1320, 1320, 0.3, 'sine', 0.1, 0.11); },
  yay: () => [0, 2, 3, 5].forEach((n, i) => tone(NOTES[n], NOTES[n], 0.22, 'triangle', 0.1, i * 0.09)),
  oops: () => { tone(330, 290, 0.16, 'sine', 0.08); tone(277, 240, 0.22, 'sine', 0.08, 0.15); },
  munch: () => [0, 0.15, 0.3].forEach(d => tone(260, 170, 0.07, 'square', 0.04, d)),
  splash: () => [0, 0.05, 0.1, 0.17].forEach(d => tone(PP.rand(500, 900), PP.rand(1200, 1800), 0.07, 'sine', 0.06, d)),
  sparkle: () => [4, 5, 7].forEach((n, i) => tone(NOTES[n] * 2, NOTES[n] * 2, 0.12, 'sine', 0.05, i * 0.06)),
  // Paint Studio: a paint pour, a springy stamp, a rubber squeak, a crayon scratch, a whoosh
  glug: () => [0, 0.09, 0.19].forEach((d, i) => tone(260 + i * 60, 520 + i * 90, 0.1, 'sine', 0.09, d)),
  boing: () => { tone(180, 640, 0.18, 'sine', 0.1); tone(640, 330, 0.16, 'sine', 0.06, 0.17); },
  squeak: () => { tone(1500, 2300, 0.07, 'square', 0.025); tone(2300, 1700, 0.07, 'square', 0.02, 0.07); },
  scratch: () => [0, 0.04, 0.08, 0.12].forEach((d, i) => tone(i % 2 ? 340 : 280, i % 2 ? 250 : 330, 0.04, 'sawtooth', 0.03, d)),
  swoosh: () => { tone(260, 1300, 0.28, 'sine', 0.05); tone(500, 2000, 0.2, 'triangle', 0.025, 0.04); },
  note: i => { const f = NOTES[PP.clamp(Math.round(i) || 0, 0, 7)]; tone(f, f, 0.45, 'triangle', 0.14); },
  voice: species => (VOICES[species] || VOICES.cat)(),
};

// Very quiet lullaby loop. Rests during Sing Along so it never fights the melody.
const TUNE = [[0, 2, 3, 2, 4, 3, 2, 1], [0, 3, 4, 5, 4, 3, 2, 3], [2, 4, 5, 4, 3, 1, 2, 0], [1, 2, 3, 1, 0, 2, 1, 0]];
const BASS = [130.81, 174.61, 146.83, 130.81];
function playBar() {
  if (document.hidden || (PP.route === 'game' && PP.routeArg === 'music')) return;
  const i = bar++ % TUNE.length;
  TUNE[i].forEach((n, k) => tone(NOTES[n], NOTES[n], 0.5, 'sine', 0.014, k * 0.4, true));
  [0, 1.6].forEach(d => tone(BASS[i], BASS[i], 1.5, 'sine', 0.025, d, true));
}
PP.music = () => {
  const want = !!(settings().music && ac);
  if (want && !musicTimer) { playBar(); musicTimer = setInterval(playBar, 3200); }
  if (!want && musicTimer) { clearInterval(musicTimer); musicTimer = 0; }
};

// ---------- voice ----------
PP.speak = text => {
  const synth = window.speechSynthesis;
  if (!synth || !window.SpeechSynthesisUtterance || !settings().voice) return;
  const clean = String(text || '').replace(/[\p{Extended_Pictographic}\p{Emoji_Modifier}\p{Regional_Indicator}‍️⃣]/gu, '').trim();
  try {
    synth.cancel();
    if (!clean) return;
    const u = new window.SpeechSynthesisUtterance(clean);
    u.rate = 0.92; u.pitch = 1.2; u.lang = 'en-US';
    synth.speak(u);
  } catch (e) {}
};

// ---------- events ----------
const bus = {};
PP.on = (name, fn) => { (bus[name] = bus[name] || []).push(fn); return () => { bus[name] = bus[name].filter(f => f !== fn); }; };
PP.emit = (name, data) => (bus[name] || []).slice().forEach(fn => { try { fn(data); } catch (e) { console.error(e); } });

// ---------- ui helpers ----------
function add(parent, tag, cls, text) {
  const el = document.createElement(tag);
  el.className = cls;
  if (text != null) el.textContent = text;
  parent.appendChild(el);
  return el;
}
PP.fx = (el, x, y, text, extraClass = '') => {
  if (!el) return;
  const s = add(el, 'span', ('fx ' + extraClass).trim(), text);
  s.style.left = x + 'px'; s.style.top = y + 'px';
  setTimeout(() => s.remove(), 1300);
};
const CONFETTI = ['#ff8fc8', '#b48cff', '#7fd8ff', '#8ee6b0', '#ffd966', '#ffab7a'];
PP.confetti = () => {
  const box = add(document.body, 'div', 'confetti');
  for (let i = 0; i < 70; i++) {
    const p = add(box, 'i', i % 3 ? '' : 'round');
    p.style.left = PP.rand(0, 99) + '%';
    p.style.background = PP.pick(CONFETTI);
    p.style.animationDelay = PP.rand(0, 600) + 'ms';
    p.style.animationDuration = PP.rand(1600, 2600) + 'ms';
  }
  setTimeout(() => box.remove(), 3400);
};
let sayTimer = 0;
PP.say = (text, speak = true) => {
  const b = PP.$('#say');
  if (b) {
    b.textContent = text;
    b.classList.add('show');
    clearTimeout(sayTimer);
    sayTimer = setTimeout(() => b.classList.remove('show'), Math.max(2600, String(text).length * 80));
  }
  if (speak) PP.speak(text);
};
PP.toast = text => {
  PP.$$('.toast').forEach(t => t.remove());
  const t = add(document.body, 'div', 'toast', text);
  t.setAttribute('role', 'status');
  setTimeout(() => t.remove(), 2800);
};

const modals = [];
// A button closes the modal after its onClick, unless onClick returns false.
// close.el is the overlay, for callers that need to wire up their own html.
PP.modal = ({ html = '', buttons = [], dismissable = true } = {}) => {
  const wrap = add(document.body, 'div', 'modal');
  const box = add(wrap, 'div', 'modal-box');
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-modal', 'true');
  box.setAttribute('tabindex', '-1');
  const body = add(box, 'div', 'modal-body');
  body.setAttribute('data-scroll-ok', '');
  body.innerHTML = html;
  let open = true;
  const close = () => {
    if (!open) return;
    open = false;
    modals.splice(modals.indexOf(entry), 1);
    wrap.remove();
    setTimeout(nextSticker, 350);
  };
  const entry = { close, dismissable };
  modals.push(entry);
  if (buttons.length) {
    const row = add(box, 'div', 'modal-btns');
    buttons.forEach(b => {
      const el = add(row, 'button', ('big ' + (b.cls || '')).trim(), b.label);
      el.type = 'button';
      el.onclick = () => { PP.sfx.pop(); if (!b.onClick || b.onClick() !== false) close(); };
    });
  }
  wrap.onclick = e => { if (dismissable && e.target === wrap) close(); };
  if (box.focus) box.focus();
  close.el = wrap;
  return close;
};

// ---------- rewards and progress ----------
function flyHearts(n, x, y) {
  const target = PP.$('#hearts');
  if (!target || !target.getBoundingClientRect) return;
  const r = target.getBoundingClientRect();
  const sx = x == null ? window.innerWidth / 2 : x, sy = y == null ? window.innerHeight / 2 : y;
  const count = Math.min(8, Math.max(1, n));
  for (let i = 0; i < count; i++) {
    const h = add(document.body, 'span', 'heart-fly', '💖');
    h.style.left = sx + 'px'; h.style.top = sy + 'px';
    const dx = r.left + r.width / 2 - sx, dy = r.top + r.height / 2 - sy, mx = PP.rand(-90, 90), my = PP.rand(-90, 30);
    if (h.animate) h.animate([
      { transform: 'translate(0,0) scale(.4)', opacity: 0 },
      { transform: `translate(${mx}px,${my}px) scale(1.4)`, opacity: 1, offset: 0.3 },
      { transform: `translate(${dx}px,${dy}px) scale(.7)`, opacity: 0.9 },
    ], { duration: 850, delay: i * 70, easing: 'ease-in-out', fill: 'both' });
    setTimeout(() => h.remove(), 900 + i * 70);
  }
  setTimeout(() => { target.classList.remove('bounce'); void target.offsetWidth; target.classList.add('bounce'); }, 850);
}
PP.reward = (n, x, y) => {
  if (!(n > 0)) return;
  PP.S.hearts += n;
  PP.emit('hearts', PP.S.hearts);
  flyHearts(n, x, y);
  PP.sfx.chime();
  PP.track('hearts', n);
};

const st = (id, emoji, name, hint, key, n) => ({ id, emoji, name, hint, key, n });
PP.STICKERS = [
  st('snack', '🍎', 'First Snack', 'Feed a pet', 'feed', 1),
  st('chef', '👩‍🍳', 'Little Chef', 'Feed pets 25 times', 'feed', 25),
  st('bubbles', '🛁', 'Bubble Boss', 'Give 10 baths', 'bath', 10),
  st('fluffy', '🪮', 'Super Fluffy', 'Brush 10 times', 'brush', 10),
  st('dreams', '🌙', 'Sweet Dreams', 'Tuck pets in for 5 naps', 'nap', 5),
  st('cuddle', '🤗', 'Cuddle Champ', 'Give 50 pats', 'pet', 50),
  st('stylist', '👗', 'Stylist', 'Change outfits 10 times', 'dress', 10),
  st('trick1', '🎩', 'First Trick', 'Do a trick', 'trick', 1),
  st('showtime', '🎪', 'Showtime', 'Do 20 tricks', 'trick', 20),
  st('family', '🏡', 'New Family', 'Adopt a new pet', 'adopt', 1),
  st('sprout', '🌱', 'Green Thumb', 'Plant a seed', 'plant', 1),
  st('rain', '🌧️', 'Rain Maker', 'Water plants 10 times', 'water', 10),
  st('farmer', '🧺', 'Happy Farmer', 'Harvest 10 crops', 'harvest', 10),
  st('shopper', '🛍️', 'First Treasure', 'Buy something in the shop', 'buy', 1),
  st('collector', '💎', 'Collector', 'Buy 10 things', 'buy', 10),
  st('artist', '🎨', 'Artist', 'Hang a painting on the fridge', 'paint', 1),
  st('gift', '🎁', 'Surprise!', 'Open a daily present', 'daily', 1),
  st('stretch', '🤸', 'Stretchy Star', 'Take 3 stretch breaks', 'break', 3),
  st('saver', '💰', 'Heart Saver', 'Earn 500 hearts', 'hearts', 500),
  st('winner', '🏆', 'Game Star', 'Finish a game', 'win', 1),
  st('chase', '🧶', 'Fast Paws', 'Play the chase game 3 times', 'game:chase', 3),
  st('count', '🔢', 'Counting Star', 'Finish Snack Count 3 times', 'game:count', 3),
  st('memory', '🧠', 'Super Memory', 'Finish Memory Match 3 times', 'game:memory', 3),
  st('letters', '🔤', 'Word Wizard', 'Finish Bubble Letters 3 times', 'game:letters', 3),
  st('pattern', '📿', 'Pattern Pro', 'Finish Pattern Beads 3 times', 'game:pattern', 3),
  st('shapes', '🔺', 'Shape Spotter', 'Finish Shape Sort 3 times', 'game:shapes', 3),
  st('music', '🎵', 'Song Bird', 'Finish Sing Along 3 times', 'game:music', 3),
  st('math', '🧁', 'Master Baker', 'Finish Bakery Math 3 times', 'game:math', 3),
  st('zoo', '🦊', 'Zoo Keeper', 'Have 4 different kinds of pets', null, 4),
  st('bff', '💞', 'Best Friends', 'Reach friend level 5 with a pet', null, 5),
];
const stickerQueue = [];
function nextSticker() {
  if (modals.length || !stickerQueue.length) return;
  const s = stickerQueue.shift();
  PP.modal({
    html: `<div class="sticker-pop">${s.emoji}</div><h2>New sticker!</h2><p class="modal-lead">${PP.esc(s.name)}</p>`,
    buttons: [{ label: 'Yay! 🎉' }],
  });
  PP.confetti(); PP.sfx.yay(); PP.speak(`New sticker! ${s.name}!`);
}
PP.sticker = id => {
  const s = PP.STICKERS.find(x => x.id === id);
  if (!s || PP.S.stickers.includes(id)) return;
  PP.S.stickers.push(id);
  stickerQueue.push(s);
  save();
  setTimeout(nextSticker, 700);
};
function specials() {
  if (new Set(PP.S.pets.map(p => p.species)).size >= 4) PP.sticker('zoo');
  if (PP.S.pets.some(p => PP.level(p) >= 5)) PP.sticker('bff');
}
PP.track = (key, n = 1) => {
  const total = PP.S.counts[key] = (PP.S.counts[key] || 0) + n;
  PP.STICKERS.forEach(s => { if (s.key === key && total >= s.n) PP.sticker(s.id); });
  specials();
  save();
  PP.emit('track', { key, n });
};
PP.level = pet => Math.min(20, 1 + Math.floor((pet.love || 0) / 25));
PP.love = (pet, n) => {
  const before = PP.level(pet);
  pet.love = Math.max(0, (pet.love || 0) + n);
  const after = PP.level(pet);
  if (after > before) {
    const msg = `${pet.name} loves you even more! Friend level ${after}!`;
    PP.confetti(); PP.sfx.yay(); PP.toast('💞 ' + msg); PP.speak(msg);
  }
  specials();
  save();
};

// ---------- adaptive difficulty ----------
const streak = {};
PP.difficulty = skill => PP.clamp(PP.S.skill[skill] || AGE_LEVEL[settings().ageBand] || 2, 1, 5);
PP.result = (skill, ok) => {
  if (!SKILLS.includes(skill)) return;
  let n = streak[skill] || 0;
  n = ok ? Math.max(0, n) + 1 : Math.min(0, n) - 1;
  if (n >= 3 || n <= -2) { PP.S.skill[skill] = PP.clamp(PP.difficulty(skill) + (n > 0 ? 1 : -1), 1, 5); n = 0; save(); }
  streak[skill] = n;
};

// ---------- router ----------
let cleanups = [];
PP.onLeave = fn => cleanups.push(fn);
PP.go = (name, arg) => {
  if (!Object.hasOwn(PP.SCREENS, name)) name = Object.hasOwn(PP.SCREENS, 'home') ? 'home' : name;
  const old = cleanups;
  cleanups = [];
  old.forEach(fn => { try { fn(); } catch (e) { console.error(e); } });
  PP.S.pets.forEach(p => delete p.napping);
  clearTimeout(sayTimer);
  PP.route = name; PP.routeArg = arg;
  const tab = SUB_TAB[name] || name;
  PP.$$('#tabs button').forEach(b => {
    const on = b.dataset.t === tab;
    b.classList.toggle('on', on);
    b.setAttribute('aria-current', on ? 'page' : 'false');
  });
  const app = PP.$('#app');
  app.innerHTML = '';
  try {
    if (!Object.hasOwn(PP.SCREENS, name)) throw new Error('missing screen ' + name);
    PP.SCREENS[name](app, arg);
  } catch (e) {
    console.error(e);
    app.innerHTML = '<div class="oops"><b>🚧</b><p>This room is still being built. Try another one!</p></div>';
  }
  app.classList.remove('enter'); void app.offsetWidth; app.classList.add('enter');
  if (PP.loveBadge) PP.loveBadge();
  if (window.scrollTo) window.scrollTo(0, 0);
  save();
};

// ---------- health: daily gift and stretch break ----------
const petArt = (pet, mood) => PP.petSVG ? PP.petSVG(pet, mood) : '<div class="sticker-pop">🐾</div>';
function dailyGift() {
  if (PP.S.daily.last === today() || modals.length) return;
  const close = PP.modal({ html: '<h2>A present for you!</h2><button type="button" class="gift" aria-label="Open the present">🎁</button><p class="modal-lead">Tap to open it!</p>', dismissable: false });
  PP.speak('A present for you! Tap to open it!');
  const gift = PP.$('.gift', close.el);
  if (!gift) return;
  gift.onclick = () => {
    gift.onclick = null;
    PP.S.daily.last = today();
    gift.textContent = '💝';
    gift.classList.add('opened');
    PP.$('.modal-lead', close.el).textContent = 'Ten hearts for you!';
    PP.confetti(); PP.sfx.yay(); PP.speak('Ten hearts for you!');
    PP.reward(10); PP.track('daily');
    setTimeout(close, 1800);
  };
}

const STRETCHES = [['🙆', 'Reach up high!', 'trick-jump'], ['🦶', 'Touch your toes!', 'trick-wave'], ['🐶', 'Wiggle like a puppy!', 'trick-dance'], ['🌬️', 'Take a big breath!', 'breathing']];
let breakSecs = 0;
function stretchBreak() {
  const pet = PP.cur();
  const close = PP.modal({ html: `<h2>Stretch time!</h2><div class="stretch-pet">${petArt(pet, 'joy')}</div><p class="modal-lead"></p><div class="stretch-bar"><i></i></div>`, dismissable: false });
  const q = sel => PP.$(sel, close.el);
  const step = i => {
    const wrap = q('.stretch-pet'), text = q('.modal-lead'), bar8 = q('.stretch-bar i');
    if (!wrap || !text) return;
    if (i >= STRETCHES.length) {
      close();
      PP.modal({ html: `<div class="sticker-pop">🌟</div><h2>Great stretching!</h2><p class="modal-lead">${PP.esc(pet.name)} feels wonderful!</p>`, buttons: [{ label: 'Back to play!' }] });
      PP.confetti(); PP.speak('Great stretching! Back to play!');
      PP.track('break'); PP.reward(5);
      breakSecs = 0;
      return;
    }
    const [emoji, line, move] = STRETCHES[i];
    text.textContent = `${emoji} ${line}`;
    wrap.className = 'stretch-pet ' + move;
    if (bar8) { bar8.classList.remove('run'); void bar8.offsetWidth; bar8.classList.add('run'); }
    PP.sfx.chime(); PP.speak(line);
    setTimeout(() => step(i + 1), 8000);
  };
  step(0);
}

// ---------- parent corner ----------
function parentGate() {
  const a = PP.rand(6, 9), b = PP.rand(6, 9);
  const close = PP.modal({
    html: `<h2>Grown-ups only</h2><p class="modal-lead">What is ${a} x ${b}?</p><input class="gate" type="text" inputmode="numeric" maxlength="3" aria-label="Answer" autocomplete="off">`,
    buttons: [{ label: 'Cancel', cls: 'ghost' }, { label: 'Enter', onClick: () => check() }],
  });
  const input = PP.$('.gate', close.el);
  const check = () => {
    if (input && Number(input.value) === a * b) { close(); parentPanel(); return false; }
    if (input) { input.value = ''; input.classList.remove('wobble'); void input.offsetWidth; input.classList.add('wobble'); }
    return false;
  };
  if (input) { input.onkeydown = e => { if (e.key === 'Enter') check(); }; if (input.focus) input.focus(); }
}
function parentPanel() {
  const s = PP.S.settings;
  const mins = Math.round((PP.S.daily.playSecs || 0) / 60);
  const opts = (key, list) => `<div class="opts">${list.map(([v, label]) => `<button type="button" class="opt${s[key] === v ? ' on' : ''}" data-k="${key}" data-v="${v}" aria-pressed="${s[key] === v}">${label}</button>`).join('')}</div>`;
  const toggle = (key, label) => `<div class="setting"><span>${label}</span>${opts(key, [[true, 'On'], [false, 'Off']])}</div>`;
  const nameField = (key, label) => `<label class="f-name"><span>${label}</span><input type="text" maxlength="14" autocomplete="off" data-name="${key}" value="${PP.esc(s[key])}"></label>`;
  const close = PP.modal({
    html: `<h2>Parent corner</h2><p>Play time today: <b>${mins} min</b></p>${toggle('sound', 'Sounds')}${toggle('music', 'Music')}${toggle('voice', 'Read aloud')}${toggle('sillySounds', 'Silly sounds')}
${nameField('childName', "Child's name")}${nameField('dadName', "Dad's name")}
<h3>Age (sets game levels)</h3>${opts('ageBand', [['3-4', '3-4'], ['5-6', '5-6'], ['7-9', '7-9']])}
<h3>Stretch break reminder</h3>${opts('breakMins', [[0, 'Off'], [15, '15 min'], [20, '20 min'], [30, '30 min']])}<div id="parent-extras"></div>`,
    buttons: [{ label: 'Reset everything', cls: 'ghost', onClick: () => { confirmReset(); } }, { label: 'Done' }],
  });
  PP.$$('[data-k]', close.el).forEach(btn => btn.onclick = () => {
    const key = btn.dataset.k, raw = btn.dataset.v;
    const value = key === 'ageBand' ? raw : key === 'breakMins' ? Number(raw) : raw === 'true';
    if (key === 'ageBand' && value !== s.ageBand) PP.S.skill = levelsFor(value);
    if (key === 'breakMins') breakSecs = 0;
    s[key] = value;
    PP.$$(`[data-k="${key}"]`, close.el).forEach(b => { b.classList.toggle('on', b === btn); b.setAttribute('aria-pressed', b === btn); });
    if (key === 'voice' && !value && window.speechSynthesis) window.speechSynthesis.cancel();
    save(); PP.music(); PP.sfx.pop();
  });
  PP.$$('[data-name]', close.el).forEach(input => {
    const key = input.dataset.name;
    // a cleared box falls back to the default name
    input.oninput = () => { s[key] = input.value.trim() || fresh().settings[key]; save(); };
  });
  if (PP.parentExtras) PP.parentExtras(PP.$('#parent-extras', close.el));
}
function confirmReset() {
  const ask = (title, text, label, next) => PP.modal({ html: `<h2>${title}</h2><p>${text}</p>`, buttons: [{ label: 'Keep my pets', cls: 'ghost' }, { label, onClick: next }] });
  ask('Reset everything?', 'All pets, hearts, stickers and paintings will be erased.', 'Continue', () => {
    ask('Are you really sure?', 'This cannot be undone.', 'Erase it all', () => {
      blockSave = true;
      try { localStorage.removeItem(KEY); localStorage.removeItem(OLD_KEY); } catch (e) {}
      location.reload();
    });
  });
}

// ---------- boot ----------
function tick() {
  if (document.hidden) return;
  PP.S.pets.forEach(p => STAT_KEYS.forEach(k => { if (!(p.napping && k === 'sleep')) PP.bump(p, k, -1); }));
  save();
  PP.emit('tick');
}
function playClock() {
  if (document.hidden) return;
  const d = PP.S.daily;
  if (d.playDay !== today()) { d.playDay = today(); d.playSecs = 0; }
  d.playSecs += 5;
  const limit = PP.S.settings.breakMins * 60;
  if (!limit) return;
  breakSecs += 5;
  if (breakSecs >= limit && !modals.length) { breakSecs = 0; stretchBreak(); }
}

PP.boot = () => {
  load();
  const tabs = PP.$('#tabs');
  tabs.innerHTML = TABS.map(([t, icon, label]) => `<button type="button" data-t="${t}"><b aria-hidden="true">${icon}</b><span>${label}</span></button>`).join('');
  PP.$$('#tabs button').forEach(b => b.onclick = () => { PP.sfx.pop(); PP.go(b.dataset.t); });
  const gear = PP.$('#gear');
  if (gear) gear.onclick = () => { PP.sfx.pop(); parentGate(); };
  const mailbox = PP.$('#love-btn');
  if (mailbox) mailbox.onclick = () => { PP.sfx.pop(); PP.go('love'); };
  PP.on('hearts', () => { paintHearts(); save(); });
  const unlock = () => { if (settings().sound || settings().music) audio(); PP.music(); };
  // touch browsers only count pointerup/click as the gesture that may start audio
  ['pointerdown', 'pointerup', 'click'].forEach(name => document.addEventListener(name, unlock, true));
  document.addEventListener('keydown', e => {
    unlock();
    const top = modals[modals.length - 1];
    if (e.key === 'Escape' && top && top.dismissable) top.close();
  }, true);
  let hiddenAt = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { hiddenAt = Date.now(); save(); if (window.speechSynthesis) window.speechSynthesis.cancel(); return; }
    if (hiddenAt) { applyAway(Date.now() - hiddenAt); hiddenAt = 0; save(); PP.emit('tick'); }
    dailyGift();
  });
  window.addEventListener('pagehide', save);
  setInterval(tick, 20000);
  setInterval(playClock, 5000);
  paintHearts();
  PP.go(String((window.location && window.location.hash) || '').slice(1) || 'home');
  setTimeout(dailyGift, 600);
};
})();
// END core.js
