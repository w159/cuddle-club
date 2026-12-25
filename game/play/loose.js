// Everything that lies about loose: crates to stack, balls and pumpkins to roll, skittles to knock over, rafts that float, a tyre on a rope,
// a seesaw. They live in the engine (physics/engine.js) and do what such things do. This file says what they are, where they lie, how the
// pet pushes, kicks, lifts and throws them, and puts them back where they were once nobody is looking.
import { THREE, U, G, Builder, mesh, mat, col, clamp } from '../gfx/core.js';
import { Engine } from '../physics/engine.js';
import { GRAV, AIR, MAT } from '../physics/laws.js';
import { height as wave } from '../physics/waves.js';
import { windAt } from '../physics/wind.js';
import { PET } from './body.js';
import { MODELS } from '../world/models.js';
import { sfx } from '../audio.js';

const PI = Math.PI, still = mat(), V3 = THREE.Vector3;
const planks = (b, x, y, z, c = ['#a8703f', '#e2ad6c'], edge = '#94602f') => { // boards in a frame of battens, with one across each side
  const t = 0.12, d = 0.035; b.add(G.box((x - d) * 2, (y - d) * 2, (z - d) * 2), c); for (const i of [-1, 1]) { for (const j of [-1, 1]) { b.add(G.box(t, y * 2, t), edge, { p: [i * (x - t / 2), 0, j * (z - t / 2)] }); b.add(G.box(x * 2 - t, t, t - 0.01), edge, { p: [0, i * (y - t / 2 - 0.002), j * (z - t / 2 - 0.004)] }); b.add(G.box(t - 0.01, t, z * 2 - t), edge, { p: [i * (x - t / 2 - 0.004), j * (y - t / 2 - 0.002), 0] }); }
    const l = Math.hypot(x * 2 - t * 2, y * 2 - t * 2) + 0.05, a = Math.atan2(y - t, x - t); b.add(G.box(l, t * 0.9, 0.03), edge, { p: [0, 0, i * (z - d / 2 - 0.004)], r: [0, 0, i * a] }); b.add(G.box(0.03, t * 0.9, l), edge, { p: [i * (x - d / 2 - 0.004), 0, 0], r: [i * a, 0, 0] }); [-0.5, 0, 0.5].forEach(q => { b.add(G.box(x * 2 - t * 2, 0.012, 0.018), '#7a4c26', { p: [0, q * (y - t), i * (z - d + 0.004)] }); b.add(G.box(0.012, 0.018, z * 2 - t * 2), '#7a4c26', { p: [i * (x - d + 0.004), q * (y - t), 0] }); }); } return b; };
