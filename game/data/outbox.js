// What a child sends to Daddy: a heart, or one painting from the wall. Nothing leaves before a parent has switched it on here and
// this device knows the family code. Each thing waits on the device until the server has said that it has it, so a lost network,
// a closed iPad or a lost answer never loses one, and never sends one twice (the server knows each by its id).
// Each thing keeps whose it is, so it goes under the right name even when another child is playing by then.
import { S, save, today, kid, players, frozen } from '../save.js';
import { ai } from '../ai/brain.js';
import { MAIL } from '../ai/where.js';
import { getKey, srcKey, loadImage, fromPNG } from '../paint/store.js';
import { HEARTS } from './hearts.js';

export const LIMIT = { waiting: 12, day: 20, /* for each child */ bytes: 700000, side: 1024 };
const WAITS = [30, 60, 120, 300, 600]; // seconds between tries

// One switch for all children (DEVICE in save.js). It names the device it was thrown on, so it never comes along to another iPad.
export const sendSwitch = () => { const a = ai(); return !!a.send && a.send === a.device; };
export const sendOn = () => sendSwitch() && !!ai().code;
export function setSend(on) { ai().send = on ? ai().device : ''; save(true); if (on) go(0); else { clearTimeout(timer); if (stop) stop.abort(); } tell(); }

// ---------- what is waiting, in a small database of its own ----------
let open = null;
function database() {
  if (open) return open; open = new Promise(done => { if (!window.indexedDB) { done(null); return; } const slow = setTimeout(() => done(null), 4000); // iPad Safari can hang here
    try { const q = window.indexedDB.open('cuddle-club-outbox', 1); q.onupgradeneeded = () => q.result.createObjectStore('items', { keyPath: 'id' }); q.onsuccess = () => { clearTimeout(slow); q.result.onclose = () => { open = null; }; done(q.result); }; q.onerror = () => { clearTimeout(slow); done(null); }; } catch (e) { clearTimeout(slow); done(null); } }).then(db => { if (!db) open = null; return db; }); return open;
}
const store = (mode, op) => mode !== 'readonly' && frozen() ? Promise.resolve({ ok: false }) : database().then(db => !db ? { ok: false } : new Promise(done => { try { const tx = db.transaction('items', mode), q = op(tx.objectStore('items')); tx.oncomplete = () => done({ ok: true, value: q.result }); tx.onerror = tx.onabort = () => done({ ok: false }); } catch (e) { open = null; done({ ok: false }); } }));
const list = () => store('readonly', s => s.getAll()).then(r => r.ok ? r.value.sort((a, b) => a.t - b.t || a.n - b.n) : []), drop = id => store('readwrite', s => s.delete(id));
export const waiting = () => list().then(l => l.length), waitingMine = () => list().then(l => l.filter(q => q.kid === kid().id).length); // everyone's, and of the child who is playing
const nameOf = q => (players().find(k => k.id === q.kid) || q).name; // as it is spelled today
export const waitingBy = () => list().then(l => { const n = {}; l.forEach(q => { const k = nameOf(q); n[k] = (n[k] || 0) + 1; }); return n; });
export async function throwAway() { if (stop) stop.abort(); const r = await store('readwrite', s => s.clear()); tell(); return r.ok; }

