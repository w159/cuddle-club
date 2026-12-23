// What it is like outside, for the letters and the small games. It is off until a grown-up picks an airport nearby in the parent corner.
// It comes from the National Weather Service of the United States, whose data is free for any use and needs no account. All that is asked
// is "the newest report of this airport": no town, no name, no place of the device. With no answer the game goes by the season.
import { S, save, bus } from '../save.js';

const API = 'https://api.weather.gov', FRESH = 2.5 * 36e5, EVERY = 30 * 6e4;
export const STATES = 'AL Alabama,AK Alaska,AZ Arizona,AR Arkansas,CA California,CO Colorado,CT Connecticut,DE Delaware,DC Washington DC,FL Florida,GA Georgia,HI Hawaii,ID Idaho,IL Illinois,IN Indiana,IA Iowa,KS Kansas,KY Kentucky,LA Louisiana,ME Maine,MD Maryland,MA Massachusetts,MI Michigan,MN Minnesota,MS Mississippi,MO Missouri,MT Montana,NE Nebraska,NV Nevada,NH New Hampshire,NJ New Jersey,NM New Mexico,NY New York,NC North Carolina,ND North Dakota,OH Ohio,OK Oklahoma,OR Oregon,PA Pennsylvania,PR Puerto Rico,RI Rhode Island,SC South Carolina,SD South Dakota,TN Tennessee,TX Texas,UT Utah,VT Vermont,VA Virginia,WA Washington,WV West Virginia,WI Wisconsin,WY Wyoming'.split(',').map(s => [s.slice(0, 2), s.slice(3)]);
export const place = () => S.sky || (S.sky = { station: '', name: '' });
const known = id => /^[A-Z][A-Z0-9]{3}$/.test(id);

// ---------- what a report means for a child ----------
// The kinds are the groups of letters in mailbag.js, the one that matters most first
export function kinds(p) {
  if (!p) return []; const val = q => { const v = q && q.value; return typeof v === 'number' && Number.isFinite(v) ? v : null; }, words = [p.textDescription, ...(Array.isArray(p.presentWeather) ? p.presentWeather : []).map(w => w && w.weather)].map(w => String(w || '').replace(/_/g, ' ')).join(' ').toLowerCase(), out = [];
  const real = val(p.temperature), warm = val(p.heatIndex) === null ? real : val(p.heatIndex), cool = val(p.windChill) === null ? real : val(p.windChill), gust = Math.max(val(p.windGust) || 0, (val(p.windSpeed) || 0) * 1.5);
  if (/thunder|squall|tornado|hail/.test(words)) out.push('storm'); if (/snow|flurr|ice pellet|blizzard|sleet/.test(words)) out.push('snow'); if (/rain|drizzle|shower/.test(words) && !/snow shower(?!.*rain)/.test(words)) out.push('rain'); if (gust >= 48) out.push('wind'); if (/fog/.test(words)) out.push('fog');
  if (warm !== null && warm >= 32) out.push('hot'); if (cool !== null && cool <= 3) out.push('cold'); const day = !/\/night\//.test(String(p.icon || '')); if (!out.some(k => ['storm', 'snow', 'rain', 'fog'].includes(k)) && day) { if (/clear|sunny|fair|few clouds/.test(words)) out.push('sunny'); else if (/cloudy|overcast/.test(words)) out.push('cloudy'); }
  return out;
}

// ---------- asking ----------
let last = { at: 0, for: '', kinds: [], when: 0 }, asked = 0, running = null;
async function get(url, ms = 12000) { const stop = new AbortController(), t = setTimeout(() => stop.abort(), ms); try { const r = await fetch(url, { mode: 'cors', credentials: 'omit', referrerPolicy: 'no-referrer', signal: stop.signal, headers: { accept: 'application/geo+json' } }); if (!r.ok) throw Object.assign(new Error('weather ' + r.status), { status: r.status }); return await r.json(); } finally { clearTimeout(t); } }
export const report = station => { if (!known(station)) return Promise.reject(new Error('no station')); return get(`${API}/stations/${station}/observations/latest`).then(j => (j && j.properties) || {}); };
export const sky = (now = Date.now()) => place().station && last.for === place().station && now - last.when < FRESH ? last.kinds : [];
// asks now and then, and quietly: a game must not wait for the weather
export function lookOutside(now = Date.now()) {
  const st = place().station; if (!known(st) || navigator.onLine === false) return Promise.resolve(false); if (running) return running; if (last.for === st && now - asked < EVERY) return Promise.resolve(false); asked = now;
  return running = report(st).then(p => { const when = Date.parse(p.timestamp) || 0, was = sky(now).join(); last = { at: now, for: st, when, kinds: kinds(p) }; if (sky(now).join() !== was) bus.emit('sky', last.kinds); return true; }).catch(e => { console.info('Cuddle Club: no weather now (' + (e.status || e.name) + ')'); return false; }).finally(() => { running = null; });
}
// airports of a state, for the parent corner. Only four-letter stations: the thousands of others are roadside and river posts
export async function airports(state) {
  if (!STATES.some(s => s[0] === state)) return []; const out = new Map(); let url = `${API}/stations?state=${state}&limit=500`;
  const end = ['AK', 'HI', 'PR'].includes(state) ? 'U' : 'L'; // the list goes by station, and airports start with K, P or T
  for (let i = 0; i < 14 && url; i++) { const j = await get(url, 20000); const l = Array.isArray(j.features) ? j.features : []; for (const f of l) { const p = f.properties || {}, id = String(p.stationIdentifier || ''); if (/^[KPT][A-Z]{3}$/.test(id)) out.set(id, String(p.name || id).slice(0, 60)); } if (l.length && String(((l[l.length - 1] || {}).properties || {}).stationIdentifier || '') >= end) break; const next = l.length && j.pagination && String(j.pagination.next || ''); url = next && next.startsWith(API + '/') && next !== url ? next : ''; }
  return [...out].sort((a, b) => a[1].localeCompare(b[1]));
}
export function setPlace(station, name) { S.sky = known(station) ? { station, name: String(name || station).slice(0, 60) } : { station: '', name: '' }; last = { at: 0, for: '', kinds: [], when: 0 }; asked = 0; save(true); }
let watching = false;
export function watchSky() { if (watching) return; watching = true; lookOutside(); setInterval(() => { if (!document.hidden) lookOutside(); }, 5 * 6e4); document.addEventListener('visibilitychange', () => { if (!document.hidden) lookOutside(); }); }
