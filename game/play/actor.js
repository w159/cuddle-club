// A pet in the world: model, clothes, animation and where it stands. The player, friends and her other pets all use this.
import { THREE, damp, dampAngle, clamp, lerp, G, Builder, mat, mesh, shade } from '../gfx/core.js';
import { buildPet } from '../pet/model.js';
import { dressPet } from '../pet/items.js';
import { Animator } from '../pet/anim.js';
import { leaf } from '../world/models.js';
import { sfx } from '../audio.js';
import { A } from '../app.js';

export class Actor {
  constructor(pet, scene, { shadow = true, scale = 1 } = {}) {
    this.pet = pet; this.scene = scene; this.scale = scale; this.g = new THREE.Group(); this.inner = new THREE.Group(); this.inner.position.y = 0.6; this.g.add(this.inner); scene.add(this.g); this.yaw = 0; this.speed = 0; this.vy = 0; this.shadow = shadow; this.blob = new THREE.Mesh(blobG, blobM); this.blob.renderOrder = 1; this.blob.position.y = 0.04; this.g.add(this.blob); this.floor = null; this.build();
  }
  build() {
    const old = this.P; if (old) { this.inner.remove(old.root); old.dispose(); }
    this.P = buildPet(this.pet, { shadow: this.shadow }); dressPet(this.P, this.pet); this.P.root.position.y = -0.6; this.inner.add(this.P.root); const a = this.anim; this.anim = new Animator(this.P); this.anim.inner = this.inner; if (a) { this.anim.pose = a.pose; this.anim.mood = a.mood; } this.size = this.P.size * this.scale; this.g.scale.setScalar(this.scale);
  }
  redress() { dressPet(this.P, this.pet); }
  at(x, y, z, yaw) { this.g.position.set(x, y, z); if (yaw !== undefined) { this.yaw = yaw; this.g.rotation.y = yaw; } return this; }
  get p() { return this.g.position; }
  head(o = new THREE.Vector3()) { return this.P.j.skull.getWorldPosition(o); }
  faceTo(x, z, dt, k = 8) { this.yaw = dampAngle(this.yaw, Math.atan2(x - this.p.x, z - this.p.z), k, dt); }
  lookAt(v) { if (!v) { this.anim.wantYaw = this.anim.wantPitch = 0; return; } const h = this.head(_v), dx = v.x - h.x, dy = v.y - h.y, dz = v.z - h.z; let a = (Math.atan2(dx, dz) - this.yaw) % (Math.PI * 2); if (a > Math.PI) a -= Math.PI * 2; if (a < -Math.PI) a += Math.PI * 2; this.anim.wantYaw = Math.abs(a) > 2 ? 0 : a; this.anim.wantPitch = -clamp(Math.atan2(dy, Math.hypot(dx, dz)), -0.5, 0.5); }
  // a soft round shadow right under the feet: it ties the pet to the ground, shows where a jump will land, and stands in when real shadows are off
  blobAt() { const h = this.floor === null ? 0 : Math.max(0, this.p.y - this.floor), k = A.tier === 0 ? 1 : lerp(0.62, 1, clamp(h * 1.5)); this.blob.position.y = 0.05 - h; this.blob.scale.setScalar(Math.max(0.55, k - h * 0.05 - Math.max(0, this.anim.cur.hop - 0.08) * 0.8)); }
  update(dt, turn = 0) { this.blobAt(); this.g.rotation.y = this.yaw; this.anim.speed = this.speed; this.anim.vy = this.vy; this.anim.update(dt, { turn }); if (this.P.wings) { const f = Math.sin(this.anim.t * (this.vy ? 16 : 3)) * (this.vy ? 0.7 : 0.18); this.P.wings.forEach((w, i) => { w.rotation.y = (i ? -1 : 1) * (0.35 + f); }); } }
  say() { sfx.voice(this.pet.species); }
  remove() { this.scene.remove(this.g); this.P.dispose(); if (this.P.worn) this.P.worn.forEach(o => o.traverse(q => q.geometry && q.geometry.dispose())); }
}
const _v = new THREE.Vector3(), blobG = new THREE.PlaneGeometry(1.5, 1.5).rotateX(-Math.PI / 2), blobM = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, vertexShader: 'varying vec2 v; void main(){ v = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }', fragmentShader: 'varying vec2 v; void main(){ gl_FragColor = vec4( 0.08, 0.13, 0.24, 0.34 * smoothstep( 0.72, 0.22, length( v ) ) ); }' });

