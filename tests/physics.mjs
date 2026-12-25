// The engine against the textbook: every law it claims to follow, held against the formula for it. Run with: node --test tests/physics.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Engine, STEP } from '../game/physics/engine.js';
import { GRAV, UNIT, UNIT3, MAT, AIR, WATER, airDrag, resist, topFall, throwTo, hopAt, hopTime, sunkBall, sunkPet, wing, wingFor, swingPull, slideStep, springUp } from '../game/physics/laws.js';
import { waveAt, height as wave, shoal, waveUp, SWELL, WAVES } from '../game/physics/waves.js';
import { Solids } from '../game/world/collide.js';

const near = (a, b, share, what) => assert.ok(Math.abs(a - b) <= Math.abs(b) * share + 1e-9, `${what}: ${a} should be ${b}, within ${share * 100}%`);
const flat = (h = 0, mat = MAT.rock) => ({ height: () => h, normal: (x, z, n) => n.set(0, 1, 0), mat: () => mat });
const hill = (a, mat) => ({ height: (x) => -x * Math.tan(a), normal: (x, z, n) => n.set(Math.sin(a), Math.cos(a), 0), mat: () => mat });
const run = (E, secs, f) => { const n = Math.round(secs / STEP); for (let i = 0; i < n; i++) { E.step(STEP); f && f((i + 1) * STEP); } };
const empty = o => new Engine({ air: 0, ...o }), m = (mu, e, roll = 0) => ({ density: 500, mu, e, roll }), len = v => Math.hypot(v.x, v.y, v.z);

test('one unit is 0.3924 m, so that gravity is the real 9.81 m/s2', () => near(GRAV * UNIT, 9.81, 1e-12, 'gravity'));

test('free fall: h = 1/2 g t2, and the mass makes no difference', () => {
  const E = empty(), a = E.add({ shape: 'ball', r: 0.3, mass: 0.1, y: 100 }), b = E.add({ shape: 'box', hx: 1, hy: 1, hz: 1, mass: 900, x: 9, y: 100 }); run(E, 2);
  for (const q of [a, b]) { near(100 - q.p.y, GRAV * 4 / 2, 1e-6, 'fall'); near(-q.v.y, GRAV * 2, 1e-6, 'speed'); }
});

test('a throw follows the parabola: how far, how high, how long', () => {
  const v = 14, a = 0.9, E = empty(), b = E.add({ shape: 'ball', r: 0.2, vx: v * Math.cos(a), vy: v * Math.sin(a) }), T = 2 * v * Math.sin(a) / GRAV; let top = 0, x = 0, t = 0; run(E, T, () => { if (b.p.y > top) top = b.p.y; });
  near(b.p.x, v * v * Math.sin(2 * a) / GRAV, 0.012, 'range'); near(top, (v * Math.sin(a)) ** 2 / (2 * GRAV), 0.002, 'height'); const q = throwTo({ x: 0, y: 1, z: 0 }, { x: 6, y: 3, z: -2 }, 1), p = { x: q.x * q.t, y: 1 + q.y * q.t - GRAV * q.t ** 2 / 2, z: q.z * q.t }; near(p.x, 6, 1e-9, 'aimed x'); near(p.y, 3, 1e-9, 'aimed y'); near(p.z, -2, 1e-9, 'aimed z');
});

test('air: a falling ball stops speeding up where drag and weight are even', () => {
  const E = new Engine(), b = E.add({ shape: 'ball', r: 0.5, mat: 'beach', y: 0 }), k = airDrag(b.mass, Math.PI * 0.25); run(E, 8); near(-b.v.y, topFall(k), 0.005, 'top speed'); near(topFall(k), Math.sqrt(2 * b.mass * GRAV / (AIR * 0.47 * Math.PI * 0.25)), 1e-9, 'formula');
  const v = { x: 10, y: 0, z: 0 }; for (let i = 0; i < 120; i++) resist(v, 0.1, 1 / 120); near(v.x, 10 / (1 + 0.1 * 10), 1e-9, 'v = v0 / (1 + k v0 t)');
});

