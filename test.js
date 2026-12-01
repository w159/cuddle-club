// Run: node test.js
// Loads the art modules in a bare vm (no DOM), renders every species x age x pattern x mood x item,
// and fails on NaN, undefined, unbalanced SVG tags, dangling clip paths or an unescaped name.
const fs = require('fs'), vm = require('vm'), assert = require('assert');
const ctx = {};
ctx.window = ctx;
vm.createContext(ctx);
for (const file of ['js/art-pets.js', 'js/art-items.js', 'js/paint-engine.js', 'js/paint-pages.js']) vm.runInContext(fs.readFileSync(`${__dirname}/${file}`, 'utf8'), ctx, { filename: file });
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

// ---------- Paint Studio engine and pages ----------
const PE = PP.paintEngine;
// the engine runs in a vm realm, so compare by value instead of by prototype
const eq = (a, b, msg) => assert.strictEqual(JSON.stringify(Array.from(a && a.length !== undefined ? a : [a])), JSON.stringify(Array.from(b && b.length !== undefined ? b : [b])), msg);
let paintTests = 0;
const ptest = (name, fn) => { fn(); paintTests++; console.log(`ok: paint ${name}`); };
const VMU8 = vm.runInContext('Uint8ClampedArray', ctx);
const blank = (W, H, c = [255, 255, 255, 255]) => {
  const data = new VMU8(W * H * 4); // built in the engine's own realm: cross-realm typed arrays are ~15x slower
  for (let i = 0; i < data.length; i += 4) data.set(c, i);
  return { width: W, height: H, data };
};
const setPx = (img, x, y, c) => img.data.set(c, (y * img.width + x) * 4);
const RED = [255, 0, 0, 255], BLACK = [0, 0, 0, 255], WHITE = [255, 255, 255, 255];
const at = (img, x, y) => PE.colorAt(img, x, y);

ptest('rgba/hex', () => {
  eq(PE.rgba('#f0445a'), [240, 68, 90, 255]);
  eq(PE.rgba('#abc'), [170, 187, 204, 255]);
  for (const bad of ['', 'zzz', '#12', '#12345', null, undefined, 'red']) eq(PE.rgba(bad), [0, 0, 0, 255], `bad input ${bad}`);
  assert.strictEqual(PE.hex(240, 68, 90), '#f0445a');
  assert.strictEqual(PE.hex(0, 0, 0), '#000000');
});

ptest('fill enclosed ring', () => {
  const img = blank(200, 200);
  for (let y = 0; y < 200; y++) for (let x = 0; x < 200; x++) {
    const d = Math.hypot(x - 100, y - 100);
    if (d >= 57 && d <= 63) setPx(img, x, y, BLACK);
  }
  const box = PE.fill(img, 100, 100, RED);
  assert(box, 'fill returned a box');
  eq(at(img, 100, 100), RED);
  eq(at(img, 5, 5), WHITE, 'outside stays white');
  eq(at(img, 160, 100), BLACK, 'ring middle stays black');
  eq(at(img, 100, 40), BLACK, 'ring top stays black');
  assert(box.x <= 50 && box.x + box.w >= 150 && box.y <= 50 && box.y + box.h >= 150, 'box covers inside');
  assert(box.x >= 36 && box.y >= 36 && box.x + box.w <= 164 && box.y + box.h <= 164, `box within ring bounds +1: ${JSON.stringify(box)}`);
});

ptest('fill open line leaks', () => {
  const img = blank(200, 200);
  for (let y = 0; y < 150; y++) for (let x = 98; x < 102; x++) setPx(img, x, y, BLACK);
  assert(PE.fill(img, 20, 20, RED));
  eq(at(img, 20, 20), RED);
  eq(at(img, 180, 20), RED, 'leaked to the right side');
  eq(at(img, 100, 50), BLACK, 'line itself stays black');
});

ptest('fill no-op and out of bounds', () => {
  const img = blank(200, 200, RED);
  const before = Uint8ClampedArray.from(img.data);
  assert.strictEqual(PE.fill(img, 50, 50, RED), null);
  eq(img.data, before, 'no-op changes nothing');
  const w = blank(200, 200), wb = Uint8ClampedArray.from(w.data);
  for (const [x, y] of [[-1, 5], [200, 5], [5, -1], [5, 200]]) assert.strictEqual(PE.fill(w, x, y, RED), null, `${x},${y}`);
  eq(w.data, wb, 'out of bounds changes nothing');
});

