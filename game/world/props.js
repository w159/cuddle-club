// Dresses the island: scatters plants, puts up buildings, and collects the solid shapes.
import { THREE, mat, swayDepth, rng, G, Builder, col, smooth, lerp, mesh, U } from '../gfx/core.js';
import { MODELS, puff } from './models.js';
import { BUILD } from './buildings.js';
import { Solids } from './collide.js';
import { PLACES, MESAS, ISLETS, POND, SIZE } from './layout.js';
import { noise } from './terrain.js';

const PI = Math.PI;
const LOGS = [[-52, -14, 0.5], [-70, 24, 2.1], [-40, 14, 1.2], [-84, 4, 0.2]];
const STUMPS = [[-60, 6], [-68, -22], [-50, 22], [7.5, 20]];
export const LAMPS = [[4.4, 8.8], [-4.4, 8.8], [-10.5, 4.2], [11, 2.8], [2.6, 30], [-28, 6], [-6, -16], [21, 7.4], [-5.5, 45], [46, 1.2], [63, 6.2], [-44, 7], [-61, 1.8], [5.2, 60], [-32.2, -57]];
const BENCHES = [[5.8, 14.5, -1.4], [-5.8, 14.5, 1.4], [10, 28, 2.6], [-44, 0.5, 0.2], [-15.5, 74, 3.0]];
export const matStill = mat(), matGlow = mat({ glow: 1.1, rim: false }), matBig = mat({ fade: true, snow: true }), matPost = mat({ fade: true }), matBulb = mat({ glow: 1.1, rim: false, fade: true });
const SWAY = { tree: mat({ sway: 0.018, fade: true, snow: true }), bush: mat({ sway: 0.03, fade: true, snow: true }), flower: mat({ sway: 0.13, push: 0.9 }), palm: mat({ sway: 0.02, fade: true }) };
const DEPTH = { tree: swayDepth(0.018), bush: swayDepth(0.03) };
export const grassMat = mat({ sway: 0.26, push: 1.5, rim: false, flat: true, snow: 'tips', side: THREE.DoubleSide });

// spots that must stay clear: [x, z, radius]
const CLEAR = [[0, 3, 9], [...PLACES.clubhouse, 7.5], [...PLACES.lighthouse, 7], [...PLACES.mailbox, 2.6], [...PLACES.shop, 5], [...PLACES.garden, 7], [...PLACES.easel, 3], [...PLACES.board, 3], [...PLACES.fountain, 5], [15, 24, 12], [...PLACES.goal, 9], [-10, 24, 8], [28, 5, 6], [40, 5, 6], [...PLACES.mushrooms, 8], [...PLACES.treehouse, 6], [...PLACES.bakery, 5], [-10, 80, 6], [...PLACES.stage, 9], [6, -79, 5], [0, -76, 7], [...PLACES.sledEnd, 5], [...PLACES.stones, 7], [...PLACES.raceBeach, 4], [...PLACES.bubbles, 6], [-46, 5, 3], [0, 58, 4]];

const SMALL = /^(flower|tulip|shell|starfish|fern|mushroomS|reed)/; // too small to make out from afar, so they are only drawn round the pet
export class Batch { // instanced copies, split by area so off-screen parts are skipped
  constructor(scene) { this.near = []; this.scene = scene; this.sets = new Map(); this.geos = new Map(); }
  add(name, material, x, y, z, yaw = 0, s = 1, { shadow = true, depth = null, tilt = 0, sy = 1, cell = SMALL.test(name) ? 18 : 24 } = {}) {
    const k = `${name}|${Math.floor((x + SIZE) / cell)}|${Math.floor((z + SIZE) / cell)}`; if (!this.sets.has(k)) this.sets.set(k, { name, material, shadow, depth, m: [] });
    _q.setFromEuler(_e.set(tilt, yaw, tilt * 0.6)); this.sets.get(k).m.push(new THREE.Matrix4().compose(_p.set(x, y, z), _q, _s.set(s, s * sy, s)));
  }
  geo(name) { if (!this.geos.has(name)) this.geos.set(name, MODELS[name]()); return this.geos.get(name); }
  flush() {
    const out = []; this.sets.forEach(set => this.geo(set.name).forEach((g, gi) => {
      const o = new THREE.InstancedMesh(g, gi ? (set.material === matPost ? matBulb : matGlow) : set.material, set.m.length); set.m.forEach((m, i) => o.setMatrixAt(i, m)); o.castShadow = set.shadow; o.receiveShadow = true; if (set.depth) o.customDepthMaterial = set.depth; o.computeBoundingSphere(); o.name = set.name; this.scene.add(o); out.push(o); if (SMALL.test(set.name)) this.near.push(o);
    })); this.meshes = out; return out;
  }
}
const _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3();