test('two balls that meet head on: momentum always kept, energy kept when they are perfectly springy', () => {
  for (const [m1, m2, v1, v2, e] of [[1, 1, 5, 0, 1], [3, 1, 4, -2, 1], [1, 5, 9, 0, 0.5], [2, 2, 3, -3, 0]]) {
    const E = empty({ g: 0 }), M = m(0, e), a = E.add({ shape: 'ball', r: 0.5, mass: m1, mat: M, x: -2, vx: v1 }), b = E.add({ shape: 'ball', r: 0.5, mass: m2, mat: M, x: 2, vx: v2 }), P = m1 * v1 + m2 * v2, K = m1 * v1 ** 2 / 2 + m2 * v2 ** 2 / 2; run(E, 1.6);
    near(m1 * a.v.x + m2 * b.v.x + 100, P + 100, 1e-6, 'momentum'); near(b.v.x - a.v.x, e * (v1 - v2), 0.002, 'speed apart = e times speed together'); if (e === 1) near(m1 * a.v.x ** 2 / 2 + m2 * b.v.x ** 2 / 2, K, 0.002, 'energy'); near(a.v.x + 50, (m1 * v1 + m2 * v2 - m2 * e * (v1 - v2)) / (m1 + m2) + 50, 0.001, 'speed after');
  }
});

test('billiards: two equal springy balls that touch off centre part at a right angle', () => {
  const E = empty({ g: 0 }), M = m(0, 1), a = E.add({ shape: 'ball', r: 0.5, mass: 1, mat: M, x: -3, z: 0.45, vx: 6 }), b = E.add({ shape: 'ball', r: 0.5, mass: 1, mat: M }); run(E, 1.5); const d = (a.v.x * b.v.x + a.v.z * b.v.z) / len(a.v) / len(b.v); assert.ok(Math.abs(d) < 0.01, `angle ${Math.acos(d) * 57.3}`); near(a.v.x + b.v.x, 6, 1e-6, 'momentum along'); near(a.v.z + b.v.z + 9, 9, 1e-6, 'momentum across');
});

test('a heap of boxes and balls in the air keeps its momentum and its swing (angular momentum) through every knock', () => {
  const E = empty({ g: 0 }), M = m(0.6, 0.6), all = [], rnd = (s => () => (s = s * 16807 % 2147483647) / 2147483647)(7), sum = () => { const p = { x: 0, y: 0, z: 0 }, L = { x: 0, y: 0, z: 0 }; for (const b of all) { p.x += b.mass * b.v.x; p.y += b.mass * b.v.y; p.z += b.mass * b.v.z; const s = E.spinOf(b); L.x += s.x + b.mass * (b.p.y * b.v.z - b.p.z * b.v.y); L.y += s.y + b.mass * (b.p.z * b.v.x - b.p.x * b.v.z); L.z += s.z + b.mass * (b.p.x * b.v.y - b.p.y * b.v.x); } return [p, L]; };
  for (let i = 0; i < 14; i++) { const x = (i % 4) * 2.6 - 4, y = Math.floor(i / 4) * 2.6 - 4, z = rnd() * 1.5; const b = E.add(i % 3 === 0 ? { shape: 'ball', r: 0.7, mass: 1 + i, mat: M, x, y, z } : i % 3 === 1 ? { shape: 'box', hx: 0.6, hy: 0.4, hz: 0.8, mass: 2, mat: M, x, y, z } : { shape: 'capsule', r: 0.35, half: 0.6, mass: 3, mat: M, x, y, z }); b.v.x = -x * 1.4; b.v.y = -y * 1.4; b.v.z = rnd() - 0.5; b.w.x = rnd() * 4 - 2; b.w.y = rnd() * 4; all.push(b); }
  const [p0, L0] = sum(); let knocks = 0; E.onHit = () => knocks++; run(E, 4); const [p1, L1] = sum(); assert.ok(knocks > 5, `${knocks} knocks`); for (const k of 'xyz') { assert.ok(Math.abs(p1[k] - p0[k]) < 1e-6, `momentum ${k}: ${p0[k]} ${p1[k]}`); assert.ok(Math.abs(L1[k] - L0[k]) < 0.5 + 0.01 * Math.abs(L0[k]), `swing ${k}: ${L0[k]} ${L1[k]}`); }
});