ptest('fill tolerance with seeded noise', () => {
  let seed = 12345;
  const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const img = blank(200, 200);
  for (let i = 0; i < img.data.length; i += 4) for (let c = 0; c < 3; c++) img.data[i + c] = 235 + Math.floor(rnd() * 41) - 20; // 215..255
  setPx(img, 100, 100, [235, 235, 235, 255]); // tapped pixel is a mid-noise one: worst case spread from it is 20 per channel
  assert(PE.fill(img, 100, 100, RED));
  let left = 0;
  for (let i = 0; i < img.data.length; i += 4) if (img.data[i] !== 255 || img.data[i + 1] !== 0 || img.data[i + 2] !== 0) left++;
  assert.strictEqual(left, 0, `${left} noisy pixels left unfilled`);
});

// An anti-aliased black ring (what arc + stroke makes) on white: coverage ramps over one pixel on both sides.
const RING = { cx: 100, cy: 100, r0: 56.5, r1: 63.5 }; // inner and outer edge
const ringCoverage = (x, y) => {
  const d = Math.hypot(x + 0.5 - RING.cx, y + 0.5 - RING.cy);
  return Math.min(1, Math.max(0, Math.min(d - RING.r0, RING.r1 - d) + 0.5));
};
const aaRing = (cut) => {
  const img = blank(200, 200);
  for (let y = 0; y < 200; y++) for (let x = 0; x < 200; x++) {
    const a = cut && cut(x, y) ? 0 : ringCoverage(x, y), v = Math.round(255 * (1 - a));
    setPx(img, x, y, [v, v, v, 255]);
  }
  return img;
};
const near3 = (c, e, t) => Math.abs(c[0] - e[0]) + Math.abs(c[1] - e[1]) + Math.abs(c[2] - e[2]) <= t;

ptest('fill anti-aliased ring: no leak, no halo, line keeps its shape', () => {
  const img = aaRing(), orig = Uint8ClampedArray.from(img.data);
  assert(PE.fill(img, 100, 100, RED));
  let bad = [];
  for (let y = 0; y < 200; y++) for (let x = 0; x < 200; x++) {
    const a = ringCoverage(x, y), d = Math.hypot(x + 0.5 - 100, y + 0.5 - 100), i = (y * 200 + x) * 4;
    if (d > 60) { if (img.data[i] !== orig[i] || img.data[i + 1] !== orig[i + 1]) bad.push(`outside moved ${x},${y}`); continue; }
    // inside half: every pixel is (1 - a) new color + a black, i.e. no share of the old white is left (that would be a halo)
    const want = [Math.round(255 * (1 - a)), 0, 0];
    if (!near3(at(img, x, y), want, 6)) bad.push(`${x},${y} a=${a.toFixed(2)} got ${at(img, x, y)} want ${want}`);
  }
  assert.strictEqual(bad.length, 0, `${bad.length} wrong pixels, first: ${bad.slice(0, 3).join(' | ')}`);
});

ptest('fill refill replaces the old color right up to the line', () => {
  const img = aaRing();
  PE.fill(img, 100, 100, RED);
  const BLUE = [60, 108, 240, 255];
  assert(PE.fill(img, 100, 100, BLUE));
  let bad = [];
  for (let y = 0; y < 200; y++) for (let x = 0; x < 200; x++) {
    const a = ringCoverage(x, y), d = Math.hypot(x + 0.5 - 100, y + 0.5 - 100);
    if (d > 60) continue;
    const want = [Math.round(BLUE[0] * (1 - a)), Math.round(BLUE[1] * (1 - a)), Math.round(BLUE[2] * (1 - a))];
    if (!near3(at(img, x, y), want, 12)) bad.push(`${x},${y} a=${a.toFixed(2)} got ${at(img, x, y)} want ${want}`);
  }
  assert.strictEqual(bad.length, 0, `${bad.length} pixels kept the old red, first: ${bad.slice(0, 3).join(' | ')}`);
});

ptest('fill gap rule: holes up to 2 pixels in a line stay closed, wider ones pour through', () => {
  const slit = w => aaRing((x, y) => y < 100 && x >= 100 && x < 100 + w);
  const outsideMoved = img => { let n = 0; for (let y = 0; y < 200; y++) for (let x = 0; x < 200; x++) if (Math.hypot(x + 0.5 - 100, y + 0.5 - 100) > 66 && at(img, x, y)[1] !== 255) n++; return n; };
  for (const w of [1, 2]) {
    const img = slit(w);
    assert(PE.fill(img, 100, 100, RED));
    assert.strictEqual(outsideMoved(img), 0, `a ${w}px slit leaked`);
    eq(at(img, 100, 100), RED);
  }
  const wide = slit(5);
  PE.fill(wide, 100, 100, RED);
  assert(outsideMoved(wide) > 1000, 'a 5px opening must still pour out (open doors stay open)');
  const big = slit(4);
  PE.fill(big, 100, 100, RED, 64, 4); // a bigger closing size, used on small screens where 2 CSS px is more canvas px
  assert.strictEqual(outsideMoved(big), 0, 'gap 4 closes a 4px slit');
});