const gores = (r, cs) => { const b = new Builder('gloss'); cs.forEach((c, i) => b.add(new THREE.SphereGeometry(r, 5, 18, i / cs.length * PI * 2, PI * 2 / cs.length), c)); return [-1, 1].forEach(q => b.add(G.sph(r * 0.2, 12, 6), '#ffffff', { p: [0, q * r * 0.985, 0], s: [1, 0.14, 1] })), b; }; // each stripe a slice of its own, so its edge is clean
// shape and size, what it is made of, what it weighs in kg, whether it can be lifted, and what it looks like
export const KIND = {
  crate: { shape: 'box', hx: 0.45, hy: 0.45, hz: 0.45, mat: 'wood', mass: 5, lift: 1, stack: 1, say: 'crate', look: () => planks(new Builder(), 0.45, 0.45, 0.45) },
  hay: { shape: 'box', hx: 0.72, hy: 0.42, hz: 0.46, mat: 'straw', mass: 4, lift: 1, stack: 1, say: 'hay', look: () => { const b = new Builder('wood').add(G.rbox(1.44, 0.84, 0.92, 0.1, 3), (x, y, z) => col('#e8b84a').lerp(col('#ffe08f'), 0.5 + 0.5 * Math.sin(x * 23 + y * 31) * Math.sin(z * 27 + y * 9))); [-0.38, 0.38].forEach(x => b.add(G.box(0.05, 0.87, 0.95), '#c2542f', { p: [x, 0, 0] })); return b; } },
  block: { shape: 'box', hx: 0.27, hy: 0.27, hz: 0.27, mat: 'wood', mass: 0.6, lift: 1, stack: 1, say: 'block', tones: ['#ff6f59', '#ffc53d', '#35c081', '#38a9f5', '#8f6bf2', '#ff8fb0'], look: () => new Builder('paint').add(G.rbox(0.54, 0.54, 0.54, 0.06, 2), ['#e8e4ee', '#ffffff']).add(G.rbox(0.36, 0.36, 0.556, 0.03, 2), '#fff8e8').add(G.rbox(0.556, 0.36, 0.36, 0.03, 2), '#fff8e8') },
  pin: { shape: 'box', hx: 0.115, hy: 0.4, hz: 0.115, mat: 'wood', mass: 0.6, size: 0.8, look: () => new Builder('paint').add(G.lathe([[0, -0.5], [0.14, -0.5], [0.19, -0.3], [0.2, -0.12], [0.12, 0.14], [0.09, 0.24], [0.13, 0.36], [0.1, 0.47], [0, 0.5]], 22), ['#e9e6f0', '#ffffff']).add(G.tor(0.105, 0.025, 6, 20), '#ff4f5e', { p: [0, 0.19, 0], r: [PI / 2, 0, 0] }).add(G.tor(0.097, 0.022, 6, 20), '#ff4f5e', { p: [0, 0.27, 0], r: [PI / 2, 0, 0] }) },
  domino: { shape: 'box', hx: 0.11, hy: 0.78, hz: 0.42, mat: 'wood', mass: 3, tones: ['#ff8a6b', '#ffd05e', '#6fd6a0', '#6cc0f5', '#b59af5'], look: () => { const b = new Builder('paint').add(G.rbox(0.22, 1.56, 0.84, 0.05, 2), '#ffffff'); [[0.42, 0.18], [0.42, -0.18], [-0.4, 0]].forEach(([y, z]) => [-1, 1].forEach(e => b.add(G.sph(0.075, 10, 6), '#33416b', { p: [e * 0.105, y, z], s: [0.3, 1, 1] }))); return b; } },
  bowl: { shape: 'ball', r: 0.46, mat: 'glass', mass: 5, size: 1.15, lift: 1, say: 'ball', look: () => new Builder('gloss').add(G.sph(0.4, 30, 20), (x, y, z) => col('#2f4fae').lerp(col('#8fb8ff'), clamp(0.5 + 0.5 * Math.sin(x * 9 + Math.sin(y * 8) * 2) * Math.sin(z * 8)))).add(G.sph(0.06, 8, 6), '#141c3f', { p: [0.07, 0.37, 0.05], s: [1, 0.4, 1] }).add(G.sph(0.06, 8, 6), '#141c3f', { p: [-0.08, 0.37, 0.04], s: [1, 0.4, 1] }).add(G.sph(0.06, 8, 6), '#141c3f', { p: [0, 0.37, -0.09], s: [1, 0.4, 1] }) },
  ball: { shape: 'ball', r: 0.42, mat: 'ball', mass: 0.45, hollow: 1 },
  beach: { shape: 'ball', r: 0.52, mat: 'beach', mass: 0.14, hollow: 1, lift: 1, say: 'ball', look: () => gores(0.52, ['#ff5c6f', '#ffffff', '#38a9f5', '#ffffff', '#ffc53d', '#ffffff']) },
  pumpkin: { shape: 'ball', r: 0.42, mat: 'pumpkin', mass: 3.2, lift: 1, say: 'pumpkin', look: () => { const b = new Builder(''); for (let i = 0; i < 9; i++) { const a = i / 9 * PI * 2; b.add(G.sph(0.25, 12, 10), ['#d9601a', '#ffa84a'], { p: [Math.sin(a) * 0.2, 0, Math.cos(a) * 0.2], s: [1, 1.5, 1] }); } b.add(G.cyl(0.04, 0.07, 0.22, 7), ['#5f8a3a', '#9ac25a'], { p: [0.01, 0.44, 0], r: [0.2, 0, 0.15] }); return b; } },
  coconut: { shape: 'ball', r: 0.2, mat: 'nut', mass: 0.9, lift: 1, say: 'coconut', look: () => new Builder('bark').add(G.sph(0.2, 16, 12), ['#5a3a24', '#a8784a']).add(G.sph(0.03, 6, 5), '#2c1a10', { p: [0.05, 0.185, 0.03] }).add(G.sph(0.03, 6, 5), '#2c1a10', { p: [-0.05, 0.185, 0.03] }).add(G.sph(0.03, 6, 5), '#2c1a10', { p: [0, 0.185, -0.05] }) },
  apple: { shape: 'ball', r: 0.19, mat: 'fruit', mass: 0.4, lift: 1, say: 'apple', look: () => new Builder('gloss').add(G.sph(0.19, 16, 12), ['#c4203a', '#ff6a5c']).add(G.cyl(0.012, 0.018, 0.12, 5), '#6b4a2c', { p: [0, 0.21, 0], r: [0, 0, 0.2] }).add(G.sph(0.06, 8, 5), '#5fb84a', { p: [0.06, 0.23, 0], s: [1.2, 0.25, 0.7], r: [0, 0, 0.4] }) },
  log: { shape: 'capsule', r: 0.32, half: 0.8, mat: 'wood', mass: 16, look: () => { const b = new Builder().add(G.cyl(0.32, 0.32, 1.9, 16), (x, y, z) => col('#7a4e30').lerp(col('#b57f4e'), 0.5 + 0.5 * Math.sin(Math.atan2(x, z) * 7 + Math.sin(y * 5))), { k: 'bark' }); [-1, 1].forEach(e => { b.add(G.cyl(0.29, 0.29, 0.03, 18), '#e8c088', { p: [0, e * 0.955, 0] }); b.add(G.tor(0.17, 0.016, 5, 18), '#b98550', { p: [0, e * 0.97, 0], r: [PI / 2, 0, 0] }); }); return b; } },
  barrel: { shape: 'capsule', r: 0.42, half: 0.24, mat: 'wood', mass: 7, look: () => { const b = new Builder().add(G.lathe([[0, -0.62], [0.33, -0.62], [0.41, -0.3], [0.43, 0], [0.41, 0.3], [0.33, 0.62], [0, 0.62]], 20), ['#8f5b3d', '#d29a5f']); [-0.36, 0.36].forEach(y => b.add(G.tor(0.405, 0.03, 6, 24), '#5c6a88', { p: [0, y, 0], r: [PI / 2, 0, 0] })); return b; } },
  snowball: { shape: 'ball', r: 0.36, mat: 'snowball', lift: 1, say: 'snowball', most: 1.05, look: () => new Builder('snow').add(G.sph(0.36, 22, 16), ['#cfe0f6', '#ffffff'], { jitter: 0.02 }) },
  ice: { shape: 'box', hx: 0.5, hy: 0.32, hz: 0.5, mat: 'ice', mass: 9, look: () => new Builder('gloss').add(G.rbox(1, 0.64, 1, 0.08, 2), ['#7fc4ee', '#e6f7ff']).add(G.box(0.62, 0.02, 0.1), '#ffffff', { p: [-0.05, 0.325, 0.16], r: [0, 0.6, 0] }) },
  raft: { shape: 'box', hx: 1.75, hy: 0.17, hz: 1.4, mat: 'wood', mass: 58, look: () => { const b = new Builder(); for (let i = 0; i < 8; i++) b.add(G.cyl(0.19, 0.19, 3.5, 10), ['#8f5b3d', '#c98a55'], { p: [0, -0.02, -1.225 + i * 0.35], r: [0, 0, PI / 2] }); [-1.25, 1.25].forEach(x => b.add(G.box(0.2, 0.07, 2.8), '#e8c98f', { p: [x, 0.17, 0] })); return b; } }, // big enough for a pet to walk about on
  boat: { shape: 'box', hx: 0.6, hy: 0.3, hz: 1.4, mat: 'wood', mass: 44, look: () => new Builder().put(MODELS.boat()[0].translate(0, -0.33, 0)) },
  duck: { shape: 'box', hx: 0.3, hy: 0.24, hz: 0.36, mat: 'plastic', mass: 0.7, lift: 1, say: 'duck', look: () => new Builder('').add(G.sph(0.34, 18, 12), ['#f5a81c', '#ffe36b'], { p: [0, -0.02, 0], s: [0.9, 0.7, 1.12] }).add(G.sph(0.21, 16, 12), ['#ffc53d', '#ffe98a'], { p: [0, 0.3, 0.17] }).add(G.sph(0.09, 10, 6), '#ff7a3c', { p: [0, 0.27, 0.39], s: [1.2, 0.45, 1] }).add(G.sph(0.035, 8, 6), '#22283c', { p: [0.1, 0.35, 0.33] }).add(G.sph(0.035, 8, 6), '#22283c', { p: [-0.1, 0.35, 0.33] }).add(G.cone(0.1, 0.24, 8), '#ffd24d', { p: [0, 0.14, -0.38], r: [-0.9, 0, 0] }) },
  stone: { shape: 'ball', r: 0.34, mat: 'stone', mass: 12, look: () => new Builder('stone').add(G.ico(0.35, 2), ['#b8593a', '#f0a070'], { flat: true, jitter: 0.05, seed: 3 }) },
  tumble: { shape: 'ball', r: 0.46, mat: 'straw', mass: 0.35, cd: 1.1, look: () => { const b = new Builder(); for (let i = 0; i < 14; i++) b.add(G.tor(0.4 + (i % 4) * 0.03, 0.026, 5, 16), i % 3 ? '#c99a55' : '#a87a3f', { r: [i * 1.1, i * 0.7, i * 0.4] }); return b; } },
  weed: { shape: 'ball', r: 0.46, mat: 'straw', mass: 0.35, cd: 1.1 }, // Rusty's, which draws its own
  tyre: { shape: 'ball', r: 0.46, mat: 'rubber', mass: 5, look: () => new Builder('').add(G.tor(0.36, 0.15, 12, 28), ['#23283a', '#55607f']) },
  buoy: { shape: 'ball', r: 0.5, mat: 'plastic', mass: 3.2, look: () => new Builder('paint').add(G.sph(0.5, 24, 16), (x, y) => col(Math.abs(y) < 0.15 ? '#ffffff' : '#ff5c4a')).add(G.cyl(0.05, 0.05, 0.9, 8), '#ffffff', { p: [0, 0.8, 0] }).add(G.cone(0.2, 0.42, 3), '#ffc53d', { p: [0.16, 1.1, 0], r: [0, 0, -PI / 2], s: [1, 1, 0.25] }) },
  plank: { shape: 'box', hx: 2.15, hy: 0.08, hz: 0.38, mat: 'wood', mass: 9, look: () => { const b = new Builder().add(G.rbox(4.3, 0.16, 0.76, 0.06, 2), ['#d9482f', '#ff8a6b']); [-1, 1].forEach(e => { b.add(G.box(0.62, 0.05, 0.66), '#ffd05e', { p: [e * 1.72, 0.09, 0] }); b.add(G.tor(0.15, 0.03, 6, 14, PI), '#5c6a88', { p: [e * 1.25, 0.08, 0] }); }); return b; } },
  balloon: { shape: 'ball', r: 0.42, mat: 'plastic', mass: 0.012, airy: 1, tones: ['#ff5c6f', '#ffc53d', '#38a9f5', '#8f6bf2', '#35c081'], look: () => new Builder('gloss').add(G.sph(0.42, 24, 18), ['#e6dfe8', '#ffffff'], { s: [0.95, 1.1, 0.95] }).add(G.cone(0.06, 0.1, 8), '#f0e6f0', { p: [0, -0.49, 0] }) },
  melon: { shape: 'ball', r: 0.38, mat: 'fruit', mass: 2.4, lift: 1, say: 'moon melon', look: () => new Builder('gloss').add(G.sph(0.38, 24, 16), (x, y, z) => col('#5a5cc8').lerp(col('#d8ceff'), Math.sin(Math.atan2(x, z) * 8 + Math.sin(y * 12) * 0.5) > 0.1 ? 0.85 : 0.15)) },
  cushion: { shape: 'box', hx: 0.36, hy: 0.14, hz: 0.36, mat: 'cloth', mass: 0.5, lift: 1, stack: 1, say: 'cushion', tones: ['#ff8fb0', '#8fc8ff', '#ffd98a'], look: () => new Builder('cloth').add(G.rbox(0.74, 0.3, 0.74, 0.14, 3), ['#e6dce6', '#ffffff']).add(G.sph(0.05, 8, 6), '#ffffff', { p: [0, 0.15, 0], s: [1, 0.4, 1] }) },
};
const SOUND = { wood: 'wood', nut: 'wood', stone: 'rock', metal: 'wood', ice: 'rock', snowball: 'snow', straw: 'grass', cloth: 'grass', fruit: 'grass', pumpkin: 'wood', plastic: 'wood', rubber: 'grass' };
const geos = {}; const geoOf = k => { if (!geos[k]) { geos[k] = KIND[k].look().build(); const s = KIND[k].size; if (s) geos[k].scale(s, s, s); } return geos[k]; };
let glowMat = null; const matOf = k => KIND[k].glow ? glowMat || (glowMat = mat({ glow: 0.9, rim: false })) : still;

