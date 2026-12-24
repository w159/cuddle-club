// Where the loose things of each place lie (play/loose.js says what they are). Every thing looks for a level, empty spot close to where it is
// asked for, so nothing lies in a wall, in the way of a race, on a sign or on top of something else, whatever the season puts on the island.
import { THREE } from '../gfx/core.js';
import { PLACES } from './layout.js';
import { Solids } from './collide.js';
import { DASH } from '../play/routes.js';

const _s = { nx: 0, nz: 0 }, _n = new THREE.Vector3(), near = (list, x, z, r) => { for (const p of list) { const dx = p[0] - x, dz = p[1] - z; if (dx * dx + dz * dz < r * r) return true; } return false; };
const seg = (a, b, x, z) => { const dx = b[0] - a[0], dz = b[1] - a[1], k = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz))); return Math.hypot(x - a[0] - dx * k, z - a[1] - dz * k); };
// is a round patch free and level enough? up: how upright its ground has to be
function free(L, x, z, r, up) {
  const T = L.W.T, h = T.height(x, z); if (h < 0.35) return false; for (let i = -1; i < 8; i++) { const a = i * 0.785, X = i < 0 ? x : x + Math.cos(a) * r, Z = i < 0 ? z : z + Math.sin(a) * r; if (T.normal(X, Z, _n).y < up || Math.abs(T.height(X, Z) - h) > 0.05 + r * 0.09) return false; for (const o of L.W.solids.near(X, Z)) if (o.y1 > h + 0.05 && o.y0 < h + 1.5 && Solids.side(o, x, z, _s) < r + 0.3) return false; }
  for (const s of L.W.spots) if (Math.hypot(s.x - x, s.z - z) < Math.min(2.6, s.r) + r) return false; for (const t of L.list) if (Math.hypot(t.home.x - x, t.home.z - z) < r + t.b.R0 + 0.12) return false;
  for (let i = 1; i < DASH.length; i++) if (seg(DASH[i - 1], DASH[i], x, z) < r + 2.4) return false; const c = T.curves; return !(near(c.sled, x, z, r + 4) || near(c.trail, x, z, r + 1.5) || seg(PLACES.goal, [PLACES.goal[0] + 14, PLACES.goal[1]], x, z) < r + 3.6);
}
export function find(L, x, z, r, up = 0.985, far = 9) { for (let d = 0; d <= far; d += 0.6) { const n = d ? Math.ceil(d * 5) : 1; for (let i = 0; i < n; i++) { const a = i / n * 6.283 + d, X = x + Math.cos(a) * d, Z = z + Math.sin(a) * d; if (free(L, X, Z, r, up)) return [X, Z]; } } return null; }
const ROUND = { bowl: 0.999, pumpkin: 0.9985, beach: 0.9985, apple: 0.9985, coconut: 0.995, stone: 0.9992, log: 0.9985, snowball: 0.985, ice: 0.9985 }; // what rolls or slides needs it more level
const lay = (L, kind, x, z, o, r = 0.55) => { const p = find(L, x, z, r, ROUND[kind], kind === 'snowball' || kind === 'ice' ? 14 : 9); return p && L.add(kind, p[0], p[1], o); };