ptest('fill textured line (crayon grain) holds paint back', () => {
  let seed = 7;
  const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  // a square outline 6px thick: 30% of its pixels are missing, and every 9th column or row has a 1px slit through it
  const img = blank(200, 200);
  for (let y = 40; y < 160; y++) for (let x = 40; x < 160; x++) {
    const edge = Math.min(x - 40, y - 40, 159 - x, 159 - y);
    if (edge >= 6) continue;
    const slit = (edge === Math.min(x - 40, 159 - x) ? y : x) % 9 === 0;
    if (!slit && rnd() > 0.3) setPx(img, x, y, [200 + Math.floor(rnd() * 40), 30, 30, 255]);
  }
  assert(PE.fill(img, 100, 100, [0, 0, 255, 255]));
  let leaked = 0, inside = 0;
  for (let y = 0; y < 200; y++) for (let x = 0; x < 200; x++) {
    const c = at(img, x, y), blue = c[0] === 0 && c[1] === 0 && c[2] === 255;
    if ((x < 34 || x > 165 || y < 34 || y > 165) && blue) leaked++;
    if (x > 50 && x < 150 && y > 50 && y < 150 && blue) inside++;
  }
  assert.strictEqual(leaked, 0, 'fill leaked out of the grainy square');
  assert(inside > 9000, 'the inside is painted');
});

ptest('fill soft glow (neon) leaves no unpainted ramp next to the line', () => {
  // a solid line with a 8px glow falling off to white on the inside
  const img = blank(200, 200);
  for (let y = 0; y < 200; y++) for (let x = 0; x < 200; x++) {
    const d = Math.hypot(x + 0.5 - 100, y + 0.5 - 100);
    if (d >= 60 && d <= 66) setPx(img, x, y, [40, 40, 40, 255]);
    else if (d < 60 && d > 52) { const v = Math.round(255 - 215 * (1 - (60 - d) / 8)); setPx(img, x, y, [v, v, v, 255]); }
  }
  assert(PE.fill(img, 100, 100, RED));
  // every glow pixel must have moved towards red: nothing greyish-white stays between the red and the line
  let grey = 0;
  for (let y = 0; y < 200; y++) for (let x = 0; x < 200; x++) {
    const d = Math.hypot(x + 0.5 - 100, y + 0.5 - 100), c = at(img, x, y);
    if (d < 59.5 && Math.abs(c[1] - c[0]) < 20 && c[0] > 60) grey++;
  }
  assert.strictEqual(grey, 0, `${grey} greyish glow pixels were left unpainted`);
});

ptest('pointer to canvas pixels: CSS size, backing size and devicePixelRatio never mix', () => {
  const side = 800;
  // an iPad at devicePixelRatio 2: the paper is 400 CSS px (800 device px), the backing store is 800
  const rect = { left: 100, top: 50, width: 400, height: 400 };
  for (const dpr of [1, 2, 3]) { // clientX/clientY are CSS px on every device, so the ratio must not matter
    eq(PE.toCanvas(300, 250, rect, side), [400, 400], `centre at dpr ${dpr}`);
    eq(PE.toCanvas(100, 50, rect, side), [0, 0]);
  }
  eq(PE.toCanvas(150, 100, rect, side), [100, 100]);
  // a scaled or moved rect (a wobble, a zoomed page) is followed exactly
  eq(PE.toCanvas(310, 260, { left: 100, top: 50, width: 420, height: 420 }, side), [400, 400]);
  // the last edge never maps to pixel 800
  const edge = PE.toCanvas(500, 450, rect, side);
  assert(edge[0] < 800 && edge[1] < 800 && Math.floor(edge[0]) === 799, JSON.stringify(edge));
  eq(PE.toCanvas(-30, 9999, rect, side).map(Math.floor), [0, 799]);
  assert.strictEqual(PE.toCanvas(5, 5, { left: 0, top: 0, width: 0, height: 0 }, side), null);
});

