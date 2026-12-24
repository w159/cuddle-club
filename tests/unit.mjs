// Run: npm test. Checks that need no browser: the save and its migration, the paint bucket, the offline file list, and house rules for the art.
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), files = d => fs.readdirSync(path.join(ROOT, d), { withFileTypes: true }).flatMap(f => f.isDirectory() ? files(d + '/' + f.name) : [d + '/' + f.name]);
const store = {}; globalThis.window = globalThis; globalThis.localStorage = { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } }; globalThis.document = { addEventListener() {}, createElement: () => ({ style: {}, getContext: () => null }) };

// ---------- the save ----------
const OLD = { v: 2, pets: [{ id: 'a1', species: 'cat', name: 'Mittens', age: 'baby', fur: '#a9a9b5', fur2: '#f6c6d0', pattern: 'patches', eyes: '#8d6e63', hat: 'crown', face: 'hearts', neck: 'lei', body: 'wings', outfit: '#a66cff', stats: { food: 50, clean: 60, fun: 70, sleep: 80 }, love: 130, born: 1 }, { id: 'b2', species: 'fox', name: 'Ember', age: 'grown', fur: '#f4a259', pattern: 'solid', stats: {}, love: 10 }], cur: 'b2', hearts: 321, owned: ['crown', 'wings', 'teddy', 'ocean'], room: { theme: 'ocean', decor: { floorL: 'teddy', wallL: 'rainbow' } }, pantry: { carrot: 3 }, garden: [{ crop: 'corn', planted: 5, water: 1 }, null, null, null, null, null], stickers: ['snack', 'l-hug'], counts: { feed: 9, hearts: 400 }, skill: { math: 4 }, settings: { childName: 'Briar', voice: false, ageBand: '5-6' }, daily: { last: '2026-12-01' }, art: ['data:image/jpeg;base64,AAA', 'data:image/jpeg;base64,BBB'], love: { count: 7, last: '2026-12-01', hugAt: 0 }, t: Date.now() };
const raw = JSON.stringify(OLD); store['cuddle-club-v2'] = raw; store['kitty-cuddle-club'] = '{"cats":[]}';
const save = await import('../game/save.js'), S = save.load();
test('an old save comes across whole', () => {
  assert.deepStrictEqual(S.pets.map(p => p.name), ['Mittens', 'Ember']); const m = S.pets[0]; for (const k of ['species', 'age', 'fur', 'fur2', 'pattern', 'eyes', 'hat', 'face', 'neck', 'body', 'outfit', 'love']) assert.strictEqual(m[k], OLD.pets[0][k], k); for (const k of ['food', 'clean', 'fun', 'sleep']) assert.strictEqual(Math.round(m.stats[k]), OLD.pets[0].stats[k], k);
  assert.strictEqual(S.cur, 'b2'); assert.strictEqual(S.hearts, 321); for (const id of OLD.owned) assert(S.owned.includes(id), id); assert.strictEqual(S.pantry.carrot, 3); assert.deepStrictEqual(S.stickers.filter(s => OLD.stickers.includes(s)), OLD.stickers); assert.strictEqual(S.counts.feed, 9); assert.deepStrictEqual(S.art, OLD.art); assert.strictEqual(S.garden[0].crop, 'corn'); assert.strictEqual(S.settings.childName, 'Briar'); assert.strictEqual(S.settings.voice, false); assert.strictEqual(S.love.count, 7); assert.strictEqual(S.room.theme, 'ocean'); assert.deepStrictEqual(S.home.items.map(i => i.id).sort(), ['rainbow', 'teddy']);
});
test('the old saves are never written to', () => { save.save(true); save.reward(5); save.save(true); assert.strictEqual(store['cuddle-club-v2'], raw); assert.strictEqual(store['kitty-cuddle-club'], '{"cats":[]}'); assert(store['cuddle-club-v3']); });
test('no old storage key is written or removed anywhere in the game', () => { for (const f of files('game').filter(f => f.endsWith('.js') && !f.includes('vendor'))) { const t = fs.readFileSync(path.join(ROOT, f), 'utf8'); assert(!/removeItem\((V1|V2|'cuddle-club-v2'|'kitty)/.test(t), f); assert(!/setItem\((V1|V2|'cuddle-club-v2'|'kitty)/.test(t), f); assert(!/deleteDatabase/.test(f === 'game/check.js' ? t.replace('idb.deleteDatabase(TEST)', '') : t), f); /* the iPad check may delete its own test store, and only that */ } });

// ---------- house rules ----------
const text = files('game').filter(f => /\.(js|css)$/.test(f) && !f.includes('vendor'));
test('no emoji and no links to other sites', () => { for (const f of [...text, './index.html', './sw.js']) { const t = fs.readFileSync(path.join(ROOT, f), 'utf8'); const e = t.match(/\p{Extended_Pictographic}/u); assert(!e, `${f}: ${e && e[0]}`); const u = (t.match(/https?:\/\/[^\s'"`)]+/g) || []).filter(q => !q.startsWith('http://www.w3.org/')); assert.deepStrictEqual(u, { 'game/ai/where.js': ['https://cuddle-club-friends.vercel.app/api/friend'], 'game/data/weather.js': ['https://api.weather.gov'] }[f] || [], f); } }); // the family's own server and the weather are the only addresses there are
test('the offline copy lists every file of the game', () => { const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8'), list = [...sw.matchAll(/^\s+'([^']+)',$/gm)].map(m => m[1]).filter(f => f !== './'), want = ['index.html', 'manifest.webmanifest', ...files('icons'), ...files('game').filter(f => !f.endsWith('.txt') && !f.endsWith('.md') && !f.endsWith('.bin'))]; assert.deepStrictEqual(list.slice().sort(), want.sort()); });
// ---------- the day and the year ----------
const { realClock, hello } = await import('../game/opening.js'), { isChristmas } = await import('../game/world/season.js');
// a material that forgets it draws nothing, or stops the game: it asks for the sun and nobody answers
test('every material with a shader patch of its own is told about the light', () => { let n = 0; for (const f of text.filter(f => f.endsWith('.js') && f !== 'game/gfx/light.js')) { const t = fs.readFileSync(path.join(ROOT, f), 'utf8'); for (const m of t.matchAll(/(\w+)\.onBeforeCompile = (\w+)( =>)?/g)) { if (new RegExp(`\\b${m[1]} = [^;]*new THREE\\.MeshDepthMaterial`).test(t)) continue; const body = m[3] ? t.slice(m.index, m.index + 400) : t.slice(t.indexOf(`const ${m[2]} = s =>`), t.indexOf(`const ${m[2]} = s =>`) + 200); assert(/\b(told|onIsle|was)\(s\)/.test(body), `${f}: ${body.slice(0, 80)}`); n++; } } assert(n > 5, 'only ' + n + ' found'); });
test('the island opens at the time it really is', () => { const at = h => realClock(new Date(2026, 5, 1, h)); assert(at(10) > 0.1 && at(10) < 0.25, 'morning'); assert(at(18) > 0.62 && at(18) < 0.75, 'sunset'); for (const h of [21, 23, 0, 3]) assert(at(h) > 0.78, 'night at ' + h); for (let h = 7; h < 24; h++) assert(at(h) > at(h - 1) || h === 7, 'the clock never runs back, ' + h); });
test('snow and the tree come for Christmas and go again', () => { for (const [d, w] of [[[12, 11], false], [[12, 12], true], [[12, 25], true], [[1, 1], true], [[1, 2], false], [[7, 4], false]]) assert.strictEqual(isChristmas(d), w, d.join('-')); });
test('the greeting is safe with any name', () => { assert(hello(['A', 'B']).endsWith(', A and B!')); assert(!hello(['<b>x']).includes('<b>')); });
// ---------- the voices ----------
const { lineKey } = await import('../game/voice.js'), LINES = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/voice/lines.json'), 'utf8')), VOICE = JSON.parse(fs.readFileSync(path.join(ROOT, 'game/voice/index.json'), 'utf8')), packs = files('game/voice').filter(f => f.endsWith('.bin'));
test('the list of lines to record is up to date with the game', async () => { const { LINES: lines } = await import('../tools/voice/lines.mjs'); assert.deepStrictEqual(lines.map((l, i) => ({ id: i, ...JSON.parse(JSON.stringify(l)) })), LINES, 'run: node tools/voice/lines.mjs'); });
test('every spoken line has a recording by the right speaker', () => { const missing = LINES.filter(l => !(VOICE[l.pack || l.who] || {})[lineKey(l.who, l.key || l.text)]).map(l => l.who + ': ' + l.text); assert.deepStrictEqual(missing, []); assert.strictEqual(new Set(Object.values(VOICE).flatMap(Object.keys)).size, new Set(LINES.map(l => lineKey(l.who, l.key || l.text))).size); });
test('every recording is inside its file and is sound', () => { for (const [p, lines] of Object.entries(VOICE)) { const b = fs.readFileSync(path.join(ROOT, 'game/voice', p + '.bin')); let end = 0; for (const [k, [from, len]] of Object.entries(lines)) { assert(len > 300 && from + len <= b.length, k); assert(b[from] === 0xff && (b[from + 1] & 0xe0) === 0xe0, k + ' does not start with a sound frame'); end = Math.max(end, from + len); } if (!p.startsWith('letters-')) assert.strictEqual(end, b.length, p); } }); // a letters file may end with a clip that was said again since: the better one is in a newer file, and this one stays as the iPads have it
test('recordings that change while the game is open are read again, not cut in the wrong places', async () => {
  const real = globalThis.fetch, { clips } = await import('../game/voice.js?renew'), ac = { decodeAudioData: (b, ok) => ok(String.fromCharCode(...new Uint8Array(b))) }, enc = s => new TextEncoder().encode(s).buffer; let index = { pip: { 'pip:ahoy': [0, 3], 'pip:bye': [3, 4] } }, bin = 'oldgone';
  globalThis.fetch = async u => ({ ok: true, json: async () => index, arrayBuffer: async () => enc(bin) });
  try { await clips(ac, 'pip', 'nothing'); index = { pip: { 'pip:ahoy': [4, 5], 'pip:bye': [0, 4] } }; bin = 'gonefresh'; assert.deepStrictEqual(await clips(ac, 'pip', 'Ahoy!'), ['fresh']); assert.deepStrictEqual(await clips(ac, 'pip', 'Bye.'), ['gone']); } finally { globalThis.fetch = real; }
});
test('every voice file is kept for offline play, the letters once they were heard', () => { const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8'), l = sw.match(/PACKS = \[([^\]]*)\]/)[1].match(/\w+/g).map(p => `game/voice/${p}.bin`); assert.deepStrictEqual(l.sort(), packs.filter(f => !f.includes('/letters-')).sort()); assert.deepStrictEqual(Object.keys(VOICE).map(p => `game/voice/${p}.bin`).sort(), packs.slice().sort()); });
test('the robot voice of the device is never used', () => { for (const f of text.filter(f => f.endsWith('.js'))) assert(!/speechSynthesis|SpeechSynthesisUtterance/.test(fs.readFileSync(path.join(ROOT, f), 'utf8')), f); });
test('every import points at a real file and name', () => { for (const f of text.filter(f => f.endsWith('.js'))) for (const m of fs.readFileSync(path.join(ROOT, f), 'utf8').matchAll(/(?:from|import\()\s*'(\.[^']+)'/g)) assert(fs.existsSync(path.join(ROOT, path.dirname(f), m[1])), `${f} -> ${m[1]}`); });
const { ICONS } = await import('../game/ui/icons.js'); await import('../game/drift/icons.js');
test('every icon that is asked for is drawn', () => { for (const f of text.filter(f => f.endsWith('.js'))) for (const m of fs.readFileSync(path.join(ROOT, f), 'utf8').matchAll(/\bicon\('([a-z_]+)'/g)) assert(ICONS[m[1]], `${f}: ${m[1]}`); });
const { HIDDEN, GEAR } = await import('../game/play/stars.js'), { FRIENDS } = await import('../game/play/friends.js'), { ACTS } = await import('../game/play/act.js');
test('there are exactly 50 Star Lights and every helper can be reached in order', () => { assert.strictEqual(HIDDEN.length + FRIENDS.length + ACTS.length * 2, 50); assert.strictEqual(new Set(HIDDEN.map(h => h.id)).size, HIDDEN.length); const free = HIDDEN.filter(h => !h.need).length; for (const g of GEAR) assert(g.n <= 50); assert(free + ACTS.length >= GEAR[0].n, 'enough stars before the first helper'); });

// ---------- Paint Studio ----------
const { Rig } = await import('../game/play/camera.js'), { Body } = await import('../game/play/body.js'), { THREE: T3 } = await import('../game/gfx/core.js');
const { Animator, RUN } = await import('../game/pet/anim.js'), { Beat } = await import('../game/app.js'), { Terrain } = await import('../game/world/terrain.js'), { PLACES: AT } = await import('../game/world/layout.js');
const RAD = Math.PI / 180, turnOf = a => a - 2 * Math.PI * Math.round(a / 2 / Math.PI), DIRS = { up: 0, 'up-right': 45, right: 90, 'down-right': 135, down: 180, 'down-left': -135, left: -90, 'up-left': -45 };
// a flat field, the real walking code and the real camera, driven by a thumb at an angle (degrees clockwise from up) or null for no thumb
const EVERY = { 30: () => 1 / 30, 60: () => 1 / 60, 120: () => 1 / 120, uneven: i => [16.7, 16.7, 33.3, 16.7, 50, 16.7, 16.7, 33.3][i % 8] / 1000 };
function field(rate = 60) {
  const w = { ground: () => 0, T: { height: () => 0, slope: () => 1, normal: (x, z, n) => n.set(0, 1, 0), maskAt: () => 0 }, solids: { floor: () => -99, push: () => null, ceiling: () => 99 } };
  const body = new Body(w, 0, 0), rig = new Rig(new T3.PerspectiveCamera(), w), cam = { camX: 0, camY: 0, zoom: 0, drag: null }, f = { body, rig, cam, n: 0 }; body.yaw = 1; rig.aspect(1.44); rig.snap(body);
  f.off = () => Math.abs(turnOf(body.yaw + Math.PI - rig.yaw)) / RAD; f.screen = () => -turnOf(Math.atan2(body.v.x, body.v.z) - rig.yaw - Math.PI) / RAD; // which way it runs in the picture, clockwise from up
  f.run = (secs, thumb, each) => { for (let t = 0; t < secs - 1e-6;) { const dt = Math.min(EVERY[rate](f.n++), secs - t); t += dt; const a = typeof thumb === 'function' ? thumb(t) : thumb, i = a === null ? { x: 0, y: 0 } : { x: Math.sin(a * RAD), y: -Math.cos(a * RAD) }, y = rig.steer(dt, i), was = { x: body.v.x, z: body.v.z, yaw: body.yaw, cam: rig.yaw }; body.update(dt, i.x * Math.cos(y) + i.y * Math.sin(y), -i.x * Math.sin(y) + i.y * Math.cos(y), false); rig.update(dt, body, cam); if (each) each(t, dt, was, a); } }; return f;
}
const gap = (a, b) => Math.abs(turnOf((a - b) * RAD)) / RAD;
test('the pet always runs the way the thumb points in the picture, held still or moved a little, while the view turns', () => { for (const [n, a] of Object.entries(DIRS)) for (const nudge of [0, 12, -25, 40, 90, 180]) { const f = field(); let worst = 0; f.run(2.5, a, t => { if (t > 0.5) worst = Math.max(worst, gap(f.screen(), a)); }); f.run(1.5, a + nudge, t => { if (t > 0.45) worst = Math.max(worst, gap(f.screen(), a + nudge)); }); assert(worst < 8, `${n}, then ${nudge} more: ran ${worst.toFixed(0)} degrees away from the thumb`); } });
test('the view comes round behind a pet that runs to one side, gently, and never by itself when it stands', () => { for (const [n, a] of Object.entries(DIRS)) { const f = field(); let top = 0; const from = f.rig.yaw, turned = () => Math.abs(f.rig.yaw - from) / RAD; f.run(4, a, (t, dt, was) => { top = Math.max(top, Math.abs(f.rig.yaw - was.cam) / dt / RAD); }); assert(top < 32, `${n}: the view turned ${top.toFixed(0)} degrees a second`); if (n === 'down' || n === 'up') assert(turned() < 0.5, `${n}: the view turned`); else assert(turned() > 40, `${n}: the view never came round`); f.run(1, null); const cam = f.rig.yaw; f.run(5, null); assert(Math.abs(f.rig.yaw - cam) / RAD < 0.6, `${n}: the view turned with nobody pushing`); } const f = field(); let swing = 0; f.run(6, t => Math.floor(t / 0.5) % 2 ? 60 : -60, () => { swing = Math.max(swing, Math.abs(f.rig.yaw - 1 - Math.PI) / RAD); }); assert(swing < 14, `dodging left and right swung the view ${swing.toFixed(0)} degrees`); });
test('the view stays where it was dragged to', () => { const f = field(); f.cam.camX = 200; f.run(0.02, null); const at = f.rig.yaw; f.run(4, 0); assert(Math.abs(f.rig.yaw - at) < 0.01); });
test('running to and from the camera keeps the pet about the same size in the picture', () => { const f = field(), l = []; f.run(6, t => t < 3 ? 0 : 180, t => { if (t > 0.3) l.push(f.rig.pos.distanceTo(f.body.p)); }); assert(Math.max(...l) - Math.min(...l) < 1.2, `the distance went from ${Math.min(...l).toFixed(2)} to ${Math.max(...l).toFixed(2)}`); });
test('two keys, shortcuts and the trackpad do what fingers mean', async () => {
  const had = globalThis.window; globalThis.window = { addEventListener() {}, matchMedia: null }; const { Input } = await import('../game/play/input.js'); const fresh = () => new Input({ addEventListener() {} }, null), key = (i, k, d, o = {}) => i.key({ key: k, code: 'Key' + k.toUpperCase(), preventDefault() {}, ...o }, d), at = i => { const { x, y } = i.read(1 / 60); return [Math.sign(x), Math.sign(y)].join(); };
  let i = fresh(); key(i, 'a', true); key(i, 'd', true); assert.strictEqual(at(i), '1,0', 'the newer of two opposite keys counts'); key(i, 'd', false); assert.strictEqual(at(i), '-1,0');
  i = fresh(); key(i, 'w', true); key(i, 'd', true); at(i); key(i, 'w', false); assert.strictEqual(at(i), '1,-1', 'one finger up a moment early changes nothing'); for (let n = 0; n < 6; n++) at(i); assert.strictEqual(at(i), '1,0', 'but a key that stays down counts'); key(i, 'd', false); assert.strictEqual(at(i), '0,0');
  i = fresh(); key(i, 'w', true); i.key({ key: 'Meta', code: 'MetaLeft', metaKey: true, preventDefault() {} }, true); assert.strictEqual(at(i), '0,0', 'Cmd lets go of every key'); key(i, 's', true, { metaKey: true }); assert.strictEqual(at(i), '0,0');
  i = fresh(); key(i, 'w', true); i.key({ key: '\u2211', code: 'KeyW', altKey: true, preventDefault() {} }, false); assert.strictEqual(at(i), '0,0', 'Option does not leave a key stuck');
  i = fresh(); const roll = (deltaX, deltaY, n) => { for (; n--;) i.wheel({ deltaX, deltaY, deltaMode: 0, preventDefault() {} }); }; roll(0, 3, 40); assert(i.zoom > 0.5 && i.zoom < 1.5, `a light brush zoomed ${i.zoom}`); roll(20, 2, 3); assert.strictEqual(i.camX, -60); globalThis.window = had;
});
test('setting off, stopping and turning about are quick but never a jolt', () => {
  let f = field(), top = 0, jolt = 0, to = 0, last = null; const feel = (t, dt, was) => { const a = [(f.body.v.x - was.x) / dt, (f.body.v.z - was.z) / dt]; top = Math.max(top, Math.hypot(...a)); if (last) jolt = Math.max(jolt, Math.hypot(a[0] - last[0], a[1] - last[1]) / dt); last = a; };
  f.run(1, 0, (t, dt, was) => { feel(t, dt, was); if (!to && f.body.speed > RUN * 0.9) to = t; }); assert(to > 0.1 && to < 0.25, `full speed after ${to}s`); let stop = 0; f.run(1, null, (t, dt, was) => { feel(t, dt, was); if (!stop && f.body.speed < 0.4) stop = t; }); assert(stop < 0.3, `stopped after ${stop}s`); assert(top < 60, `a pull of ${top.toFixed(0)}`); assert(jolt < 4500, `a jolt of ${jolt.toFixed(0)}`);
  f = field(); f.run(1, 0); const way = f.body.yaw; let back = 0, slide = 0, spin = 0; f.run(1, 180, (t, dt, was) => { const v = -(f.body.v.x * Math.sin(way) + f.body.v.z * Math.cos(way)); if (!back && v > RUN * 0.8) back = t; if (f.body.speed > 1.5 && gap(Math.atan2(f.body.v.x, f.body.v.z) / RAD, f.body.yaw / RAD) > 35) slide += dt; spin = Math.max(spin, Math.abs(f.body.yaw - was.yaw) / dt / RAD); }); assert(back > 0.1 && back < 0.3, `turned about in ${back}s`); assert(slide < 0.14, `ran backwards for ${slide}s`); assert(spin < 1200, `spun at ${spin.toFixed(0)} degrees a second`);
  f = field(); f.run(1, 0); let over = 0; f.run(0.7, 90, () => { over = Math.max(over, f.screen() - 90); }); assert(over < 3, `swung ${over.toFixed(1)} degrees too far`);
});
test('the same pushes lead to the same place at 30, 60, 120 and uneven pictures a second', () => { const plan = [[0.7, 0], [0.6, 90], [0.9, 135], [0.5, 180], [0.8, -45], [0.6, 0], [0.4, null]], ends = Object.keys(EVERY).map(r => { const f = field(r); plan.forEach(([s, a]) => f.run(s, a)); return [r, f.body.p.x, f.body.p.z, f.rig.yaw / RAD]; }); for (const e of ends) { assert(Math.hypot(e[1] - ends[1][1], e[2] - ends[1][2]) < 0.35, `${e[0]}: ${JSON.stringify(ends)}`); assert(gap(e[3], ends[1][3]) < 2, `view at ${e[0]}: ${JSON.stringify(ends)}`); } });
test('uneven pictures do not make the pet tremble in the view', () => { const f = field('uneven'), l = []; f.run(7, 0, t => { if (t > 5) l.push(f.rig.pos.distanceTo(f.body.p)); }); const wide = Math.max(...l) - Math.min(...l); assert(wide < 0.01, `the distance wavered by ${wide.toFixed(3)}`); });
test('the legs never leap when the speed changes, however long the game has been on', () => { const a = Object.assign(Object.create(Animator.prototype), { t: 900, stride: 0, pose: 'walk', speed: 0 }); let was = 0; for (let i = 0; i < 240; i++) { a.t += 1 / 60; a.speed = Math.abs(Math.sin(i / 20)); a.steps(1 / 60); const by = a.stride - was; was = a.stride; assert(by >= 0 && by < 0.5, `${by} in one picture`); } });
test('the clock of the browser wobbles and the pet does not: every picture counts as whole beats of the screen, and no time is lost', () => {
  for (const [hz, late] of [[60, 7], [60, 1], [120, 3], [30, 9], [59.94, 7]]) { const b = new Beat(), T = 1000 / hz; let seed = 7, at = 0, told = 0, worst = 0; const R = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296; for (let i = 1; i < 1500; i++) { const now = Math.round(i * T + (R() < 0.6 ? R() * 1.5 : R() * late)), got = b.time((now - at) / 1000) * 1000; at = now; told += got; if (i > 60) worst = Math.max(worst, Math.abs(got - T) / T); } assert(worst < 0.03, `${hz} a second: a step ${(worst * 100).toFixed(0)}% off`); assert(Math.abs(told - at) < 25, `${hz}: ${told - at} ms lost`); }
  const b = new Beat(); for (let i = 0; i < 100; i++) b.time(1 / 60); assert(Math.abs(b.time(2 / 60) - 2 / 60) < 1e-4, 'a missed picture counts twice'); assert(Math.abs(b.time(1 / 60) - 1 / 60) < 1e-4); assert.strictEqual(b.time(1.5), 1.5, 'after a long wait the time is taken as it is');
});
test('a foot on the ground stays where it is put, in a walk and in a run, and a running pet leaves the ground between two steps', () => { const v = () => ({ value: { clone: () => ({ x: 0, y: 0, z: 0 }), set() {} } }), xyz = (x, y, z) => ({ x, y, z, set(x, y, z) { Object.assign(this, { x, y, z }); }, clone: () => xyz(x, y, z) }), joint = y => ({ position: xyz(0, y, 0), rotation: xyz(0, 0, 0), scale: xyz(1, 1, 1) });
  for (const [speed, most, least] of [[1, 0.6, 0.2], [0.35, 0.1, 0]]) { const j = { hips: joint(0.4), legL: joint(0.27), legR: joint(0.27), head: joint(0.4), armL: joint(0), armR: joint(0), tail: joint(0), shinL: joint(0), shinR: joint(0), footL: joint(-0.178), footR: joint(-0.178) }, a = new Animator({ j, bends: { tail: v(), earL: v(), earR: v() }, species: 'cat', setFace() {} }); a.set('walk'); a.speed = speed; const was = {}; let air = 0, n = 0, slip = 0, on = 0; for (let i = 0; i < 480; i++) { a.update(1 / 120); if (i < 120) continue; let up = true; for (const s of ['L', 'R']) { const l = j['leg' + s], f = j['foot' + s].position.y, y = l.position.y + f * Math.cos(l.rotation.x) - 0.092, z = f * Math.sin(l.rotation.x); assert(y > -0.02, `a foot ${y.toFixed(3)} under the ground at speed ${speed}`); if (y < 0.03) up = false; if (y < 0.012 && was[s] && was[s][0] < 0.012) { slip += Math.abs((z - was[s][1]) * 120 + speed * RUN); on++; } was[s] = [y, z]; } n++; if (up) air++; } assert(on > 60 && slip / on < 0.12 * speed * RUN, `the feet slide at ${(slip / on).toFixed(2)} a second at speed ${speed}`); assert(air / n <= most && air / n >= least, `in the air ${(air / n * 100).toFixed(0)}% of the time at speed ${speed}`); } });
test('a thumb on the stick: put down a little off the middle it pushes nowhere, a push too far has a short way back, and a finger the browser lost does not turn the next push into a turn of the view', async () => { const had = globalThis.window; globalThis.window = { addEventListener() {}, matchMedia: null, innerWidth: 1000 }; const { Input } = await import('../game/play/input.js'), i = new Input({ addEventListener() {} }, { rest: () => ({ x: 90, y: 600, r: 66 }), stick() {} }), e = (id, x, y, first = true) => ({ pointerId: id, clientX: x, clientY: y, pointerType: 'touch', isPrimary: first, preventDefault() {} });
  i.down(e(1, 90 + 25, 600 - 12)); assert.strictEqual(Math.hypot(i.x, i.y), 0, 'an off-centre thumb pushed'); i.move(e(1, 90 + 25, 400)); assert(i.y < -0.99, 'up'); i.move(e(1, 90 + 25, 400 + 75)); assert(i.y >= 0, 'still up after 75 points back'); i.up(e(1, 115, 475)); i.down(e(2, 90 + 62, 600)); assert(i.x > 0.95, 'the rim means that way at once'); i.up(e(2, 152, 600));
  i.down(e(3, 90, 600)); i.move(e(3, 90, 540)); i.down(e(4, 90, 600)); i.move(e(4, 40, 600)); const push = [i.x, i.camX]; globalThis.window = had; assert(push[0] < -0.9, 'the new push is not a push'); assert.strictEqual(push[1], 0, 'it turned the view'); });
test('pushed straight at a stump the pet runs round it', async () => { const { Solids } = await import('../game/world/collide.js'); for (const off of [0, 0.05, -0.2]) { const s = new Solids(); s.cyl(off, 4, 0.7, -1, 2); const b = new Body({ T: { height: () => 0, slope: () => 1, normal: (x, z, n) => n.set(0, 1, 0), maskAt: () => 0 }, solids: s }, 0, 0); for (let i = 0; i < 150; i++) b.update(1 / 60, 0, 1, false); assert(b.p.z > 6, `stopped at ${b.p.z.toFixed(1)}`); } });
test('both ends of the bridge can be walked onto', () => { const T = new Terrain(), [x, z] = AT.bridge; for (const s of [-1, 1]) for (const dz of [-1, 0, 1]) { const y = T.height(x + s * 8.4, z + dz); assert(y > 2.95 - 0.35 && y < 3.1, `ground ${y.toFixed(2)} at the end of a deck at 2.95`); let steep = 0; for (let q = 8.4; q < 16; q += 0.5) steep = Math.max(steep, Math.abs(T.height(x + s * q, z + dz) - T.height(x + s * (q + 0.5), z + dz)) * 2); assert(steep < 0.8, `a step of ${steep.toFixed(2)} on the way there`); } });

const { E, PATTERNS } = await import('../game/paint/engine.js');
const eq = (a, b, msg) => assert.strictEqual(JSON.stringify(Array.from(a && a.length !== undefined ? a : [a])), JSON.stringify(Array.from(b && b.length !== undefined ? b : [b])), msg);
const blank = (W, H, c = [255, 255, 255, 255]) => { const data = new Uint8ClampedArray(W * H * 4); for (let i = 0; i < data.length; i += 4) data.set(c, i); return { width: W, height: H, data }; };
const setPx = (img, x, y, c) => img.data.set(c, (y * img.width + x) * 4);
const RED = [255, 0, 0, 255], BLACK = [0, 0, 0, 255], WHITE = [255, 255, 255, 255];
const at = (img, x, y) => E.colorAt(img, x, y);

test('rgba/hex', () => {
  eq(E.rgba('#f0445a'), [240, 68, 90, 255]);
  eq(E.rgba('#abc'), [170, 187, 204, 255]);
  for (const bad of ['', 'zzz', '#12', '#12345', null, undefined, 'red']) eq(E.rgba(bad), [0, 0, 0, 255], `bad input ${bad}`);
  assert.strictEqual(E.hex(240, 68, 90), '#f0445a');
  assert.strictEqual(E.hex(0, 0, 0), '#000000');
});

test('fill enclosed ring', () => {
  const img = blank(200, 200);
  for (let y = 0; y < 200; y++) for (let x = 0; x < 200; x++) {
    const d = Math.hypot(x - 100, y - 100);
    if (d >= 57 && d <= 63) setPx(img, x, y, BLACK);
  }
  const box = E.fill(img, 100, 100, RED);
  assert(box, 'fill returned a box');
  eq(at(img, 100, 100), RED);
  eq(at(img, 5, 5), WHITE, 'outside stays white');
  eq(at(img, 160, 100), BLACK, 'ring middle stays black');
  eq(at(img, 100, 40), BLACK, 'ring top stays black');
  assert(box.x <= 50 && box.x + box.w >= 150 && box.y <= 50 && box.y + box.h >= 150, 'box covers inside');
  assert(box.x >= 36 && box.y >= 36 && box.x + box.w <= 164 && box.y + box.h <= 164, `box within ring bounds +1: ${JSON.stringify(box)}`);
});

test('fill open line leaks', () => {
  const img = blank(200, 200);
  for (let y = 0; y < 150; y++) for (let x = 98; x < 102; x++) setPx(img, x, y, BLACK);
  assert(E.fill(img, 20, 20, RED));
  eq(at(img, 20, 20), RED);
  eq(at(img, 180, 20), RED, 'leaked to the right side');
  eq(at(img, 100, 50), BLACK, 'line itself stays black');
});

test('fill no-op and out of bounds', () => {
  const img = blank(200, 200, RED);
  const before = Uint8ClampedArray.from(img.data);
  assert.strictEqual(E.fill(img, 50, 50, RED), null);
  eq(img.data, before, 'no-op changes nothing');
  const w = blank(200, 200), wb = Uint8ClampedArray.from(w.data);
  for (const [x, y] of [[-1, 5], [200, 5], [5, -1], [5, 200]]) assert.strictEqual(E.fill(w, x, y, RED), null, `${x},${y}`);
  eq(w.data, wb, 'out of bounds changes nothing');
});

test('fill tolerance with seeded noise', () => {
  let seed = 12345;
  const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const img = blank(200, 200);
  for (let i = 0; i < img.data.length; i += 4) for (let c = 0; c < 3; c++) img.data[i + c] = 235 + Math.floor(rnd() * 41) - 20; // 215..255
  setPx(img, 100, 100, [235, 235, 235, 255]); // tapped pixel is a mid-noise one: worst case spread from it is 20 per channel
  assert(E.fill(img, 100, 100, RED));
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

test('fill anti-aliased ring: no leak, no halo, line keeps its shape', () => {
  const img = aaRing(), orig = Uint8ClampedArray.from(img.data);
  assert(E.fill(img, 100, 100, RED));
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

test('fill refill replaces the old color right up to the line', () => {
  const img = aaRing();
  E.fill(img, 100, 100, RED);
  const BLUE = [60, 108, 240, 255];
  assert(E.fill(img, 100, 100, BLUE));
  let bad = [];
  for (let y = 0; y < 200; y++) for (let x = 0; x < 200; x++) {
    const a = ringCoverage(x, y), d = Math.hypot(x + 0.5 - 100, y + 0.5 - 100);
    if (d > 60) continue;
    const want = [Math.round(BLUE[0] * (1 - a)), Math.round(BLUE[1] * (1 - a)), Math.round(BLUE[2] * (1 - a))];
    if (!near3(at(img, x, y), want, 12)) bad.push(`${x},${y} a=${a.toFixed(2)} got ${at(img, x, y)} want ${want}`);
  }
  assert.strictEqual(bad.length, 0, `${bad.length} pixels kept the old red, first: ${bad.slice(0, 3).join(' | ')}`);
});

test('fill gap rule: holes up to 2 pixels in a line stay closed, wider ones pour through', () => {
  const slit = w => aaRing((x, y) => y < 100 && x >= 100 && x < 100 + w);
  const outsideMoved = img => { let n = 0; for (let y = 0; y < 200; y++) for (let x = 0; x < 200; x++) if (Math.hypot(x + 0.5 - 100, y + 0.5 - 100) > 66 && at(img, x, y)[1] !== 255) n++; return n; };
  for (const w of [1, 2]) {
    const img = slit(w);
    assert(E.fill(img, 100, 100, RED));
    assert.strictEqual(outsideMoved(img), 0, `a ${w}px slit leaked`);
    eq(at(img, 100, 100), RED);
  }
  const wide = slit(5);
  E.fill(wide, 100, 100, RED);
  assert(outsideMoved(wide) > 1000, 'a 5px opening must still pour out (open doors stay open)');
  const big = slit(4);
  E.fill(big, 100, 100, RED, 64, 4); // a bigger closing size, used on small screens where 2 CSS px is more canvas px
  assert.strictEqual(outsideMoved(big), 0, 'gap 4 closes a 4px slit');
});

test('fill textured line (crayon grain) holds paint back', () => {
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
  assert(E.fill(img, 100, 100, [0, 0, 255, 255]));
  let leaked = 0, inside = 0;
  for (let y = 0; y < 200; y++) for (let x = 0; x < 200; x++) {
    const c = at(img, x, y), blue = c[0] === 0 && c[1] === 0 && c[2] === 255;
    if ((x < 34 || x > 165 || y < 34 || y > 165) && blue) leaked++;
    if (x > 50 && x < 150 && y > 50 && y < 150 && blue) inside++;
  }
  assert.strictEqual(leaked, 0, 'fill leaked out of the grainy square');
  assert(inside > 9000, 'the inside is painted');
});

test('fill soft glow (neon) leaves no unpainted ramp next to the line', () => {
  // a solid line with a 8px glow falling off to white on the inside
  const img = blank(200, 200);
  for (let y = 0; y < 200; y++) for (let x = 0; x < 200; x++) {
    const d = Math.hypot(x + 0.5 - 100, y + 0.5 - 100);
    if (d >= 60 && d <= 66) setPx(img, x, y, [40, 40, 40, 255]);
    else if (d < 60 && d > 52) { const v = Math.round(255 - 215 * (1 - (60 - d) / 8)); setPx(img, x, y, [v, v, v, 255]); }
  }
  assert(E.fill(img, 100, 100, RED));
  // every glow pixel must have moved towards red: nothing greyish-white stays between the red and the line
  let grey = 0;
  for (let y = 0; y < 200; y++) for (let x = 0; x < 200; x++) {
    const d = Math.hypot(x + 0.5 - 100, y + 0.5 - 100), c = at(img, x, y);
    if (d < 59.5 && Math.abs(c[1] - c[0]) < 20 && c[0] > 60) grey++;
  }
  assert.strictEqual(grey, 0, `${grey} greyish glow pixels were left unpainted`);
});

test('pointer to canvas pixels: CSS size, backing size and devicePixelRatio never mix', () => {
  const side = 800;
  // an iPad at devicePixelRatio 2: the paper is 400 CSS px (800 device px), the backing store is 800
  const rect = { left: 100, top: 50, width: 400, height: 400 };
  for (const dpr of [1, 2, 3]) { // clientX/clientY are CSS px on every device, so the ratio must not matter
    eq(E.toCanvas(300, 250, rect, side), [400, 400], `centre at dpr ${dpr}`);
    eq(E.toCanvas(100, 50, rect, side), [0, 0]);
  }
  eq(E.toCanvas(150, 100, rect, side), [100, 100]);
  // a scaled or moved rect (a wobble, a zoomed page) is followed exactly
  eq(E.toCanvas(310, 260, { left: 100, top: 50, width: 420, height: 420 }, side), [400, 400]);
  // the last edge never maps to pixel 800
  const edge = E.toCanvas(500, 450, rect, side);
  assert(edge[0] < 800 && edge[1] < 800 && Math.floor(edge[0]) === 799, JSON.stringify(edge));
  eq(E.toCanvas(-30, 9999, rect, side).map(Math.floor), [0, 799]);
  assert.strictEqual(E.toCanvas(5, 5, { left: 0, top: 0, width: 0, height: 0 }, side), null);
});

test('crop/paste/clip/union', () => {
  const mk = () => { const im = blank(50, 40); for (let i = 0; i < im.data.length; i++) im.data[i] = (i * 7 + 3) & 255; return im; };
  const img = mk(), box = { x: 5, y: 6, w: 20, h: 10 };
  const part = E.crop(img, box);
  assert.strictEqual(part.width, 20); assert.strictEqual(part.height, 10); assert.strictEqual(part.data.length, 800);
  eq(at(part, 0, 0), at(img, 5, 6));
  eq(at(part, 19, 9), at(img, 24, 15));
  const target = blank(50, 40, [0, 0, 0, 0]);
  E.paste(target, part, box);
  eq(at(target, 5, 6), at(img, 5, 6));
  eq(at(target, 24, 15), at(img, 24, 15));
  eq(at(target, 4, 6), [0, 0, 0, 0], 'outside box untouched');
  eq(at(target, 25, 15), [0, 0, 0, 0], 'outside box untouched');
  // roundtrip: damage the box, paste the saved copy back
  E.fill(img, 10, 10, [1, 2, 3, 255], 1000);
  assert.notStrictEqual(JSON.stringify(Array.from(img.data)), JSON.stringify(Array.from(mk().data)), 'image was changed');
  E.paste(img, part, box);
  eq(E.crop(img, box).data, part.data, 'box restored');
  eq(E.clip({ x: -10, y: -5, w: 30, h: 20 }, 100, 100), { x: 0, y: 0, w: 20, h: 15 });
  eq(E.clip({ x: 90, y: 90, w: 50, h: 50 }, 100, 100), { x: 90, y: 90, w: 10, h: 10 });
  eq(E.clip({ x: 1.5, y: 2.5, w: 2, h: 2 }, 100, 100), { x: 1, y: 2, w: 3, h: 3 });
  assert.strictEqual(E.clip({ x: 100, y: 0, w: 10, h: 10 }, 100, 100), null);
  assert.strictEqual(E.clip({ x: -20, y: 0, w: 10, h: 10 }, 100, 100), null);
  assert.strictEqual(E.clip({ x: 5, y: 5, w: 0, h: 10 }, 100, 100), null);
  const a = { x: 10, y: 10, w: 10, h: 10 }, b = { x: 30, y: 5, w: 5, h: 10 };
  assert.strictEqual(E.union(null, b), b); assert.strictEqual(E.union(a, null), a); assert.strictEqual(E.union(null, null), null);
  eq(E.union(a, b), { x: 10, y: 5, w: 25, h: 15 });
});

test('history', () => {
  const step = n => ({ before: { data: new Uint8ClampedArray(4) }, after: { data: new Uint8ClampedArray(4) }, n });
  const h = E.history();
  assert(!h.canUndo() && !h.canRedo() && h.undo() === null && h.redo() === null);
  const [s1, s2, s3] = [step(1), step(2), step(3)];
  h.push(s1); h.push(s2); h.push(s3);
  assert.strictEqual(h.length, 3); assert(h.canUndo() && !h.canRedo());
  assert.strictEqual(h.undo(), s3); assert(h.canRedo()); assert.strictEqual(h.length, 2);
  assert.strictEqual(h.redo(), s3); assert(!h.canRedo());
  assert.strictEqual(h.undo(), s3); assert.strictEqual(h.undo(), s2);
  h.push(step(4));
  assert(!h.canRedo(), 'push after undo clears redo'); assert.strictEqual(h.redo(), null);
  const h2 = E.history(2);
  h2.push(s1); h2.push(s2); h2.push(s3);
  assert.strictEqual(h2.length, 2);
  assert.strictEqual(h2.undo(), s3); assert.strictEqual(h2.undo(), s2); assert.strictEqual(h2.undo(), null);
  h2.push(s1); h2.undo(); h2.clear();
  assert(!h2.canUndo() && !h2.canRedo() && h2.length === 0);
});

test('patterns only touch the pixels the bucket just filled', () => {
  for (const k of Object.keys(PATTERNS).filter(k => k !== 'plain')) { const img = blank(120, 120); for (let y = 0; y < 120; y++) setPx(img, 60, y, BLACK), setPx(img, 61, y, BLACK), setPx(img, 62, y, BLACK); setPx(img, 100, 50, RED); const before = { ...img, data: img.data.slice() }, box = E.fill(img, 10, 10, RED); E.pattern(img, before, box, k, RED, [0, 0, 255, 255]); eq(at(img, 100, 50), RED, `${k}: a dot outside kept`); eq(at(img, 90, 10), WHITE, `${k}: outside kept`); eq(at(img, 61, 60), BLACK, `${k}: line kept`); const seen = new Set(); for (let y = 2; y < 118; y++) for (let x = 2; x < 56; x++) seen.add(at(img, x, y).join()); assert(seen.size >= 2, `${k} has two colors`); assert(!seen.has(WHITE.join()), `${k} leaves no holes`); }
});
test('every shape has a real outline inside its box', () => { for (const k of E.SHAPES) { const p = E.shapePath(k, 10, 20, 110, 220); assert(p.length >= 3, k); for (const [x, y] of p) assert(x >= 4 && x <= 116 && y >= 10 && y <= 230, `${k} ${x},${y}`); } });
test('bucket speed on a full page', () => { const img = blank(1024, 1024), t = performance.now(); E.fill(img, 500, 500, RED, 64, 2); const ms = performance.now() - t; console.log(`   fill 1024 x 1024: ${ms.toFixed(0)} ms`); assert(ms < 500); });
const { PAGES, petPage } = await import('../game/paint/pages.js');
test('coloring pages are clean drawings', () => { assert(PAGES.length >= 15); for (const s of [...PAGES.map(p => p.svg()), ...['cat', 'dog', 'bunny', 'bird', 'bear', 'fox'].map(petPage)]) { assert(!/NaN|undefined/.test(s)); assert(s.startsWith('<svg') && s.endsWith('</svg>')); } });

test('a timer that ends a game takes the other timers of that game with it', async () => {
  const { wait, dropWaits, tickWaits } = await import('../game/app.js'), me = {}, ran = [];
  wait(1, () => ran.push('a'), me); wait(1, () => ran.push('b'), me); wait(1, () => ran.push('other')); wait(1, () => { ran.push('end'); dropWaits(me); }, me);
  tickWaits(1); assert.deepEqual(ran, ['end', 'other']); tickWaits(5); assert.equal(ran.length, 2);
});
test('two quick taps never reach Safari as one double tap, which makes the page bigger, and the button under them is still pressed twice', async () => {
  const { steady } = await import('../game/play/input.js'), on = {}, had = globalThis.MouseEvent; globalThis.MouseEvent = class { constructor(type, o) { Object.assign(this, { type }, o); } }; steady({ addEventListener: (n, f, o) => { on[n] = f; if (n !== 'touchstart') assert.strictEqual(o.passive, false); } });
  const tap = (t, x, tag = 'BUTTON', hold = 60, moved = 0) => { let stopped = false, clicks = 0; const target = { tagName: tag, dispatchEvent: e => { if (e.type === 'click') clicks++; } }, e = (timeStamp, clientX) => ({ timeStamp, target, cancelable: true, defaultPrevented: false, changedTouches: [{ clientX, clientY: 50 }], preventDefault() { stopped = true; } }); on.touchstart(e(t, x)); on.touchend(e(t + hold, x + moved)); return [stopped, clicks].join(); };
  assert.strictEqual(tap(1000, 50), 'false,0'); assert.strictEqual(tap(1200, 52), 'true,1', 'the second quick tap'); assert.strictEqual(tap(1400, 52), 'true,1', 'the third'); assert.strictEqual(tap(2600, 52), 'false,0', 'a slow one'); assert.strictEqual(tap(2800, 300), 'false,0', 'somewhere else'); assert.strictEqual(tap(3000, 300, 'INPUT'), 'false,0', 'a box to type in'); assert.strictEqual(tap(3200, 240, 'BUTTON', 60, 60), 'false,0', 'a swipe that ends there');
  let no = false; on.gesturestart({ preventDefault() { no = true; } }); assert(no, 'two fingers do not make it bigger either'); globalThis.MouseEvent = had;
});
test('the picture setting: a few bad seconds do not cost the shadows and the grass for the rest of the visit, a steady slow screen keeps its picture, and a device that is always too slow is left in peace', () => {
  // the rule sits in the start-up file, which needs a page to run, so its own lines are taken out of it and run here
  const src = fs.readFileSync(path.join(ROOT, 'game/main.js'), 'utf8'), from = src.indexOf('let acc = 0, frames = 0'), to = src.indexOf('export function setQuality'); assert(from > 0 && to > from, 'the rule is not where this test looks for it');
  const play = (took, touch = true, start = touch ? 2 : 3) => { // took: how long a picture takes in milliseconds, given the setting and the time. She runs for 12 seconds of every 20
    const A = { tier: start, game: { body: { speed: 0 } } }, seen = [start], set = n => { A.tier = Math.max(0, Math.min(4, n)); seen.push(A.tier); }, watch = new Function('A', 'S', 'Beat', 'document', 'matchMedia', 'TIERS', 'applyTier', `${src.slice(from, to)}; return dt => watch(beat.time(dt));`)(A, { settings: { quality: 'auto' } }, Beat, { hidden: false }, () => ({ matches: touch }), Array(5), set);
    for (let t = 0; t < 300000;) { const d = Math.max(took(A.tier, t), A.half ? 1000 / 30 : 0); t += d; A.game.body.speed = t % 20000 < 12000 ? 5 : 0; watch(d / 1000); } return { seen, end: A.tier, half: !!A.half }; };
  for (const touch of [true, false]) {
    const top = touch ? 2 : 3, who = touch ? 'tablet' : 'computer';
    const good = play(() => 1000 / 60, touch); assert(good.seen.every(n => n >= top), `${who}, a steady 60: ${good.seen}`);
    const saving = play(() => 1000 / 30, touch); assert(saving.end === top && saving.seen.length < 5, `${who}, a steady 30, as when it saves power: ${saving.seen}`);
    let n = 0; const patch = play((q, t) => t > 30000 && t < 36000 ? (n++ % 2 ? 1000 / 15 : 1000 / 30) : 1000 / 60, touch); assert(patch.seen.some(q => q < top), `${who}, six bad seconds go by unnoticed: ${patch.seen}`); assert(patch.end >= 2, `${who}, six bad seconds and then a good game: ${patch.seen}`);
    let m = 0; const slow = play(q => q >= 2 && m++ % 3 === 0 ? 1000 / 30 : 1000 / 60, touch); assert(slow.half || slow.end === 1, `${who}, always too slow for the finer pictures: ${slow.seen}`); assert(slow.seen.length < 12, `${who}, it goes on changing: ${slow.seen}`);
  }
});
