// One file with the whole game in it: the save, the paintings, the photos, the voice clips and the letters from Daddy's phone. It is
// made and read on this device and sent nowhere. Putting one back is all or nothing: until the last step the old game is still
// there, and a restore that breaks off half way, even because the device was switched off, is taken back.
//
// The file: 16 letters (MAGIC), the format number, the length of the list, the list's SHA-256, the list (JSON), then every piece
// one after the other. The list holds the save, every record of every store, and the length and SHA-256 of each piece.
import { S, KEY, RESTORING, save, freeze } from '../save.js';
import { database as paint } from '../paint/store.js';
import { database as media } from './media.js';
import { database as mail } from './mail.js';

// Every store in these databases is copied as it is, so a new store needs nothing here. A new database needs one line,
// under the name it has after 'cuddle-club-'. `npm test` finds one that is missing.
export const BASES = { paint, media, mail };
// Belongs to the device and not to the game: never written to a file, and a restore leaves this device's own in place.
export const OWN = [['ai', 'code'], ['ai', 'on'], ['ai', 'device']];
const MAGIC = 'CUDDLE-CLUB-COPY', FORMAT = 1, HEAD = 56;

// why: 'not' our file, made by a 'new'er game, 'cut' short, 'bad' inside, this device could not 'read' its own game, 'full', 'fail', or
// 'half': it broke off and the old game comes back when the game is opened again
export class CopyError extends Error { constructor(why, cause) { super('copy: ' + why); this.why = why; this.cause = cause; } }
const no = (why, cause) => { throw new CopyError(why, cause); };
const hex = b => [...new Uint8Array(b)].map(v => v.toString(16).padStart(2, '0')).join('');
const sha = async b => hex(await crypto.subtle.digest('SHA-256', typeof b === 'string' ? new TextEncoder().encode(b) : b));
const plain = v => JSON.parse(JSON.stringify(v));

// ---------- the databases: whole stores in, whole stores out, in one step that happens completely or not at all ----------
const done = (tx, op) => new Promise((ok, fail) => { tx.oncomplete = () => ok(); tx.onabort = () => fail(tx.error || new Error('stopped')); try { op(); } catch (e) { try { tx.abort(); } catch (e2) { /* already over */ } fail(e); } });
const base = async open => await open() || no('read');
async function readBase(open) {
  const db = await base(open), names = [...db.objectStoreNames], got = {}; if (!names.length) return got; const tx = db.transaction(names, 'readonly');
  await done(tx, () => names.forEach(n => { const s = tx.objectStore(n), k = s.getAllKeys(), v = s.getAll(); v.onsuccess = () => { got[n] = v.result.map((q, i) => [k.result[i], q]); }; })); return got;
}
async function writeBase(open, stores) {
  const db = await base(open), names = Object.keys(stores); if (!names.length) return; const tx = db.transaction(names, 'readwrite', { durability: 'strict' });
  await done(tx, () => names.forEach(n => { const s = tx.objectStore(n); s.clear(); stores[n].forEach(([k, v]) => s.keyPath === null ? s.put(v, k) : s.put(v)); }));
}
async function readAll() { const all = {}; for (const [n, open] of Object.entries(BASES)) all[n] = await readBase(open); return all; }

// ---------- records to JSON and back; `keep` takes the bytes and gives what stands for them ----------
async function encode(v, keep) {
  if (v instanceof ArrayBuffer) return { $bytes: await keep(v) }; if (v instanceof Blob) return { $blob: await keep(await v.arrayBuffer()), type: v.type };
  if (Array.isArray(v)) { const l = []; for (const q of v) l.push(await encode(q, keep)); return l; }
  if (v && typeof v === 'object') { if (Object.getPrototypeOf(v) !== Object.prototype || '$bytes' in v || '$blob' in v) throw new Error('a record this copy cannot hold'); const o = {}; for (const [k, q] of Object.entries(v)) if (q !== undefined) o[k] = await encode(q, keep); return o; }
  return v;
}
async function decode(v, get) {
  if (Array.isArray(v)) { const l = []; for (const q of v) l.push(await decode(q, get)); return l; } if (!v || typeof v !== 'object') return v;
  if ('$bytes' in v) return get(v.$bytes); if ('$blob' in v) return new Blob([await get(v.$blob)], { type: v.type }); const o = {}; for (const [k, q] of Object.entries(v)) o[k] = await decode(q, get); return o;
}
const print = stores => encode(stores, sha).then(JSON.stringify); // the same words for the same content

