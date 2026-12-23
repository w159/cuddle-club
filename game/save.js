// The save. The first game's keys are only ever read, so they stay behind as a fallback. Every child has a whole game of their own:
// the first child's stays under KEY, in the shape it always had, and each other child's is one more of the same under KID and an id.
import { FUR, EYES, OUTFIT, PATTERNS, ITEMS, DECOR, ROOMS, BADGES, CROPS } from './data/catalog.js';
import { SPECIES_INFO } from './data/words.js';

export const KEY = 'cuddle-club-v3', V2 = 'cuddle-club-v2', V1 = 'kitty-cuddle-club', RESTORING = 'cuddle-club-restoring', FAMILY = 'cuddle-club-family', KID = 'cuddle-club-kid-';
const run = {}; // right and wrong answers in a row
const STATS = ['food', 'clean', 'fun', 'sleep'], SLOTS = ['hat', 'face', 'neck', 'body'], SKILLS = ['count', 'letters', 'math', 'memory', 'pattern', 'shapes', 'music', 'says', 'riddles', 'four'];
const LEVEL = { '3-4': 1, '5-6': 2, '7-9': 3 };
const obj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {}, arr = v => Array.isArray(v) ? v : [], num = (v, f = 0) => Number.isFinite(Number(v)) ? Number(v) : f, cl = (v, a, b) => Math.max(a, Math.min(b, v));
export const pick = a => a[Math.floor(Math.random() * a.length)];
export const shuffle = a => { const r = a.slice(); for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; } return r; };
export const today = () => { const d = new Date(), p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

export const speciesInfo = id => SPECIES_INFO.find(s => s.id === id) || SPECIES_INFO[0];
export function newPet(species, name) {
  const sp = speciesInfo(species), fur = pick(FUR);
  return { id: uid(), species: sp.id, name: name || pick(sp.names), age: 'grown', fur, fur2: pick(FUR.filter(f => f !== fur)), pattern: pick(PATTERNS)[0], eyes: pick(EYES.filter(e => e !== '#e5484d')), hat: 'none', face: 'none', neck: 'none', body: 'none', outfit: pick(OUTFIT.slice(0, 8)), stats: { food: 80, clean: 80, fun: 80, sleep: 80 }, love: 0, born: Date.now() };
}
const fresh = () => ({
  v: 3, made: Date.now(), t: Date.now(), pets: [], cur: null, hearts: 0, owned: [], room: { theme: 'cabin' }, home: { items: [], art: [] }, pantry: {}, garden: Array(6).fill(null), stickers: [], counts: {}, skill: Object.fromEntries(SKILLS.map(k => [k, 2])),
  settings: { sound: true, music: true, voice: true, ageBand: '7-9', breakMins: 20, childName: 'Briar', dadName: 'Daddy', sillySounds: true, quality: 'auto', stick: 'left' },
  daily: { last: '' }, art: [], love: { count: 0, last: '', hugAt: 0 }, jobs: null,
  stars: [], quests: {}, medals: {}, gear: { trail: 'none', glider: 'leaf' }, rank: 0, seen: {}, dug: [], at: null, isNew: true, about: { who: '', birthday: '' },
});

function fixPet(p) {
  const base = newPet(p.species), pet = { ...base, ...p, species: base.species };
  if (p.species && p.species !== base.species) pet.species = 'cat';
  pet.id = String(p.id || base.id); pet.name = String(p.name || base.name).slice(0, 14); pet.age = p.age === 'baby' ? 'baby' : 'grown';
  const st = obj(p.stats); pet.stats = Object.fromEntries(STATS.map(k => [k, cl(num(st[k], 80), 0, 100)])); pet.love = Math.max(0, num(p.love));
  SLOTS.forEach(s => { if (!ITEMS[s].some(i => i.id === pet[s])) pet[s] = 'none'; }); delete pet.napping; return pet;
}
// Room decor used to have six fixed slots; each piece gets a sensible first spot and can then be moved.
const SPOT = { floorL: [1, 1], floorR: [7, 1], wallL: [2, 0], wallR: [7, 0], window: [5, 0], shelf: [4, 1] };
export function fromV2(old) {
  const s = fresh(); s.isNew = false; s.from = 'v2';
  ['pets', 'cur', 'hearts', 'owned', 'pantry', 'garden', 'stickers', 'counts', 'art', 'jobs'].forEach(k => { if (old[k] !== undefined && old[k] !== null) s[k] = JSON.parse(JSON.stringify(old[k])); });
  s.settings = { ...s.settings, ...obj(old.settings) }; s.skill = { ...s.skill, ...obj(old.skill) }; s.daily = { ...s.daily, ...obj(old.daily) }; s.love = { ...s.love, ...obj(old.love) };
  if (s.settings.ageBand === '3-4') s.settings.ageBand = '5-6';
  s.room = { theme: ROOMS.some(r => r.id === obj(old.room).theme) ? old.room.theme : 'pink' };
  Object.entries(obj(obj(old.room).decor)).forEach(([slot, id]) => { const d = DECOR.find(x => x.id === id), at = SPOT[slot]; if (d && at && !s.home.items.some(i => i.id === id)) s.home.items.push({ id, on: d.on, x: at[0], z: d.on === 'wall' ? 0 : at[1], r: 0 }); });
  s.t = num(old.t, Date.now()); return s;
}
export function fromV1(old) {
  const s = fresh(); s.isNew = false; s.from = 'v1'; s.hearts = Math.max(0, num(old.hearts)); s.settings.sound = !old.mute; s.t = num(old.t, Date.now());
  s.pets = arr(old.cats).filter(Boolean).map(c => { const p = { ...c, species: 'cat', age: c.age === 'kitten' ? 'baby' : 'grown', love: 0 }; SLOTS.forEach(k => { if (!p[k] || !ITEMS[k].some(i => i.id === p[k])) p[k] = 'none'; if (p[k] !== 'none' && !s.owned.includes(p[k])) s.owned.push(p[k]); }); return p; });
  s.cur = old.cur; return s;
}
// a clubhouse that nobody has furnished yet starts with a few cozy things
const START = [['rug', 4.5, 3.6], ['bed', 8, 4.7], ['books', 2.1, 0.6], ['lampfloor', 6.6, 0.6], ['picture', 4.5, 0], ['plant', 0.5, 5.6], ['beanbag', 1.3, 3.4]];
function clean(raw) {
  const f = fresh(), s = { ...f, ...raw };
  ['settings', 'skill', 'daily', 'love', 'gear', 'room', 'home', 'about'].forEach(k => { s[k] = { ...f[k], ...obj(raw[k]) }; }); ['counts', 'pantry', 'quests', 'medals', 'seen'].forEach(k => { s[k] = obj(raw[k]); }); ['owned', 'stickers', 'art', 'stars', 'dug'].forEach(k => { s[k] = arr(raw[k]); });
  if (s.love.got !== undefined) s.love.got = Array.isArray(s.love.got) ? s.love.got.filter(q => Array.isArray(q) && /^[a-z0-9]+\.\d+$/.test(q[0]) && /^\d{4}-\d\d-\d\d$/.test(q[1])) : undefined; // which letters came, and when: ui/daily.js
  s.home.items = arr(s.home.items).filter(i => i && DECOR.some(d => d.id === i.id)); s.home.art = arr(s.home.art);
  if (!s.home.set) { s.home.set = 1; if (!s.home.items.length) START.forEach(([id, x, z]) => { s.home.items.push({ id, on: DECOR.find(d => d.id === id).on, x, z, r: 0 }); if (!s.owned.includes(id)) s.owned.push(id); }); }
  s.art = s.art.filter(u => typeof u === 'string' && /^data:image\//.test(u));
  s.garden = Array.from({ length: 6 }, (_, i) => { const p = arr(raw.garden)[i]; return p && CROPS.some(c => c.id === p.crop) ? { crop: p.crop, planted: num(p.planted, Date.now()), water: cl(num(p.water), 0, 2) } : null; });
  s.hearts = Math.max(0, Math.floor(num(s.hearts))); s.pets = arr(raw.pets).filter(p => p && typeof p === 'object').map(fixPet); s.stars = [...new Set(s.stars)];
  if (s.pets.length && !s.pets.some(p => p.id === s.cur)) s.cur = s.pets[0].id; return s;
}
function read(k) { let raw = null; try { raw = localStorage.getItem(k); return raw ? JSON.parse(raw) : null; } catch (e) { try { if (raw) localStorage.setItem(k + '-bad', raw); } catch (e2) { /* storage is full or blocked */ } return null; } }

export const bus = {
  l: {}, on(n, f) { (this.l[n] = this.l[n] || []).push(f); return () => { this.l[n] = this.l[n].filter(x => x !== f); }; },
  emit(n, d) { (this.l[n] || []).slice().forEach(f => { try { f(d); } catch (e) { console.error(e); } }); },
};
export let S = null;
let block = false, timer = 0;

// ---------- the children: who there is and who is playing ----------
// FAMILY is only this list. It is first written when there is a second child. Without it there is one child, and everything is as it always was.
const NAME = fresh().settings.childName, trim = n => String(n || '').trim().slice(0, 14), put = (k, v) => { try { localStorage.setItem(k, v); return true; } catch (e) { console.warn('Cuddle Club could not save', e); return false; } }, has = k => { try { return localStorage.getItem(k) !== null; } catch (e) { return false; } }; // a browser can refuse all storage: then there is one child, and the game still runs
export const keyOf = id => id ? KID + id : KEY; // where a child's game is kept
let slot = '', family = { now: '', list: [{ id: '', name: NAME }] }; // slot: whose game S is. S is only ever written there
export const mine = k => slot ? `${k}-${slot}` : k; // the name, for this child, of something that is kept outside the save
// belongs to the device and not to a child: the same for everyone who plays here, and never in a file with a copy of the game. The settings
// are the same for everyone too, apart from the ones in OWN_SET
export const DEVICE = [['ai', 'code'], ['ai', 'on'], ['ai', 'device'], ['ai', 'send'], ['ai', 'sent'], ['sky', 'station'], ['sky', 'name']];
const MOST = 6, OWN_SET = ['childName', 'ageBand', 'kids'];
function carry(to, from) { const s = { ...obj(from.settings) }; OWN_SET.forEach(k => { delete s[k]; if (k in obj(to.settings)) s[k] = to.settings[k]; }); to.settings = s; DEVICE.forEach(([a, b]) => { if (b in obj(from[a])) to[a] = { ...obj(to[a]), [b]: from[a][b] }; else if (to[a]) delete to[a][b]; }); return to; }
function readFamily() { const f = obj(read(FAMILY)), seen = new Set(), list = arr(f.list).filter(q => q && (q.id === '' || /^[a-z0-9]{6,24}$/.test(q.id)) && !seen.has(q.id) && seen.add(q.id)).map(q => ({ ...q, name: trim(q.name) || NAME, mark: cl(num(q.mark), 0, MOST - 1) })); return f.v === 1 && seen.has('') ? { now: seen.has(f.now) ? f.now : '', list } : null; }
export function gameKeys() { const l = new Set([KEY, FAMILY, ...obj(readFamily() || family).list.filter(q => q.id).map(q => KID + q.id)]); try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (/^cuddle-club-kid-[a-z0-9]+$/.test(k)) l.add(k); } } catch (e) { /* no storage */ } return [...l].sort(); }
function edit(f) { const next = JSON.parse(JSON.stringify(readFamily() || family)); if (f(next) === false || !put(FAMILY, JSON.stringify({ v: 1, now: next.now, list: next.list }))) return false; family = next; return true; } // read again first: the game can be open twice
function first() { const raw = read(KEY); if (raw && raw.v === 3) return raw; const v2 = read(V2), v1 = read(V1); return v2 && arr(v2.pets).length ? fromV2(v2) : v1 && arr(v1.cats).length ? fromV1(v1) : fresh(); }
function begin(q) { const s = fresh(), a = obj(q.start); if (a.ageBand) s.settings.ageBand = a.ageBand === '5-6' ? '5-6' : '7-9'; s.skill = { ...s.skill, ...obj(a.skill) }; s.about = { ...s.about, ...obj(a.about) }; return s; }
const levels = b => Object.fromEntries(SKILLS.map(k => [k, LEVEL[b] || 2]));
// Who a child is does not hang on how the name is spelled today. `who` is 'briar', 'jude' or 'other', and stays when the name is typed anew:
// only the full name of the other one changes it, or the parent corner. A game from before all this was made for Briar.
const known = n => (/^(briar|jude)(?![a-z])/i.exec(trim(n)) || [''])[0].toLowerCase(), whose = (about, name, id) => obj(about).who || known(name) || (id ? 'other' : 'briar');
// There is no list yet, or it was damaged. Children who were only names in the parent corner shared one game until now. All of it stays with
// the child it was made for, and the others start their own, at the puzzle level they had.
function gather(raw) {
  const s = raw.settings = obj(raw.settings), games = gameKeys().filter(k => k.startsWith(KID) && has(k)).map(k => ({ id: k.slice(KID.length), name: trim(obj(obj(read(k)).settings).childName) || NAME })), names = [...new Set([s.childName, ...arr(s.kids)].map(trim).filter(Boolean))], was = names[0] || NAME;
  if (names.length < 2 && !games.length) return { now: '', list: [{ id: '', name: was }] };
  const old = trim(obj(obj(read(V2)).settings).childName), hers = games.length ? was : [old, NAME].find(n => names.includes(n)) || was, old3 = raw.kids = { ...obj(raw.kids) }; // the first game knew one child only
  if (hers !== was) { old3[was] = { skill: { ...obj(raw.skill) }, ageBand: s.ageBand }; const k = obj(old3[hers]); s.childName = hers; if (k.skill) { raw.skill = { ...obj(raw.skill), ...k.skill }; s.ageBand = k.ageBand; } s.kids = names; }
  family = { now: '', list: [{ id: '', name: hers }, ...games, ...names.filter(n => n !== hers && !games.some(g => g.name === n)).map(name => ({ id: uid(), name, start: old3[name] }))].slice(0, MOST).map((q, i) => ({ ...q, mark: i })) };
  if (hers === was || put(KEY, JSON.stringify(raw))) edit(() => {}); return family;
}
const peek = id => { const s = id === slot ? S : read(keyOf(id)); return s && s.v === 3 ? s : null; };
export const kids = () => family.list.map(q => q.name);
const child = q => { const s = peek(q.id), a = s || obj(q.start), pets = s ? arr(s.pets).filter(p => p && typeof p === 'object') : [], p = pets.find(p => p.id === s.cur) || pets[0], about = obj(a.about); return { id: q.id, name: q.name, mark: q.mark || 0, on: q.id === slot, who: whose(about, q.name, q.id), birthday: about.birthday || '', ageBand: (s ? obj(s.settings) : a).ageBand === '5-6' ? '5-6' : '7-9', pets: pets.length, stars: s ? new Set(arr(s.stars)).size : 0, pet: p ? fixPet(p) : null }; };
export const players = () => family.list.map(child);
// the one who is playing. Things made for one child ask isFor('briar') or isFor('jude'), never the name
export const kid = () => ({ id: slot, name: S.settings.childName, who: S.about.who, birthday: S.about.birthday, mark: (family.list.find(q => q.id === slot) || {}).mark || 0 });
export const isFor = who => S.about.who === who;
// makes another child the one who plays. S is still the old one until the next load(). False when the device has no room, and then nothing has changed
export function change(id) {
  const q = family.list.find(k => k.id === id); if (!q || !S || block) return false; if (id === slot) return true; if (!save(true)) return false;
  const old = read(keyOf(id)), isNew = !old || old.v !== 3, next = carry(isNew ? (id ? begin(q) : first()) : old, S); next.settings.childName = q.name; if (isNew) next.t = Date.now();
  if (put(keyOf(id), JSON.stringify(next)) && (!isNew || roomy()) && edit(f => { f.now = id; })) return true; if (isNew && id) localStorage.removeItem(keyOf(id)); return false;
}
export function addKid(name, band) {
  const n = trim(name), low = n.toLowerCase(), marks = family.list.map(q => q.mark || 0); if (!n) return 'empty'; if (kids().some(k => k.toLowerCase() === low)) return 'same'; if (marks.length >= MOST) return 'many'; const id = uid(), mark = [0, 1, 2, 3, 4, 5].find(i => !marks.includes(i));
  return edit(f => { f.list.push({ id, name: n, mark, start: { ageBand: band, skill: levels(band), about: { who: whose(null, n, id) } } }); }) ? 'ok' : 'full';
}
// what a parent can change about any of the children, whoever is playing: { name, who, birthday: 'MM-DD' or '', ageBand }
export function editKid(id, o) {
  const q = family.list.find(k => k.id === id); if (!q) return false; const name = trim(o.name) || q.name;
  const set = s => { s.settings = obj(s.settings); s.about = { ...obj(s.about), who: o.who || ('name' in o && known(name)) || whose(s.about, q.name, id) }; if ('birthday' in o) s.about.birthday = /^\d\d-\d\d$/.test(o.birthday) ? o.birthday : ''; if (o.ageBand && o.ageBand !== s.settings.ageBand) { s.settings.ageBand = o.ageBand; s.skill = { ...obj(s.skill), ...levels(o.ageBand) }; } s.settings.childName = name; };
  const s = peek(id); let ok = true; if (s) { set(s); ok = id === slot ? save(true) : put(keyOf(id), JSON.stringify(s)); } q.name = name;
  if (family.list.length > 1 || has(FAMILY)) ok = edit(f => { const k = f.list.find(k => k.id === id); if (!k) return false; k.name = name; if (!s) { const t = begin(k); set(t); k.start = { ageBand: t.settings.ageBand, skill: t.skill, about: t.about }; } }) && ok; return ok;
}
export function removeKid(id) { if (!id || id === slot || !edit(f => { f.list = f.list.filter(q => q.id !== id); if (f.now === id) f.now = slot; })) return false; localStorage.removeItem(KID + id); return true; } // never the first child's game, and never the one that is open
// what the friends and the children said, for the parent corner: everyone's, with the name when there are several
export const allLogs = () => family.list.flatMap(q => arr(obj(obj(peek(q.id)).ai).log).map(l => ({ ...l, kid: family.list.length > 1 ? q.name : '' }))).sort((a, b) => a.t - b.t);
export function clearLogs() { family.list.forEach(q => { const s = peek(q.id); if (!s || !s.ai) return; s.ai.log = []; if (q.id !== slot) put(keyOf(q.id), JSON.stringify(s)); }); save(true); }
// every child's game, for a copy of all of it
export function everyone() { save(true); return { now: slot, list: JSON.parse(JSON.stringify(family.list)), games: Object.fromEntries(family.list.map(q => [q.id, JSON.parse(JSON.stringify(peek(q.id)))])) }; }
// pictures are by far the biggest part of a save. Some room always stays free, so that the walls never stop anyone's stars from being saved
export function roomy() { const k = 'cuddle-club-room'; let ok = true; try { localStorage.setItem(k, '0'.repeat(60000)); } catch (e) { ok = false; } try { localStorage.removeItem(k); } catch (e) { /* it was never there */ } return ok; }

