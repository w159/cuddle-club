// Asks the family's server for help, and always has an answer of its own: with no internet, no code, or the switch off, simple
// rules on the device choose instead. Nothing here can stop or slow the game.
import { S, save, pick, shuffle, today } from '../save.js';
import { SERVER } from './where.js';
import { linesOf } from './bank.js';

const settings = () => { const a = S.ai = S.ai && typeof S.ai === 'object' ? S.ai : {}; if (!/^[a-z0-9]{8,32}$/.test(a.device || '')) a.device = Math.random().toString(36).slice(2, 10).padEnd(8, '0') + Date.now().toString(36); a.log = Array.isArray(a.log) ? a.log : []; a.told = Number(a.told) || 0; a.said = a.said && typeof a.said === 'object' ? a.said : {}; return a; };
export const ai = settings;
export const aiOn = () => { const a = settings(); return !!(a.on && a.code && SERVER); };
let misses = 0, restUntil = 0, dayDone = '';
export const aiReady = () => aiOn() && navigator.onLine !== false && Date.now() > restUntil && dayDone !== today();

export async function call(body, ms = 9000, code) {
  const a = settings(), stop = new AbortController(), t = setTimeout(() => stop.abort(), ms);
  try {
    const r = await fetch(SERVER, { method: 'POST', mode: 'cors', credentials: 'omit', referrerPolicy: 'origin', cache: 'no-store', signal: stop.signal, headers: { 'content-type': 'application/json', 'x-family-code': code || a.code }, body: JSON.stringify({ device: a.device, ...body }) }), j = await r.json().catch(() => ({}));
    if (r.ok) { misses = 0; restUntil = 0; return j; } if (r.status === 429 && /today/.test(j.error || '')) dayDone = today(); throw Object.assign(new Error(j.error || 'status ' + r.status), { status: r.status });
  } catch (e) { if (!code && ++misses >= 2) { misses = 0; restUntil = Date.now() + 5 * 60000; } if (!code) console.info('AI friends: using the built-in answers (' + (e.status || e.name) + ')'); throw e; } finally { clearTimeout(t); }
}

// ---------- what is known about how play is going: numbers and names of games, never the child's name or words ----------
const born = Date.now();
export const hour = () => { const h = new Date().getHours(); return h < 12 ? 'morning' : h < 17 ? 'afternoon' : 'evening'; };
export const sinceLove = () => Math.min(600, Math.round((Date.now() - settings().told) / 60000));
export function facts(last) { const a = settings(), played = {}; for (const [id, m] of Object.entries(S.medals)) played[id] = { times: (a.times || {})[id] || 1, medal: m.m }; return { age: S.settings.ageBand === '7-9' ? '8 to 10' : '6 to 7', time: hour(), mins: Math.round((Date.now() - born) / 60000), love: sinceLove(), last: last || null, played }; }
export function playedGame(id) { const a = settings(); a.times = a.times || {}; a.times[id] = (a.times[id] || 0) + 1; save(); }

// ---------- choosing ----------
const used = {};
export function fresh(who, kinds) { const l = linesOf(who, kinds).map(q => q[0]), u = used[who] = used[who] || [], left = l.filter(i => !u.includes(i)), id = pick(left.length ? left : l); if (!left.length) used[who] = u.filter(i => !l.includes(i)); used[who].push(id); return id; }
export function rules(who, when, last, open) {
  const times = (settings().times || {}), rest = open.filter(id => !last || id !== last.id), least = shuffle(rest).sort((x, y) => (times[x] || 0) - (times[y] || 0)), m = last ? last.medal : 0;
  return { line: fresh(who, [when]), love: sinceLove() >= 8 ? fresh(who, ['love']) : null, next: least[0] || null, level: last ? (m === 3 && !last.slips ? 'harder' : m <= 1 ? 'easier' : 'same') : null, by: 'rules' };
}
// how things are going: a line to say, whether to pass on Daddy's love, what to play next, how hard
export async function decide(who, when, last, open) {
  const mine = rules(who, when, last, open); if (!aiReady()) return mine;
  try { const r = await call({ do: 'pick', friend: who, when, facts: facts(last), open }, 4500); return { line: r.line || mine.line, love: r.love && sinceLove() >= 3 ? r.love : mine.love && sinceLove() >= 20 ? mine.love : null, next: open.includes(r.next) ? r.next : mine.next, level: r.level || mine.level, by: 'ai' }; } catch (e) { return mine; }
}
// what was said, kept on the device for the parent corner
export function note(who, text, by) { const a = settings(); a.log.push({ t: Date.now(), who, text: String(text).slice(0, 240), by }); if (a.log.length > 80) a.log.splice(0, a.log.length - 80); save(); }