// ---------- making a file ----------
export const fileName = (d = new Date()) => { const p = n => String(n).padStart(2, '0'); return `cuddle-club-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}.cuddle`; };
export async function makeCopy(tell = () => {}) {
  save(true); const game = plain(S), parts = [], body = []; OWN.forEach(([a, b]) => { if (game[a]) delete game[a][b]; });
  const all = await readAll().catch(e => no('read', e)), total = Object.values(all).flatMap(b => Object.values(b)).reduce((n, l) => n + l.length, 0), bases = {}; let n = 0;
  const keep = async buf => { parts.push([buf.byteLength, await sha(buf)]); body.push(new Blob([buf])); return parts.length - 1; };
  for (const [b, stores] of Object.entries(all)) { bases[b] = {}; for (const [s, list] of Object.entries(stores)) { bases[b][s] = []; for (const [k, v] of list) { bases[b][s].push([k, await encode(v, keep)]); tell(++n, total); } } }
  const list = new TextEncoder().encode(JSON.stringify({ made: Date.now(), game, bases, parts })), top = new Uint8Array(HEAD), view = new DataView(top.buffer);
  top.set(new TextEncoder().encode(MAGIC)); view.setUint32(16, FORMAT); view.setUint32(20, list.length); top.set(new Uint8Array(await crypto.subtle.digest('SHA-256', list)), 24);
  return new File([top, list, ...body], fileName(), { type: 'application/octet-stream' });
}

// ---------- reading a file: every byte is checked before anyone is asked whether to use it ----------
export async function openCopy(file, tell = () => {}) {
  const bytes = (a, b) => file.slice(a, b).arrayBuffer().catch(e => no('cut', e)), top = new Uint8Array(await bytes(0, HEAD)), name = new TextDecoder().decode(top.subarray(0, 16));
  if (name !== MAGIC) no(top.length && MAGIC.startsWith(name) ? 'cut' : 'not'); if (top.length < HEAD) no('cut'); const view = new DataView(top.buffer), size = view.getUint32(20); if (view.getUint32(16) > FORMAT) no('new');
  if (file.size < HEAD + size) no('cut'); const raw = await bytes(HEAD, HEAD + size); if (await sha(raw) !== hex(top.subarray(24))) no('bad');
  let list; try { list = JSON.parse(new TextDecoder().decode(raw)); } catch (e) { no('bad', e); } const { game, bases, parts } = list; if (!game || !Array.isArray(game.pets) || !bases || !Array.isArray(parts)) no('bad'); if (game.v !== 3) no(game.v > 3 ? 'new' : 'bad');
  let at = HEAD + size; const place = parts.map(([n, h]) => { const q = { at, n, h }; at += n; return q; }); if (file.size < at) no('cut'); if (file.size > at) no('bad');
  const get = async i => { const q = place[i] || no('bad'), b = await bytes(q.at, q.at + q.n); if (b.byteLength !== q.n) no('cut'); if (await sha(b) !== q.h) no('bad'); return b; }; for (let i = 0; i < place.length; i++) { await get(i); tell(i + 1, place.length); }
  for (const [b, stores] of Object.entries(bases)) { if (!BASES[b]) no('new'); const has = (await base(BASES[b])).objectStoreNames; for (const s of Object.keys(stores)) if (!has.contains(s)) no('new'); } // something only a newer game keeps
  return { made: list.made, game, bases, get, size: at - HEAD - size, about: about(game, bases) };
}
const about = (game, bases) => { const n = (b, s) => ((bases[b] || {})[s] || []).length; return { pets: game.pets.map(p => String(p.name)), stars: (game.stars || []).length, hearts: Math.floor(game.hearts) || 0, paintings: (game.art || []).length, photos: n('media', 'photos'), clips: n('media', 'clips'), letters: n('mail', 'letters') }; };
export const aboutHere = async () => about(S, await readAll().catch(() => ({})));

