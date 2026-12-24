// Where the loose things of each place lie (play/loose.js says what they are). Every thing looks for a level, empty spot close to where it is
// asked for, so nothing lies in a wall, in the way of a race, on a sign or on top of something else, whatever the season puts on the island.
import { THREE } from '../gfx/core.js';
import { PLACES } from './layout.js';
import { SPOTS, LAMPS, RAILS, PEARLS, BOXES, at } from '../drift/layout.js';
import { Solids } from './collide.js';
import { DASH } from '../play/routes.js';

const MID = { x: 0, z: 0 }, _s = { nx: 0, nz: 0 }, _n = new THREE.Vector3(), near = (list, x, z, r) => { for (const p of list) { const dx = p[0] - x, dz = p[1] - z; if (dx * dx + dz * dz < r * r) return true; } return false; };
const seg = (a, b, x, z) => { const dx = b[0] - a[0], dz = b[1] - a[1], k = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz))); return Math.hypot(x - a[0] - dx * k, z - a[1] - dz * k); };
// is a round patch free and level enough? up: how upright its ground has to be
function free(L, x, z, r, up) {
  const G = L.E.ground, h = G.height(x, z, 1e3); if (h < 0.35) return false; for (let i = -1; i < 8; i++) { const a = i * 0.785, X = i < 0 ? x : x + Math.cos(a) * r, Z = i < 0 ? z : z + Math.sin(a) * r; if (G.normal(X, Z, _n, 1e3).y < up || Math.abs(G.height(X, Z, 1e3) - h) > 0.05 + r * 0.09) return false; for (const o of L.W.solids.near(X, Z)) if (o.y1 > h + 0.05 && o.y0 < h + 1.5 && Solids.side(o, x, z, _s) < r + 0.3) return false; }
  for (const s of L.W.spots) if (Math.hypot(s.x - x, s.z - z) < Math.min(2.6, s.r) + r) return false; for (const t of L.list) if (Math.hypot(t.home.x - x, t.home.z - z) < r + t.b.R0 + 0.12) return false; return !L.keep || !L.keep(x, z, r);
}
const along = (list, x, z, r) => { for (let i = 1; i < list.length; i++) if (seg(list[i - 1], list[i], x, z) < r) return true; return false; };
export function find(L, x, z, r, up = 0.985, far = 9, ok = null) { for (let d = 0; d <= far; d += 0.6) { const n = d ? Math.ceil(d * 5) : 1; for (let i = 0; i < n; i++) { const a = i / n * 6.283 + d, X = x + Math.cos(a) * d, Z = z + Math.sin(a) * d; if ((!ok || ok(X, Z)) && free(L, X, Z, r, up)) return [X, Z]; } } return null; }
const ROUND = { bowl: 0.999, pumpkin: 0.9985, beach: 0.9985, apple: 0.9985, coconut: 0.995, stone: 0.9992, log: 0.9985, snowball: 0.985, ice: 0.9985 }; // what rolls or slides needs it more level
const lay = (L, kind, x, z, o, r = 0.55) => { const cold = kind === 'snowball' || kind === 'ice', p = find(L, x, z, r, ROUND[kind], cold ? 14 : 9, cold ? (X, Z) => L.W.T.maskAt(X, Z, 2) > 0.8 : null); return p && L.add(kind, p[0], p[1], o); };