export function dress(scene, T, { grass = 1 } = {}) {
  const solids = new Solids(), batch = new Batch(scene), R = rng(2024), nodes = {}, shakes = [], gems = [];
  const clear = (x, z, r = 0) => CLEAR.every(c => Math.hypot(x - c[0], z - c[1]) > c[2] + r), taken = [];
  const free = (x, z, r) => { for (const t of taken) if (Math.hypot(x - t[0], z - t[1]) < r + t[2]) return false; return true; };
  const ok = (x, z, r, { minY = 0.9, slope = 0.9, path = 0.25 } = {}) => T.height(x, z) > minY && T.slope(x, z) > slope && T.maskAt(x, z, 0) < path && clear(x, z, r) && free(x, z, r);

  // ---- buildings ----
  const place = (name, x, z, yaw = 0, y = null, s = 1) => {
    const d = BUILD[name](), g = new THREE.Group(); const yy = y ?? T.height(x, z); g.position.set(x, yy, z); g.rotation.y = yaw; g.scale.setScalar(s);
    d.geos.forEach(q => g.add(mesh(q, !['fountain', 'easel', 'pier', 'goal'].includes(name) ? matBig : matStill))); if (d.glow) { const o = mesh(d.glow, matBulb, false); g.add(o); }
    scene.add(g); g.updateMatrixWorld(true); g.traverse(o => { o.matrixAutoUpdate = false; }); solids.model(d.col, x, yy, z, yaw, s); nodes[name] = g; g.userData.def = d; return g;
  };
  place('clubhouse', ...PLACES.clubhouse); place('lighthouse', ...PLACES.lighthouse, 0.35); place('shop', ...PLACES.shop, -PI * 0.62); place('mailbox', ...PLACES.mailbox, -0.25); place('board', ...PLACES.board, 0.35); place('fountain', ...PLACES.fountain); place('easel', ...PLACES.easel, -0.5); place('bakery', ...PLACES.bakery, 0.55);
  place('bridge', ...PLACES.bridge, 0, 2.75); place('pier', ...PLACES.pier, 0, 0); place('stage', ...PLACES.stage, -1.8); place('goal', ...PLACES.goal, PI * 0.5); place('treehouse', ...PLACES.treehouse); place('arch', PLACES.arch[0], PLACES.arch[1], 1.2, T.height(...PLACES.arch) - 0.6); place('beacon', ...PLACES.summit);
  place('slide', PLACES.playground[0] + 6, PLACES.playground[1] - 1, -0.5); place('swingFrame', PLACES.playground[0] - 6, PLACES.playground[1] + 3, 0.5);

  const OPEN = [[-16.5, 20, 4], [...PLACES.hideWoods, 4.6], ...BENCHES.map(q => [q[0], q[1], 2.2]), ...LAMPS.map(q => [q[0], q[1], 1.6]), ...LOGS.map(q => [q[0], q[1], 2.2]), ...STUMPS.map(q => [q[0], q[1], 1.6])]; // no trees in front of the goal, in the middle of hide and seek, or on top of a bench, a lamp, a log or a stump
  const tree = (name, x, z, s, r = 0.34) => { if (OPEN.some(q => Math.hypot(x - q[0], z - q[1]) < q[2])) { R(); R(); taken.push([x, z, 1.1 * s]); return; } const y = T.height(x, z) - 0.08; batch.add(name, SWAY.tree, x, y, z, R() * 6.28, s, { depth: DEPTH.tree, sy: 0.92 + R() * 0.2 }); taken.push([x, z, 1.1 * s]); const c = solids.cyl(x, z, r * s, y - 1, y + 2.2 * s, { tree: name, s }); shakes.push(c); };
  const scatter = (n, x0, z0, r0, fn, tries = 12) => { for (let i = 0; i < n; i++) for (let t = 0; t < tries; t++) { const a = R() * 6.28, d = Math.sqrt(R()) * r0, x = x0 + Math.cos(a) * d, z = z0 + Math.sin(a) * d; if (fn(x, z) !== false) break; } };

  // ---- woods ----
  scatter(74, -66, -4, 38, (x, z) => { if (!ok(x, z, 2.1, { slope: 0.82 })) return false; const p = R(); tree(p < 0.55 ? 'woodTree' : p < 0.85 ? 'pine' : 'treeGold', x, z, 0.85 + R() * 0.45, p < 0.55 ? 0.5 : 0.32); });
  // ---- green and the land between ----
  scatter(64, 0, 4, 98, (x, z) => { const zn = T.zoneAt(x, z); if (zn !== 'green' || !ok(x, z, 2.4) || T.maskAt(x, z, 1) > 0.3 || Math.hypot(x, z) < 15) return false; const p = R(); tree(p < 0.4 ? 'treeA' : p < 0.7 ? 'treeB' : p < 0.88 ? 'treePink' : 'treeGold', x, z, 0.85 + R() * 0.4); });
  [[-21, -4, 'treePink', 1.15], [19, -6, 'treeA', 1.2], [-19, 21, 'treeB', 1.1], [9, -16, 'treePink', 1.05], [-1, 31.5, 'treeA', 1], [25, 16, 'treeB', 1.1], [5, 33, 'treePink', 1.1]].forEach(([x, z, n, s]) => tree(n, x, z, s));
  // ---- beach ----
  scatter(24, 2, 70, 46, (x, z) => { if (T.zoneAt(x, z) !== 'beach' || !ok(x, z, 2, { minY: 0.85 })) return false; const y = T.height(x, z) - 0.05; batch.add('palm', SWAY.palm, x, y, z, R() * 6.28, 0.95 + R() * 0.35, { depth: DEPTH.tree }); taken.push([x, z, 1.4]); shakes.push(solids.cyl(x, z, 0.24, y - 1, y + 3, { tree: 'palm', s: 1 })); });
  ISLETS.forEach(([x, z], i) => { const y = T.height(x, z); batch.add('palm', SWAY.palm, x + 1.4, y - 0.05, z, i, 1.1, { depth: DEPTH.tree }); solids.cyl(x + 1.4, z, 0.24, y - 1, y + 3, { tree: 'palm', s: 1 }); });
  [[-20, 74, 0.4], [10, 82, -0.5], [28, 66, 0.9]].forEach(([x, z, a]) => { const y = T.height(x, z); batch.add('umbrella', matBig, x, y - 0.03, z, a, 1); solids.cyl(x, z, 0.12, y - 1, y + 2.4); });
  scatter(40, 2, 74, 44, (x, z) => { const y = T.height(x, z); if (y < 0.25 || y > 2.4 || T.maskAt(x, z, 1) < 0.6) return false; batch.add(R() < 0.6 ? 'shell' : 'starfish', matStill, x, y, z, R() * 6.28, 0.8 + R() * 0.7, { shadow: false }); });
  batch.add('boat', matStill, -13.2, 0.0, 90, 0.35, 1);
  // ---- canyon ----
  scatter(26, 72, 2, 40, (x, z) => { if (T.maskAt(x, z, 3) < 0.7 || !ok(x, z, 1.6)) return false; const y = T.height(x, z), s = 0.75 + R() * 0.65; batch.add('cactus', matBig, x, y - 0.05, z, R() * 6.28, s); taken.push([x, z, 1]); solids.cyl(x, z, 0.42 * s, y - 1, y + 1.9 * s, { cactus: true }); });
  scatter(34, 72, 2, 44, (x, z) => { if (T.maskAt(x, z, 3) < 0.6 || !ok(x, z, 1)) return false; const y = T.height(x, z), s = 0.4 + R() * 0.9; batch.add('rockRed', matBig, x, y - 0.12, z, R() * 6.28, s); if (s > 0.5) { solids.cyl(x, z, 0.85 * s, y - 1, y + 0.75 * s); taken.push([x, z, s]); } });
  scatter(20, 74, 2, 40, (x, z) => { if (T.maskAt(x, z, 3) < 0.6 || !ok(x, z, 0.8, { slope: 0.8 })) return false; const y = T.height(x, z); batch.add('crystal', matBig, x, y - 0.08, z, R() * 6.28, 0.6 + R() * 0.6); gems.push([x, z]); taken.push([x, z, 0.8]); });
  // ---- peak ----
  scatter(70, 0, -76, 47, (x, z) => { const y = T.height(x, z); if (T.zoneAt(x, z) !== 'peak' || !ok(x, z, 1.4, { slope: 0.72 }) || T.maskAt(x, z, 2) > 0.5 && nearSled(T, x, z)) return false; if (nearSled(T, x, z)) return false; tree(T.maskAt(x, z, 2) > 0.45 ? 'pineSnow' : 'pine', x, z, 0.75 + R() * 0.5); });
  scatter(26, 0, -76, 40, (x, z) => { if (T.maskAt(x, z, 2) < 0.6 || !ok(x, z, 1, { slope: 0.7 }) || nearSled(T, x, z)) return false; const y = T.height(x, z), s = 0.5 + R() * 0.8; batch.add('rockSnow', matBig, x, y - 0.15, z, R() * 6.28, s); solids.cyl(x, z, 0.85 * s, y - 1, y + 0.75 * s); });
  // ---- everywhere ----
  scatter(90, 0, 0, 105, (x, z) => { const zn = T.zoneAt(x, z); if (zn === 'peak' || zn === 'canyon' || T.maskAt(x, z, 1) > 0.35 || !ok(x, z, 1)) return false; const y = T.height(x, z), s = 0.75 + R() * 0.6; batch.add(R() < 0.6 ? 'bush' : 'bushBerry', SWAY.bush, x, y - 0.05, z, R() * 6.28, s, { depth: DEPTH.bush }); taken.push([x, z, 0.7 * s]); shakes.push(solids.cyl(x, z, 0.62 * s, y - 1, y + 0.8 * s, { bush: true, s, ghost: true })); });
  scatter(60, 0, 0, 108, (x, z) => { const zn = T.zoneAt(x, z); if (zn === 'peak' || zn === 'canyon' || !ok(x, z, 0.8)) return false; const y = T.height(x, z), s = 0.6 + R() * 0.8; batch.add(R() < 0.5 ? 'rockA' : 'rockB', matBig, x, y - 0.1, z, R() * 6.28, s); if (s > 0.8) solids.cyl(x, z, 0.75 * s, y - 1, y + 0.65 * s); });
  scatter(70, -64, -2, 40, (x, z) => { if (!ok(x, z, 0.3)) return false; const y = T.height(x, z); batch.add(R() < 0.6 ? 'fern' : 'mushroomS', SWAY.bush, x, y - 0.02, z, R() * 6.28, 0.8 + R() * 0.6, { shadow: false }); });
  LOGS.forEach(([x, z, a]) => { const y = T.height(x, z); batch.add('log', matStill, x, y - 0.06, z, a, 1); solids.box(x, z, 1.5, 0.4, y - 1, y + 0.8, a); taken.push([x, z, 1.8]); });
  STUMPS.forEach(([x, z]) => { const y = T.height(x, z); batch.add('stump', matStill, x, y - 0.04, z, R() * 6, 1); solids.cyl(x, z, 0.46, y - 1, y + 0.56); });
  scatter(26, POND[0], POND[1], POND[2] + 3, (x, z) => { const y = T.height(x, z); if (y < -0.5 || y > 0.7) return false; batch.add('reed', SWAY.flower, x, y, z, R() * 6, 1 + R() * 0.4, { shadow: false }); });
  // flowers grow in drifts
  for (let i = 0; i < 1500; i++) { const x = (R() - 0.5) * 200, z = (R() - 0.5) * 190; if (noise(x * 0.09 + 50, z * 0.09) < 0.60 || T.maskAt(x, z, 0) > 0.2 || T.maskAt(x, z, 1) > 0.25 || T.maskAt(x, z, 2) > 0.2 || T.maskAt(x, z, 3) > 0.4 || T.height(x, z) < 1.2 || T.slope(x, z) < 0.88 || !clear(x, z, -1.5)) continue; const k = Math.floor(noise(x * 0.05 + 9, z * 0.05 + 30) * 9) % 6; batch.add(k === 5 ? 'tulip' : 'flower' + k, SWAY.flower, x, T.height(x, z) - 0.02, z, R() * 6.28, 0.9 + R() * 0.5, { shadow: false }); }
  // fence round the garden, lamps by the paths, benches
  const [gx, gz] = PLACES.garden; for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { const x = gx - 3 + i * 2, z = gz + s * 5.2; if (s < 0 && i === 2) continue; batch.add('fence', matStill, x, T.height(x, z), z, 0, 1); solids.box(x, z, 1.0, 0.1, 2, 4.2); } for (let i = 0; i < 5; i++) for (const s of [-1, 1]) { const x = gx + s * 4, z = gz - 4 + i * 2; if (s > 0 && i === 2) continue; batch.add('fence', matStill, x, T.height(x, z), z, PI / 2, 1); solids.box(x, z, 1.0, 0.1, 2, 4.2, PI / 2); }
  LAMPS.forEach(([x, z]) => { const y = T.height(x, z); batch.add('lamp', matPost, x, y - 0.05, z, 0, 1); solids.cyl(x, z, 0.16, y - 1, y + 2.6); });
  BENCHES.forEach(([x, z, a]) => { const y = T.height(x, z); batch.add('bench', matStill, x, y, z, a, 1); solids.box(x, z, 0.95, 0.35, y - 1, y + 0.55, a, { seat: true, yaw: a }); });

  // ---- grass: tufts in tiles, only the near ones are drawn ----
  const tiles = [], tuft = MODELS.tuft()[0], TILE = 16, M = new THREE.Matrix4();
  if (grass > 0) for (let i = -7; i < 7; i++) for (let j = -7; j < 7; j++) {
    const list = []; for (let k = 0; k < 520 * grass; k++) { const x = (i + R()) * TILE, z = (j + R()) * TILE, y = T.height(x, z); if (y < 1.1 || T.slope(x, z) < 0.84 || T.maskAt(x, z, 0) > 0.33 || T.maskAt(x, z, 1) > 0.36 || T.maskAt(x, z, 2) > 0.3 || T.maskAt(x, z, 3) > 0.42) continue; if (Math.hypot(x - PLACES.clubhouse[0], z - PLACES.clubhouse[1]) < 4.6) continue; const s = (0.75 + R() * 0.75) * (noise(x * 0.12, z * 0.12) > 0.5 ? 1.15 : 0.85); list.push(M.clone().compose(_p.set(x, y - 0.02, z), _q.setFromEuler(_e.set(0, R() * 6.28, 0)), _s.set(s, s * 0.9, s))); }
    if (!list.length) continue; const o = new THREE.InstancedMesh(tuft, grassMat, list.length); list.forEach((m, k) => o.setMatrixAt(k, m)); o.receiveShadow = true; o.computeBoundingSphere(); o.userData.c = [(i + 0.5) * TILE, (j + 0.5) * TILE]; o.visible = false; scene.add(o); tiles.push(o);
  }
  const updateGrass = (x, z, far = 40) => { tiles.forEach(t => { t.visible = Math.hypot(t.userData.c[0] - x, t.userData.c[1] - z) < far; }); batch.near.forEach(o => { const s = o.boundingSphere; o.visible = Math.hypot(s.center.x - x, s.center.z - z) - s.radius < 46; }); };

  batch.flush();
  return { solids, nodes, batch, shakes, updateGrass, tiles, gems, clear: ok, R };
}
function nearSled(T, x, z) { return T.curves.sled.some((p, i) => i % 3 === 0 && Math.hypot(p[0] - x, p[1] - z) < 7); }
