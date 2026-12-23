// Which letter comes today. No clock, storage or network of its own: everything it needs is handed in, so tests can play years of days.
// A letter that fits a special day comes first, then the weather, then the season or the day of the week, and otherwise any letter this
// child has not had. Nothing comes twice within a year as long as there is another one, and no two days in a row are about the same thing.
import { LETTERS } from './letters.js';
import { LOVE_NOTES } from './words.js';

// when each group of letters is used. Groups that are not here belong to a day of the calendar below
export const WHEN = {
  any: ['trying', 'kind', 'brave', 'oops', 'hardday', 'morning', 'silly', 'wonder', 'curious', 'making', 'animals', 'friends', 'you', 'body', 'love', 'grow', 'home', 'together', 'night', 'school'],
  season: ['winter', 'spring', 'summer', 'fall'], weather: ['hot', 'cold', 'rain', 'storm', 'snow', 'wind', 'fog', 'cloudy', 'sunny'], week: ['monday', 'friday', 'weekend'],
};

// letters with words that are Briar's and Daddy's own: the name said twice, and love you, love you
export const ONLY = { 'first.0': 'briar', 'first.3': 'briar', 'first.19': 'briar', 'first.27': 'briar', 'first.29': 'briar', 'love.15': 'briar', 'valentine.2': 'briar' };
export const textOf = (id, box = LETTERS) => { const [g, i] = String(id).split('.'); return (g === 'first' ? LOVE_NOTES : box[g] || {})[i]; };
const two = n => String(n).padStart(2, '0'), key = d => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`, dayNo = s => { const [y, m, d] = s.split('-').map(Number); return Math.round(Date.UTC(y, m - 1, d) / 864e5); };
const hash = s => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); h ^= h >>> 15; h = Math.imul(h, 2246822507); return (h ^ (h >>> 13)) >>> 0; };

// ---------- the calendar ----------
const nth = (y, m, wd, n) => { const d = new Date(y, m, 1); return 1 + (wd - d.getDay() + 7) % 7 + (n - 1) * 7; };
export function easter(y) { const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, g = Math.floor((8 * b + 13) / 25), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 19 * l) / 433), n = Math.floor((h + l - 7 * m + 90) / 25); return `${two(n)}-${two((h + l - 7 * m + 33 * n + 19) % 32)}`; }
const firstDays = y => { const l = y % 4 === 0; return { [l || y % 4 === 1 ? '06-20' : '06-21']: 'firstday.1', '03-20': 'firstday.0', [y % 4 < 2 ? '09-22' : '09-23']: 'firstday.2', [y % 4 === 3 ? '12-22' : '12-21']: 'firstday.3' }; }; // in the time of the eastern United States, until 2050
const FIXED = { '01-01': 'newyear', '12-31': 'newyearseve', '12-24': 'christmaseve', '12-25': 'christmas', '02-14': 'valentine', '03-17': 'stpatrick', '04-01': 'aprilfools', '04-22': 'earthday', '07-04': 'july4', '10-31': 'halloween', '11-13': 'smalldays.0', '03-14': 'smalldays.1', '09-19': 'smalldays.2', '02-02': 'smalldays.3', '02-29': 'smalldays.4', '07-01': 'smalldays.5' };
// what this day is, the most important first: names of groups, or of one letter
export function special(d, birthday) {
  const y = d.getFullYear(), md = key(d).slice(5), next = key(new Date(y, d.getMonth(), d.getDate() + 1)).slice(5), leap = new Date(y, 1, 29).getMonth() === 1, born = birthday === '02-29' && !leap ? '02-28' : birthday, out = [];
  if (born) { if (md === born) out.push('birthday'); }
  if (FIXED[md]) out.push(FIXED[md]); if (md === easter(y)) out.push('easter'); if (d.getMonth() === 10 && d.getDate() === nth(y, 10, 4, 4)) out.push('thanksgiving'); if (d.getMonth() === 5 && d.getDate() === nth(y, 5, 0, 3)) out.push('fathersday');
  if (born) { const [m, day] = born.split('-').map(Number), half = new Date(y, m - 1 + 6, 1), last = new Date(half.getFullYear(), half.getMonth() + 1, 0).getDate(); if (next === born) out.splice(FIXED[md] ? 1 : 0, 0, 'birthdayeve'); if (d.getMonth() === half.getMonth() && d.getDate() === Math.min(day, last)) out.push('halfbirthday'); }
  const f = firstDays(y)[md]; if (f) out.push(f); return out;
}
export function season(d) { const m = d.getMonth() + 1, n = m * 100 + d.getDate(); return n >= 1125 || n <= 305 ? 'winter' : n >= 315 && n <= 531 ? 'spring' : n >= 605 && n <= 905 ? 'summer' : n >= 915 && n <= 1120 ? 'fall' : ''; }
const off = d => { const n = (d.getMonth() + 1) * 100 + d.getDate(); return [0, 6].includes(d.getDay()) || n >= 1219 || n <= 104 || (n >= 520 && n <= 819) || (d.getMonth() === 10 && d.getDate() >= nth(d.getFullYear(), 10, 4, 4) - 1 && d.getDate() <= nth(d.getFullYear(), 10, 4, 4) + 1); }; // most likely no school
// letters that need daylight, or the morning
const DAY = new Set(['rain.6', 'rain.7', 'fog.1', 'fog.2', 'snow.3', 'snow.4', 'snow.5', 'snow.6', 'wind.2', 'summer.0', 'summer.5', 'fall.0', 'winter.10', 'body.1', 'weekend.3']), EARLY = new Set(['fog.4', 'monday.1', 'school.0', 'school.7', 'school.8', 'school.11', 'cold.0', 'home.4']), LATE = new Set(['fall.8', 'summer.6', 'summer.11', 'winter.8', 'wonder.15', 'christmaseve.1', 'christmaseve.2', 'halloween.2']);
const fits = (id, h) => { const g = id.split('.')[0]; return g === 'morning' || EARLY.has(id) ? h >= 5 && h < 12 : g === 'night' ? h >= 17 || h < 5 : LATE.has(id) ? h >= 15 || h < 5 : g === 'sunny' || g === 'cloudy' || DAY.has(id) ? h >= 8 && h < 17 : true; };

// ---------- today's letter ----------
// kid: { who, id, birthday }, got: what this child has had, as [id, 'yyyy-mm-dd'] with the oldest first, sky: kinds of weather right now,
// with the strongest first, sib: whether there is another child, box: the letters there are
export function choose({ now, kid, got = [], sky = [], sib = false, box = LETTERS }) {
  const today = key(now), t = dayNo(today), h = now.getHours(), had = new Map(got.map(([id, d]) => [id, dayNo(d)]));
  const allowed = id => textOf(id, box) && (!ONLY[id] || ONLY[id] === kid.who) && fits(id, h), all = g => /\./.test(g) ? [g].filter(allowed) : Object.keys(g === 'first' ? LOVE_NOTES : box[g] || {}).map(i => `${g}.${i}`).filter(allowed);
  const mark = kid.who + kid.id, side = kid.who === 'jude' ? 1 : 0, order = id => hash(mark + id), turn = id => (hash(id) + side + t) % 2 === 0; // the two children never open the same letter on the same day
  const age = id => had.has(id) ? t - had.get(id) : Infinity, fresh = (l, gap = 300) => l.filter(id => age(id) >= gap).sort((a, b) => (had.has(a) - had.has(b)) || (age(b) === age(a) ? 0 : age(b) - age(a)) || order(a) - order(b))[0];
  const last = got.slice(-6).map(q => q[0].split('.')[0]), since = gs => { for (let i = got.length - 1; i >= 0; i--) if (gs.includes(got[i][0].split('.')[0])) return t - dayNo(got[i][1]); return 999; };
  // 1. a day that is only once a year. Its letters go round by the year, and the two children never get the same one
  for (const g of special(now, kid.birthday)) { const l = all(g); if (!l.length) continue; if (l.length === 1) { if (age(l[0]) >= 300) return l[0]; continue; } const round = [...l].sort((a, b) => hash(a) - hash(b)), y = now.getFullYear() + side * Math.floor(l.length / 2); return fresh(l.filter(id => !had.has(id)).length ? [round[y % l.length], ...l].filter(id => !had.has(id)).slice(0, 1) : l, 0) || l[0]; }
  // 2. counting letters
  const nth = got.length + 1, m = { 10: 0, 50: 1, 100: 2, 200: 3 }[nth]; if (m !== undefined && all(`milestone.${m}`).length) return `milestone.${m}`; if (got.length && t - dayNo(got[0][1]) >= 365 && all('milestone.4').length && !had.has('milestone.4')) return 'milestone.4';
  // 3. the weather: a storm always, the rest now and then
  for (const k of sky) { const id = fresh(all(k).filter(turn)) || (k === 'storm' ? fresh(all(k), 30) : null); if (!id) continue; if (k === 'storm' || (since(WHEN.weather) >= 3 && since([k]) >= (k === 'snow' ? 1 : 6))) return id; }
  // 4. the season and the day of the week, each about once a week
  const wd = now.getDay(), week = wd === 1 ? 'monday' : wd === 5 ? 'friday' : wd === 0 || wd === 6 ? 'weekend' : '', s = season(now);
  if (week && since(WHEN.week) >= 17) { const l = all(week).filter(id => id !== 'weekend.4' || (wd === 0 && h >= 12)), id = fresh(l.filter(turn)); if (id) return id; }
  if (s && since(WHEN.season) >= 6) { const id = fresh(all(s).filter(turn)); if (id) return id; }
  // 5. any day: the kind of letter that has the most left, but not one of the last few
  const groups = ['first', ...WHEN.any].filter(g => (g !== 'together' || sib) && (g !== 'school' || !off(now)));
  for (const [gap, fair] of [[Infinity, 1], [Infinity, 0], [300, 1], [120, 1], [30, 0], [0, 0]]) for (const skip of gap === Infinity ? [6, 3] : [6, 3, 0]) {
    const recent = skip ? last.slice(-skip) : [], best = groups.filter(g => !recent.includes(g)).map(g => { const every = all(g), l = every.filter(id => age(id) >= gap && (!fair || turn(id))), all1 = every.length; return { g, l, left: l.length ? l.length / Math.max(6, all1) + (hash(mark + today + g) % 1000) / 1400 : 0 }; }).filter(q => q.l.length).sort((a, b) => b.left - a.left)[0];
    if (best) return best.g === 'first' ? best.l.sort((a, b) => (had.get(a) || 0) - (had.get(b) || 0) || a.split('.')[1] - b.split('.')[1])[0] : fresh(best.l, 0);
  }
  return null;
}
// a storm that comes up after today's letter was opened brings one more
export const comfort = o => { if (!o.sky || !o.sky.includes('storm') || !o.got.length) return null; const t = key(o.now); if (o.got.some(([id, d]) => d === t && id.startsWith('storm.'))) return null; const id = choose({ ...o, sky: ['storm'] }); return id && id.startsWith('storm.') ? id : null; };

// what a child has had so far. Before there was a list, the save only counted the first thirty letters
export function gotten(love, now = new Date()) {
  if (Array.isArray(love.got)) return love.got; const n = Math.max(0, Math.floor(Number(love.count)) || 0), l = Math.min(n, LOVE_NOTES.length), out = []; for (let i = 0; i < l; i++) out.push([`first.${i}`, key(new Date(now.getFullYear(), now.getMonth(), now.getDate() - (l - i)))]);
  if (love.last && out.length) out[out.length - 1][1] = love.last; return out;
}
export const dayKey = key;