test('a dropped ball comes back to e2 of its height, bounce after bounce', () => {
  for (const e of [0.9, 0.7, 0.5]) { const E = empty({ ground: flat(0, m(0, e)) }), b = E.add({ shape: 'ball', r: 0.4, mat: m(0, e), y: 5.4 }); let tops = [], was = 0; run(E, 6, () => { if (was > 0 && b.v.y <= 0) tops.push(b.p.y - 0.4); was = b.v.y; }); near(tops[0], 5 * e * e, 0.03, `first bounce at e ${e}`); near(tops[1], 5 * e ** 4, 0.05, `second bounce at e ${e}`); }
});

test('friction on a slope: it holds while tan(a) < mu, and slides with g (sin a - mu cos a) when it is steeper', () => {
  const mu = 0.5, M = m(mu, 0), at = a => { const E = empty({ ground: hill(a, M) }), b = E.add({ shape: 'box', hx: 0.6, hy: 0.3, hz: 0.6, mat: M, x: 0.3 * Math.sin(a), y: 0.3 * Math.cos(a) }); E.turn(b, { x: 0, y: 0, z: Math.sin(-a / 2), w: Math.cos(-a / 2) }); run(E, 0.3); const x0 = b.p.x, v0 = len(b.v); run(E, 1); return [E, b, v0]; };
  { const [, b] = at(Math.atan(mu) - 0.05); assert.ok(len(b.v) < 0.02 && b.p.x < 0.3, `held: ${b.p.x} ${len(b.v)}`); } for (const a of [0.6, 0.8]) { const [, b, v0] = at(a); near(len(b.v) - v0, GRAV * (Math.sin(a) - mu * Math.cos(a)), 0.02, `slide at ${a}`); }
});

test('friction on the flat: a box that is pushed off stops after v2 / (2 mu g)', () => { const mu = 0.4, M = m(mu, 0), E = empty({ ground: flat(0, M) }), b = E.add({ shape: 'box', hx: 0.5, hy: 0.25, hz: 0.5, mat: M, y: 0.25, vx: 6 }); run(E, 2); near(b.p.x, 36 / (2 * mu * GRAV), 0.03, 'way to a stop'); });

test('a ball rolls down a slope at 5/7 g sin a, a hollow one more slowly, and turns as fast as it travels', () => {
  const a = 0.3, M = m(0.9, 0); for (const [hollow, k] of [[false, 5 / 7], [true, 3 / 5]]) { const E = empty({ ground: hill(a, M) }), b = E.add({ shape: 'ball', r: 0.4, mat: M, hollow, x: 0.4 * Math.sin(a), y: 0.4 * Math.cos(a) }); run(E, 1.5); near(len(b.v), k * GRAV * Math.sin(a) * 1.5, 0.02, 'speed'); near(len(b.w) * 0.4, len(b.v), 0.02, 'no slipping'); }
});

test('soft ground stops a rolling ball: a = roll times g, over 7/5', () => { const M = m(0.9, 0, 0.03), E = empty({ ground: flat(0, M) }), b = E.add({ shape: 'ball', r: 0.4, mat: M, y: 0.4, vx: 5 }); b.w.z = -5 / 0.4; run(E, 1); near(5 - b.v.x, 0.06 * GRAV * 5 / 7, 0.05, 'slowing'); run(E, 6); assert.ok(b.asleep, 'comes to rest'); });