export class Loose {
  // ground: as the engine wants it. sea: does the sea lie at height 0 here
  constructor(W, { scene = W.scene, ground, sea = false, wind = sea ? breeze : null, far = 46 } = {}) {
    this.W = W; this.scene = scene; this.fx = null; this.list = []; this.sets = new Map(); this.walkers = []; this.ropes = []; this.groups = []; this.top = 0; this.quiet = 0; const T = W.T;
    this.E = new Engine({ ground: ground || groundOf(T), solids: W.solids, water: sea ? (x, z, t) => { const h = T.height(x, z); return h < 0.12 ? wave(x, z, t, -h) : null; } : null, wind }); this.E.far = far; this.E.onHit = (a, b, s, c) => this.knock(a, b, s, c); this.now = 0; if (wind === true) this.E.wind = breeze;
  }
  // puts a thing down. y: its middle, or left out to lay it on the ground
  add(kind, x, z, o = {}) {
    const k = KIND[kind], low = k.shape === 'ball' ? k.r : k.shape === 'capsule' ? (o.lie ?? true ? k.r : k.r + k.half) : k.hy, g = this.E.ground.height(x, z, o.y ?? 1e3), y = o.y ?? g + low + 0.01, yaw = o.yaw || 0; let q = null; if (k.shape === 'capsule' && (o.lie ?? true)) q = new THREE.Quaternion().setFromEuler(new THREE.Euler(PI / 2, yaw, 0, 'YXZ')); if (o.q) q = o.q;
    const b = this.E.add({ shape: k.shape, r: k.r, half: k.half, hx: k.hx, hy: k.hy, hz: k.hz, mat: k.mat, mass: k.mass, hollow: k.hollow, cd: k.cd, x, y, z, yaw, q }); if (k.airy) b.g = 1 - b.vol * AIR / b.mass; // lighter than the air it takes the place of
    const t = { kind, k, b, i: this.list.length, home: { x, y, z, q: { ...b.q } }, tone: o.tone || (k.tones ? k.tones[this.list.length % k.tones.length] : null), r0: k.r, tag: o.tag, stays: o.stays, tied: o.tied }; b.data = t; this.list.push(t); this.sets.set(kind, null); return t;
  }
  remove(t) { this.E.remove(t.b); this.list.splice(this.list.indexOf(t), 1); this.ropes = this.ropes.filter(r => { if (r.t !== t) return true; this.sets.set('rope', null); return false; }); this.sets.set(t.kind, null); }
  // on a rope from a fixed place, so that it swings
  hang(kind, x, y, z, long, o = {}) { const k = KIND[kind], up = k.shape === 'ball' ? k.r * 0.95 : k.hy, t = this.add(kind, x, z, { ...o, y: y + (o.up ? 1 : -1) * (long + up), stays: true, tied: true }); const j = this.E.join({ type: 'rope', a: t.b, la: { x: 0, y: o.up ? -up : up, z: 0 }, lb: { x, y, z }, long }); this.ropes.push({ t, j }); this.sets.set('rope', null); return t; }
  // things that belong together: skittles, dominoes. Once they have come to rest on their sides, they are counted and set up again
  group(list, done) { this.groups.push({ list, done, t: 0, over: 0 }); return list; }
  clear() { this.sets.forEach(o => { if (!o || o.none) return; this.scene.remove(o); o.dispose(); }); this.sets.clear(); } // when the place is closed
  under(x, z, feet, r, step) { const b = this.E.under(x, z, feet, r, step); this.top = this.E.top; return b; }
  // who walks among them: anyone with a place p at the feet and, if it moves itself, a speed v. body: the player's own, which is pushed back
  walker(p, body = null) { const w = { p, body, on: true, b: this.E.add({ shape: 'capsule', r: PET.r, half: PET.h / 2 - PET.r, mass: PET.mass, mat: 'fur', stands: true, keep: true, y: -50 }), last: new V3().copy(p), v: new V3(), dx: 0, dz: 0, vx: 0, vz: 0 }; w.b.data = w; this.walkers.push(w); return w; }
  leave(w) { this.E.remove(w.b); this.walkers.splice(this.walkers.indexOf(w), 1); }

