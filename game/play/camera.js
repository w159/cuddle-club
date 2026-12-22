// The follow camera: settles behind the pet by itself, lifts over hills, and can be sent to shots.
import { THREE, clamp, damp, dampAngle, lerp } from '../gfx/core.js';
const UP = new THREE.Vector3(0, 1, 0), TAU = Math.PI * 2, wrap = a => a - TAU * Math.round(a / TAU);
export class Rig {
  constructor(cam, world) { this.cam = cam; this.w = world; this.yaw = 0; this.pitch = 0.34; this.dist = 8; this.wantDist = 8; this.look = new THREE.Vector3(); this.pos = new THREE.Vector3(); this.manual = 0; this.shake = 0; this.shot = null; this.y = 0; this.k = 1; this.fov = 50; this.mode = 'behind'; this.spin = 0; this.backT = 0; this.ref = 0; this.thumb = null; this.anchor = 0; }
  aspect(a) { this.k = a < 1 ? 1.24 : a < 1.4 ? 1.06 : 1; this.fovBase = a < 1 ? 60 : 48; this.cam.aspect = a; this.cam.updateProjectionMatrix(); }
  // hold a fixed view: from, at, and how fast to get there
  cut(from, at, { speed = 3, fov = 40, snap = false } = {}) { this.shot = { from: new THREE.Vector3(...from), at: new THREE.Vector3(...at), speed, fov }; if (snap) { this.pos.copy(this.shot.from); this.look.copy(this.shot.at); this.apply(); } }
  free() { if (this.shot) this.manual = 0.6; this.shot = null; } // a moment to look before the camera swings round
  // Which way is "up" for the stick. It means the camera's way whenever the thumb goes somewhere new. While the thumb rests, the
  // way it pointed is kept, so the pet runs straight on as the camera swings in behind it instead of running in circles. Once the
  // camera has swung away from what the thumb meant (`kept`), small wobbles of the thumb do nothing: only a clear move does.
  steer(dt, inp) {
    if (this.mode !== 'behind' || this.shot || Math.hypot(inp.x, inp.y) < 0.12) { this.thumb = null; this.ref = this.yaw; return this.yaw; }
    const t = Math.atan2(inp.x, -inp.y); if (this.thumb === null) { this.ref = this.yaw; this.thumb = this.anchor = t; this.kept = false; }
    const by = wrap(t - this.thumb), off = Math.abs(wrap(this.ref - this.yaw)); this.thumb = t;
    if (Math.abs(wrap(t - this.anchor)) > 0.52) { this.ref = this.yaw; this.anchor = t; this.kept = false; return this.ref; }
    this.kept = off > (this.kept ? 0.1 : 0.3); if (this.kept) this.ref += by;
    this.anchor += wrap(t - this.anchor) * (1 - Math.exp(-dt / 0.35)); return this.ref;
  }
  // swing in behind the pet, easing in and out, while it runs and after it stops
  settle(dt, body, sp) {
    let d = wrap(body.yaw + Math.PI - this.yaw); const run = sp > 0.8, far = Math.abs(d) > 2.2;
    if (Math.abs(d) > 2.6 && Math.abs(this.spin) > 0.1) d = Math.abs(d) * Math.sign(this.spin); // half way round, keep to the side it started
    this.backT = far ? this.backT + dt : 0; const wait = this.manual > (run ? 0 : -1.6) || (far && this.backT < 0.4 && Math.abs(this.spin) < 0.05); // turning back for a moment does not throw the view about
    const top = run ? 2.2 : 1.7; this.spin = damp(this.spin, wait ? 0 : clamp(d * 2.6, -top, top), 6, dt); this.yaw += this.spin * dt;
    if (!wait) this.pitch = damp(this.pitch, body.gliding ? 0.42 : 0.34, 0.6, dt);
  }
  snap(body) { this.spin = this.backT = this.manual = 0; this.thumb = null; this.yaw = body.yaw + Math.PI; this.y = body.p.y; this.update(0.001, body, { camX: 0, camY: 0, zoom: 0 }, true); }
  apply(dt = 0) { this.cam.position.copy(this.pos); if (this.shake > 0.001) { this.cam.position.x += (Math.random() - 0.5) * this.shake; this.cam.position.y += (Math.random() - 0.5) * this.shake; this.shake *= Math.exp(-7 * dt); } this.cam.up.copy(UP); this.cam.lookAt(this.look); }
  update(dt, body, input, snap = false) {
    if (this.shot) { const s = this.shot, k = 1 - Math.exp(-s.speed * dt); this.pos.lerp(s.from, k); this.look.lerp(s.at, k); this.setFov(s.fov * (this.cam.aspect < 1 ? 1.35 : 1), dt); this.apply(dt); input.camX = input.camY = 0; return; }
    const p = body.p, sp = Math.hypot(body.v.x, body.v.z);
    if (input.camX || input.camY || input.drag) { const by = input.camX * 0.0062; this.yaw -= by; this.ref -= by; this.spin = 0; this.pitch = clamp(this.pitch + input.camY * 0.0042, -0.12, 1.15); this.manual = 1.1; input.camX = input.camY = 0; }
    if (input.zoom) { this.wantDist = clamp(this.wantDist + input.zoom, 4.5, 14); input.zoom = 0; }
    this.manual -= dt;
    if (this.mode === 'behind') this.settle(dt, body, sp); else this.spin = 0;
    if (this.mode === 'calm' && this.manual < 0 && sp > 1.5) { // games played in one small spot: drift round gently, more when the pet runs sideways, never when it runs at the camera
      const d = wrap(body.yaw + Math.PI - this.yaw), side = Math.abs(Math.sin(d)); this.yaw += clamp(d, -1, 1) * side * dt * (body.gliding ? 1.5 : 1.05) * Math.min(1, sp / 6); this.pitch = damp(this.pitch, body.gliding ? 0.42 : 0.34, 0.6, dt); }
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