test('a pendulum: T = 2 pi sqrt(L/g), whatever hangs on it, and it neither gains nor loses height', () => {
  for (const [L, mass] of [[2, 1], [2, 40], [5, 3]]) { const E = empty(), a0 = 0.1, b = E.add({ shape: 'ball', r: 0.05, mass, x: L * Math.sin(a0), y: -L * Math.cos(a0) }); E.join({ type: 'rod', a: b, lb: { x: 0, y: 0, z: 0 }, long: L }); const e0 = E.energy(b) + mass * GRAV * L; let cross = [], was = b.p.x; run(E, 14, t => { if (was < 0 && b.p.x >= 0) cross.push(t); was = b.p.x; }); const T = (cross.at(-1) - cross[0]) / (cross.length - 1); near(T, 2 * Math.PI * Math.sqrt(L / GRAV) * (1 + a0 * a0 / 16), 0.004, `time of a swing at ${L}`); near(E.energy(b) + mass * GRAV * L, e0, 0.04, 'energy'); }
  let a = 0.1, v = 0, t = 0, last = 0, n = 0; const L = 2.65; while (n < 5) { v += swingPull(a, L) / 480; const w = a; a += v / 480; t += 1 / 480; if (w < 0 && a >= 0) { n++; if (n === 1) last = t; } } near((t - last) / 4, 2 * Math.PI * Math.sqrt(L / GRAV), 0.003, 'the playground swing');
});

test('a swinging board on a hinge: T = 2 pi sqrt(I / (m g d))', () => { const E = empty(), hy = 1, hx = 0.1, b = E.add({ shape: 'box', hx, hy, hz: 0.3, mass: 2, y: 0 }); const a0 = 0.12; E.turn(b, { x: 0, y: 0, z: Math.sin(a0 / 2), w: Math.cos(a0 / 2) }); b.p.x = Math.sin(a0) * hy; b.p.y = -Math.cos(a0) * hy; E.join({ type: 'hinge', a: b, la: { x: 0, y: hy, z: 0 }, lb: { x: 0, y: 0, z: 0 }, axis: { x: 0, y: 0, z: 1 } }); const I = 2 / 3 * (hx * hx + hy * hy) + 2 * hy * hy, cross = []; let was = b.p.x; run(E, 10, t => { if (was < 0 && b.p.x >= 0) cross.push(t); was = b.p.x; }); near((cross.at(-1) - cross[0]) / (cross.length - 1), 2 * Math.PI * Math.sqrt(I / (2 * GRAV * hy)), 0.01, 'period'); assert.ok(Math.abs(b.p.z) < 1e-3, 'stays in its plane'); });

test('Archimedes: a ball and a box float as deep as their weight says', () => {
  for (const s of [0.25, 0.5, 0.8]) { const mat = { density: 1000 * s, mu: 0.5, e: 0.2, roll: 0 }, E = new Engine({ water: () => 0 }), b = E.add({ shape: 'box', hx: 0.6, hy: 0.4, hz: 0.5, mat, y: 0.3 }), c = E.add({ shape: 'ball', r: 0.5, mat, x: 5, y: 0.4 }); run(E, 30); near((0.4 - b.p.y) / 0.8, s, 0.03, `box of ${s}`); near(sunkBall(0.5, -c.p.y), s, 0.03, `ball of ${s}`); assert.ok(Math.abs(b.R[4]) > 0.99 || s > 0.4, 'a flat box lies flat'); }
  { const E = new Engine({ water: () => 0 }), b = E.add({ shape: 'ball', r: 0.3, mat: 'stone', y: 0 }); run(E, 4); assert.ok(b.p.y < -4, 'a stone sinks'); } near(sunkPet(0.38, 1.45, -10, 0), 1, 1e-9, 'under water'); near(sunkPet(0.38, 1.45, -0.725, 0), 0.5, 1e-9, 'half under'); assert.equal(sunkPet(0.38, 1.45, 0.1, 0), 0);
});