// ---------- putting one back ----------
let undo = null; // the old records, kept in a database of their own until the new ones are all in place
const undoBase = () => undo || (undo = new Promise(ok => { const slow = setTimeout(() => ok(null), 4000); try { const q = indexedDB.open('cuddle-club-undo', 1); q.onupgradeneeded = () => q.result.createObjectStore('kv'); q.onsuccess = () => { clearTimeout(slow); ok(q.result); }; q.onerror = () => { clearTimeout(slow); ok(null); }; } catch (e) { clearTimeout(slow); ok(null); } }).then(db => { if (!db) undo = null; return db; }));
const wipe = () => writeBase(undoBase, { kv: [] }).catch(() => {}); // only takes up room when it stays
async function putBack() { // stores the restore did not touch are not in here
  const all = {}; (await readBase(undoBase)).kv.forEach(([[b, s, i], q]) => { const l = (all[b] = all[b] || {})[s] = all[b][s] || []; if (i >= 0) l.push(q); }); for (const [b, stores] of Object.entries(all)) await writeBase(BASES[b], stores);
}
const full = e => { for (; e; e = e.cause) if (e.name === 'QuotaExceededError') return true; return false; };

export async function restore(copy, tell = () => {}) {
  let step = 'none'; freeze(true); // nothing the running game does may write in between
  try {
    // everything in memory first, checked once more on the way
    const next = {}; for (const [b, stores] of Object.entries(copy.bases)) { next[b] = {}; for (const [s, list] of Object.entries(stores)) { next[b][s] = []; for (const [k, v] of list) next[b][s].push([k, await decode(v, copy.get)]); } }
    const game = plain(copy.game), mine = {}; OWN.forEach(([a, b]) => { if (S[a] && b in S[a]) (mine[a] = mine[a] || {})[b] = S[a][b]; if (game[a]) delete game[a][b]; }); Object.entries(mine).forEach(([a, o]) => { game[a] = { ...game[a], ...o }; }); game.t = Date.now(); // the time in the file does not make the pets hungry
    const text = JSON.stringify(game), old = await readAll(); tell(1);
    const kept = Object.entries(next).flatMap(([b, stores]) => Object.keys(stores).flatMap(s => [[[b, s, -1], null], ...old[b][s].map((q, i) => [[b, s, i], q])])); await writeBase(undoBase, { kv: kept }); tell(2);
    localStorage.setItem(RESTORING, await sha(text)); step = 'begun';
    for (const [b, stores] of Object.entries(next)) { await writeBase(BASES[b], stores); const now = await readBase(BASES[b]); for (const s of Object.keys(stores)) if (await print(now[s]) !== await print(stores[s])) throw new Error('not written as it should be'); } tell(3);
    localStorage.setItem(KEY, text); step = 'over'; // from here on it is the new game
    localStorage.removeItem(RESTORING); await wipe(); tell(4);
  } catch (e) {
    if (step === 'over') return; console.warn('Cuddle Club: the copy was not put back', e);
    if (step === 'begun') { try { localStorage.setItem(RESTORING, 'back'); await putBack(); localStorage.removeItem(RESTORING); } catch (e2) { console.warn('Cuddle Club: the old game comes back at the next start', e2); no('half', e); } }
    await wipe(); freeze(false); no(e.why || (full(e) ? 'full' : 'fail'), e);
  }
}
// at the start of the game, only when a restore broke off: was the new save already written? Then it is done. If not, everything goes back
export async function recover() {
  const mark = localStorage.getItem(RESTORING); if (!mark) return; if (mark === 'back' || await sha(localStorage.getItem(KEY) || '') !== mark) { localStorage.setItem(RESTORING, 'back'); await putBack(); } localStorage.removeItem(RESTORING); await wipe();
}
