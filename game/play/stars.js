// The 20 hidden Star Lights, the hearts to pick up, and the finder that always knows a good next step.
import { THREE, clamp, mesh, mat } from '../gfx/core.js';
import { THING, beam } from '../world/things.js';
import { heart3d } from '../world/models.js';
import { PATHS, PLACES, ISLETS, POND } from '../world/layout.js';
import { S, reward } from '../save.js';
import { sfx } from '../audio.js';

// h: metres above the ground there; y: exact height; need: Star Lights before it can be reached
export const HIDDEN = [
  { id: 'e-fountain', zone: 'green', x: 0, z: 13, y: 6.0, name: 'Splash star', hint: 'on top of the fountain' },
  { id: 'e-behind', zone: 'green', x: -15.6, z: -35.2, h: 0.9, name: 'Shy star', hint: 'behind the lighthouse' },
  { id: 'e-bridge', zone: 'green', x: 32, z: 4.6, y: 0.9, name: 'Troll star', hint: 'under the red bridge' },
  { id: 'e-balcony', zone: 'green', x: -12, z: -28.0, y: 19.9, need: 4, name: 'Balcony star', hint: 'on the lighthouse balcony' },
  { id: 'e-roof', zone: 'green', x: 0, z: -7, y: 11.6, need: 4, name: 'Mushroom roof star', hint: 'on the clubhouse roof' },
  { id: 'e-mushroom', zone: 'woods', x: -72, z: 14, h: 6.4, name: 'Bouncy star', hint: 'high above the big mushrooms' },
  { id: 'e-treehouse', zone: 'woods', x: -78, z: -17, h: 6.2, name: 'Treehouse star', hint: 'up in the treehouse' },
  { id: 'e-pond', zone: 'woods', x: POND[0], z: POND[1], y: 1.0, name: 'Lily star', hint: 'in the middle of the pond' },
  { id: 'e-tree', zone: 'woods', x: -52, z: -8, tree: true, name: 'Sleepy tree star', hint: 'stuck in a tree. Give it a shake' },
  { id: 'e-pier', zone: 'beach', x: -10, z: 94.6, h: 0, y: 2.1, name: 'Pier star', hint: 'at the end of the long pier' },
  { id: 'e-islet', zone: 'beach', x: 1, z: 111, h: 1, name: 'Island star', hint: 'on the little island out at sea' },
  { id: 'e-far', zone: 'beach', x: -51.4, z: 92, h: 1, name: 'Faraway star', hint: 'on the far little island' },
  { id: 'e-dig', zone: 'beach', x: -34, z: 72, dig: true, name: 'Buried star', hint: 'under the red X in the sand' },
  { id: 'e-mesa', zone: 'canyon', x: 88, z: 2, h: 1, need: 4, name: 'Tallest rock star', hint: 'on top of the tallest rock' },
  { id: 'e-arch', zone: 'canyon', x: 96, z: -2, h: 6.2, need: 4, name: 'Arch star', hint: 'on top of the stone arch' },
  { id: 'e-table', zone: 'canyon', x: 70, z: -22, h: 1, need: 4, name: 'Table rock star', hint: 'on the wide flat rock' },
  { id: 'e-corner', zone: 'canyon', x: 97, z: 30, h: 1, name: 'Corner star', hint: 'in the far corner of the canyon' },
  { id: 'e-summit', zone: 'peak', x: 0, z: -72.6, h: 1, name: 'Top star', hint: 'at the very top of Snowcap Peak' },
  { id: 'e-ledge', zone: 'peak', x: -36.5, z: -62, h: 1, name: 'Ledge star', hint: 'on the bend of the mountain path' },
  { id: 'e-back', zone: 'peak', x: 24, z: -98, h: 1, name: 'Snowy star', hint: 'round the back of the mountain' },
];
const CLUSTERS = [ // extra hearts: rings and arcs [x, z, n, radius, lift]
  [0, 13, 8, 4.6, 0], [32, 4.6, 6, 5, 1.6], [15, 22, 6, 4, 0], [-60, 34, 8, 9.5, 0], [2, 112, 6, 3, 0], [-30, 104, 6, 3, 0], [26, 108, 6, 2.6, 0], [18, 70, 8, 6.6, 0], [74, 6, 8, 4, 0], [58, -16, 6, 4, 0], [70, -22, 8, 5, 0], [80, 18, 6, 5, 0], [66, 26, 6, 4, 0], [0, -76, 8, 4.4, 0], [-78, -14, 8, 2.9, 5.2], [-46, -22, 6, 5, 0], [-10, 88, 5, 1, 1.1], [-20, 24, 6, 4, 0],
];
export class Stars {
  constructor(W, fx) {
    this.W = W; this.fx = fx; this.list = []; this.t = 0; const T = W.T;
    HIDDEN.forEach(d => { const it = { ...d, y: d.y ?? T.height(d.x, d.z) + (d.h ?? 1) }; if (d.tree) { const c = W.shakes.filter(c => c.tree && c.tree !== 'palm').sort((a, b) => Math.hypot(a.x - d.x, a.z - d.z) - Math.hypot(b.x - d.x, b.z - d.z))[0]; it.x = c.x; it.z = c.z; it.col = c; it.y = c.y1 + 1.2; it.hidden = true; } if (d.dig) it.hidden = true; it.got = S.stars.includes(d.id); this.list.push(it); if (!it.got) this.make(it); });
    this.beam = beam('#ffe27a'); this.beam.visible = false; W.scene.add(this.beam); this.hearts();
  }
  make(it) { const o = it.o = THING.star(); o.position.set(it.x, it.y, it.z); o.visible = !it.hidden; this.W.scene.add(o); }
  // makes a new star appear, for quests and prizes
  free(it) { it.hidden = false; if (it.o) it.o.visible = true; }
  hearts() {
    const T = this.W.T, pts = [], put = (x, z, y) => pts.push([x, y, z]); PATHS.forEach((p, i) => { const c = T.curves.paths[i]; for (let k = 6; k < c.length - 4; k += 14) for (let q = 0; q < 4 && k + q * 2 < c.length; q++) { const a = c[k + q * 2]; put(a[0], a[1], T.height(a[0], a[1]) + 0.75 + Math.sin(q / 3 * Math.PI) * 0.5); } });
    const t = T.curves.trail; for (let k = 8; k < t.length - 4; k += 13) for (let q = 0; q < 3; q++) { const a = t[Math.min(t.length - 1, k + q * 2)]; put(a[0], a[1], T.height(a[0], a[1]) + 0.8); }
    CLUSTERS.forEach(([x, z, n, r, up]) => { for (let i = 0; i < n; i++) { const a = i / n * 6.283, X = x + Math.cos(a) * r, Z = z + Math.sin(a) * r; put(X, Z, Math.max(0.1, T.height(X, Z)) + 0.8 + up); } });
    this.hp = pts.filter(p => p[1] > 0.3).map(p => ({ x: p[0], y: p[1], z: p[2], off: 0, ph: Math.random() * 6 })); const o = this.hm = new THREE.InstancedMesh(heart3d(0.33, undefined, { seg: 26, rings: 3 }), mat({ glow: 0.34 }), this.hp.length); o.castShadow = true; o.frustumCulled = false; this.W.scene.add(o);
  }
  update(dt, p, on) {
    this.t += dt; const t = this.t; let hit = null;
    for (const it of this.list) { if (it.got || !it.o || it.hidden) continue; const dx = p.x - it.x, dz = p.z - it.z, d2 = dx * dx + dz * dz; it.o.visible = d2 < 120 * 120; it.o.rotation.y = t * 1.8; it.o.position.y = it.y + Math.sin(t * 2.4 + it.x) * 0.13; const s = 1 + Math.sin(t * 5) * 0.03; it.o.scale.setScalar(s); if (d2 < 900 && Math.random() < dt * 5) this.fx.sparkle(it.x + (Math.random() - 0.5) * 1.3, it.o.position.y + (Math.random() - 0.5) * 1.3, it.z + (Math.random() - 0.5) * 1.3, 1); if (on && d2 < 1.75 * 1.75 && Math.abs(p.y + 0.8 - it.y) < 1.75) hit = it; }
    // hearts
    this.clear = this.game && this.game.pair ? this.game.pair[2] ** 2 : 0; let ch = 0, k = 0; const n = this.hp.length; for (let i = 0; i < n; i++) { const h = this.hp[i]; if (h.off > 0) { h.off -= dt; } const dx = p.x - h.x, dz = p.z - h.z, near = dx * dx + dz * dz; if (h.off <= 0 && on && near < 1.5 && Math.abs(p.y + 0.7 - h.y) < 1.5) { h.off = 200; ch++; sfx.heart(); this.fx.hearts(h.x, h.y, h.z, 3); reward(1); } if (h.off > 0 || near > 4900 || near < this.clear) continue; const s = Math.min(1, (4900 - near) / 900); _q.setFromAxisAngle(_up, t * 2 + h.ph); _m.compose(_p.set(h.x, h.y + Math.sin(t * 2.6 + h.ph) * 0.09, h.z), _q, _s.setScalar(s)); this.hm.setMatrixAt(k++, _m); } this.hm.count = k; // only the ones round the pet are drawn
    this.hm.instanceMatrix.needsUpdate = true;
    return hit;
  }
  take(it) { it.got = true; if (it.o) { this.W.scene.remove(it.o); it.o.geometry.dispose(); it.o = null; } }
  // the closest hidden star you can already reach
  next(p, zone) { const n = S.stars.length; let b = null, bd = 1e9; for (const it of this.list) { if (it.got || (it.need || 0) > n) continue; const d = Math.hypot(p.x - it.x, p.z - it.z) + (zone && it.zone !== zone ? 60 : 0); if (d < bd) { bd = d; b = it; } } return b; }
  point(x, y, z) { this.beam.visible = x !== undefined; if (this.beam.visible) this.beam.position.set(x, y, z); }
}
const _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);
export const GEAR = [ // what the lighthouse gives back as it gets brighter
  { n: 4, id: 'glider', icon: 'glider', name: 'Glider', text: 'Jump, then hold Jump to glide. White wind rings lift you up high!' },
  { n: 10, id: 'boots', icon: 'boots', name: 'Bunny Boots', text: 'Jump again in the air for a double jump!' },
  { n: 18, id: 'zoom', icon: 'bolt', name: 'Zoom Paws', text: 'Press the lightning button to zoom!' },
  { n: 28, id: 'triple', icon: 'cloud', name: 'Cloud Steps', text: 'Now you can jump three times in a row!' },
  { n: 38, id: 'rainbow', icon: 'rainbow', name: 'Rainbow Trail', text: 'A rainbow follows you wherever you run. It is yours to keep!' },
  { n: 50, id: 'festival', icon: 'lighthouse', name: 'The Star Festival', text: 'Every light is home. Fireworks over the whole island!' },
];
