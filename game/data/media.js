// Dad's photos and voice clips. They live only on this device (IndexedDB 'cuddle-club-media', the first game's store, unchanged) and never leave it. What Daddy sends from his phone is in mail.js.
import { S, mine, frozen } from '../save.js';
import { quiet, hush } from '../audio.js';
const warn = (w, e) => console.warn('Cuddle Club media: ' + w, e);
let dbOpen = null;
export function database() {
  if (dbOpen) return dbOpen;
  dbOpen = new Promise(resolve => {
    if (!window.indexedDB) return resolve(null); const timer = setTimeout(() => resolve(null), 4000); // iPad Safari can hang on open
    try { const req = window.indexedDB.open('cuddle-club-media', 1); req.onupgradeneeded = () => { const d = req.result; if (!d.objectStoreNames.contains('clips')) d.createObjectStore('clips'); if (!d.objectStoreNames.contains('photos')) d.createObjectStore('photos', { keyPath: 'id', autoIncrement: true }); }; req.onsuccess = () => { clearTimeout(timer); req.result.onclose = () => { dbOpen = null; }; resolve(req.result); }; req.onerror = () => { clearTimeout(timer); warn('open failed', req.error); resolve(null); }; } catch (e) { clearTimeout(timer); warn('open failed', e); resolve(null); }
  }).then(db => { if (!db) dbOpen = null; return db; }); return dbOpen;
}
const store = (name, mode, op) => mode !== 'readonly' && frozen() ? Promise.resolve({ ok: false }) : database().then(db => !db ? { ok: false } : new Promise(resolve => { const fail = err => { warn(name + ' ' + mode, err); resolve({ ok: false }); }; try { const tx = db.transaction(name, mode), req = op(tx.objectStore(name)); tx.oncomplete = () => resolve({ ok: true, value: req.result }); tx.onerror = tx.onabort = () => fail(tx.error); } catch (e) { dbOpen = null; fail(e); } }));
const toURL = r => URL.createObjectURL(new Blob([r.data], { type: r.type })), clipURLs = {}, photoURLs = {}, forget = (m, k) => { if (m[k]) URL.revokeObjectURL(m[k]); delete m[k]; };
export const lendClip = (key, blob) => { forget(clipURLs, key); clipURLs[key] = URL.createObjectURL(blob); }; // a recording kept elsewhere, played like the others
// the call with the name in it and the special message are for one child; every other recording is for all of them
const own = k => k === 'briar' || k === 'special' ? mine(k) : k;
export async function putClip(name, blob) { const key = own(name); try { const rec = blob ? { data: await blob.arrayBuffer(), type: blob.type } : null, res = await store('clips', 'readwrite', s => rec ? s.put(rec, key) : s.delete(key)); if (res.ok) forget(clipURLs, key); return res.ok; } catch (e) { warn('save clip', e); return false; } }
export async function clipURL(name) { const key = own(name); try { if (clipURLs[key]) return clipURLs[key]; const res = await store('clips', 'readonly', s => s.get(key)); if (!res.ok || !res.value) return null; return clipURLs[key] || (clipURLs[key] = toURL(res.value)); } catch (e) { warn('read clip', e); return null; } }
// a child was removed: the recordings and the unfinished painting that were only for that child go too
export async function dropKid(id) { if (!id) return; for (const k of ['briar', 'special']) { forget(clipURLs, `${k}-${id}`); await store('clips', 'readwrite', s => s.delete(`${k}-${id}`)); } const m = await import('../paint/store.js'); await m.dropKey(`${m.DRAFT}-${id}`); }
export async function addPhoto(file) { // kept small so the device never fills up
  try { const url = URL.createObjectURL(file), img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url; }); const k = Math.min(1, 1400 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas'); c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url); const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.86)); if (!blob) return null; const data = await blob.arrayBuffer(), res = await store('photos', 'readwrite', s => s.add({ data, type: 'image/jpeg' })); return res.ok ? res.value : null; } catch (e) { warn('add photo', e); return null; }
}
export async function photos() { try { const res = await store('photos', 'readonly', s => s.getAll()); return res.ok ? res.value.map(r => ({ id: r.id, url: photoURLs[r.id] || (photoURLs[r.id] = toURL(r)) })) : []; } catch (e) { warn('read photos', e); return []; } }
export async function removePhoto(id) { const res = await store('photos', 'readwrite', s => s.delete(id)); if (res.ok) forget(photoURLs, id); return res.ok; }
// one shared player: an iPad only lets an element play later if a tap started it once
const SILENCE = 'data:audio/wav;base64,UklGRiYAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQIAAAAAAA=='; let player = null, token = 0, endClip = null, armed = false;
const getPlayer = () => player || (player = window.Audio ? new window.Audio() : null);
export function armAudio() { if (armed) return; armed = true; const bless = () => { document.removeEventListener('click', bless, true); const a = getPlayer(); if (!a) return; a.src = SILENCE; const p = a.play(); if (p) p.catch(e => { if (e.name === 'NotAllowedError') document.addEventListener('click', bless, true); }); }; document.addEventListener('click', bless, true); }
export function stopClip() { token++; if (player) player.pause(); if (endClip) endClip(true); quiet(1, 0.3); }
export async function playClip(key, force) { // true when a recording played, false when there is none
  if (!force && S.settings.voice === false) return false; stopClip(); const mine = token, url = await clipURL(key); if (mine !== token) return true; const a = url && getPlayer(); if (!a) return false;
  try { hush(); a.src = url; quiet(0.35); return await new Promise(resolve => { const done = ok => { clearTimeout(timer); if (endClip === done) endClip = null; a.onended = a.onerror = null; quiet(1, 0.4); resolve(ok); }; let timer = setTimeout(() => done(false), 4000); endClip = done; a.onended = () => done(true); a.onerror = () => done(false); Promise.resolve(a.play()).then(() => { if (endClip !== done) return; clearTimeout(timer); timer = setTimeout(() => done(true), 1800000); }, e => { if (mine === token) warn('play', e); done(mine !== token); }); }); } catch (e) { warn('play', e); return false; }
}