ptest('fill speed 800x800', () => {
  // timed in the main realm: global lookups (Math.abs) are ~15x slower inside a vm context, which would measure node, not the engine
  const nativePP = {};
  new Function('window', 'PP', fs.readFileSync(`${__dirname}/js/paint-engine.js`, 'utf8'))({ PP: nativePP }, nativePP);
  const img = { width: 800, height: 800, data: new Uint8ClampedArray(800 * 800 * 4).fill(255) };
  const t = process.hrtime.bigint();
  const box = nativePP.paintEngine.fill(img, 400, 400, RED);
  const ms = Number(process.hrtime.bigint() - t) / 1e6;
  eq(box, { x: 0, y: 0, w: 800, h: 800 });
  eq(at(img, 799, 799), RED);
  console.log(`   fill 800x800 took ${ms.toFixed(1)} ms`);
  assert(ms < 400, `fill too slow: ${ms.toFixed(1)} ms`);
});

ptest('crop/paste/clip/union', () => {
  const mk = () => { const im = blank(50, 40); for (let i = 0; i < im.data.length; i++) im.data[i] = (i * 7 + 3) & 255; return im; };
  const img = mk(), box = { x: 5, y: 6, w: 20, h: 10 };
  const part = PE.crop(img, box);
  assert.strictEqual(part.width, 20); assert.strictEqual(part.height, 10); assert.strictEqual(part.data.length, 800);
  eq(at(part, 0, 0), at(img, 5, 6));
  eq(at(part, 19, 9), at(img, 24, 15));
  const target = blank(50, 40, [0, 0, 0, 0]);
  PE.paste(target, part, box);
  eq(at(target, 5, 6), at(img, 5, 6));
  eq(at(target, 24, 15), at(img, 24, 15));
  eq(at(target, 4, 6), [0, 0, 0, 0], 'outside box untouched');
  eq(at(target, 25, 15), [0, 0, 0, 0], 'outside box untouched');
  // roundtrip: damage the box, paste the saved copy back
  PE.fill(img, 10, 10, [1, 2, 3, 255], 1000);
  assert.notStrictEqual(JSON.stringify(Array.from(img.data)), JSON.stringify(Array.from(mk().data)), 'image was changed');
  PE.paste(img, part, box);
  eq(PE.crop(img, box).data, part.data, 'box restored');
  eq(PE.clip({ x: -10, y: -5, w: 30, h: 20 }, 100, 100), { x: 0, y: 0, w: 20, h: 15 });
  eq(PE.clip({ x: 90, y: 90, w: 50, h: 50 }, 100, 100), { x: 90, y: 90, w: 10, h: 10 });
  eq(PE.clip({ x: 1.5, y: 2.5, w: 2, h: 2 }, 100, 100), { x: 1, y: 2, w: 3, h: 3 });
  assert.strictEqual(PE.clip({ x: 100, y: 0, w: 10, h: 10 }, 100, 100), null);
  assert.strictEqual(PE.clip({ x: -20, y: 0, w: 10, h: 10 }, 100, 100), null);
  assert.strictEqual(PE.clip({ x: 5, y: 5, w: 0, h: 10 }, 100, 100), null);
  const a = { x: 10, y: 10, w: 10, h: 10 }, b = { x: 30, y: 5, w: 5, h: 10 };
  assert.strictEqual(PE.union(null, b), b); assert.strictEqual(PE.union(a, null), a); assert.strictEqual(PE.union(null, null), null);
  eq(PE.union(a, b), { x: 10, y: 5, w: 25, h: 15 });
});

ptest('history', () => {
  const step = n => ({ before: { data: new Uint8ClampedArray(4) }, after: { data: new Uint8ClampedArray(4) }, n });
  const h = PE.history();
  assert(!h.canUndo() && !h.canRedo() && h.undo() === null && h.redo() === null);
  const [s1, s2, s3] = [step(1), step(2), step(3)];
  h.push(s1); h.push(s2); h.push(s3);
  assert.strictEqual(h.length, 3); assert(h.canUndo() && !h.canRedo());
  assert.strictEqual(h.undo(), s3); assert(h.canRedo()); assert.strictEqual(h.length, 2);
  assert.strictEqual(h.redo(), s3); assert(!h.canRedo());
  assert.strictEqual(h.undo(), s3); assert.strictEqual(h.undo(), s2);
  h.push(step(4));
  assert(!h.canRedo(), 'push after undo clears redo'); assert.strictEqual(h.redo(), null);
  const h2 = PE.history(2);
  h2.push(s1); h2.push(s2); h2.push(s3);
  assert.strictEqual(h2.length, 2);
  assert.strictEqual(h2.undo(), s3); assert.strictEqual(h2.undo(), s2); assert.strictEqual(h2.undo(), null);
  h2.push(s1); h2.undo(); h2.clear();
  assert(!h2.canUndo() && !h2.canRedo() && h2.length === 0);
});