export function island(L) {
  const T = L.W.T, y = (x, z) => T.height(x, z), [px, pz] = PLACES.playground, all = (kind, l, o) => l.map(([x, z]) => lay(L, kind, x, z, o));
  // the games with many pieces choose their ground first
  { const p = find(L, -4.4, 31, 1.5, 0.996, 14); if (p) { const pins = []; for (let r = 0; r < 4; r++) for (let i = 0; i <= r; i++) pins.push(L.add('pin', p[0] + (i - r / 2) * 0.62, p[1] - 0.8 + r * 0.54, { stand: true })); L.pins = pins; [-0.6, 0.6].forEach(q => lay(L, 'bowl', p[0] + q, p[1] - 7)); } }
  { const D = 15, STEP = 0.86, bend = i => Math.sin(i * 0.42) * 1.1; let at = null; for (let k = 0; k < 400 && !at; k++) { const d = Math.sqrt(k) * 0.9, x = 58 + Math.cos(k * 2.4) * d, z = 12 + Math.sin(k * 2.4) * d, a = (k % 7) * 0.45, c = Math.cos(a), s = Math.sin(a), l = []; for (let i = 0; i < D; i++) { const u = (i - D / 2) * STEP, w = bend(i); l.push([x + u * c + w * s, z - u * s + w * c]); } if (l.every(p => free(L, p[0], p[1], 0.5, 0.9965))) at = l; } if (at) L.line = at.map((p, i) => { const q = at[Math.min(D - 1, i + 1)], o = at[Math.max(0, i - 1)]; return L.add('domino', p[0], p[1], { yaw: -Math.atan2(q[1] - o[1], q[0] - o[0]), stand: true }); }); }
  // the green: crates to pile up, pumpkins by the garden, a ball to run after
  heap(L, 'crate', 9.6, 3.4, 3, 0.25); lay(L, 'crate', -8.5, 18.6, { yaw: 0.5 }, 0.75); lay(L, 'crate', -7.3, 17.9, { yaw: 1.2 }, 0.75); all('pumpkin', [[-19.6, 11], [-19.9, 12.3], [-20.4, 15.8], [-9.2, 14.6]]); lay(L, 'beach', 5.2, 9.4); all('apple', [[-22.2, -2.6], [-20.4, -2.2], [-22.6, -5]]);
  // the playground: a seesaw
  { const p = find(L, px - 0.6, pz + 0.9, 2.3, 0.985, 12); if (p) { const [x, z] = p, a = 0.35, g = y(x, z), t = L.add('plank', x, z, { y: g + 0.66, yaw: a, stays: true }); L.E.join({ type: 'hinge', a: t.b, la: { x: 0, y: -0.1, z: 0 }, lb: { x, y: g + 0.56, z }, axis: { x: Math.sin(a), y: 0, z: Math.cos(a) }, rub: 1.5 }); L.seesaw = { x, z, y: g, yaw: a, t }; } }
  // the woods, and a tyre on a rope under the treehouse
  [[-38, 9.5, 0.9], [-39.4, 11.6, 0.5], [-71, 3.2, 1.9]].forEach(([x, z, a]) => lay(L, 'log', x, z, { yaw: a }, 1.15)); all('pumpkin', [[-52.5, 3.6], [-53.6, 4.5], [-66, 21.5], [-67, 20.4], [-44, 9]]); heap(L, 'crate', -57.5, -8, 2, 0.8);
  { const x = -74.4, z = -14; L.hang('tyre', x, y(x, z) + 4.4, z, 2.6); }
  // the water: rafts, ducks, barrels, and buoys on ropes from the sea bed
  L.add('raft', -60, 34, { y: 0.1, yaw: 0.6 }); [[-57.5, 36.4], [-62, 36.6], [-61.6, 31.4]].forEach(([x, z], i) => L.add('duck', x, z, { y: 0.15, yaw: i * 2 })); L.add('raft', 31.6, 14, { y: 0.1, yaw: 0.2 }); L.add('barrel', 30.4, -14, { y: 0.1 }); L.add('barrel', -20, 93, { y: 0.1, yaw: 1 }); L.add('barrel', 11, 97, { y: 0.1 }); L.add('raft', -4, 98.5, { y: 0.1, yaw: 0.4 });
  [[-19, 98], [1, 101], [19, 98]].forEach(([x, z]) => { const g = y(x, z), t = L.add('buoy', x, z, { y: 0.1, stays: true, tied: true }); L.E.join({ type: 'rope', a: t.b, la: { x: 0, y: -0.45, z: 0 }, lb: { x, y: g, z }, long: Math.max(0.6, -g + 0.5) }); });
  // the beach
  all('beach', [[4, 76.4], [-1.5, 65], [30, 66.5]]); all('coconut', [[-24, 74], [-25, 75], [9.5, 75], [31, 76], [-16, 59]]); heap(L, 'crate', -14.6, 77, 2, 0.1); L.add('duck', 2.5, 88, { y: 0.15 });
  // the canyon: bales of hay and round stones
  heap(L, 'hay', 47.5, -4.5, 3, 0.5, 1.5); lay(L, 'hay', 62.5, 1.2, { yaw: 1 }, 0.9); all('stone', [[56, -3], [57.2, -4.1], [79, 6.5], [70, 18.6]]);
  // the peak: snowballs that grow as they roll, and blocks of ice that hardly stop
  all('snowball', [[-19, -44], [-20.4, -45], [-32.5, -70], [-26, -88], [3.4, -73.5], [-3.2, -72.6], [4.4, -78.5]]); all('ice', [[-3.8, -79.4], [2.2, -70.6]], { yaw: 0.4 });
}
// a pile that gets one shorter with every layer
export function heap(L, kind, x, z, n, yaw = 0, wide = 0.96) {
  const p = L.W.spots ? find(L, x, z, n * wide / 2 + 0.25, 0.992, 12) : [x, z]; if (!p) return []; const c = Math.cos(yaw), s = Math.sin(yaw), h = { crate: 0.9, hay: 0.84, block: 0.54 }[kind], out = []; let top = -1e9; for (let i = 0; i < n; i++) { const o = (i - (n - 1) / 2) * wide; top = Math.max(top, L.E.ground.height(p[0] + c * o, p[1] - s * o)); }
  for (let r = 0; r < n; r++) for (let i = 0; i < n - r; i++) { const o = (i - (n - r - 1) / 2) * wide; out.push(L.add(kind, p[0] + c * o, p[1] - s * o, { y: top + h / 2 + r * h + 0.005, yaw })); } return out;
}