test('waves: a long one runs faster than a short one, w2 = g k, and what floats rides on them', () => {
  for (const w of SWELL) near(w.w ** 2, GRAV * 2 * Math.PI / w.l, 1e-9, 'deep water'); const E = new Engine({ water: (x, z, t) => wave(x, z, t) }), b = E.add({ shape: 'box', hx: 0.5, hy: 0.2, hz: 0.5, mat: 'wood', y: 0, keep: true }); run(E, 5); let most = 0; run(E, 10, () => { most = Math.max(most, Math.abs(b.p.y - (0.2 - 0.4 * 0.42) - wave(b.p.x, b.p.z, E.t))); }); assert.ok(most < 0.05, `off the water by ${most}`); const n = waveUp(3, 4, 5, 9, {}); near(Math.hypot(n.x, n.y, n.z), 1, 1e-9, 'up');
  // the shader says the same as the game
  const js = new Function('smoothstep', 'sin', WAVES.replace(/float waveAt\( vec2 p, float t \)/, 'function waveAt( p, t )').replace(/float waveShoal\( float depth \)/, 'function waveShoal( depth )') + 'return { waveAt, waveShoal };')((a, b, v) => { const u = Math.max(0, Math.min(1, (v - a) / (b - a))); return u * u * (3 - 2 * u); }, Math.sin); for (const [x, z, t, d] of [[0, 0, 0, 1], [40, -90, 33, 0.2], [-120, 77, 600, 5]]) { assert.ok(Math.abs(js.waveAt({ x, y: z }, t) - waveAt(x, z, t)) < 1e-3); near(js.waveShoal(d), shoal(d), 1e-9, 'shallows'); }
});

test('a thrown box turns over and over without losing its swing', () => { const E = empty({ g: 0 }), b = E.add({ shape: 'box', hx: 0.2, hy: 0.6, hz: 1.1, mass: 3 }); b.w.x = 0.02; b.w.y = 7; b.w.z = 0.03; const L = E.spinOf(b), e = E.energy(b); let flip = 9; run(E, 20, () => { const w = b.R[1] * b.w.x + b.R[4] * b.w.y + b.R[7] * b.w.z; flip = Math.min(flip, w); }); const M = E.spinOf(b); for (const k of 'xyz') assert.ok(Math.abs(L[k] - M[k]) < 1e-6 * 20, k); near(E.energy(b), e, 0.02, 'energy'); assert.ok(flip < -5, 'turned about its middle axis it flips over, as a real one does (Dzhanibekov)'); });

test('a tower of six boxes stands still, goes to sleep, and falls when it is hit', () => {
  const E = new Engine({ ground: flat(0, MAT.floor) }), all = Array.from({ length: 6 }, (_, i) => E.add({ shape: 'box', hx: 0.45, hy: 0.45, hz: 0.45, mat: 'wood', x: (i % 2) * 0.05, y: 0.45 + i * 0.905 })); run(E, 5); all.forEach((b, i) => { near(b.p.y, 0.45 + i * 0.9, 0.01, `box ${i}`); assert.ok(b.asleep, 'asleep'); }); const c = E.add({ shape: 'ball', r: 0.42, mass: 40, mat: 'rubber', x: -4, y: 2.2, vx: 14 }); run(E, 3); assert.ok(all[5].p.y < 4, `the top one came down: ${all[5].p.y}`); all.forEach(b => assert.ok(b.p.y > 0.3, 'none went through the floor'));
});

test('the posts, walls and roofs of the world stop what flies at them, however fast', () => {
  const S = new Solids(); S.box(5, 0, 0.1, 3, -1, 4, 0.4); S.cyl(-5, 0, 0.3, -1, 5); S.box(0, 12, 2, 2, -1, 1); for (const vx of [6, 20, 45]) for (const shape of ['ball', 'box', 'capsule']) { const E = new Engine({ ground: flat(0, MAT.grass), solids: S }), b = E.add({ shape, r: 0.3, half: 0.3, hx: 0.3, hy: 0.3, hz: 0.3, mat: 'wood', y: 1, vx }), c = E.add({ shape, r: 0.3, half: 0.3, hx: 0.3, hy: 0.3, hz: 0.3, mat: 'wood', y: 1, z: 0.02, vx: -vx }); c.pass = b; run(E, 1.5); assert.ok(b.p.x < 5.6, `${shape} at ${vx} went through the wall: ${b.p.x}`); assert.ok(c.p.x > -5 || Math.abs(c.p.z) > 0.2, `${shape} at ${vx} went through the post`); }
  const E = new Engine({ ground: flat(), solids: S }); for (const [x, o] of [[-1, { shape: 'ball', r: 0.4 }], [0.2, { shape: 'box', hx: 0.4, hy: 0.3, hz: 0.4 }], [1.2, { shape: 'capsule', r: 0.2, half: 0.4 }]]) { const b = E.add({ ...o, mat: 'wood', x, z: 12, y: 3 }); run(E, 4); assert.ok(b.p.y > 1.15 && b.p.y < 1.75, `${o.shape} lies on the roof: ${b.p.y}`); }
});

