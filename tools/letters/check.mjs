// Holds every letter to the house rules, and looks for letters that are too much alike.
// Run: node tools/letters/check.mjs [a file with other letters, such as the ones he has not read yet]
import path from 'node:path'; import { pathToFileURL } from 'node:url';
import { WHEN } from '../../game/data/mailbag.js';
const { LETTERS } = await import(process.argv[2] ? pathToFileURL(path.resolve(process.argv[2])) : '../../game/data/letters.js');
import { LOVE_NOTES } from '../../game/data/words.js';
const NO = [
  ['a promise', /\b(i promise|i will (visit|come|see you|call|bring|be there|pick you up)|i'll (visit|come and|see you|call|bring|be there|pick you up|be home)|see you (soon|tomorrow|tonight|on|next)|coming home|next time (i|we) (see|visit|talk)|when i (see|visit|come|get) )/i],
  ['why he is away', /\b(because i (have to|had to|can't|live|moved|work)|i can't be there|i'm not there|away from you|court|judge|custody|divorce|your mom|your mother|mommy|step ?(mom|dad))\b/i],
  ['a burden', /\b(i'm (so )?(sad|lonely|sorry)|i miss you|i cry|cried|don't forget me|please (write|call|answer)|write (me )?back|waiting for you|for my sake|make me (sad|proud))\b/i],
  ['a farewell', /\b(goodbye,? (my|{child})|farewell|when i'm gone|after i'm gone|always remember me|remember me|last letter|forever and ever|watching over|heaven)\b/i],
  ['a secret', /\b(our secret|keep (it|this) (a )?secret|between us|don't tell (your|the|any grown))\b/i],
  ['a made-up memory', /\b(when i was (little|small|a kid|your age)|last (week|month|summer|winter|year) (i|we)|yesterday|i (saw|ate|dreamed|dreamt|found) (a|the|you)|(the|that) time (we|you)|remember when|we used to)\b/i],
  ['boy or girl', /\b(good|big|little|my|sweet) (boy|girl|son|daughter|princess|prince|man|lady)\b|\bkiddo|sweetheart|buddy|little one\b/i],
  ['something risky', /\b(stove|oven|candle(?!s are standing)|matches|lighter|scissors|climb|roof(?!\.)|swim(?!ming and)|alone (outside|in the)|knife|medicine|pills?)\b/i],
  ['the wrong characters', /[^\x20-\x7e]|--/], ['faith or shopping', /\b(god|jesus|pray|bless|santa|buy|dollars?|app store|youtube)\b/i], ['underwear and such', /\b(underwear|naked|butt|bottom half)\b/i],
];
const FINE = new Set(process.env.SHOW ? [] : ['kind.4', 'winter.11', 'storm.2', 'sunny.1', 'halfbirthday.0', 'birthday.1', 'valentine.1', 'making.7', 'love.15', 'valentine.2', 'hardday.7', 'fathersday.1']); // looked at by hand: a heavy sorry, a roof in the rain, a waiting shadow, birthday candles, and his own words said again on purpose
const words = t => t.toLowerCase().replace(/\{\w+\}/g, '').replace(/[^a-z' ]+/g, ' ').split(/\s+/).filter(Boolean), out = [], all = [];
for (const [g, l] of Object.entries(LETTERS)) Object.entries(l).forEach(([i, text]) => all.push({ id: `${g}.${i}`, g, text, w: words(text) })); LOVE_NOTES.forEach((text, i) => all.push({ id: 'first.' + i, g: 'first', text, w: words(text) }));
for (const l of all) { if (l.g === 'first') continue;
  for (const [why, re] of NO) if (re.test(l.text) && !FINE.has(l.id)) out.push(`${l.id}: ${why}: ${re.exec(l.text)[0]}`);
  const n = l.w.length, long = Math.max(...l.text.split(/[.!?]+/).map(s => words(s).length)); if (n < 9 || n > 60) out.push(`${l.id}: ${n} words`); if (long > 28) out.push(`${l.id}: a sentence of ${long} words`);
  const c = l.text.indexOf('{child}'); if (c >= 0 && /[.!?]\s/.test(l.text.slice(0, c))) out.push(`${l.id}: the name is not in the first sentence`); if (/\{child\}.*\{child\}/.test(l.text)) out.push(`${l.id}: the name twice`); if (l.text.includes('{sib}') && l.g !== 'together') out.push(`${l.id}: names the other child`);
}
// alike: share of the same word pairs and the same rarer words
const df = {}; for (const l of all) for (const w of new Set(l.w)) df[w] = (df[w] || 0) + 1; for (const l of all) { l.two = new Set(l.w.slice(1).map((w, i) => l.w[i] + ' ' + w)); l.rare = new Map([...new Set(l.w)].map(w => [w, Math.log(all.length / df[w])])); l.len = Math.sqrt([...l.rare.values()].reduce((a, v) => a + v * v, 0)); }
const pairs = []; for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) { const a = all[i], b = all[j]; let dot = 0; for (const [w, v] of a.rare) if (b.rare.has(w)) dot += v * v; const cos = dot / (a.len * b.len), same = [...a.two].filter(t => b.two.has(t)).length / Math.min(a.two.size, b.two.size); pairs.push([Math.max(cos, same), a.id, b.id]); }
pairs.sort((a, b) => b[0] - a[0]); const near = pairs.filter(p => p[0] > 0.4 && !p[1].startsWith('first') && !FINE.has(p[1])); for (const p of near) out.push(`too much alike (${p[0].toFixed(2)}): ${p[1]} and ${p[2]}`);
const starts = {}; for (const l of all) { const k = l.w.slice(0, 3).join(' '); (starts[k] = starts[k] || []).push(l.id); } for (const [k, v] of Object.entries(starts)) if (v.length > 5 && !/happy|merry|it's (the|a)|it's christmas/.test(k)) out.push(`${v.length} letters start with "${k}"`);
const groups = Object.values(WHEN).flat(), days = Object.keys(LETTERS).filter(g => !groups.includes(g));
if (process.env.TOP) { console.log(pairs.slice(0, 15).map(p => p.join(' ')).join('\n')); const ph = {}; for (const l of all) for (let i = 0; i + 3 < l.w.length; i++) { const k = l.w.slice(i, i + 4).join(' '); ph[k] = (ph[k] || 0) + 1; } console.log(Object.entries(ph).filter(p => p[1] > 3).sort((a, b) => b[1] - a[1])); }
console.log(out.join('\n')); console.log(`${all.length - LOVE_NOTES.length} letters, ${out.length} to look at. Special days: ${days.join(', ')}`); process.exitCode = out.length ? 1 : 0;
