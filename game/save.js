// The save. New key; the first game's keys are only ever read, so they stay behind as a fallback.
import { FUR, EYES, OUTFIT, PATTERNS, ITEMS, DECOR, ROOMS, BADGES, CROPS } from './data/catalog.js';
import { SPECIES_INFO } from './data/words.js';

export const KEY = 'cuddle-club-v3', V2 = 'cuddle-club-v2', V1 = 'kitty-cuddle-club', RESTORING = 'cuddle-club-restoring';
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
  stars: [], quests: {}, medals: {}, gear: { trail: 'none', glider: 'leaf' }, rank: 0, seen: {}, dug: [], at: null, isNew: true,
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
  ['settings', 'skill', 'daily', 'love', 'gear', 'room', 'home'].forEach(k => { s[k] = { ...f[k], ...obj(raw[k]) }; }); ['counts', 'pantry', 'quests', 'medals', 'seen'].forEach(k => { s[k] = obj(raw[k]); }); ['owned', 'stickers', 'art', 'stars', 'dug'].forEach(k => { s[k] = arr(raw[k]); });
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
export function load() {
  let raw = read(KEY);
  if (!raw || raw.v !== 3) { const v2 = read(V2), v1 = read(V1); raw = v2 && arr(v2.pets).length ? fromV2(v2) : v1 && arr(v1.cats).length ? fromV1(v1) : fresh(); }
  S = clean(raw);
  // a little time passes while away: at most 30 points, never below 15
  const drop = Math.min(30, Math.max(0, Date.now() - num(S.t, Date.now())) / 60000 * 0.5); S.pets.forEach(p => STATS.forEach(k => { const v = p.stats[k]; p.stats[k] = Math.max(Math.min(v, 15), v - drop); }));
  save(true); return S;
}
export function save(now) { // returns false when the device refused the write
  if (block || !S) return false;
  if (now !== true) { if (!timer) timer = setTimeout(() => { timer = 0; save(true); }, 400); return true; }
  clearTimeout(timer); timer = 0; S.t = Date.now(); try { localStorage.setItem(KEY, JSON.stringify(S)); return true; } catch (e) { console.warn('Cuddle Club could not save', e); return false; }
}
export function freeze(on) { block = on; if (on) { clearTimeout(timer); timer = 0; } } // while a copy is put back nothing else may write, neither here nor in the databases
export const frozen = () => block;
export const halfDone = () => { try { return !!localStorage.getItem(RESTORING); } catch (e) { return false; } };
export function resetAll() { block = true; try { [KEY, V2, V1].forEach(k => localStorage.removeItem(k)); } catch (e) { /* nothing to clear */ } }

export const cur = () => S.pets.find(p => p.id === S.cur) || S.pets[0];
export const level = p => Math.min(20, 1 + Math.floor((p.love || 0) / 25));
export const owns = (id, cost) => cost === 0 || S.owned.includes(id);
export const bump = (p, k, d) => { p.stats[k] = cl(p.stats[k] + d, 0, 100); };
export function reward(n, from) { if (!(n > 0)) return; S.hearts += n; bus.emit('hearts', { n, from }); track('hearts', n); }
export function love(p, n) { const a = level(p); p.love = Math.max(0, (p.love || 0) + n); const b = level(p); if (b > a) bus.emit('level', { pet: p, level: b }); specials(); save(); }
export function badge(id) { const s = BADGES.find(x => x.id === id); if (!s || S.stickers.includes(id)) return; S.stickers.push(id); save(); bus.emit('badge', s); }
function specials() { if (new Set(S.pets.map(p => p.species)).size >= 4) badge('zoo'); if (S.pets.some(p => level(p) >= 5)) badge('bff'); }
export function track(key, n = 1) { const t = S.counts[key] = (S.counts[key] || 0) + n; BADGES.forEach(b => { if (b.key === key && t >= b.n) badge(b.id); }); specials(); save(); bus.emit('track', { key, n }); }
const run = {};
export const skill = k => cl(num(S.skill[k], LEVEL[S.settings.ageBand] || 2), 1, 5);
export function result(k, ok) { let n = run[k] || 0; n = ok ? Math.max(0, n) + 1 : Math.min(0, n) - 1; if (n >= 3 || n <= -2) { S.skill[k] = cl(skill(k) + (n > 0 ? 1 : -1), 1, 5); n = 0; save(); } run[k] = n; }
export function setAge(band) { S.settings.ageBand = band; SKILLS.forEach(k => { S.skill[k] = LEVEL[band] || 2; }); save(); }
// more than one child can play on the same device: each keeps an own level for the games
export const kids = () => [...new Set([S.settings.childName, ...arr(S.settings.kids)].map(n => String(n || '').trim()).filter(Boolean))];
export function setKid(name) { const s = S.settings; if (name === s.childName) return; const all = kids(); S.kids = obj(S.kids); S.kids[s.childName] = { skill: { ...S.skill }, ageBand: s.ageBand }; const k = obj(S.kids[name]); s.childName = name; s.kids = all; if (k.skill) { S.skill = { ...S.skill, ...obj(k.skill) }; s.ageBand = k.ageBand === '5-6' ? '5-6' : '7-9'; } save(true); }
export { STATS, SLOTS };
