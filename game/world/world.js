// The island as one object: ground, sky, solid things, places you can use, and the wind that lifts a glider.
import { THREE, U, clamp, smooth, Builder, G, mat, mesh, col } from '../gfx/core.js';
import { Terrain } from './terrain.js';
import { Sky } from './sky.js';
import { dress, matStill, matGlow, LAMPS } from './props.js';
import { Glow, paintTile } from './glow.js';
import { Grass } from './grass.js';
import { Strings } from './strings.js';
import { dressSeason } from './season.js';
import { fountainWater } from './water.js';
import { Life } from './life.js';
import { PLACES, ZONES, MESAS, ISLETS } from './layout.js';
import { Solids } from './collide.js';
import { height as swell } from '../physics/waves.js';

// columns of rising wind: x, z, radius, top height
export const DRAFTS = [[52, 10, 2.6, 13], [76, 8, 2.8, 17], [93, 9, 2.6, 26], [66, -8, 2.4, 20], [-5, -24, 2.4, 17], [-70, 26, 2.4, 11], [-20, 60, 2.6, 13], [14, 94, 2.6, 12], [30, 24, 2.4, 13], [-34, -34, 2.6, 24]];
export class World {
  constructor(quality) {
    U.tile.value = paintTile(); this.scene = new THREE.Scene(); this.T = new Terrain(); this.quality = quality;
    this.sky = new Sky(this.scene, this.T, { shadowSize: quality > 1 ? 2048 : 1024 }); const t = this.T.mesh(); this.scene.add(t); this.ground3 = t;
    const d = dress(this.scene, this.T); Object.assign(this, { solids: d.solids, nodes: d.nodes, batch: d.batch, shakes: d.shakes, nearby: d.nearby }); this.grass = new Grass(this.scene, this.T);
    const [fx, fz] = PLACES.fountain, [hx, hz] = PLACES.clubhouse, st = new Strings(), top = (x, z, h) => [x, this.T.height(x, z) + h, z]; this.scene.add(fountainWater(fx, this.nodes.fountain.position.y, fz));
    // lights over the square: from the eaves of the clubhouse to the lamps, and round the sides, so that nothing hangs across the view from behind the pet
    [[-3.3, -4.4], [3.3, 4.4]].forEach(([e, l]) => st.hang(top(hx + e, hz + 3.95, 3.72), top(l, 8.8, 2.86), { sag: 0.75 })); st.hang(top(-4.4, 8.8, 2.86), top(-10.5, 4.2, 2.86), { sag: 0.5 }); st.hang(top(4.4, 8.8, 2.86), top(11, 2.8, 2.86), { sag: 0.5 });
    const xmas = this.xmas = dressSeason(this, st, { still: matStill, glow: matGlow }), more = d.gems.map(([x, z]) => [x, z, 2.7, 0.75, 0.75, 'magic']); if (xmas) more.push(...xmas.lights); st.build(this.scene, matStill);
    this.glow = new Glow(this.T, this.solids, [...LAMPS.map(([x, z]) => [x, z, 5.6, 1, 2.62]), ...more], [...st.halos(), ...(xmas ? xmas.glows : [])]); this.isle = this.glow.tex; this.scene.add(this.glow.mesh()); this.life = new Life(this);
    this.spots = []; this.time = 0; this.drafts(); this.melts();
  }
  ground(x, z) { return this.T.height(x, z); }
  water(x, z) { const h = this.T.height(x, z); return h < 0 ? swell(x, z, U.time.value, -h) : 0; } // how high the water stands there now
  blocks(x, y, z) { if (this.T.height(x, z) > y - 0.25) return true; const l = this.solids.near(x, z); for (const o of l) { if (o.off || o.ghost || o.tree || o.R < 0.9 || y > o.y1 || y < o.y0 || (o.y1 - o.y0) < 1.2) continue; if (Solids.side(o, x, z, _t) < 0.2) return true; } return false; }
  lift(p) { for (const d of DRAFTS) { const k = Math.hypot(p.x - d[0], p.z - d[1]); if (k < d[2] + 0.6 && p.y < d[3]) return 6.5 * smooth(d[3], d[3] - 4, p.y) + 0.6; } return 0; }
  drafts() { // swirling ribbons show where the wind lifts
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uTime: U.time }, vertexShader: 'varying vec2 vUv; varying float vH; void main(){ vUv = uv; vH = position.y; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }', fragmentShader: 'varying vec2 vUv; uniform float uTime; void main(){ float t = fract( vUv.y * 2.4 + vUv.x * 2.0 - uTime * 0.55 ); float b = smoothstep( 0.0, 0.10, t ) * smoothstep( 0.30, 0.12, t ); float a = b * smoothstep( 0.0, 0.12, vUv.y ) * smoothstep( 1.0, 0.55, vUv.y ); gl_FragColor = vec4( 1.0, 1.0, 1.0, a * 0.62 ); }' });
    this.draftMesh = DRAFTS.map(([x, z, r, top]) => { const y = Math.max(0, this.T.height(x, z)), h = top - y, o = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.1, r * 0.8, h, 28, 1, true), m); o.position.set(x, y + h / 2, z); o.renderOrder = 6; o.visible = false; this.scene.add(o); const b = new Builder(); for (let i = 0; i < 9; i++) { const a = i * 0.7; b.add(G.sph(0.28, 8, 6), i % 2 ? '#ffffff' : '#cfe6ff', { p: [Math.cos(a) * r, 0.05, Math.sin(a) * r], s: [1, 0.55, 1] }); } const ring = mesh(b.build(), matStill, false); ring.position.set(x, y, z); this.scene.add(ring); return o; });
  }
  // only what is near the line from the camera to the pet gets the material that can melt away
  melts() {
    this.scene.updateMatrixWorld(true); this.melt = []; this.scene.traverse(o => { const solid = o.isMesh && o.material.userData && o.material.userData.solid; if (!solid) return; const s = o.isInstancedMesh ? o.boundingSphere : (o.geometry.boundingSphere || o.geometry.computeBoundingSphere(), o.geometry.boundingSphere.clone().applyMatrix4(o.matrixWorld)); this.melt.push({ o, soft: o.material, solid, x: s.center.x, y: s.center.y, z: s.center.z, r: s.radius + 1.5 }); });
  }
  melting(a, b, all) { const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, l = dx * dx + dy * dy + dz * dz || 1; for (const m of this.melt) { const k = clamp(((m.x - a.x) * dx + (m.y - a.y) * dy + (m.z - a.z) * dz) / l), x = a.x + dx * k - m.x, y = a.y + dy * k - m.y, z = a.z + dz * k - m.z; m.o.material = all ?? x * x + y * y + z * z < m.r * m.r ? m.soft : m.solid; } }
  // things you can do somewhere: {x, z, y, r, icon, label, act, when, pin}
  spot(s) { s.r = s.r || 2.2; if (s.y === undefined) s.y = this.T.height(s.x, s.z); this.spots.push(s); return s; }
  unspot(s) { const i = this.spots.indexOf(s); if (i >= 0) this.spots.splice(i, 1); }
  nearest(p) { let best = null, bd = 1e9; for (const s of this.spots) { if (s.when && !s.when()) continue; const d = Math.hypot(p.x - s.x, p.z - s.z); if (d < s.r && Math.abs(p.y - s.y) < (s.h || 2.4) && d - (s.first || 0) < bd) { bd = d - (s.first || 0); best = s; } } return best; }
  shakeNear(p, r = 1.5) { let b = null, bd = r; for (const c of this.shakes) { const d = Math.hypot(p.x - c.x, p.z - c.z) - c.r; if (d < bd && Math.abs(p.y - c.y0 - 1) < 2) { bd = d; b = c; } } return b; }
  update(dt, focus, cam) { this.time += dt; this.sky.update(dt, focus, cam); this.life.update(dt, focus); this.melting(cam.position, focus); this.gt = (this.gt || 0) - dt; if (this.gt < 0) { this.gt = 0.25; this.nearby(focus.x, focus.z); this.grass.update(cam.position.x, cam.position.z); } }
}
const _t = { nx: 0, nz: 0 };
export { PLACES, ZONES, MESAS, ISLETS, matStill, matGlow };
