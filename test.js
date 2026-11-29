// Run: node test.js
// Loads the art modules in a bare vm (no DOM), renders every species x age x pattern x mood x item,
// and fails on NaN, undefined, unbalanced SVG tags, dangling clip paths or an unescaped name.
const fs = require('fs'), vm = require('vm'), assert = require('assert');
const ctx = {};
ctx.window = ctx;
vm.createContext(ctx);
for (const file of ['js/art-pets.js', 'js/art-items.js']) vm.runInContext(fs.readFileSync(`${__dirname}/${file}`, 'utf8'), ctx, { filename: file });
const PP = ctx.PP;

const MOODS = ['happy', 'sad', 'sleep', 'joy', 'eat', 'silly'], AGES = ['baby', 'grown'], SLOTS = ['hat', 'face', 'neck', 'body'];
const NAME = 'T<&>"\'';
const unique = (list, what) => assert.strictEqual(new Set(list).size, list.length, `duplicate ${what}`);

// ---------- catalogs match the contract ----------
assert.deepStrictEqual([...PP.SPECIES].map(s => s.id), ['cat', 'dog', 'bunny', 'bird', 'bear', 'fox']);
for (const s of PP.SPECIES) {
  for (const k of ['name', 'baby', 'emoji', 'food', 'foodName']) assert(s[k], `${s.id}.${k}`);
  assert(s.names.length >= 8 && s.facts.length >= 4, `${s.id} names/facts`);
  assert(s.names.every(n => n.length <= 14), `${s.id} name too long`);
}
assert.strictEqual(PP.FUR.length, 12);
assert.strictEqual(PP.EYES.length, 6);
assert.strictEqual(PP.OUTFIT.length, 8);
assert.strictEqual([...PP.PATTERNS].join(' '), 'solid stripes spots patches tuxedo');
assert(PP.PATTERNS.every(p => PP.PNAME[p]), 'pattern names');
const COSTS = {
  hat: [0, 0, 20, 30, 25, 40, 40, 50, 60, 80], face: [0, 15, 25, 35, 50], neck: [0, 20, 15, 25, 40, 45], body: [0, 35, 30, 40, 50, 80],
};
for (const slot of SLOTS) {
  const items = [...PP.ITEMS[slot]];
  assert.strictEqual(items[0].id, 'none', `${slot} starts with none`);
  assert.deepStrictEqual(items.slice(1).map(i => i.cost).sort((a, b) => a - b), COSTS[slot].sort((a, b) => a - b), `${slot} costs`);
  unique(items.map(i => i.id), `${slot} id`);
}
assert.strictEqual([...PP.ROOMS].map(r => `${r.id}:${r.cost}`).join(' '), 'pink:0 ocean:30 forest:40 candy:60 space:80 castle:100');
assert(PP.ROOMS.every(r => r.name && r.wall && r.floor), 'room fields');
for (const slot of ['floorL', 'floorR', 'wallL', 'wallR', 'window', 'shelf']) {
  const n = PP.DECOR.filter(d => d.slot === slot).length;
  assert(n >= 2 && n <= 3, `decor choices for ${slot}`);
}
assert(PP.DECOR.every(d => d.name && d.emoji && d.cost >= 10 && d.cost <= 60), 'decor fields');
// owned[] holds item, decor and room ids together, so a paid id must be unique across all of them
unique([...SLOTS.flatMap(s => [...PP.ITEMS[s]]), ...PP.DECOR, ...PP.ROOMS].filter(x => x.cost > 0).map(x => x.id), 'shop id');

// ---------- newPet ----------
for (const s of PP.SPECIES) {
  const p = PP.newPet(s.id);
  assert.strictEqual(p.species, s.id);
  assert(s.names.includes(p.name) && AGES.includes(p.age) && p.love === 0 && p.born > 0 && p.id);
  assert(PP.FUR.includes(p.fur) && p.fur2 !== p.fur && PP.PATTERNS.includes(p.pattern) && PP.EYES.includes(p.eyes) && PP.OUTFIT.includes(p.outfit));
  assert(SLOTS.every(k => p[k] === 'none'));
  assert.strictEqual(Object.values(p.stats).join(), '80,80,80,80');
}

