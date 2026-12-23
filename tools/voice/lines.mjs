// Every line the game can say out loud: who says it, the words on the screen, and how it should feel.
// Run: node tools/voice/lines.mjs   (writes tools/voice/lines.json for the voice studio, and prints the count)
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
const store = {}; globalThis.window ??= globalThis; globalThis.localStorage ??= { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } };
const { FRIENDS } = await import('../../game/play/friends.js'), { GEAR } = await import('../../game/play/stars.js'), { ACTS, EXTRA, WORD } = await import('../../game/play/act.js'), { MOVES, PIP, CORAL, RUSTY } = await import('../../game/play/acts-more.js'), { TALK } = await import('../../game/play/chat.js'), { RIDDLES } = await import('../../game/data/riddles.js'), { BANK, STORY } = await import('../../game/ai/bank.js'), { CARE } = await import('../../game/ai/guard.js'), { TALES, RETIRED } = await import('../../game/ai/tales.js'), { STORIES } = await import('../../game/data/stories.js'), { SAY: SENDING } = await import('../../game/ui/send-words.js'), { SHAPES } = await import('../../game/play/acts-move.js');
const { LOVE_NOTES, JOKES, SPECIES_INFO } = await import('../../game/data/words.js'), { WORDS } = await import('../../game/data/lists.js'), { BRUSHES } = await import('../../game/paint/brushes.js');
const { COLORS, HINT, MIRROR } = await import('../../game/paint/words.js'), { JOBS } = await import('../../game/data/jobs.js'), { LETTER_ALT } = await import('../../game/data/alt.js'), { lineKey } = await import('../../game/voice.js');

const M = Object.fromEntries(Object.entries(JSON.parse(fs.readFileSync(new URL('moods.json', import.meta.url), 'utf8'))).map(([text, m]) => [m.id, text])); // the feelings
const SAY = { // jokes that are spelled for the eye, spelled for the ear
  'A dino-snore!': 'A dino snore!', "What is a pirate's favorite letter? You would think it is R, but it is the C!": "What is a pirate's favorite letter? You would think it is arrr, but it is the sea!", "What is a runner's favorite subject? Jog-raphy!": "What is a runner's favorite subject? Jogriphy!", 'Aye, that is a fine answer!': 'Eye, that is a fine answer!', 'A labra-cadabra-dor!': 'A labra cadabra door!', 'A vel-crow!': 'A Velcro!', 'Hoo-dini!': 'Houdini!', 'Tweet-ment!': 'Tweetment!', 'Baa-sketball!': 'Basketball!', 'A baa-llerina!': 'A baa lerina!', 'A pup-sicle!': 'A pup sickle!', 'A mew-ntain climber!': 'A mewntain climber!', 'Tweet-hearts!': 'Tweethearts!', 'Purr-ple!': 'Purrple!', 'Hee hee hee!': 'Hee hee! Hee hee hee!', 'With ten-tickles!': 'With ten tickles!',
};
const L = [], seen = new Map();
const add = (who, text, mood = 'bright', o = {}) => { const key = lineKey(who, o.key || text), at = seen.get(key); if (at) return; if (!M[mood]) throw new Error('no such mood: ' + mood); const l = { who, text, mood: M[mood], ...(o.key ? { key: o.key } : {}), ...(o.pack ? { pack: o.pack } : {}), ...(o.say || SAY[text] ? { say: o.say || SAY[text] } : {}) }; seen.set(key, l); L.push(l); };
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
for (const a of [...ACTS, ...Object.values(EXTRA).filter(a => a.how)]) { n(`${a.name}. ${a.how.map(h => h[1]).join('. ')}.`, 'excited'); [1, 2, 3].forEach(m => n(`${WORD[m]} ${a.yay[m - 1]}`, m === 1 ? 'kind' : m === 2 ? 'excited' : 'cheer')); }
for (let i = 5; i <= 30; i++) n(`Make ${i}!`, 'excited');
for (const w of new Set(WORDS.flat())) { n(`Spell ${w === 'icecream' ? 'ice cream' : w}.`, 'teach', { key: `Spell ${w}.` }); n(w === 'icecream' ? 'ice cream' : w, 'cheer', { key: w, say: `${w === 'icecream' ? 'Ice cream' : w[0].toUpperCase() + w.slice(1)}!` }); }
for (const c of 'abcdefghijklmnopqrstuvwxyz') n(c.toUpperCase(), 'bright', { key: 'letter ' + c, say: c === 'q' ? 'Cue!' : c === 'u' ? 'You!' : c === 'y' ? 'Why!' : `${c.toUpperCase()}!` });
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

