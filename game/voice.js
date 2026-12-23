// The recorded voices. Each speaker's lines sit in one file (game/voice/<pack>.bin); index.json says where each line starts.
// A line with no recording stays silent: the device's own robot voice is never used.
export const lineKey = (who, text) => who + ':' + String(text || '').replace(/<[^>]*>/g, '').toLowerCase().replace(/&amp;/g, 'and').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
const sentences = t => String(t || '').replace(/<[^>]*>/g, '').trim().match(/[^.!?]+[.!?]*(?:["']+)?/g) || [];

let index = null, loading = null; const packs = {}, sizes = {}, base = new URL('./voice/', import.meta.url);
export const loadIndex = () => index ? Promise.resolve(index) : loading || (loading = fetch(new URL('index.json', base)).then(r => r.ok ? r.json() : Promise.reject(new Error('voices ' + r.status))).then(j => { index = {}; for (const [pack, lines] of Object.entries(j)) for (const [k, at] of Object.entries(lines)) { index[k] = [pack, at[0], at[1]]; sizes[pack] = Math.max(sizes[pack] || 0, at[0] + at[1]); } return index; }).catch(e => { console.warn('no voices', e); loading = null; return null; }));
export const loadPack = p => packs[p] || (packs[p] = fetch(new URL(p + '.bin', base)).then(r => r.ok ? r.arrayBuffer() : Promise.reject(new Error(p + ' ' + r.status))).catch(e => { console.warn('no voice', e); delete packs[p]; return null; }));

// The game can be updated while it is open. Then a file no longer fits the index read at the start, and both are read again.
const renew = () => { index = loading = null; for (const o of [packs, sizes]) for (const p in o) delete o[p]; };
// what to play for a line: the whole line, or its sentences one after the other; nothing unless every part was recorded
export function find(who, text, key) {
  if (!index) return null; const whole = index[lineKey(who, key || text)]; if (whole) return [whole]; if (key) return null;
  const parts = sentences(text).map(s => index[lineKey(who, s)]); return parts.length > 1 && parts.every(Boolean) ? parts : null;
}
export async function clips(ac, who, text, key, again) {
  if (!await loadIndex()) return null; const l = find(who, text, key); if (!l) return null;
  const out = []; for (const [p, from, len] of l) { const b = await loadPack(p); if (!b) return null; if (b.byteLength !== sizes[p] && !again) { renew(); return clips(ac, who, text, key, true); } out.push(await new Promise((ok, no) => { const r = ac.decodeAudioData(b.slice(from, from + len), ok, no); if (r && r.catch) r.catch(no); })); } return out;
}