ptest('hash', () => {
  assert.strictEqual(PE.hash('hello'), PE.hash('hello'));
  for (const s of ['', 'a', 'hello world', 'x'.repeat(5000)]) assert(/^[0-9a-f]{8}$/.test(PE.hash(s)), `format of ${s.slice(0, 5)}`);
  assert.notStrictEqual(PE.hash('a'), PE.hash('b'));
  assert.strictEqual(PE.hash('a'), 'e40c292c', 'FNV-1a reference value');
});

ptest('shapePath stays in box', () => {
  for (const kind of ['circle', 'square', 'heart', 'star', 'triangle']) {
    const pts = PE.shapePath(kind, 100, 100, 300, 260);
    assert(pts.length >= 3, `${kind} has points`);
    for (const [x, y] of pts) assert(Number.isFinite(x) && Number.isFinite(y) && x >= 98 && x <= 302 && y >= 98 && y <= 262, `${kind} point ${x},${y} outside box`);
    assert.strictEqual(PE.shapePath(kind, 300, 260, 100, 100).length, pts.length, `${kind} dragged backwards`);
    const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
    assert(Math.max(...xs) - Math.min(...xs) > 150 && Math.max(...ys) - Math.min(...ys) > 120, `${kind} fills box`);
  }
});

ptest('lineArt', () => {
  const src = '<svg><ellipse cx="1" cy="2" rx="3" ry="4" fill="#000" opacity=".12"/>' +
    '<path fill="#ffd2b0" stroke="#8d5a3b" opacity=".9"/><path fill="#2d2636" stroke="#ffffff"/><path fill="#fff" stroke="#fff"/></svg>';
  const out = PE.lineArt(src);
  assert(!/<ellipse/.test(out), 'shadow ellipse removed');
  assert(!/opacity/.test(out), 'no opacity left');
  assert(out.includes('<path fill="#ffffff" stroke="#2d2636"/>'), 'light fill white, brown stroke dark');
  assert(out.includes('<path fill="#2d2636" stroke="#ffffff"/>'), 'dark fill stays dark, white stroke stays white');
  assert(out.includes('<path fill="#ffffff" stroke="#ffffff"/>'), '#fff short form');
});

ptest('pages', () => {
  const wellFormed = (s, label) => {
    const stack = [];
    const rest = s.replace(/<(\/?)([a-zA-Z]+)((?:\s+[\w:-]+="[^"<>]*")*)\s*(\/?)>/g, (...[, closing, tag, , self]) => {
      if (closing) assert.strictEqual(stack.pop(), tag, `unbalanced </${tag}> in ${label}`);
      else if (!self) stack.push(tag);
      return '';
    });
    assert(!stack.length && !/[<>]/.test(rest), `malformed XML in ${label}`);
  };
  assert.strictEqual(PP.PAINT_PAGES.length, 6);
  unique(PP.PAINT_PAGES.map(p => p.id), 'page id');
  for (const p of PP.PAINT_PAGES) {
    assert(p.name && p.emoji, `${p.id} name/emoji`);
    const s = p.svg();
    assert(s.startsWith('<svg') && s.endsWith('</svg>'), `${p.id} svg envelope`);
    assert(s.includes('width="800" height="800"'), `${p.id} size`);
    assert(!/NaN|undefined|Infinity/.test(s), `${p.id} bad number`);
    wellFormed(s, p.id);
  }
  const pet = { ...base('cat', 'grown'), pattern: 'stripes', hat: PP.ITEMS.hat[1].id, body: PP.ITEMS.body[1].id };
  const page = PP.petPage(pet, PE.lineArt);
  assert(page.startsWith('<svg') && page.endsWith('</svg>'));
  assert(page.includes('width="800"') && page.includes('height="800"') && page.includes('viewBox="5 15 220 220"'));
  wellFormed(page, 'petPage');
  const fills = new Set([...page.matchAll(/fill="([^"]*)"/g)].map(m => m[1]));
  console.log(`   petPage fill values: ${[...fills].join(' ')}`);
  for (const f of fills) assert(['#ffffff', '#fff', '#2d2636', 'none'].includes(f) || /^url\(#/.test(f), `unexpected fill ${f}`);
});

console.log(`ok: ${paintTests} paint tests`);