// ---------- the friends' talk, their new games, and the story table ----------
const TALKS = { hello: ['bright', 'bright'], more: ['curious'], ask: ['kind'], love: ['love', 'love', 'love'], loved: ['love'], win: ['cheer', 'cheer'], try: ['kind', 'kind'], next: ['excited'], happy: ['excited'], tired: ['soft'], bored: ['bright'], cross: ['kind'], sad: ['kind'], lonely: ['kind'], wow: ['wonder', 'wonder'], silly: ['giggle', 'giggle'], listen: ['bright', 'giggle'], bye: ['bright'] };
for (const [who, kinds] of Object.entries(BANK)) for (const [k, l] of Object.entries(kinds)) l.forEach((t, i) => add(who, t.replace(/\{dad\}/g, 'Daddy'), TALKS[k][i]));
Object.values(CARE).forEach(t => n(t, 'kind', /\d{3}/.test(t) ? { say: t.replace('988', 'nine, eight, eight').replace('911', 'nine, one, one') } : {})); ['hero', 'place', 'thing'].forEach(k => add('fern', TALK[k], 'curious')); n('Who is playing?', 'curious');
MOVES.forEach(m => { add('pip', `Pip says, ${m[4]}!`, 'bright'); add('pip', `${m[4]}!`, 'bright', { say: `${m[4][0].toUpperCase() + m[4].slice(1)}!` }); }); add('pip', PIP.oops, 'giggle'); add('pip', PIP.slow, 'bright');
for (const r of RIDDLES.slice(0, 24)) r.slice(1).forEach(t => add('coral', t, 'curious')); CORAL.right.forEach(t => add('coral', t, 'cheer')); add('coral', CORAL.clue, 'kind'); add('coral', CORAL.was, 'kind');
add('rusty', RUSTY.you, 'bright'); RUSTY.won.forEach(t => add('rusty', t, 'cheer')); RUSTY.lost.forEach(t => add('rusty', t, 'giggle')); add('rusty', RUSTY.draw, 'kind');
for (const k of ['hero', 'place', 'thing']) for (const o of STORY[k]) add('fern', [TALES[k][o.id]].flat()[0], k === 'thing' ? 'secret' : 'wonder'); RETIRED.forEach(t => add('fern', t, 'bright'));

// ---------- more riddles and stories, in files of their own, so that the ones above stay as they are on every device that has them ----------
for (const r of RIDDLES.slice(24)) r.slice(1).forEach(t => add('coral', t, 'curious', { pack: 'riddles' }));
const SOLVE = Object.fromEntries(Object.entries({ excited: ['kite robot', 'kite pirate', 'kite dino', 'crown unicorn', 'egg dino', 'egg unicorn', 'map pirate', 'map dino', 'bell dragon', 'bell dino', 'bell bear'], giggle: ['kite bear', 'egg dragon', 'egg pirate', 'egg bear', 'umbrella dragon', 'umbrella pirate', 'umbrella bear', 'bell unicorn', 'bell pirate', 'map bear'], soft: ['kite dragon', 'umbrella robot'], kind: ['umbrella unicorn', 'crown robot', 'bell robot', 'egg robot'], wonder: ['umbrella dino', 'crown dragon'], secret: ['crown dino'] }).flatMap(([mood, l]) => l.map(k => [k, mood]))); // how each way out feels; the rest are bright
const spin = (t, mood) => add('fern', t, mood, { pack: 'spinner' }), all = o => Object.values(o).flat(); spin(TALK.menu, 'curious'); spin(TALK.shelf, 'curious');
all(TALES.hero).forEach(t => spin(t, 'wonder')); all(TALES.place).forEach(t => spin(t, 'wonder')); all(TALES.thing).forEach(t => spin(t, 'secret')); all(TALES.oops).forEach(t => spin(t, 'giggle')); for (const [thing, by] of Object.entries(TALES.solve)) for (const [hero, t] of Object.entries(by)) spin(t, SOLVE[thing + ' ' + hero] || 'bright'); all(TALES.after).forEach(t => spin(t, 'wonder')); TALES.end.forEach(t => spin(t, 'bright'));
for (const s of STORIES) { add('fern', s.title, 'wonder', { pack: 'stories', say: s.title + '.' }); s.pages.forEach(([mood, , t]) => add('fern', t, mood, { pack: 'stories' })); }