test('a cog that turns carries what stands on it round with it', () => { const S = new Solids(), o = S.cyl(0, 0, 3, -1, 0.5, { surface: 'wood' }); o.spin = 0.5; const E = new Engine({ ground: flat(-5), solids: S }), b = E.add({ shape: 'box', hx: 0.3, hy: 0.3, hz: 0.3, mat: 'wood', x: 1.5, y: 0.8 }); run(E, 6); near(Math.hypot(b.p.x, b.p.z), 1.5, 0.05, 'stays on'); const a = Math.atan2(b.p.x, b.p.z) - Math.PI / 2; near((a + 20 * Math.PI) % (2 * Math.PI), 0.5 * 6, 0.05, 'goes round'); });

test('the same thing happens at any frame rate, even an uneven one', () => {
  const S = new Solids(); S.cyl(3, 0.2, 0.5, -1, 2); const play = frames => { const E = new Engine({ ground: hill(0.05, MAT.grass), solids: S }), all = [E.add({ shape: 'ball', r: 0.42, mat: 'ball', y: 2, vx: 7 })]; for (let i = 0; i < 4; i++) all.push(E.add({ shape: 'box', hx: 0.3, hy: 0.3, hz: 0.3, mat: 'wood', x: 5, y: 0.1 + i * 0.62 })); let t = 0; while (E.t < 4 - 1e-9) { E.update(Math.min(frames(), 4 - E.t + 1e-9)); } return all.map(b => [b.p.x, b.p.y, b.p.z, b.q.w].map(v => v.toFixed(9)).join()).join('|'); };
  const a = play(() => 1 / 60); for (const [n, f] of [['30', () => 1 / 30], ['24', () => 1 / 24], ['120', () => 1 / 120], ['144', () => 1 / 144], ['uneven', () => 0.004 + Math.random() * 0.04]]) assert.equal(play(f), a, `at ${n} pictures a second`);
});

test('wings: in still air a glide settles at its own speed and sink, and rising air carries it up', () => {
  const W = wingFor(9.4, 1.7), v = { x: 9.4, y: 0, z: 0 }, a = {}; near(W.lift / W.drag, 9.4 / 1.7, 1e-9, 'glide ratio'); wing({ x: 9.4, y: -1.7, z: 0 }, { x: 0, y: 0, z: 0 }, W.lift, W.drag, a); near(a.y, GRAV, 1e-9, 'carries its weight'); assert.ok(Math.abs(a.x) < 1e-9, 'no pull along'); wing({ x: 9.4, y: 4.8, z: 0 }, { x: 0, y: 6.5, z: 0 }, W.lift, W.drag, a); near(a.y, GRAV, 1e-9, 'in a wind of 6.5 upwards it rises at 4.8');
});

test('small laws: hops, slides and wound springs', () => { near(hopAt(hopTime(0.5) / 2, 0.5), 0.5, 1e-9, 'top of a hop'); near(hopTime(1), Math.sqrt(8 / GRAV), 1e-9, 'time of a hop'); let v = 0; for (let i = 0; i < 240; i++) v = slideStep(v, 0.5, 0.1, 0, 1 / 120); near(v, 2 * GRAV * (Math.sin(0.5) - 0.1 * Math.cos(0.5)), 1e-6, 'slide'); assert.equal(springUp(14, 5), 14); assert.ok(springUp(14, 20) > 14 && springUp(14, 20) < 20); near(MAT.wood.density * UNIT3, WATER * 0.42, 1e-9, 'wood floats'); });
