// The letter of the day from the game's own box: which one it is, and what this child has had. The letters Daddy sends from his phone
// are somewhere else, and always come first.
import { S, save, kid, players, today } from '../save.js';
import { choose, comfort, gotten, textOf, dayKey } from '../data/mailbag.js';
import { sky } from '../data/weather.js';
import { LETTER_ALT } from '../data/alt.js';
import { loadIndex, loadPack, find } from '../voice.js';

// the other child: "{sib}" in a letter or a game. With more than two it is one of them, a new one every day
export function sib() { const l = players().filter(p => !p.on); return l.length ? l[Math.floor(Date.now() / 864e5) % l.length].name : ''; }
export const had = () => (S.love.got = gotten(S.love));
const about = now => ({ now, kid: kid(), got: had(), sky: sky(), sib: players().length > 1 });
export const due = () => S.love.last !== today();
// a storm that comes up after today's letter was opened brings one more
export const storm = (now = new Date()) => due() ? null : comfort(about(now));
export const waiting = () => due() || !!storm();
// fetches the recording of the letter that would come now, so that it is there when the envelope is opened, with or without internet by then
export const ahead = fill => loadIndex().then(() => { const id = due() && choose(about(new Date())), l = id && find('daddy', words(id, fill)); if (l) loadPack(l[0][0]); });
export function take(now = new Date()) { const id = due() ? choose(about(now)) : storm(now); if (!id) return null; had().push([id, dayKey(now)]); S.love.count = S.love.got.length; S.love.last = today(); save(true); return id; }
export const words = (id, fill) => fill(String(textOf(id) || '').replace(/\{sib\}/g, () => sib() || 'somebody'));
// a letter that has gone from the game, or a save from a newer one, must not leave a hole in the box
export const box = () => had().map(([id, day], i) => ({ id, day, n: i + 1 })).filter(l => textOf(l.id));
export const altOf = id => { const [g, i] = id.split('.'); return g === 'first' ? LETTER_ALT[i] : undefined; };
