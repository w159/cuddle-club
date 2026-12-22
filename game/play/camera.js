// The follow camera: sits behind the pet, drifts round as you run, lifts over hills, and can be sent to shots.
import { THREE, clamp, damp, dampAngle, lerp } from '../gfx/core.js';
const UP = new THREE.Vector3(0, 1, 0);
export class Rig {
  constructor(cam, world) { this.cam = cam; this.w = world; this.yaw = 0; this.pitch = 0.34; this.dist = 8; this.wantDist = 8; this.look = new THREE.Vector3(); this.pos = new THREE.Vector3(); this.manual = 0; this.shake = 0; this.shot = null; this.y = 0; this.k = 1; this.fov = 50; }
  aspect(a) { this.k = a < 1 ? 1.24 : a < 1.4 ? 1.06 : 1; this.fovBase = a < 1 ? 60 : 48; this.cam.aspect = a; this.cam.updateProjectionMatrix(); }
  // hold a fixed view: from, at, and how fast to get there
  cut(from, at, { speed = 3, fov = 40, snap = false } = {}) { this.shot = { from: new THREE.Vector3(...from), at: new THREE.Vector3(...at), speed, fov }; if (snap) { this.pos.copy(this.shot.from); this.look.copy(this.shot.at); this.apply(); } }
  free() { this.shot = null; }
  snap(body) { this.yaw = body.yaw + Math.PI; this.y = body.p.y; this.update(0.001, body, { camX: 0, camY: 0, zoom: 0 }, true); }
  apply(dt = 0) { this.cam.position.copy(this.pos); if (this.shake > 0.001) { this.cam.position.x += (Math.random() - 0.5) * this.shake; this.cam.position.y += (Math.random() - 0.5) * this.shake; this.shake *= Math.exp(-7 * dt); } this.cam.up.copy(UP); this.cam.lookAt(this.look); }
  update(dt, body, input, snap = false) {
    if (this.shot) { const s = this.shot, k = 1 - Math.exp(-s.speed * dt); this.pos.lerp(s.from, k); this.look.lerp(s.at, k); this.setFov(s.fov * (this.cam.aspect < 1 ? 1.35 : 1), dt); this.apply(dt); input.camX = input.camY = 0; return; }
    const p = body.p, sp = Math.hypot(body.v.x, body.v.z);
    if (input.camX || input.camY) { this.yaw -= input.camX * 0.0062; this.pitch = clamp(this.pitch + input.camY * 0.0042, -0.12, 1.15); this.manual = 1.6; input.camX = input.camY = 0; }
    if (input.zoom) { this.wantDist = clamp(this.wantDist + input.zoom, 4.5, 14); input.zoom = 0; }
    this.manual -= dt;
    if (this.manual < 0 && sp > 1.5) { // swing gently behind the pet, more when it runs sideways, never when it runs at the camera
      let d = (body.yaw + Math.PI - this.yaw) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; const side = Math.abs(Math.sin(d)); this.yaw += clamp(d, -1, 1) * side * dt * (body.gliding ? 1.5 : 1.05) * Math.min(1, sp / 6); this.pitch = damp(this.pitch, body.gliding ? 0.42 : 0.34, 0.6, dt); }
    this.y = snap ? p.y : damp(this.y, p.y, body.ground ? 7 : p.y < this.y ? 9 : 3.2, dt); if (Math.abs(this.y - p.y) > 5) this.y = p.y + Math.sign(this.y - p.y) * 5;
    const D = (this.wantDist + (body.gliding ? 2.5 : 0) + sp * 0.06) * this.k; this.dist = snap ? D : damp(this.dist, D, 3, dt);
    const at = _a.set(p.x + body.v.x * 0.10, this.y + 1.35, p.z + body.v.z * 0.10), dist0 = this.dist; let dist = this.dist, pit = this.pitch;
    // climb over hills instead of going through them
    for (let t = 1; t <= 6; t++) { const d = dist0 * t / 6, cq = Math.cos(this.pitch), x = at.x + Math.sin(this.yaw) * cq * d, z = at.z + Math.cos(this.yaw) * cq * d, need = Math.atan2(this.w.ground(x, z) + 1.1 - at.y, cq * d); if (need > pit) pit = Math.min(1.25, need); }
    this.lifted = snap ? pit : damp(this.lifted ?? pit, pit, pit > (this.lifted ?? pit) ? 9 : 2.2, dt); const P = this.lifted, cp = Math.cos(P);
    // pull in only when a cliff is in the way: buildings and trees melt away instead (see mat({fade}))
    for (let t = 1; t <= 8; t++) { const d = dist0 * t / 8; if (this.w.ground(at.x + Math.sin(this.yaw) * cp * d, at.z + Math.cos(this.yaw) * cp * d) > at.y + Math.sin(P) * d - 0.2) { dist = Math.max(3.2, d - dist0 / 8); break; } }
    this.near = snap ? dist : damp(this.near ?? dist, dist, dist < (this.near ?? dist) ? 14 : 2.5, dt);
    _b.set(at.x + Math.sin(this.yaw) * cp * this.near, at.y + Math.sin(P) * this.near, at.z + Math.cos(this.yaw) * cp * this.near); const g = Math.max(this.w.ground(_b.x, _b.z), -0.2) + 0.7; if (_b.y < g) _b.y = g;
    if (snap) { this.pos.copy(_b); this.look.copy(at); } else { this.pos.x = damp(this.pos.x, _b.x, 12, dt); this.pos.y = damp(this.pos.y, _b.y, 9, dt); this.pos.z = damp(this.pos.z, _b.z, 12, dt); this.look.x = damp(this.look.x, at.x, 14, dt); this.look.y = damp(this.look.y, at.y, 10, dt); this.look.z = damp(this.look.z, at.z, 14, dt); }
    this.setFov(this.fovBase + (body.gliding ? 7 : 0) + clamp((sp - 8) * 1.2, 0, 10), dt, snap); this.apply(dt);
  }
  setFov(f, dt, snap) { this.fov = snap ? f : damp(this.fov, f, 4, dt); if (Math.abs(this.cam.fov - this.fov) > 0.05) { this.cam.fov = this.fov; this.cam.updateProjectionMatrix(); } }
}
const _a = new THREE.Vector3(), _b = new THREE.Vector3();