export function load() {
  let raw = null; const f = readFamily(); if (f) family = f; else { raw = first(); family = gather(raw); } slot = family.now; const q = family.list.find(k => k.id === slot); if (slot || !raw) raw = slot ? read(keyOf(slot)) : first(); if (!raw || raw.v !== 3) raw = carry(begin(q), first());
  S = clean(raw); if (family.list.length > 1 || has(FAMILY)) S.settings.childName = q.name; S.about.who = whose(S.about, S.settings.childName, slot); Object.keys(run).forEach(k => { delete run[k]; });
  // a little time passes while away: at most 30 points, never below 15
  const drop = Math.min(30, Math.max(0, Date.now() - num(S.t, Date.now())) / 60000 * 0.5); S.pets.forEach(p => STATS.forEach(k => { const v = p.stats[k]; p.stats[k] = Math.max(Math.min(v, 15), v - drop); }));
  save(true); return S;
}
export function save(now) { // returns false when the device refused the write
  if (block || !S) return false;
  if (now !== true) { if (!timer) timer = setTimeout(() => { timer = 0; save(true); }, 400); return true; }
  clearTimeout(timer); timer = 0; S.t = Date.now(); return put(keyOf(slot), JSON.stringify(S));
}
export function freeze(on) { block = on; if (on) { clearTimeout(timer); timer = 0; } } // while a copy is put back nothing else may write, neither here nor in the databases
export const frozen = () => block;
export const halfDone = () => { try { return !!localStorage.getItem(RESTORING); } catch (e) { return false; } };
// start over: only the game of the child who is playing. With one child that is everything, as before
export function resetAll() {
  freeze(true); if (family.list.length > 1) { const s = carry(begin({ start: { ageBand: S.settings.ageBand, skill: levels(S.settings.ageBand), about: S.about } }), S); s.settings.childName = S.settings.childName; put(keyOf(slot), JSON.stringify(s)); }
  try { (family.list.length > 1 ? slot ? [] : [V2, V1] : [KEY, V2, V1, FAMILY]).forEach(k => localStorage.removeItem(k)); } catch (e) { /* nothing to clear */ }
}