export function island(L) {
  const T = L.W.T, C = T.curves, G = PLACES.goal; L.keep = (x, z, r) => along(DASH, x, z, r + 2.4) || near(C.sled, x, z, r + 4) || near(C.trail, x, z, r + 1.5) || seg(G, [G[0] + 14, G[1]], x, z) < r + 3.6; // clear of the races and the football
  const y = (x, z) => T.height(x, z), [px, pz] = PLACES.playground, all = (kind, l, o) => l.map(([x, z]) => lay(L, kind, x, z, o));
  // the games with many pieces choose their ground first
  { const p = find(L, -4.4, 31, 1.5, 0.996, 14); if (p) { const pins = []; for (let r = 0; r < 4; r++) for (let i = 0; i <= r; i++) pins.push(L.add('pin', p[0] + (i - r / 2) * 0.54, p[1] - 0.8 + r * 0.47, { stand: true })); L.pins = pins; [-0.6, 0.6].forEach(q => { const t = lay(L, 'bowl', p[0] + q, p[1] - 7); if (t) t.to = { x: p[0], z: p[1], k: 1.5 }; }); } /* a kick that goes roughly the right way is helped towards the middle one */ }
  { const D = 15, STEP = 0.86, bend = i => Math.sin(i * 0.42) * 1.1; let at = null; for (let k = 0; k < 400 && !at; k++) { const d = Math.sqrt(k) * 0.9, x = 58 + Math.cos(k * 2.4) * d, z = 12 + Math.sin(k * 2.4) * d, a = (k % 7) * 0.45, c = Math.cos(a), s = Math.sin(a), l = []; for (let i = 0; i < D; i++) { const u = (i - D / 2) * STEP, w = bend(i); l.push([x + u * c + w * s, z - u * s + w * c]); } if (l.every(p => free(L, p[0], p[1], 0.5, 0.9965))) at = l; } if (at) L.line = at.map((p, i) => { const q = at[Math.min(D - 1, i + 1)], o = at[Math.max(0, i - 1)]; return L.add('domino', p[0], p[1], { yaw: -Math.atan2(q[1] - o[1], q[0] - o[0]), stand: true }); }); }
  // the green: crates to pile up, pumpkins by the garden, a ball to run after
  heap(L, 'crate', 9.6, 3.4, 3, 0.25); lay(L, 'crate', -8.5, 18.6, { yaw: 0.5 }, 0.75); lay(L, 'crate', -7.3, 17.9, { yaw: 1.2 }, 0.75); all('pumpkin', [[-19.6, 11], [-19.9, 12.3], [-20.4, 15.8], [-9.2, 14.6]]); lay(L, 'beach', 5.2, 9.4); all('apple', [[-22.2, -2.6], [-20.4, -2.2], [-22.6, -5]]);
  // the playground: a seesaw
  { const p = find(L, px - 0.6, pz + 0.9, 2.3, 0.985, 12); if (p) { const [x, z] = p, a = 0.35, g = y(x, z), t = L.add('plank', x, z, { y: g + 0.66, yaw: a, stays: true }); L.E.join({ type: 'hinge', a: t.b, la: { x: 0, y: -0.1, z: 0 }, lb: { x, y: g + 0.56, z }, axis: { x: Math.sin(a), y: 0, z: Math.cos(a) }, rub: 1.5 }); L.seesaw = { x, z, y: g, yaw: a, t }; } }
  // the woods, and a tyre on a rope under the treehouse
  [[-38, 9.5, 0.9], [-39.4, 11.6, 0.5], [-71, 3.2, 1.9]].forEach(([x, z, a]) => lay(L, 'log', x, z, { yaw: a }, 1.15)); all('pumpkin', [[-52.5, 3.6], [-53.6, 4.5], [-66, 21.5], [-67, 20.4], [-44, 9]]); heap(L, 'crate', -57.5, -8, 2, 0.8);
  { const x = -74.4, z = -14; L.hang('tyre', x, y(x, z) + 4.4, z, 2.6); }
  // the water: rafts, ducks, barrels, and buoys on ropes from the sea bed
  L.add('raft', -60, 34, { y: 0.1, yaw: 0.6 }); [[-57.5, 36.4], [-62, 36.6], [-61.6, 31.4]].forEach(([x, z], i) => L.add('duck', x, z, { y: 0.15, yaw: i * 2 })); L.add('raft', 31.6, 14, { y: 0.1, yaw: 0.2 }); L.add('barrel', 31, 27, { y: 0.1 }); L.add('barrel', -20, 93, { y: 0.1, yaw: 1 }); L.add('barrel', 11, 97, { y: 0.1 }); L.add('raft', -4, 98.5, { y: 0.1, yaw: 0.4 });
  [[-19, 98], [1, 101], [19, 98]].forEach(([x, z]) => { const g = y(x, z), t = L.add('buoy', x, z, { y: 0.1, stays: true, tied: true }); L.E.join({ type: 'rope', a: t.b, la: { x: 0, y: -0.45, z: 0 }, lb: { x, y: g, z }, long: Math.max(0.6, -g + 0.5) }); });
  { const t = L.add('boat', -13.2, 90, { y: 0.15, yaw: 0.35 }), y0 = 1.1; L.E.join({ type: 'rope', a: t.b, la: { x: 0.3, y: 0.3, z: 1.2 }, lb: { x: -11.4, y: y0, z: 90.6 }, long: 1.9 }); } // the little boat is tied to the pier and rides on the waves
  // the beach
  all('beach', [[4, 76.4], [-1.5, 65], [30, 66.5]]); all('coconut', [[-24, 74], [-25, 75], [9.5, 75], [31, 76], [-16, 59]]); heap(L, 'crate', -14.6, 77, 2, 0.1); L.add('duck', 2.5, 88, { y: 0.15 });
  // the canyon: bales of hay and round stones
  heap(L, 'hay', 47.5, -4.5, 3, 0.5, 1.5); lay(L, 'hay', 62.5, 1.2, { yaw: 1 }, 0.9); all('stone', [[56, -3], [57.2, -4.1], [79, 6.5], [70, 18.6]]);
  // the peak: snowballs that grow as they roll, and blocks of ice that hardly stop
  all('snowball', [[-19, -44], [-20.4, -45], [-32.5, -70], [-26, -88], [3.4, -73.5], [-3.2, -72.6], [4.4, -78.5]]); all('ice', [[-3.8, -79.4], [2.2, -70.6]], { yaw: 0.4 });
  L.draw(MID); // their first picture is made with the rest of the place, not in the middle of a run
}
// the Drift: what the friends there have standing about, and balloons that pull at their strings
export function drift(L) {
  L.keep = (x, z, r) => along([SPOTS.bigLamp, ...LAMPS], x, z, r + 1.3) || RAILS.some(q => [q.pts[0], q.pts[q.pts.length - 1]].some(p => Math.hypot(p[0] - x, p[2] - z) < r + 3)) || PEARLS.some(p => Math.hypot(p.x - x, p.z - z) < r + 1.5) || BOXES.some(p => Math.hypot(p.x - x, p.z - z) < r + 1.8) || Math.hypot(SPOTS.mirrors[0] - x, SPOTS.mirrors[1] - z) < r + 13 || Math.hypot(SPOTS.pen[0] - x, SPOTS.pen[1] - z) < r + 20 || Math.hypot(SPOTS.start[0] - x, SPOTS.start[1] - z) < r + 2.5 || Math.hypot(SPOTS.tower[0] - x, SPOTS.tower[1] - z) < r + 9.5;
  const put = (kind, isle, l, o, r) => l.map(([dx, dz]) => lay(L, kind, ...at(isle, dx, dz), o, r));
  const string = (isle, l) => l.forEach(([dx, dz], i) => { const [x, z] = at(isle, dx, dz); L.hang('balloon', x, L.E.ground.height(x, z, 1e3), z, 1.7 + (i % 3) * 0.5, { up: true, yaw: i }); });
  put('barrel', 'harbor', [[10, 14], [11.4, 14.6], [-11, 11]], { lie: false }); heap(L, 'crate', ...at('harbor', 12, -1), 2, 0.4); put('crate', 'harbor', [[-5, 12]], { yaw: 0.5 }, 0.75); string('harbor', [[2.6, 14.2], [3.2, 14.6], [-2.8, 14.4]]);
  put('melon', 'meadow', [[-16, -12], [-14.4, -13.4], [16, -4], [4, 17]]); heap(L, 'hay', ...at('meadow', -5, 16), 2, 0.6, 1.5); put('log', 'meadow', [[17, 4]], { yaw: 0.7 }, 1.15);
  put('melon', 'garden', [[-13, 12], [14, 11], [13, -13]]); put('barrel', 'garden', [[4.4, 18]], { lie: false }); put('stone', 'tower', [[14, 6], [-13, 6]]); put('crate', 'tower', [[12, 12]], { yaw: 0.3 }, 0.75);
  put('beach', 'cove', [[-6, 9], [9, 8]]); put('coconut', 'cove', [[-12, 6], [-11, 7], [12, 4]]); heap(L, 'crate', ...at('cove', 11, -6), 2, 0.2); string('cove', [[-3.6, 1.6], [3.6, 1.6], [-4.2, 1.2], [4.2, 1.2]]); put('melon', 'cradle', [[6, -2], [-5, -3]]);
  L.draw(MID);
}
// the clubhouse: building blocks, cushions, a ball and the bath duck, wherever the furniture leaves room. Called again when it has been moved
export function toyroom(L) {
  L.back(); for (const t of L.list.slice()) L.remove(t); const door = [0, 4.35], used = [], fits = (x, z, r) => Math.hypot(x - door[0], z - door[1]) > r + 1.5 && Math.hypot(x, z - 3.2) > r + 1 && Math.hypot(x + 4.55, z + 3.2) > r + 1 && Math.abs(x) < 5 - r && z < 3.6 - r && z > -4 + r && L.W.solids.all.every(o => Solids.side(o, x, z, _s) > r + 0.1) && used.every(u => Math.hypot(u[0] - x, u[1] - z) > r + u[2] + 0.1);
  const spot = (x, z, r) => { for (let d = 0; d < 9; d += 0.35) for (let i = 0, n = d ? Math.ceil(d * 6) : 1; i < n; i++) { const a = i / n * 6.283, X = x + Math.cos(a) * d, Z = z + Math.sin(a) * d; if (fits(X, Z, r)) { used.push([X, Z, r]); return [X, Z]; } } return null; }, put = (kind, x, z, r, o) => { const p = spot(x, z, r); if (p) L.add(kind, p[0], p[1], o); };
  { const p = spot(-3.2, 1.9, 0.95); if (p) for (let r = 0; r < 3; r++) for (let i = 0; i < 3 - r; i++) L.add('block', p[0] + (i - (2 - r) / 2) * 0.58, p[1], { y: 0.275 + r * 0.541 }); }
  put('beach', 3.2, 2, 0.6); [[-2, -1.6], [1.8, -1], [3.4, 0.4]].forEach(([x, z], i) => put('cushion', x, z, 0.52, { yaw: i })); put('duck', 3.1, -2.2, 0.45, { yaw: -0.6 });
  L.draw(MID);
}
// a pile that gets one shorter with every layer
export function heap(L, kind, x, z, n, yaw = 0, wide = 0.96) {
  const p = find(L, x, z, n * wide / 2 + 0.25, 0.992, 12); if (!p) return []; const c = Math.cos(yaw), s = Math.sin(yaw), h = { crate: 0.9, hay: 0.84, block: 0.54 }[kind], out = []; let top = -1e9; for (let i = 0; i < n; i++) { const o = (i - (n - 1) / 2) * wide; top = Math.max(top, L.E.ground.height(p[0] + c * o, p[1] - s * o, 1e3)); }
  for (let r = 0; r < n; r++) for (let i = 0; i < n - r; i++) { const o = (i - (n - r - 1) / 2) * wide; out.push(L.add(kind, p[0] + c * o, p[1] - s * o, { y: top + h / 2 + r * h + 0.005, yaw })); } return out;
}