  // ---------- each frame ----------
  update(dt, focus) {
    const E = this.E; E.focus = focus; this.quiet -= dt; this.now = U.time.value;
    for (const w of this.walkers) { const b = w.body, dx = w.p.x - w.last.x, dy = w.p.y - w.last.y, dz = w.p.z - w.last.z, far = Math.hypot(dx, dz); w.b.off = !w.on; w.jumped = far > 1.2 + 30 * dt; if (b && !b.busy) { w.v.set(b.v.x, b.ground ? 0 : b.v.y, b.v.z); } else w.v.set(dx, dy, dz).multiplyScalar(w.jumped ? 0 : 1 / Math.max(dt, 1e-3)); w.dx = w.dz = w.vx = w.vz = 0; w.last.copy(w.p); }
    E.update(dt, left => { E.t = this.now - left; for (const w of this.walkers) { const b = w.b, h = w.jumped ? 0 : left; b.p.x = w.p.x - w.v.x * h + w.dx; b.p.y = w.p.y + PET.h / 2 - w.v.y * h; b.p.z = w.p.z - w.v.z * h + w.dz; b.v.x = w.v.x + w.vx; b.v.y = w.v.y; b.v.z = w.v.z + w.vz; if (w.body) this.weight(w); } },
      () => { for (const w of this.walkers) if (w.body) { w.dx += w.b.d.x; w.dz += w.b.d.z; w.vx = w.b.v.x - w.v.x; w.vz = w.b.v.z - w.v.z; } });
    for (const w of this.walkers) if (w.body && !w.jumped && !w.body.busy) { const b = w.body, was = b.was; if (w.dx || w.dz) { b.p.x += clamp(w.dx, -0.2, 0.2); b.p.z += clamp(w.dz, -0.2, 0.2); w.last.copy(b.p); } if (Math.abs(w.vx) + Math.abs(w.vz) > 1e-4) { b.v.x += w.vx; b.v.z += w.vz; was.x = b.v.x; was.z = b.v.z; b.speed = Math.hypot(b.v.x, b.v.z); } } // what it pushes pushes back: a crate slows it a little, a wall of them stops it
    this.tidy(dt, focus); this.draw(focus);
  }
  // a pet that stands on something presses on it with its weight, just where its feet are; when it leaps off or lands, harder
  weight(w) { const b = w.body, on = b.ground && b.on && b.on.body, h = 1 / 120; if (on) { let f = PET.mass * GRAV * h; if (w.on2 !== on) f += PET.mass * Math.min(12, w.fell || 0) * 0.7; this.E.push(on, 0, -f, 0, { x: b.p.x, y: b.p.y, z: b.p.z }); } else if (w.on2 && b.v.y > 4) this.E.push(w.on2, 0, -PET.mass * b.v.y * 0.7, 0, { x: b.p.x, y: b.p.y, z: b.p.z }); w.on2 = on || null; w.fell = b.ground ? 0 : Math.max(0, -b.v.y); }
  knock(a, b, s, c) {
    const t = a.data, w = b && b.stands ? b.data : a.stands ? a.data : null, q = a.stands ? b && b.data : t; if (w && q && q.k && w.onHit) w.onHit(q, s);
    if (w && w.body && q && q.k && q.k.shape === 'ball' && !q.tied && s > 1.5) { // running into a ball is a kick. The leg weighs LEG and swings faster than the pet runs; what comes out is an ordinary bounce of one off the other, so a pumpkin hardly flies and a beach ball shoots off
      const v = w.v, sp = Math.hypot(v.x, v.z), B = q.b; if (sp > 2.5 && !(q.cool > this.now)) { q.cool = this.now + 0.3; const swing = sp * 1.6 + 3, out = swing * (1 + B.mat.e) * LEG / (LEG + B.mass); let dx = B.p.x - w.p.x, dz = B.p.z - w.p.z; const l = Math.hypot(dx, dz) || 1; dx = v.x / sp * 0.65 + dx / l * 0.35; dz = v.z / sp * 0.65 + dz / l * 0.35; const at = this.aim && this.aim(q) || q.to; if (at) { const ax = at.x - B.p.x, az = at.z - B.p.z, al = Math.hypot(ax, az) || 1; if (ax * dx + az * dz > 0) { dx += ax / al * at.k; dz += az / al * at.k; } } const n = Math.hypot(dx, dz) || 1, on = (B.v.x * dx + B.v.z * dz) / n; this.E.push(B, (dx / n * Math.max(0, out - on)) * B.mass, Math.max(0, out * 0.28 - B.v.y) * B.mass, (dz / n * Math.max(0, out - on)) * B.mass); sfx.kick(); if (this.onKick) this.onKick(q); return; } }
    if (s > 2.2 && this.quiet < 0 && t && t.k) { this.quiet = 0.07; const f = this.E.focus; if (!f || Math.hypot(a.p.x - f.x, a.p.z - f.z) < 18) { const n = SOUND[t.k.mat] || 'wood'; sfx.step(n); if (s > 6 && n === 'wood') sfx.land(); } }
  }
  home(t) { const b = t.b, h = t.home; if (t.r0 && b.r !== t.r0) this.E.grow(b, t.r0); this.E.place(b, h.x, h.y, h.z); this.E.turn(b, h.q); this.E.put(b); b.off = false; b.asleep = !t.stays && !this.E.water; }
  back() { this.held = null; for (const t of this.list) if (!t.stays) this.home(t); for (const g of this.groups) { g.t = g.over = 0; g.told = false; } } // before a game begins everything lies where it belongs, out of the way
  tidy(dt, p) {
    if (this.held && this.held.who.held !== this.held.o) { const t = this.held.t; this.held = null; this.home(t); }
    this.tt = (this.tt || 0) + dt; if (this.tt < 0.25) return; const step = this.tt; this.tt = 0;
    for (const t of this.list) { const b = t.b, h = t.home; if (b.off) continue; const gone = Math.hypot(b.p.x - h.x, b.p.z - h.z), d = Math.hypot(b.p.x - p.x, b.p.z - p.z); if ((gone > 0.6 || b.R[4] < 0.8) && d > 40 && Math.hypot(h.x - p.x, h.z - p.z) > 30 && !t.stays || b.p.y < -4 || Math.hypot(b.p.x, b.p.z) > 128 || (this.lost && this.lost(t, step))) this.home(t);
      if (t.k.most && !b.asleep && b.touched && b.r < t.k.most && this.W.T.maskAt(b.p.x, b.p.z, 2) > 0.5) { const sp = Math.hypot(b.v.x, b.v.z); if (sp > 0.6) { const r = Math.min(t.k.most, b.r + sp * step * 0.022); b.p.y += r - b.r; this.E.grow(b, r); } } } // a snowball that rolls through snow gets bigger
    for (const g of this.groups) { const down = g.list.filter(t => t.b.R[4] < 0.75 || Math.hypot(t.b.p.x - t.home.x, t.b.p.z - t.home.z) > 0.5).length; if (!down) { g.t = 0; continue; } const calm = g.list.every(t => t.b.asleep || t.b.off || t.b.away); if (!calm && g.t < 9) { g.t += step; continue; } if (!g.told) { g.told = true; if (g.done) g.done(down, g.list.length); } g.over += step; if (g.over > 3.5) { g.over = g.t = 0; g.told = false; for (const t of g.list) { this.home(t); if (this.fx) this.fx.sparkle(t.home.x, t.home.y + 0.4, t.home.z, 2); } sfx.pop(1.2); } }
  }
  // every kind is one set of copies, so a heap of crates costs the graphics chip one call. Only what is near is drawn
  draw(p) {
    this.sets.forEach((o, k) => { if (!o || o.stale) { const n = k === 'rope' ? this.ropes.length : this.list.filter(t => t.kind === k).length; if (o) { this.scene.remove(o); o.dispose(); } if (!n || (k !== 'rope' && !KIND[k].look)) { this.sets.set(k, { count: 0, none: true }); return; } o = new THREE.InstancedMesh(k === 'rope' ? ropeG() : geoOf(k), matOf(k === 'rope' ? 'crate' : k), n); o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; o.name = 'loose-' + k; if (k !== 'rope' && KIND[k].tones) for (let i = 0; i < n; i++) o.setColorAt(i, _c.set('#fff')); this.scene.add(o); this.sets.set(k, o); } o.count = 0; });
    const far = this.E.far; for (const t of this.list) { const o = this.sets.get(t.kind), b = t.b; if (o.none || b.off) continue; const dx = b.p.x - p.x, dz = b.p.z - p.z; if (dx * dx + dz * dz > far * far) continue; this.E.show(b, _o); const s = t.r0 ? b.r / t.r0 : 1; _o.scale.set(s, s, s); _o.updateMatrix(); if (t.tone) o.setColorAt(o.count, _c.set(t.tone)); o.setMatrixAt(o.count++, _o.matrix); }
    const R = this.sets.get('rope'); if (R && !R.none) for (const r of this.ropes) { const b = r.t.b, l = r.j.lb; if (b.away || b.off) continue; this.E.show(b, _o); _p.set(r.j.la.x, r.j.la.y, r.j.la.z).applyQuaternion(_o.quaternion).add(_o.position); _d.set(l.x, l.y, l.z).sub(_p); const n = _d.length() || 0.01; _o.position.copy(_p).addScaledVector(_d, 0.5); _o.quaternion.setFromUnitVectors(UP, _d.multiplyScalar(1 / n)); _o.scale.set(1, n, 1); _o.updateMatrix(); R.setMatrixAt(R.count++, _o.matrix); }
    this.sets.forEach(o => { if (o.none) return; o.visible = o.count > 0; o.instanceMatrix.needsUpdate = true; if (o.instanceColor) o.instanceColor.needsUpdate = true; });
  }

