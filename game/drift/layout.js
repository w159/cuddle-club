// The Drift: where everything is. Only numbers and sums live here, so the checks in tests/drift.mjs can walk it without a picture.
// The world is a ring of floating isles over a sea of clouds. The top of the clouds is height 0.
const S = Math.sin, C = Math.cos, TAU = Math.PI * 2;
export const clampN = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (a, b, v) => { const t = clampN((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// R: how far the ground reaches. top: how high it floats. big: the five isles with a friend, a game and a part of the song.
export const ISLES = [
  { id: 'harbor', name: 'Lantern Harbor', x: 0, z: 64, R: 22, top: 5, big: 1, seed: 1.3 },
  { id: 'meadow', name: 'Fluffle Meadow', x: -62, z: 32, R: 25, top: 9, big: 1, seed: 2.1 },
  { id: 'garden', name: 'Moonbeam Garden', x: 62, z: 28, R: 23, top: 8, big: 1, seed: 4.4 },
  { id: 'tower', name: 'Tick-Tock Tower', x: -54, z: -46, R: 20, top: 11, big: 1, seed: 5.2 },
  { id: 'cove', name: 'Echo Cove', x: 54, z: -48, R: 22, top: 6, big: 1, seed: 0.4 },
  { id: 'cradle', name: "Oona's Cradle", x: 0, z: 14, R: 11, top: 5, big: 1, seed: 3.3 },
  // little ones to hop to and glide to
  { id: 'i1', x: -31, z: 58, R: 5.5, top: 8, seed: 1.1 }, { id: 'i2', x: 33, z: 54, R: 5, top: 9, seed: 2.9 }, { id: 'i3', x: -84, z: -7, R: 6, top: 14, seed: 0.7 },
  { id: 'i4', x: 85, z: -10, R: 6, top: 13, seed: 5.9 }, { id: 'i5', x: 0, z: -66, R: 7.5, top: 12, seed: 3.8 }, { id: 'i6', x: -28, z: -76, R: 4.5, top: 17, seed: 1.9 },
  { id: 'i7', x: 27, z: -80, R: 4.5, top: 9, seed: 4.8 }, { id: 'i8', x: 0, z: 96, R: 4, top: 9, seed: 2.4 },
];
ISLES.forEach(i => { i.deep = i.big ? i.top + 3 : i.R * 1.15 + 1; i.under = i.big ? -99 : i.top - 0.9 - i.deep * 0.6; }); // deep: how far the rock reaches down. under: below this you pass underneath
export const isle = id => ISLES.find(i => i.id === id);
export const BIG = ISLES.filter(i => i.big);
export const WHALE = { x: 0, z: -18, y: 1.2 }; // Oona sleeps on the clouds in the middle, her nose towards the Cradle
// how far the ground reaches in a direction
export const edge = (i, a) => i.R * (1 + 0.075 * S(a * 3 + i.seed) + 0.05 * S(a * 5 + i.seed * 2.3) + 0.02 * S(a * 9 + i.seed * 4));
// the shape of the ground on top, added to the isle's height. x and z are measured from the middle, k is 0 in the middle and 1 at the edge
const SHAPE = {
  harbor: (x, z, k) => 0.9 * smooth(9, 14, Math.hypot(x + 2, z + 1)) * smooth(1, 0.75, k),
  meadow: (x, z, k) => (1.5 * S(x * 0.2 + 1) * C(z * 0.17) + 0.8 * S(x * 0.11 + z * 0.21) + 1.2) * smooth(1, 0.7, k) * smooth(5.5, 10, Math.hypot(x - 7, z + 4)),
  garden: (x, z, k) => (Math.max(Math.abs(x + 1), Math.abs(z + 1)) < 11.5 ? 0 : 1.1 * smooth(11.5, 14.5, Math.max(Math.abs(x + 1), Math.abs(z + 1)))) * smooth(1, 0.8, k),
  tower: (x, z, k) => 0.8 * smooth(12, 16, Math.hypot(x, z)) * smooth(1, 0.8, k),
  cove: (x, z, k) => (2.1 * smooth(8, 16, Math.hypot(x, z + 2))) * smooth(1, 0.82, k) * (0.25 + 0.75 * smooth(-6, 6, -z)),
  cradle: (x, z, k) => 0.35 * smooth(1, 0.6, k) * S(x * 0.4) * C(z * 0.4),
};
const small = (x, z, k) => 0.5 * (1 - k * k);
export const surf = (i, x, z) => { const dx = x - i.x, dz = z - i.z, k = Math.hypot(dx, dz) / edge(i, Math.atan2(dx, dz)); return i.top + (SHAPE[i.id] || small)(dx, dz, k) - 0.5 * smooth(0.93, 1, k); };

// The ground as the moving code wants it: height, slope and what it is made of. Between the isles there is cloud at height 0.
export class Ground {
  constructor() { this.feet = () => 1e9; }
  on(x, z, grow = 0) { const y = this.feet(); for (const i of ISLES) { if (y < i.under - 1.2) continue; const dx = x - i.x, dz = z - i.z, d = Math.hypot(dx, dz); if (d < i.R * 1.16 + grow && d < edge(i, Math.atan2(dx, dz)) + grow) return i; } return null; }
  height(x, z) { const i = this.on(x, z); return i ? surf(i, x, z) : 0; }
  normal(x, z, out) {
    const i = this.on(x, z); if (!i) { out.x = 0; out.y = 1; out.z = 0; return out; } const h = surf(i, x, z);
    if (this.feet() < h - 1) { const l = Math.hypot(x - i.x, z - i.z) || 1; out.x = (x - i.x) / l; out.y = 0.05; out.z = (z - i.z) / l; return out; } // beside an isle its side is a wall
    const e = 0.35, a = (surf(i, x - e, z) - surf(i, x + e, z)) / (2 * e), b = (surf(i, x, z - e) - surf(i, x, z + e)) / (2 * e), l = Math.hypot(a, 1, b); out.x = a / l; out.y = 1 / l; out.z = b / l; return out;
  }
  slope(x, z) { return this.normal(x, z, _n).y; }
  maskAt(x, z, k) { const i = this.on(x, z); return i ? (k === 1 && i.id === 'cove') || (k === 3 && i.id === 'tower') ? 1 : 0 : k === 2 ? 1 : 0; }
}
const _n = { x: 0, y: 1, z: 0 };

// a spot on an isle: metres from its middle
export const at = (id, dx, dz) => [isle(id).x + dx, isle(id).z + dz];
export const SPOTS = {
  dock: at('harbor', 0, 17.5), start: at('harbor', 0, 11), bigLamp: at('harbor', -2, -1), post: at('harbor', 13, 4), scope: at('harbor', -13.5, 7),
  pen: at('meadow', 7, -4), flock: at('meadow', -8, 4), mirrors: at('garden', -1, -1), tower: at('tower', 0, 0), stage: at('cove', 0, -4), stone: at('cradle', 0, -7),
};
// friends: where they stand and what they are
export const FOLK = {
  lumi: { name: 'Lumi', kind: 'moth', icon: 'moth', at: at('harbor', 3.4, 3.2), game: 'lamps', song: 0 },
  moss: { name: 'Old Moss', kind: 'tortoise', icon: 'tortoise', at: at('meadow', 1, 7.5), game: 'flock', song: 1 },
  opal: { name: 'Opal', kind: 'frog', icon: 'frog', at: at('garden', 12.6, 3), game: 'mirrors', song: 2 },
  tinka: { name: 'Tinka', kind: 'hedgehog', icon: 'hedgehog', at: at('tower', 9.5, 9), game: 'gears', song: 3 },
  olli: { name: 'Olli', kind: 'octopus', icon: 'octopus', at: at('cove', 6.2, 1.6), game: 'tune', song: 4 },
  zip: { name: 'Zip', kind: 'snail', icon: 'snail', at: at('harbor', 11, 1.2), game: 'post' },
};
export const SONG_ISLE = ['harbor', 'meadow', 'garden', 'tower', 'cove'];

// ---------- light trails: ribbons of moonlight you ride from isle to isle ----------
const lift = (a, b, h, side = 0) => { const [x0, z0] = a, [x1, z1] = b, g = new Ground(), y0 = g.height(x0, z0) + 1.2, y1 = g.height(x1, z1) + 1.2, dx = x1 - x0, dz = z1 - z0, l = Math.hypot(dx, dz); return [0, 0.1, 0.3, 0.5, 0.7, 0.9, 1].map(t => { const k = S(t * Math.PI), y = y0 + (y1 - y0) * t + h * k + (t > 0 && t < 1 ? 1.4 : 0); return [x0 + dx * t - dz / l * side * k, y, z0 + dz * t + dx / l * side * k]; }); };
export const RAILS = [
  { id: 'r0', from: 'harbor', to: 'cradle', pts: lift(at('harbor', 5, -14.5), at('cradle', 4.5, 5), 4, 6) },
  { id: 'r1', from: 'harbor', to: 'meadow', pts: lift(at('harbor', -16, -7), at('meadow', 15, 9), 6, 9) },
  { id: 'r2', from: 'harbor', to: 'garden', pts: lift(at('harbor', 16, -6), at('garden', -14.6, 9.5), 6, -9) },
  { id: 'r3', from: 'meadow', to: 'tower', pts: lift(at('meadow', -8, -18), at('tower', -6, 14.5), 7, -10) },
  { id: 'r4', from: 'garden', to: 'cove', pts: lift(at('garden', 8, -17), at('cove', 8, 15.5), 7, 10) },
  { id: 'r5', from: 'tower', to: 'cove', pts: lift(at('tower', 13, -9), at('cove', -14, -10), 10, 16) },
];
// columns of wind that lift a glider: x, z, radius, top
export const DRAFTS = [[-22, 84, 3, 15], [24, 82, 3, 15], [-34, 22, 3, 17], [36, 14, 3, 16], [-78, 8, 3, 21], [83, 9, 3, 20], [-30, -40, 3, 20], [28, -44, 3, 17], [-13, -70, 3, 24], [14, -72, 3, 20], [-72, -30, 3, 22], [78, -34, 3, 20]];
// little clouds that bounce you up: x, z, height of the cloud, size
export const PUFFS = [[-19, 45, 6, 1.9], [-14, 34, 7, 1.7], [20, 44, 6.5, 1.9], [-23.5, 52, 7, 1.6], [26, 60, 7, 1.6], [-72, 6, 11, 1.8], [-77, 0, 12.5, 1.6], [77, 5, 10, 1.8], [81, -2, 11.5, 1.6], [-18, -72, 14.5, 1.7], [16, -74, 10.5, 1.7], [9, 88, 7, 1.7], [-8, -56, 10, 1.9], [-35, -58, 12.5, 1.8]];

// ---------- the climb up Tick-Tock Tower ----------
// Every step is an easy jump: at most RISE higher and GAP away. tests/drift.mjs climbs it with the real moving code, whatever its speeds are.
export const RISE = 1.25, GAP = 2.3;
export const GEARS = (() => {
  const T = isle('tower'), y0 = surf(T, T.x, T.z), out = []; let a = 0.55, y = y0;
  // kind: gear (turns and carries you), lift (goes up and down), stone (still). flag: where the bubble brings you back to
  const steps = ['stone', 'stone', 'gear', 'stone', 'gear', 'flag', 'gear', 'lift', 'stone', 'gear', 'gear', 'flag', 'lift', 'gear', 'stone', 'gear', 'lift', 'flag', 'gear', 'gear', 'stone'];
  steps.forEach((k, n) => { const r = 6.3, rad = k === 'gear' ? 1.75 : k === 'flag' ? 1.7 : 1.35, turn = (rad + (out.length ? out[out.length - 1].r : 1.4) + 1.35) / r; a += turn; y += n ? 1.12 : 0.9; const to = k === 'lift' ? 2.4 : 0; out.push({ kind: k === 'flag' ? 'stone' : k, flag: k === 'flag', x: T.x + S(a) * r, z: T.z + C(a) * r, y, r: rad, spin: k === 'gear' ? (n % 2 ? 0.5 : -0.5) : 0, up: to }); y += to; });
  return out;
})();
export const BELL = { x: isle('tower').x, z: isle('tower').z, y: GEARS[GEARS.length - 1].y + 0.9, r: 3.2 };

// ---------- moon pearls ----------
const over = (id, dx, dz, h = 1) => { const p = at(id, dx, dz); return [p[0], new Ground().height(...p) + h, p[1]]; };
const along = (r, t) => { const p = RAILS[r].pts, k = t * (p.length - 1), i = Math.min(p.length - 2, Math.floor(k)), u = k - i; return p[i].map((v, n) => v + (p[i + 1][n] - v) * u); };
export const PEARLS = [
  ['p1', over('harbor', -9, 12), 'Behind the barrels by the dock'], ['p2', over('harbor', -13.5, -9.5, 1), 'Under a lantern tree'], ['p3', over('i8', 0, 0), 'On the rock past the dock'], ['p4', over('i1', 0, 0), 'Hop up the little clouds'],
  ['p5', over('i2', 0, 0), 'On the isle by the post office'], ['p6', over('meadow', -20, -4), 'Where the fluffles nap'], ['p7', over('meadow', 14, -15), 'Over the hill'], ['p8', over('i3', 0, 0), 'High above the meadow'],
  ['p9', over('garden', 16, -9), 'Behind the hedge'], ['p10', over('garden', -8, 17), 'By the moon pond'], ['p11', over('i4', 0, 0), 'High above the garden'], ['p12', over('tower', -14, -8), 'Behind the tower'],
  ['p13', [BELL.x, BELL.y + 4.6, BELL.z], 'Over the bell'], ['p14', over('i6', 0, 0), 'Glide from the tower'], ['p15', over('cove', -15.5, 4), 'In the shell garden'], ['p16', over('cove', 3, -17), 'On top of the bandstand hill'],
  ['p17', over('i5', 0, 0), 'North of the whale'], ['p18', over('i7', 0, 0), 'Low rock past the cove'], ['p19', over('cradle', -7.5, 4), 'Next to a sleepy whale'], ['p20', [WHALE.x, 12.6, WHALE.z - 6], "On Oona's back"],
].map(([id, p, hint]) => ({ id, x: p[0], y: p[1], z: p[2], hint }));
export { along };
export const GIFTS = [{ n: 4, id: 'lantern', kind: 'glider', name: 'Lantern Glider', icon: 'lantern' }, { n: 8, id: 'aurora', kind: 'trail', name: 'Aurora Trail', icon: 'aurora' }, { n: 13, id: 'moth', kind: 'body', name: 'Moth Wings', icon: 'moth' }, { n: 20, id: 'whale', kind: 'hat', name: 'Whale Hat', icon: 'whale' }];

// ---------- the lamps of Lantern Harbor ----------
export const LAMPS = [[6, 9], [13, 10.5], [17.5, 2], [15, -7.5], [8, -13], [0, -17], [-8, -14], [-15, -9.5], [-18, 0], [-15, 9], [-7, 15], [-7.5, -5]].map(([x, z]) => at('harbor', x, z));
export const lampPath = () => { let l = 0, p = SPOTS.bigLamp; LAMPS.forEach(q => { l += Math.hypot(q[0] - p[0], q[1] - p[1]); p = q; }); return l; };
// post boxes for the snail: [isle, dx, dz, house number]
export const BOXES = [['harbor', -12, -1, 3], ['meadow', 12, 14, 5], ['garden', -12, 13, 7], ['cradle', 5, 1, 9], ['i1', 0, 0, 4], ['i2', 0, 0, 8], ['cove', -8, 13, 6], ['tower', -9, 13, 2]].map(([i, dx, dz, n]) => { const [x, z] = at(i, dx, dz); return { x, z, n, y: new Ground().height(x, z) }; });