// What is said out loud in the voice Daddy chose on Dec 23, 2026: a group of letters ('winter'), one letter ('winter.4') or 'fun', the small games.
// Anything else is text, and the game shows no "Read it to me" for a line with no recording. Letters are added here a batch at a time, once they are recorded.
// One list for each release: its letters sit in files of their own (letters-winter.bin, letters-winter-2.bin), so a file that is on an iPad never changes.
// A letter that was said again after its release stands in both lists: the newest one counts.
const SETS = [[
  'christmaseve', 'christmas', 'newyear', 'newyearseve', 'winter.4', 'winter.10', 'winter.8', 'winter.3', 'winter.7', 'winter.6', 'winter.9', 'winter.0', 'winter.11', 'winter.2', 'winter.1', 'winter.5', 'love.18', 'storm.13', 'cold.1', 'cold.9', 'night.2', 'love.8', 'storm.4', 'cold.8', 'cold.2', 'cold.7', 'storm.9', 'milestone.0', 'animals.2', 'grow.7', 'cold.5', 'trying.9', 'weekend.0', 'weekend.2', 'cold.3', 'home.3', 'cold.6', 'you.0', 'friends.5', 'kind.3', 'oops.6', 'curious.5', 'school.4', 'friday.1', 'curious.0', 'friday.2', 'smalldays.3', 'home.0', 'sunny.5', 'rain.5', 'night.13', 'body.0', 'friends.4', 'oops.2', 'storm.1',
], [
  'kind.2', 'trying.0', 'rain.9', 'cold.4', 'weekend.5', 'cloudy.0', 'curious.6', 'storm.11', 'milestone.1', 'hardday.13', 'brave.10', 'cloudy.3', 'animals.9', 'sunny.4', 'wonder.5', 'school.10', 'love.5', 'storm.2', 'you.11', 'rain.0', 'love.9', 'making.3', 'love.2', 'monday.0', 'storm.12', 'together.3', 'love.14', 'storm.5', 'night.8', 'monday.3', 'together.4', 'grow.3', 'home.2', 'love.0', 'morning.6', 'rain.4', 'oops.7',
], [
  'grow.2', 'kind.1', 'weekend.1', 'love.7', 'cloudy.1', 'wind.3', 'love.11', 'curious.11', 'love.19', 'school.2', 'trying.13', 'kind.6', 'night.3', 'storm.0', 'wind.5', 'grow.5', 'rain.8', 'grow.6', 'animals.0', 'school.5', 'night.1', 'school.1', 'curious.1', 'love.16', 'friends.0', 'grow.4', 'night.12', 'kind.4', 'cloudy.5', 'animals.5', 'night.7', 'valentine.0', 'love.1', 'valentine.1', 'curious.8', 'oops.9', 'home.5', 'hardday.4', 'kind.11', 'school.9', 'storm.6', 'storm.8', 'brave.9', 'kind.5', 'school.3', 'animals.8', 'curious.2', 'curious.7', 'hardday.6', 'kind.8', 'animals.7', 'making.4', 'kind.0', 'curious.10', 'love.12', 'body.2', 'rain.10', 'hardday.11', 'friends.11', 'body.3', 'hardday.7', 'oops.8', 'friends.8', 'hardday.5', 'rain.2', 'rain.1', 'hardday.2', 'night.11', 'oops.4', 'body.7', 'friends.6', 'night.9', 'oops.5', 'animals.6', 'wonder.1', 'storm.10', 'sunny.2', 'cold.0', 'storm.7', 'friends.1', 'you.8', 'weekend.3', 'cloudy.4', 'body.4', 'rain.11', 'trying.4', 'trying.8', 'cloudy.2', 'trying.6', 'hardday.9', 'silly.14', 'trying.7', 'storm.3', 'trying.2', 'friends.2', 'home.4', 'rain.3', 'morning.5', 'trying.12', 'body.1', 'rain.6', 'together.7', 'silly.0', 'brave.0', 'sunny.6', 'wind.4', 'wind.6', 'brave.2', 'rain.7', 'hardday.12', 'morning.8', 'night.5', 'together.0', 'school.0', 'sunny.3', 'wonder.12', 'sunny.1', 'love.6', 'morning.1', 'wind.0', 'love.3', 'brave.5', 'love.10', 'brave.6', 'making.6', 'brave.4', 'friday.0', 'wonder.4', 'love.17', 'night.0', 'together.6', 'brave.3', 'night.10', 'sunny.0', 'together.5', 'sunny.7', 'night.4', 'morning.4',
], [
  'love.13', 'wonder.8', 'wind.7', 'you.1', 'love.4', 'monday.2', 'hardday.1', 'wonder.10', 'morning.9', 'hardday.3', 'night.6', 'morning.2', 'together.1', 'friday.3', 'making.1', 'making.5', 'hardday.8', 'wonder.11', 'making.9', 'wonder.6', 'hardday.0', 'love.15', 'morning.3', 'wonder.3', 'hardday.10', 'making.8', 'wind.2', 'you.5', 'making.7', 'together.2', 'making.0', 'you.2', 'silly.19', 'silly.8', 'silly.9', 'school.8', 'silly.13', 'silly.1', 'brave.7', 'trying.11', 'silly.18', 'wonder.9', 'silly.12', 'silly.7', 'brave.8', 'body.5', 'wonder.0', 'wonder.14', 'together.6', 'cloudy.1', 'love.12', 'brave.3',
], [
  'you.10', 'wonder.15', 'making.2', 'you.7', 'you.6', 'silly.3', 'wind.1', 'silly.16', 'you.9', 'school.11', 'you.4', 'silly.10', 'silly.4', 'silly.2', 'you.3', 'silly.11', 'monday.1', 'silly.17', 'wonder.7', 'silly.6', 'silly.15', 'body.6', 'brave.12', 'birthday.0', 'wonder.13', 'birthday.1', 'wonder.2', 'birthday.2', 'silly.5', 'birthday.3', 'snow.0', 'birthday.4', 'brave.11', 'snow.1', 'birthday.5', 'snow.2', 'birthday.6', 'trying.5', 'snow.3', 'birthday.7', 'snow.4', 'friends.3', 'snow.5', 'brave.1', 'snow.6', 'snow.7', 'snow.8', 'trying.3', 'snow.9', 'brave.13', 'friends.10', 'animals.1', 'friends.9', 'friends.7', 'trying.1', 'curious.4', 'oops.1', 'oops.3', 'trying.10', 'weekend.4', 'animals.4', 'kind.7', 'animals.3', 'kind.9', 'kind.10', 'oops.0', 'morning.0', 'morning.7', 'curious.3', 'curious.9', 'school.6', 'school.7', 'grow.0', 'grow.1', 'home.1', 'spring.0', 'spring.1', 'spring.2', 'spring.3', 'spring.4', 'spring.5', 'spring.6', 'spring.7', 'spring.8', 'spring.9', 'spring.10', 'spring.11', 'summer.0', 'summer.1', 'summer.2', 'summer.3', 'summer.4', 'summer.5', 'summer.6', 'summer.7', 'summer.8', 'summer.9', 'summer.10', 'summer.11', 'fall.0', 'fall.1', 'together.7', 'morning.8', 'trying.13', 'friday.3', 'silly.12', 'night.6',
]];
export const ALOUD = [...new Set(SETS.flat())], aloud = (g, i) => ALOUD.includes(g) || ALOUD.includes(`${g}.${i}`), part = id => { const n = SETS.findLastIndex(s => s.includes(id)); return n > 0 ? '-' + (n + 1) : ''; };