// ---------- making one ----------
const newId = () => { const b = crypto.getRandomValues(new Uint8Array(12)); return [...b].map(v => v.toString(16).padStart(2, '0')).join(''); };
const jpeg = (img, side, q) => new Promise(done => { const c = document.createElement('canvas'); c.width = c.height = side; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, side, side); g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, side, side); c.toBlob(b => b ? b.arrayBuffer().then(done, () => done(null)) : done(null), 'image/jpeg', q); });
// drawn afresh from its colors, so nothing but the picture is in the file
async function pictureOf(url) { const rec = await getKey(srcKey(url)), img = (rec && rec.png && await fromPNG(rec.png)) || await loadImage(url); if (!img) return null; for (const [side, q] of [[LIMIT.side, 0.88], [LIMIT.side, 0.72], [768, 0.72], [512, 0.7]]) { const d = await jpeg(img, side, q); if (d && d.byteLength <= LIMIT.bytes) return d; } return null; }
const sentToday = () => { const a = ai(); if (!a.sent || typeof a.sent !== 'object') a.sent = { day: '', n: {}, all: 0 }; if (a.sent.day !== today()) { a.sent.day = today(); a.sent.n = {}; } return a.sent; }; // n: today's, by child. all: everyone's so far
export const sentCount = () => (ai().sent || {}).all || 0; // only looks: the save stays as it is
let n = 0;
// what: { heart: 'red' } or { art: <a painting of the wall> }. Answers with 'sent', 'net' (waits for the network), 'help' (waits
// for a grown-up), 'later' (waits, the server has had enough for now), 'many' (enough for today), 'full', 'off' or 'fail'
export async function send(what) {
  if (!sendOn()) return 'off'; const me = kid(), item = { id: newId(), t: Date.now(), n: ++n, kid: me.id, name: me.name }; if ((sentToday().n[me.id] || 0) >= LIMIT.day) return 'many'; if (await waitingMine() >= LIMIT.waiting) return 'full';
  if (what.heart) { if (!HEARTS.some(h => h[0] === what.heart)) return 'fail'; item.heart = what.heart; } else { if (!S.art.includes(what.art)) return 'fail'; item.data = await pictureOf(what.art); if (!item.data) return 'fail'; }
  if (!sendOn()) return 'off'; const kept = await store('readwrite', s => s.put(item)); if (!kept.ok) return 'fail'; const day = sentToday().n; day[me.id] = (day[me.id] || 0) + 1; save(); tell();
  await flush(); return refused.delete(item.id) ? 'fail' : (await list()).some(q => q.id === item.id) ? why || 'net' : sendOn() ? 'sent' : 'off';
}

// ---------- posting ----------
let stop = null, timer = 0, tries = 0, why = '', said = '', busy = null; const refused = new Set(), ears = new Set(), tell = () => ears.forEach(f => f());
export const onOutbox = f => { ears.add(f); return () => ears.delete(f); };
export const reason = () => why;
const base64 = buf => { const b = new Uint8Array(buf); let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000)); return btoa(s); };
async function call(body, ms) {
  const s = new AbortController(), t = setTimeout(() => s.abort(), ms), a = ai(); if (body.id) stop = s;
  try { const r = await fetch(MAIL, { method: 'POST', mode: 'cors', credentials: 'omit', referrerPolicy: 'origin', cache: 'no-store', signal: s.signal, headers: { 'content-type': 'application/json', 'x-family-code': a.code }, body: JSON.stringify({ device: a.device, ...body }) }); said = await r.json().then(j => String(j.error || ''), () => ''); return r.status; } catch (e) { said = ''; return 0; } finally { clearTimeout(t); if (stop === s) stop = null; }
}
const post = q => call({ do: 'give', id: q.id, from: nameOf(q), ...(q.heart ? { heart: q.heart } : { data: base64(q.data) }) }, q.data ? 40000 : 12000);
const USELESS = ['id', 'empty', 'too big', 'not a picture']; // the server's words for a thing it can never take. Anything else is not the thing's fault, so it waits
export const mayIt = () => call({ do: 'may' }, 12000); // is the server ready, and is the family code right? Sends nothing else
export const flush = () => busy || (busy = work().finally(() => { busy = null; }));
async function work() {
  for (;;) {
    if (!sendOn()) { why = 'off'; break; } const q = (await list())[0]; if (!q) { why = ''; tries = 0; break; } if (navigator.onLine === false) { why = 'net'; break; }
    const st = await post(q); if (!sendOn() && st !== 200) { why = 'off'; break; }
    if (st === 200) { await drop(q.id); sentToday().all++; save(); tries = 0; tell(); continue; } if (st >= 400 && USELESS.includes(said)) { await drop(q.id); refused.add(q.id); console.warn('Cuddle Club: the server could not use one thing that was sent'); tell(); continue; } // trying again would not help, and the rest must not wait for it
    why = st === 401 || st === 403 || st === 503 ? 'help' : [400, 413, 429, 507].includes(st) ? 'later' : 'net'; break; // 507: his page is full until he deletes something. 400 and 413: an older server that does not know this job yet
  }
  tell(); if (why && why !== 'off') go(WAITS[Math.min(tries++, WAITS.length - 1)]);
}
const go = secs => { clearTimeout(timer); timer = setTimeout(() => { if (!document.hidden) flush(); }, secs * 1000); }; // asleep: it is tried when the game is looked at again
export function startOutbox() { const now = () => { tries = 0; if (sendOn()) go(1); }; window.addEventListener('online', now); document.addEventListener('visibilitychange', () => { if (!document.hidden) now(); }); if (sendOn()) go(8); }
