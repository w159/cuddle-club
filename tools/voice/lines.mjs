// Every line the game can say out loud: who says it, the words on the screen, and how it should feel.
// Run: node tools/voice/lines.mjs   (writes tools/voice/lines.json for the voice studio, and prints the count)
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
const store = {}; globalThis.window ??= globalThis; globalThis.localStorage ??= { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } };
const { FRIENDS } = await import('../../game/play/friends.js'), { GEAR } = await import('../../game/play/stars.js'), { ACTS, EXTRA, WORD } = await import('../../game/play/act.js'), { SHAPES } = await import('../../game/play/acts-move.js');
const { LOVE_NOTES, JOKES, SPECIES_INFO } = await import('../../game/data/words.js'), { WORDS } = await import('../../game/data/lists.js'), { BRUSHES } = await import('../../game/paint/brushes.js');
const { COLORS, HINT, MIRROR } = await import('../../game/paint/words.js'), { JOBS } = await import('../../game/data/jobs.js'), { LETTER_ALT } = await import('../../game/data/alt.js'), { lineKey } = await import('../../game/voice.js');

const M = { // moods, written as directions to an actor
  bright: 'cheerful and bright, smiling', excited: 'very excited, delighted, lots of energy', cheer: 'cheering and celebrating, joyful, loud and proud', kind: 'warm, kind and encouraging', soft: 'soft, gentle and slow', whisper: 'whispering softly, sleepy and tender', curious: 'curious and playful, with a rising questioning tone', wonder: 'full of wonder, magical storytelling', drama: 'dramatic storytelling, building suspense', oops: 'friendly and comforting, a small oops', teach: 'clear and friendly, helpful', giggle: 'giggling, cheeky and silly', love: 'full of love, tender and close', bigger: 'full of love, building with excitement', worried: 'worried and flustered', proud: 'proud and boastful, teasing', thanks: 'very happy and thankful', secret: 'quiet and secretive, in a hush',
};
const L = [], seen = new Map();
const add = (who, text, mood = 'bright', o = {}) => { const key = lineKey(who, o.key || text), at = seen.get(key); if (at) return; if (!M[mood]) throw new Error('no such mood: ' + mood); const l = { who, text, mood: M[mood], ...(o.key ? { key: o.key } : {}), ...(o.pack ? { pack: o.pack } : {}), ...(o.say ? { say: o.say } : {}) }; seen.set(key, l); L.push(l); };
const n = (text, mood, o) => add('narrator', text, mood, o);

// ---------- the ten friends: asking, a hint half way, the thank you, and chatting after ----------
const FEEL = {
  pip: { ask: ['worried', 'curious'], mid: ['teach'], end: ['thanks', 'secret'], after: ['wonder', 'proud', 'excited'] },
  poppy: { ask: ['soft', 'curious'], mid: ['teach'], end: ['excited', 'wonder'], after: ['teach', 'bright'] },
  bruno: { ask: ['worried', 'curious'], mid: ['kind'], end: ['thanks', 'giggle'], after: ['bright', 'wonder'] },
  fern: { ask: ['secret', 'soft'], mid: ['secret'], end: ['thanks', 'wonder'], after: ['secret', 'wonder'] },
  coral: { ask: ['proud', 'excited'], mid: ['teach'], end: ['cheer', 'proud'], after: ['secret', 'excited'] },
  sandy: { ask: ['worried', 'excited'], mid: ['giggle'], end: ['cheer', 'excited'], after: ['excited', 'bright'] },
  rusty: { ask: ['worried', 'curious'], mid: ['teach'], end: ['cheer', 'giggle'], after: ['excited', 'giggle'] },
  dot: { ask: ['worried', 'curious'], mid: ['teach'], end: ['excited', 'cheer'], after: ['proud', 'excited'] },
  frost: { ask: ['worried', 'kind'], mid: ['kind'], end: ['thanks', 'wonder'], after: ['excited', 'giggle'] },
  breeze: { ask: ['proud', 'excited'], mid: ['excited'], end: ['cheer', 'proud'], after: ['proud', 'excited'] },
};
for (const f of FRIENDS) for (const part of ['ask', 'mid', 'end', 'after']) f[part].forEach((t, i) => add(f.id, t, FEEL[f.id][part][i] || 'bright'));
FRIENDS.filter(f => f.need).forEach(f => add(f.id, `Come back when you have ${f.need} Star Lights. You will need a glider to help me!`, 'kind'));