// ---------- the small games in the mailbox and the paper planes, in a file of their own ----------
const F = await import('../../game/data/today.js'), fun = (t, mood) => { if (ALOUD.includes('fun')) n(t, mood, { pack: 'fun' }); }, GROUP = { any: 'bright', calm: 'soft', wet: 'bright', hot: 'bright', cold: 'bright', two: 'excited' };
for (const [g, l] of Object.entries(F.DO)) l.forEach(t => (t.includes('{sib}') ? ['Briar', 'Jude'] : ['']).forEach(who => fun(t.replace(/\{sib\}/g, who), GROUP[g])));
F.RATHER.forEach(q => fun(`Would you rather ${q[0]}, or ${q[1]}?`, 'curious')); F.RHYME.forEach(q => { fun(q[0], 'giggle'); fun(`${q[0]} ${q[1]}.`, 'giggle'); }); F.TRUE.forEach(q => { fun(q[0], 'wonder'); fun(q[2], q[1] ? 'teach' : 'giggle'); }); F.CHEER.forEach(t => fun(t, 'excited')); F.CODE.forEach(t => fun(`${t[0].toUpperCase()}${t.slice(1)}!`, 'cheer'));
fun('Every picture is a letter. Find the letter for the one that shines.', 'teach'); fun('Pull the plane back, then let go!', 'excited');