// ---------- renders ----------
function check(pet, mood, label) {
  const s = PP.petSVG(pet, mood);
  assert(!/NaN|undefined|null|Infinity|\[object/.test(s), `bad value in ${label}`);
  const stack = [];
  const rest = s.replace(/<(\/?)([a-zA-Z]+)((?:\s+[\w:-]+="[^"<>]*")*)\s*(\/?)>/g, (...[, closing, tag, , self]) => {
    if (closing) assert.strictEqual(stack.pop(), tag, `unbalanced </${tag}> in ${label}`);
    else if (!self) stack.push(tag);
    return '';
  });
  assert(!stack.length && !/[<>]/.test(rest), `unbalanced or malformed tags in ${label}`);
  assert(!s.includes(NAME) && s.includes('T&lt;&amp;&gt;&quot;&#39;'), `name not escaped in ${label}`);
  assert(s.includes('viewBox="0 -30 210 240"'), 'viewBox');
  for (const [, id] of s.matchAll(/url\(#([^)]+)\)/g)) assert(s.includes(`id="${id}"`), `missing clipPath ${id} in ${label}`);
  for (const hook of ['breathe', 'tail', 'ears']) assert(s.includes(`class="${hook}"`), `no .${hook} in ${label}`);
  assert.strictEqual(s.includes('class="eyes"'), !['sleep', 'joy'].includes(mood), `eyes hook in ${label}`);
  renders++;
  return s;
}
let renders = 0;
const base = (species, age) => ({
  name: NAME, species, age, pattern: 'solid', fur: '#f4a259', fur2: '#ffffff', eyes: '#2196f3', outfit: '#ff5c8a',
  hat: 'none', face: 'none', neck: 'none', body: 'none', stats: { food: 50, clean: 50, fun: 50, sleep: 50 },
});
// clip ids differ per call, so strip them before comparing drawings
const norm = s => s.replace(/pp\d+/g, 'pp');
for (const { id: species } of PP.SPECIES) for (const age of AGES) {
  for (const pattern of PP.PATTERNS) for (const mood of MOODS) {
    const pet = { ...base(species, age), pattern };
    const bare = norm(check(pet, mood, `${species}/${age}/${pattern}/${mood}`));
    for (const slot of SLOTS) for (const { id } of PP.ITEMS[slot]) {
      const s = check({ ...pet, [slot]: id }, mood, `${species}/${age}/${pattern}/${mood}/${slot}=${id}`);
      // the bird tuft hides under big hats, so compare hats only where they must add something
      if (id !== 'none') assert.notStrictEqual(norm(s), bare, `${slot}=${id} draws nothing on ${species}`);
    }
  }
  // every fur color, and all four slots worn together
  for (const fur of PP.FUR) for (const mood of MOODS) check({ ...base(species, age), fur }, mood, `${species}/${age}/${fur}/${mood}`);
  PP.ITEMS.hat.forEach((h, i) => {
    const wear = s => PP.ITEMS[s][i % PP.ITEMS[s].length].id;
    check({ ...base(species, age), hat: h.id, face: wear('face'), neck: wear('neck'), body: wear('body') }, 'happy', `${species}/${age}/outfit ${i}`);
  });
  const looks = MOODS.map(m => norm(PP.petSVG(base(species, age), m)));
  unique(looks, `mood drawing for ${species}`);
}
unique(PP.SPECIES.map(s => norm(PP.petSVG(base(s.id, 'grown'), 'happy').replace(/aria-label="[^"]*"/, ''))), 'species drawing');
// damaged save data must still draw
check({ ...base('dragon', 'grown'), fur: 'red', fur2: '"><x', eyes: '', outfit: null, hat: 'constructor', body: 'gone' }, 'happy', 'bad data');
assert.notStrictEqual(PP.petSVG(base('cat', 'baby'), 'happy').match(/id="(pp\d+)b"/)[1], PP.petSVG(base('cat', 'baby'), 'happy').match(/id="(pp\d+)b"/)[1], 'clip ids repeat');

console.log(`ok: ${renders} pet renders`);
