// Full-size paintings and the unfinished one, kept on this device (IndexedDB). Same database and names as the first game, and nothing
// it saved is ever deleted here. Everything fails soft: with no storage the small pictures in the save still open.
import { E } from './engine.js';
import { frozen } from '../save.js';
let open = null;
export function database() {
  if (open) return open; open = new Promise(done => { if (!window.indexedDB) { done(null); return; } const slow = setTimeout(() => done(null), 4000); // iPad Safari can hang here
    try { const q = window.indexedDB.open('cuddle-club-paint', 1); q.onupgradeneeded = () => q.result.createObjectStore('kv'); q.onsuccess = () => { clearTimeout(slow); q.result.onclose = () => { open = null; }; done(q.result); }; q.onerror = () => { clearTimeout(slow); done(null); }; } catch (e) { clearTimeout(slow); done(null); } }).then(db => { if (!db) open = null; return db; }); return open;
}
const kv = (mode, op) => mode !== 'readonly' && frozen() ? Promise.resolve(null) : database().then(db => !db ? null : new Promise(done => { try { const tx = db.transaction('kv', mode), q = op(tx.objectStore('kv')); tx.oncomplete = () => done(q.result === undefined ? null : q.result); tx.onerror = tx.onabort = () => done(null); } catch (e) { open = null; done(null); } }));
export const getKey = k => kv('readonly', s => s.get(k)), putKey = (k, v) => kv('readwrite', s => s.put(v, k)), dropKey = k => kv('readwrite', s => s.delete(k));
export const srcKey = url => 'src:' + E.hash(url), DRAFT = 'draft3', OLD_DRAFT = 'draft';
export const toPNG = c => new Promise(done => { try { c.toBlob(b => b ? b.arrayBuffer().then(done, () => done(null)) : done(null), 'image/png'); } catch (e) { done(null); } });
export const loadImage = src => new Promise(done => { const i = new Image(); i.onload = () => done(i); i.onerror = () => done(null); i.src = src; });
export const fromPNG = buf => { const u = URL.createObjectURL(new Blob([buf], { type: 'image/png' })); return loadImage(u).then(i => { URL.revokeObjectURL(u); return i; }); };
export const svgURL = s => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s);
