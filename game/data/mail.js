// Letters and voice notes that Daddy sends from his phone (server/README.md, Daddy's letters). They are fetched with the family code, then
// kept on this device in a store of their own (IndexedDB 'cuddle-club-mail'), so a letter that has arrived always opens, with or
// without internet. A letter only counts as arrived when all of it, recording too, is safely stored.
import { S, bus, frozen, isFor, kid, kids } from '../save.js';
import { ai } from '../ai/brain.js';
import { MAIL } from '../ai/where.js';
import { lendClip } from './media.js';
const warn = (w, e) => console.warn('Cuddle Club mail: ' + w, e && (e.message || e.name || e));
let dbOpen = null; const list = []; // newest last: { id, t, to, text, secs, type, data, by, opened, told: { got, opened, cant } }. `to` is one child's name, or empty for all; `by` says which children opened it, by the id of their game (by name before every child had a game)
export const post = { list, state: '', at: 0 }; // state: '' not asked yet, 'ok', or why not: 'offline', 'code', 'setup', 'origin', 'busy', 'server', 'device'
const child = () => String(S.settings.childName || '').trim() || 'Briar', key = n => String(n || '').trim().toLowerCase(), id = () => '#' + kid().id;
// a letter goes by the name on it. When no child here has that name any more, because a grown-up typed it another way, one to Briar or Jude still reaches the game made for that child
const forMe = l => { const to = key(l.to); return !to || to === key(child()) || (/^(briar|jude)$/.test(to) && isFor(to) && !kids().some(n => key(n) === to)); };
export const mine = () => list.filter(forMe); // what the child who is playing may see
export const seen = l => { const by = l.by || {}; return !!(by[id()] || by[key(child())]); };
export const unread = () => mine().filter(l => !seen(l));
export const mailOn = () => !!ai().code && S.settings.phoneMail !== false;

export function database() {
  if (!dbOpen) dbOpen = new Promise(resolve => {
    if (!window.indexedDB) return resolve(null); const timer = setTimeout(() => resolve(null), 4000); // iPad Safari can hang on open
    try { const req = window.indexedDB.open('cuddle-club-mail', 1); req.onupgradeneeded = () => { req.result.createObjectStore('letters', { keyPath: 'id' }); }; req.onsuccess = () => { clearTimeout(timer); req.result.onclose = () => { dbOpen = null; }; resolve(req.result); }; req.onerror = () => { clearTimeout(timer); warn('open failed', req.error); resolve(null); }; } catch (e) { clearTimeout(timer); warn('open failed', e); resolve(null); }
  }).then(db => { if (!db) dbOpen = null; return db; }); return dbOpen;
}
const store = (mode, op) => mode !== 'readonly' && frozen() ? Promise.resolve({ ok: false }) : database().then(db => !db ? { ok: false } : new Promise(resolve => { const fail = e => { warn(mode, e); resolve({ ok: false }); }; try { const tx = db.transaction('letters', mode), req = op(tx.objectStore('letters')); tx.oncomplete = () => resolve({ ok: true, value: req.result }); tx.onerror = tx.onabort = () => fail(tx.error); } catch (e) { dbOpen = null; fail(e); } }));
const keep = l => store('readwrite', s => s.put(l)).then(r => r.ok), clip = l => { if (l.data) lendClip('mail ' + l.id, new Blob([l.data], { type: l.type || 'audio/mp4' })); };

let loaded = null; // what is already on this device
export const loadMail = () => loaded || (loaded = store('readonly', s => s.getAll()).then(r => { if (!r.ok) { loaded = null; return false; } for (const l of r.value.sort((a, b) => a.t - b.t)) if (!list.some(q => q.id === l.id)) { list.push(l); clip(l); } if (list.length) bus.emit('mail', { fresh: 0 }); return true; }));

async function ask(body, ms) {
  const stop = new AbortController(), t = setTimeout(() => stop.abort(), ms);
  try { const r = await fetch(MAIL, { method: 'POST', mode: 'cors', credentials: 'omit', referrerPolicy: 'origin', cache: 'no-store', signal: stop.signal, headers: { 'content-type': 'application/json', 'x-family-code': ai().code }, body: JSON.stringify(body) }); if (!r.ok) throw Object.assign(new Error('status ' + r.status), { status: r.status }); return body.do === 'clip' ? await r.arrayBuffer() : await r.json(); } finally { clearTimeout(t); }
}
const WHY = { 401: 'code', 403: 'origin', 429: 'busy', 503: 'setup' };
let running = null, asked = 0;
// looks for new letters. Quietly, now and then; `now` skips the wait between two looks. Answers how many came in
export function sync(now) {
  if (!mailOn()) return Promise.resolve(0); if (running) return running; if (!now && Date.now() - asked < 60000) return Promise.resolve(0); if (navigator.onLine === false) { post.state = 'offline'; return Promise.resolve(0); } asked = Date.now();
  return running = collect().catch(e => { post.state = WHY[e.status] || (e.status ? 'server' : 'offline'); console.info('Cuddle Club mail: no new letters now (' + (e.status || e.name) + ')'); return 0; }).finally(() => { running = null; });
}
async function collect() {
  if (!await loadMail()) { post.state = 'device'; return 0; } let fresh = 0, full = false;
  for (let round = 0; round < 6; round++) {
    const news = k => list.filter(l => (k === 'got' || l[k]) && !(l.told || {})[k]), tell = { got: news('got'), opened: news('opened'), cant: news('cant') }, said = Object.fromEntries(Object.entries(tell).map(([k, l]) => [k, l.map(q => q.id)]));
    const r = await ask({ do: 'sync', device: ai().device, have: list.map(l => l.id), ...said }, 15000);
    for (const [k, l] of Object.entries(tell)) for (const q of l) { q.told = { ...q.told, [k]: 1 }; keep(q); }
    for (const id of r.gone || []) { const i = list.findIndex(l => l.id === id); if (i >= 0 && (await store('readwrite', s => s.delete(id))).ok) list.splice(i, 1); } // Daddy took it back
    let came = 0; for (const n of r.letters || []) {
      if (list.some(l => l.id === n.id)) continue; const l = { id: n.id, t: n.t, to: String(n.to || ''), text: String(n.text || ''), secs: n.secs || 0, type: n.type, data: null, by: {}, opened: 0, told: {} };
      if (n.has) l.data = await ask({ do: 'clip', id: n.id }, 60000).catch(e => { if (e.status === 404) return null; throw e; }); if (!l.data && !l.text) continue; if (!await keep(l)) { full = true; continue; } list.push(l); clip(l); came++; fresh++;
    }
    list.sort((a, b) => a.t - b.t); if ((r.gone || []).length || came) bus.emit('mail', { fresh: came }); if (!came) break; // once more: say that they have arrived, and ask for the next ones
  }
  post.state = full ? 'device' : 'ok'; post.at = Date.now(); return fresh;
}
export function opened(l) { if (seen(l)) return; l.by = { ...l.by, [id()]: Date.now() }; l.opened = l.opened || Date.now(); keep(l); bus.emit('mail', { fresh: 0 }); setTimeout(() => sync(true), 1500); }
export function cant(l) { if (l.cant) return; l.cant = 1; keep(l); }
// looks when the game starts, when it is opened again, when the internet comes back, and every five minutes while it is played
let watching = false;
export function watchMail() { if (watching) return; watching = true; loadMail().then(() => sync()); setInterval(() => { if (!document.hidden) sync(); }, 300000); document.addEventListener('visibilitychange', () => { if (!document.hidden) sync(); }); window.addEventListener('online', () => sync()); }
