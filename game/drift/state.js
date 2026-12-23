// What a child has done in the Drift. It lives in its own corner of the save, so nothing that was saved for Star Island changes.
import { S, save } from '../save.js';
const list = v => Array.isArray(v) ? v : [], obj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {};
export const OPEN = 50; // Star Lights that bring the cloud boat
export const isOpen = () => S.stars.length >= OPEN;
export function D() {
  if (S.drift && S.drift.ok === 1) return S.drift; const d = obj(S.drift);
  return S.drift = { ok: 1, songs: [...new Set(list(d.songs))].filter(n => n >= 0 && n < 5), pearls: [...new Set(list(d.pearls))], seen: obj(d.seen), tunes: list(d.tunes).slice(0, 3), at: Array.isArray(d.at) ? d.at : null, done: d.done ? 1 : 0, puzzle: Math.max(1, Math.min(8, Number(d.puzzle) || 1)) };
}
export { save };