  // ---------- lifting and throwing ----------
  near(p, reach = 1.35) { let best = null, bd = reach; for (const t of this.list) { const b = t.b; if (!t.k.lift || b.off || b.away || b.mass > 9) continue; const d = Math.hypot(b.p.x - p.x, b.p.z - p.z) - Math.min(b.R0, 0.5); if (d < bd && b.p.y > p.y - 0.4 && b.p.y < p.y + 1.7) { bd = d; best = t; } } return best; }
  lift(t, who) { const b = t.b, o = mesh(geoOf(t.kind), t.tone ? toned(matOf(t.kind), t.tone) : matOf(t.kind)); const s = t.r0 ? b.r / t.r0 : 1; o.scale.setScalar(s); b.off = true; this.E.wakeNear(b); who.carry(o, 1.62 + (t.k.shape === 'box' ? t.k.hy : b.r)); this.held = { t, o, who }; sfx.jump2(); who.actor.anim.boing(0.25); }
  // the pet puts the same work into every throw, so a heavy thing flies less far than a light one, and pushes the pet back as hard as it is pushed
  toss(gentle) {
    const H = this.held; if (!H) return; const { t, who } = H, B = who.body, b = t.b, s = Math.sin(B.yaw), c = Math.cos(B.yaw), up = t.k.shape === 'box' ? t.k.hy : b.r; who.drop(); this.held = null; b.off = false; b.asleep = false;
    if (gentle) { const x = B.p.x + s * (0.62 + b.R0 * 0.75), z = B.p.z + c * (0.62 + b.R0 * 0.75), feet = B.p.y + 1.9, y = Math.max(this.E.ground.height(x, z, feet), this.W.solids.floor(x, z, feet, 0.3, 0, _h), this.under(x, z, feet, 0.1, 0) ? this.top : -9); this.E.place(b, x, y + up + 0.02, z, B.yaw); sfx.land(); return; }
    const v = Math.min(11, Math.sqrt(2 * 95 / b.mass)); this.E.place(b, B.p.x + s * 0.45, B.p.y + 1.62 + up, B.p.z + c * 0.45, B.yaw); b.pass = this.me && this.me.b; this.E.push(b, b.mass * (B.v.x + s * v * 0.86), b.mass * v * 0.5, b.mass * (B.v.z + c * v * 0.86)); b.w.x = c * 5; b.w.z = -s * 5; B.v.x -= s * v * b.mass / PET.mass; B.v.z -= c * v * b.mass / PET.mass; sfx.whoosh ? sfx.whoosh() : sfx.jump2(); who.actor.anim.play('kick', 0.25); setTimeout(() => { b.pass = null; }, 350);
  }
  // is one right in front of its nose, nearer than anything else it could use here?
  facing(who) { const p = who.p, y = who.body.yaw, t = this.near(p, 0.62); return !!t && (t.b.p.x - p.x) * Math.sin(y) + (t.b.p.z - p.z) * Math.cos(y) > 0.2; }
  // what the button offers beside a loose thing, or with one overhead
  offer(who) {
    const H = this.held, B = who.body; if (H && who.held === H.o) { const gentle = H.t.k.stack && B.speed < 1; return { icon: gentle ? 'hand' : 'ball', label: gentle ? 'Put down' : 'Throw', act: () => this.toss(gentle), loose: true }; }
    if (who.held || !B.ground) return null; const t = this.near(who.p); return t ? { icon: 'lift', label: 'Pick up', act: () => this.lift(t, who), loose: t } : null;
  }
}
export const groundOf = T => ({ height: (x, z) => T.height(x, z), normal: (x, z, n) => T.normal(x, z, n), mat: (x, z) => T.maskAt(x, z, 2) > 0.5 ? MAT.snow : T.maskAt(x, z, 1) > 0.5 ? MAT.sand : T.maskAt(x, z, 3) > 0.5 || T.slope(x, z) < 0.75 ? MAT.rock : MAT.grass });
const toneMat = {}; const toned = (m, c) => { if (!toneMat[c]) { toneMat[c] = m.clone(); toneMat[c].defines = m.defines; toneMat[c].onBeforeCompile = m.onBeforeCompile; toneMat[c].customProgramCacheKey = m.customProgramCacheKey; toneMat[c].color.set(c); } return toneMat[c]; };
let rG = null; const ropeG = () => rG || (rG = new Builder().add(G.cyl(0.028, 0.028, 1, 6), ['#b08a52', '#e6c890']).build());
const LEG = 2.6, breeze = (p, t, out) => windAt(p.x, p.z, t, out);
const _o = new THREE.Object3D(), _p = new V3(), _d = new V3(), _c = new THREE.Color(), UP = new V3(0, 1, 0), _h = { o: null };