export const cur = () => S.pets.find(p => p.id === S.cur) || S.pets[0];
export const level = p => Math.min(20, 1 + Math.floor((p.love || 0) / 25));
export const owns = (id, cost) => cost === 0 || S.owned.includes(id);
export const bump = (p, k, d) => { p.stats[k] = cl(p.stats[k] + d, 0, 100); };
export function reward(n, from) { if (!(n > 0)) return; S.hearts += n; bus.emit('hearts', { n, from }); track('hearts', n); }
export function love(p, n) { const a = level(p); p.love = Math.max(0, (p.love || 0) + n); const b = level(p); if (b > a) bus.emit('level', { pet: p, level: b }); specials(); save(); }
export function badge(id) { const s = BADGES.find(x => x.id === id); if (!s || S.stickers.includes(id)) return; S.stickers.push(id); save(); bus.emit('badge', s); }
function specials() { if (new Set(S.pets.map(p => p.species)).size >= 4) badge('zoo'); if (S.pets.some(p => level(p) >= 5)) badge('bff'); }
export function track(key, n = 1) { const t = S.counts[key] = (S.counts[key] || 0) + n; BADGES.forEach(b => { if (b.key === key && t >= b.n) badge(b.id); }); specials(); save(); bus.emit('track', { key, n }); }
export const skill = k => cl(num(S.skill[k], LEVEL[S.settings.ageBand] || 2), 1, 5);
export function result(k, ok) { let n = run[k] || 0; n = ok ? Math.max(0, n) + 1 : Math.min(0, n) - 1; if (n >= 3 || n <= -2) { S.skill[k] = cl(skill(k) + (n > 0 ? 1 : -1), 1, 5); n = 0; save(); } run[k] = n; }
export function setAge(band) { S.settings.ageBand = band; SKILLS.forEach(k => { S.skill[k] = LEVEL[band] || 2; }); save(); }
export { STATS, SLOTS };