// ---------- more letters from Daddy, the ones he has read and kept, for each of his children by name. The holidays share a file, and every other group has its own, so that a letter fetches a small one ----------
const { LETTERS } = await import('../../game/data/letters.js'), HOLIDAY = ['christmaseve', 'christmas', 'newyearseve', 'newyear'], TONE = { silly: 'giggle', aprilfools: 'giggle', night: 'soft', hardday: 'soft', storm: 'soft', wonder: 'wonder', curious: 'curious', july4: 'excited', birthday: 'excited', 'christmaseve.1': 'secret', 'christmaseve.2': 'giggle', 'christmas.1': 'giggle', 'christmas.3': 'soft', 'christmas.4': 'bright', 'newyearseve.0': 'kind', 'newyearseve.1': 'bright', 'newyear.0': 'giggle', 'newyear.1': 'bright', 'newyear.3': 'bright' };
for (const id of ALOUD.flatMap(q => LETTERS[q] ? Object.keys(LETTERS[q]).map(i => `${q}.${i}`) : /\./.test(q) ? [q] : [])) { const [g, i] = id.split('.'), t = LETTERS[g][i]; (/\{(child|sib)\}/.test(t) ? [['Briar', 'Jude'], ['Jude', 'Briar']] : [['', '']]).forEach(([me, other]) => add('daddy', fill(t.replace(/\{child\}/g, me).replace(/\{sib\}/g, other)), TONE[`${g}.${i}`] || TONE[g] || 'love', { pack: HOLIDAY.includes(g) ? 'holiday' : `letters-${g}${part(id)}` })); } // in the order of the list, so that the numbers of the lines before stay the same

// ---------- sending something to Daddy, in a file of its own ----------
const SEND = { pick: 'love', sure: 'curious', sent: 'cheer', net: 'kind', later: 'kind', help: 'kind', many: 'excited', full: 'kind', off: 'kind', fail: 'oops' };
for (const [k, l] of Object.entries(SENDING)) l.forEach(t => n(fill(t), SEND[k], { pack: 'send' }));

export { L as LINES };
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) { fs.writeFileSync(new URL('lines.json', import.meta.url), JSON.stringify(L.map((l, i) => ({ id: i, ...l })), null, 0).replace(/\},\{/g, '},\n{') + '\n'); const by = {}; L.forEach(l => { const k = l.pack || l.who; by[k] = (by[k] || 0) + 1; }); console.log(L.length, 'lines', JSON.stringify(by), L.reduce((a, l) => a + (l.say || l.text).length, 0), 'letters'); process.exit(0); }