// ---------- the story and the lighthouse ----------
n('This is Star Island. Its lighthouse glows with 50 Star Lights.', 'wonder'); n('Then came a big, big wind. Whoosh!', 'drama'); n('The whole club moved here to help.', 'bright'); n('Star Lights are hiding all over the island.', 'wonder'); n('Can you bring them home?', 'curious'); n('Everyone is ready!', 'excited');
for (let i = 0; i <= 50; i++) { n(`You have ${i} Star ${i === 1 ? 'Light' : 'Lights'}.`, i ? 'bright' : 'kind'); }
let before = 0; for (const g of GEAR) { for (let k = 1; k <= g.n - before; k++) n(`${k} more for the ${g.name.replace(/^The /, '')}!`, 'excited'); before = g.n; n(`You got the ${g.name.replace(/^The /, '')}! ${g.text}`, 'cheer'); }
n('The whole island glows because of you!', 'wonder'); n('Every star is home! You did it!', 'cheer');

// ---------- activities ----------
for (const a of [...ACTS, ...Object.values(EXTRA)]) { n(`${a.name}. ${a.how.map(h => h[1]).join('. ')}.`, 'excited'); [1, 2, 3].forEach(m => n(`${WORD[m]} ${a.yay[m - 1]}`, m === 1 ? 'kind' : m === 2 ? 'excited' : 'cheer')); }
for (let i = 5; i <= 30; i++) n(`Make ${i}!`, 'excited');
for (const w of new Set(WORDS.flat())) { n(`Spell ${w === 'icecream' ? 'ice cream' : w}.`, 'teach', { key: `Spell ${w}.` }); n(w === 'icecream' ? 'ice cream' : w, 'cheer', { key: w, say: `${w === 'icecream' ? 'Ice cream' : w[0].toUpperCase() + w.slice(1)}!` }); }
for (const c of 'abcdefghijklmnopqrstuvwxyz') n(c.toUpperCase(), 'bright', { key: 'letter ' + c, say: `${c.toUpperCase()}!` });
n('Which number comes next?', 'curious'); n('Which one comes next?', 'curious'); for (const s of Object.keys(SHAPES)) n(`Fly through the ${s}!`, 'excited');
add('pet', 'Ready or not, here I come!', 'excited');

// ---------- looking after a pet, the clubhouse, the garden, little things ----------
const names = [...new Set(SPECIES_INFO.flatMap(s => s.names))], pets = { pack: 'names' };
for (const p of names) { n(p, 'bright', { ...pets, key: 'name ' + p, say: `${p}!` }); n(`Hello, ${p}!`, 'excited', pets); n(`${p} loves that!`, 'excited', pets); n(`Good morning, ${p}!`, 'soft', pets); n(`Drag food to ${p}`, 'teach', pets); n(`Pet ${p}, or pick something to do`, 'kind', pets); n(`${p} has a letter from Daddy!`, 'excited', pets); n(`${p}, can you bring them home?`, 'curious', pets); n(`${p} is ready!`, 'excited', pets); }
n('What a lovely name!', 'kind'); n('Hello, little friend!', 'excited'); n('Yum! So good!', 'excited'); n('Good morning, sleepy head!', 'soft'); n('Drag some food over here', 'teach'); n('Give your pet a pat, or pick something to do', 'kind'); n('There is a letter from Daddy!', 'excited'); n('There is a letter for you!', 'excited');
n('Rub the soap all over!', 'giggle'); n('Now rinse the bubbles off!', 'bright'); n('Squeaky clean!', 'cheer'); n('Shh. Sweet dreams.', 'whisper'); n('What a show! Take a bow!', 'cheer'); n('Brush up and down!', 'bright'); n('Stroke gently until those eyes close', 'whisper'); n('So fluffy!', 'excited');
for (const t of ['Swipe up for jump!', 'Swipe sideways for spin!', 'Swipe down for roll!', 'Tap for wave!']) n(t, 'excited');
n('Make it yours! Drag things where you like them.', 'bright'); n('Pick a seed to plant.', 'kind'); n('A present for you! Tap to open it.', 'excited'); for (const h of [10, 12, 15, 20]) n(`${h} hearts!`, 'cheer');
n('Pick your pet!', 'excited'); n('Pick the colors!', 'bright'); n('Pick the eyes!', 'bright'); n('What is your pet called?', 'curious'); n('Make your pet!', 'excited'); n('Adopt a friend!', 'excited');
n("Today's helper jobs.", 'bright'); JOBS.forEach(j => n(`${j[3]}.`, 'kind')); n('What a great photo!', 'excited'); n('The wall is full. Tap a picture to take down.', 'kind');
n('Stretch time!', 'excited'); n('Reach up high!', 'bright'); n('Turn all the way round!', 'bright'); n('Wiggle, wiggle!', 'giggle'); n('Touch your toes!', 'bright'); n('Give yourself a hug!', 'love');
for (const [q, a] of JOKES) { add('pet', q, 'curious'); add('pet', a, 'giggle'); } add('pet', 'Hee hee hee!', 'giggle');