// ---------- gliders: held overhead with both hands ----------
const two = mat({ side: THREE.DoubleSide });
export const GLIDER = {
  leaf: () => { const b = new Builder(); b.add(leaf(1.5, 2.5), ['#2f9a5b', '#9be25c'], { p: [0, 0.18, -1.2], r: [Math.PI / 2 - 0.12, 0, 0] }); b.add(G.tube([[0, 0.1, -1.2], [0, 0.32, 0], [0, 0.14, 1.25]], 0.035, 12, 6), '#e7f7b5'); b.add(G.tube([[0, -0.1, 0], [0, 0.3, 0]], 0.04, 4, 6), '#3f9a4d'); return b; },
  umbrella: () => { const b = new Builder(); b.add(new THREE.SphereGeometry(1.25, 24, 8, 0, Math.PI * 2, 0, 1.15), (x, y, z) => (Math.floor((Math.atan2(x, z) + Math.PI) / (Math.PI / 4)) % 2 ? new THREE.Color('#fff6e8') : new THREE.Color('#ff5c8a')), { p: [0, -0.45, 0], s: [1, 0.75, 1] }); b.add(G.cyl(0.035, 0.035, 0.9, 8), '#8f5b3d', { p: [0, 0.05, 0] }); b.add(G.sph(0.07, 8, 6), '#ffc53d', { p: [0, 0.54, 0] }); return b; },
  kite: () => { const b = new Builder(), s = new THREE.Shape(); s.moveTo(0, 1.1); s.lineTo(1.35, 0); s.lineTo(0, -1.3); s.lineTo(-1.35, 0); s.closePath(); b.add(G.ext(s, 0.03, 0.01), (x, y) => new THREE.Color(x > 0 === y > 0 ? '#ff6f59' : x > 0 ? '#ffc53d' : '#38a9f5'), { r: [Math.PI / 2 - 0.1, 0, 0], p: [0, 0.2, 0] }); b.add(G.tube([[0, 0.25, 1.05], [0, 0.35, 0], [0, 0.1, -1.25]], 0.035, 10, 6), '#fff'); b.add(G.tube([[-1.3, 0.2, 0], [0, 0.32, 0], [1.3, 0.2, 0]], 0.035, 10, 6), '#fff'); for (let i = 0; i < 4; i++) b.add(G.sph(0.09, 8, 6), ['#ff6f59', '#ffc53d', '#38a9f5', '#35c081'][i], { p: [0, 0.1 - i * 0.05, -1.45 - i * 0.26], s: [1.6, 0.5, 0.8] }); return b; },
  dragon: () => { const b = new Builder(); [-1, 1].forEach(s => { const w = new THREE.Shape(); w.moveTo(0, 0.3); w.quadraticCurveTo(0.9, 0.95, 1.9, 0.35); w.quadraticCurveTo(1.45, 0.05, 1.4, -0.45); w.quadraticCurveTo(1.0, -0.2, 0.85, -0.75); w.quadraticCurveTo(0.5, -0.3, 0, -0.6); w.closePath(); b.add(G.ext(w, 0.05, 0.02), ['#1f9560', '#7ee08c'], { r: [Math.PI / 2 - 0.1, 0, 0], p: [0, 0.2, 0], s: [s, 1, 1] }); [[1.9, 0.35], [1.4, -0.45], [0.85, -0.75]].forEach(([x, z]) => b.add(G.tube([[0, 0.24, 0.25], [x * 0.55 * s, 0.34, (z + 0.3) * 0.5 + 0.15], [x * s, 0.2, z]], 0.035, 8, 6), '#14704a')); }); return b; },
  cloud: () => { const b = new Builder(); [[0, 0.35, 0, 0.6], [0.6, 0.25, 0.05, 0.45], [-0.6, 0.25, 0.05, 0.45], [0.25, 0.3, 0.45, 0.42], [-0.2, 0.3, -0.45, 0.45], [1.0, 0.16, 0, 0.28], [-1.0, 0.16, 0, 0.28]].forEach(([x, y, z, r]) => b.add(G.sph(r, 14, 10), ['#dbe9fb', '#ffffff'], { p: [x, y, z], s: [1, 0.72, 1] })); return b; },
  lantern: () => { const b = new Builder(), prof = t => 0.3 + 0.56 * Math.pow(Math.sin(Math.min(1, t * 0.86 + 0.02) * Math.PI), 0.8) * (0.72 + 0.5 * t), pts = Array.from({ length: 19 }, (_, i) => [i === 18 ? 0 : prof(i / 18) * (i > 14 ? Math.sqrt(1 - ((i - 14) / 4) ** 2) : 1), i / 18 * 1.5]), Y = 0.15; b.add(G.lathe(pts, 32), (x, y) => new THREE.Color('#fff0b0').lerp(new THREE.Color('#ff9a5c'), Math.min(1, Math.max(0, y / 1.5))), { p: [0, Y, 0] }); for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; b.add(G.tube(pts.filter((q, i) => i % 3 === 0).map(([r, y]) => [Math.cos(a) * (r + 0.005), y + Y, Math.sin(a) * (r + 0.005)]), 0.022, 18, 5), '#c98a3c'); } b.add(G.tor(0.31, 0.045, 8, 24), '#a8702c', { p: [0, Y, 0], r: [Math.PI / 2, 0, 0] }); [0, 1.57, 3.14, 4.71].forEach(a => b.add(G.tube([[Math.cos(a) * 0.3, Y, Math.sin(a) * 0.3], [0, -0.12, 0]], 0.02, 4, 5), '#a8702c')); b.add(G.sph(0.12, 12, 8), '#fff6c8', { p: [0, 0.3, 0], s: [1, 1.5, 1] }); return b; },
};
export function gliderMesh(id) { const g = (GLIDER[id] || GLIDER.leaf)().build(); if (id === 'dragon') g.computeVertexNormals(); return mesh(g, two); }
