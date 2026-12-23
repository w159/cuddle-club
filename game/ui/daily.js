// The letter of the day from the game's own box: which one it is, and what has come so far.
import { S, save, kids, today } from '../save.js';
import { choose, gotten, textOf, dayKey } from '../data/mailbag.js';
import { LETTER_ALT } from '../data/alt.js';

export const had = () => (S.love.got = gotten(S.love));
const kid = () => ({ who: /^jude(?![a-z])/i.test(String(S.settings.childName || '').trim()) ? 'jude' : 'briar', id: '', birthday: '' });
export const due = () => S.love.last !== today();
export const waiting = due;
export function take(now = new Date()) { const id = due() ? choose({ now, kid: kid(), got: had(), sib: kids().length > 1 }) : null; if (!id) return null; had().push([id, dayKey(now)]); S.love.count = S.love.got.length; S.love.last = today(); save(true); return id; }
export const words = (id, fill) => fill(String(textOf(id) || ''));
export const box = () => had().map(([id, day], i) => ({ id, day, n: i + 1 })).filter(l => textOf(l.id));
export const altOf = id => { const [g, i] = id.split('.'); return g === 'first' ? LETTER_ALT[i] : undefined; };