// ---------- the paint studio ----------
COLORS.forEach(c => n(c[0], 'bright', { key: 'paint ' + c[0], say: `${c[0]}!` })); BRUSHES.forEach(b => n(b[1], 'bright', { key: 'paint ' + b[1], say: `${b[1]}!` })); Object.values(HINT).forEach(t => n(t, 'teach')); MIRROR.forEach((m, i) => n(m[1] + (i ? '! Everything you paint is copied.' : '.'), i ? 'excited' : 'kind'));
n('That spot is that color already. Pick another one!', 'oops'); n('Nothing there yet. Draw a box around some paint!', 'oops'); n('Got it! Drag it, turn it, or make it bigger.', 'bright'); n('Got that color!', 'excited'); n('Oh, that painting would not open.', 'oops'); n('Here it is! Paint more on it.', 'bright'); n('A clean new page! Undo brings the old one back.', 'bright'); n('A clean new page!', 'excited'); n('Tap inside the lines to pour in a color!', 'excited'); n('Tap a painting to paint more on it.', 'kind'); n('Pick a page to color.', 'kind'); n('Paint something first, then hang it up!', 'oops'); n('Saved! It looks great.', 'cheer'); n('It is up on the clubhouse wall!', 'cheer'); n('There is no room left to save this one.', 'oops'); n('Pick a color and paint with your finger!', 'excited'); n('Here is the painting you were making!', 'bright'); n('Take it down? This painting will leave the wall for good.', 'soft'); n('Start a new page? This one is not on the wall yet.', 'curious'); n('Drag your words, or make them bigger.', 'bright');

// ---------- Daddy's mailbox: his words, exactly as he wrote them ----------
const fill = t => t.replace(/\{child\}/g, 'Briar').replace(/\{dad\}/g, 'Daddy').replace(/\{daddy\}/g, 'daddy');
LOVE_NOTES.forEach((t, i) => { add('daddy', fill(t), 'love'); if (LETTER_ALT[i]) add('daddy', LETTER_ALT[i], 'love'); });
['Briar, Briar', 'Love you, love you', 'What, what', 'Love you too'].forEach(t => add('daddy', t, t === 'What, what' ? 'giggle' : 'love')); ['Daddy, Daddy', 'Love you too', 'Love you, love you'].forEach(t => add('pet', t, 'excited'));
add('daddy', 'Daddy loves you this much...', 'love'); add('daddy', 'this much...', 'bigger'); add('daddy', 'THIS MUCH...', 'cheer', { key: 'this much big' }); add('daddy', 'to the moon and back!', 'bigger');
n('Daddy loves you, Briar!', 'love'); n('Daddy loves you so much!', 'love'); n('You are so loved!', 'love'); n('Daddy and Briar!', 'love'); n('What a lovely picture!', 'love'); n('Press and hold the big heart for a hug from Daddy!', 'kind'); n('Press and hold the big heart for a hug!', 'kind'); n('Keep holding for a great big hug!', 'kind'); n('Love you too... and two! "Too" and "two" sound the same! So our love comes in twos.', 'giggle');
[['Briar, Briar', 'Daddy, Daddy'], ['Love you, love you', 'Love you too'], ['What, what', 'Love you, love you']].forEach(([a, b]) => n(`Almost! Daddy says "${a}". You say "${b}"!`, 'oops')); n('Almost! Try another one!', 'oops');

export { L as LINES };
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) { fs.writeFileSync(new URL('lines.json', import.meta.url), JSON.stringify(L.map((l, i) => ({ id: i, ...l })), null, 0).replace(/\},\{/g, '},\n{') + '\n'); const by = {}; L.forEach(l => { const k = l.pack || l.who; by[k] = (by[k] || 0) + 1; }); console.log(L.length, 'lines', JSON.stringify(by), L.reduce((a, l) => a + (l.say || l.text).length, 0), 'letters'); process.exit(0); }
