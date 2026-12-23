// The first child's game as it was on the day this device got the version with a game for every child. It is written once, in a
// database of its own, and never changed after that. The game does not read it: it is a way back if anything ever goes wrong.
const open = () => new Promise((ok, no) => { const q = indexedDB.open('cuddle-club-before', 1); q.onupgradeneeded = () => q.result.createObjectStore('kv'); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); });
const run = async (mode, op) => { const db = await open(); try { return await new Promise((ok, no) => { const tx = db.transaction('kv', mode), q = op(tx.objectStore('kv')); tx.oncomplete = () => ok(q.result); tx.onabort = () => no(tx.error || new Error('stopped')); }); } finally { db.close(); } };

// Reads the save at once, before load() can touch it. The rest goes on by itself, and nothing waits for it.
export function keepOld(key) {
  let text = null; try { text = localStorage.getItem(key); } catch (e) { /* no storage */ } if (!text) return Promise.resolve(false);
  return run('readonly', s => s.get('v3')).then(old => old ? false : run('readwrite', s => s.put({ text, t: Date.now() }, 'v3')).then(() => true)).catch(e => { console.info('Cuddle Club: no extra copy of the old save', e); return false; });
}
export const kept = () => run('readonly', s => s.get('v3')).then(r => r || null).catch(() => null);
// see docs/architecture.md, The save. Puts that old game back in its place; the other children's games are not touched
export async function wayBack(key = 'cuddle-club-v3') { const r = await kept(); if (!r) return false; const { freeze } = await import('../save.js'); freeze(true); localStorage.setItem(key, r.text); return true; }
