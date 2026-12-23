// The follow camera. Three rules keep it out of the player's way:
// 1. A push means the same thing at every moment: up is away from the camera, right is right on the screen. steer() hands out the camera's way and nothing else.
// 2. While the pet runs, the view only drifts round after it, slowly and never when it runs at the camera, so the pet curves gently and no push is fought.
// 3. The view comes all the way round behind the pet when it stands still, or when it walks by itself to a spot that was tapped.
import { THREE, clamp, damp, smooth, spring, wrap } from '../gfx/core.js';
import { F } from './feel.js';
const UP = new THREE.Vector3(0, 1, 0), TICK = 1 / 120;
export class Rig {
  constructor(cam, world) { this.cam = cam; this.w = world; this.yaw = 0; this.pitch = F.pitch; this.dist = this.wantDist = F.dist; this.look = new THREE.Vector3(); this.pos = new THREE.Vector3(); this.manual = 0; this.shake = 0; this.shot = null; this.y = 0; this.k = 1; this.fov = 50; this.mode = 'behind'; this.spin = 0; this.yV = 0; this.push = 0; this.rest = this.alone = 0; this.lag = new THREE.Vector3(); this.over = 0; this.offP = new THREE.Vector3(); this.offL = new THREE.Vector3(); this.mine = new THREE.Vector3(); }
  aspect(a) { this.k = a < 1 ? 1.24 : a < 1.4 ? 1.06 : 1; this.fovBase = a < 1 ? 60 : 48; this.cam.aspect = a; this.cam.updateProjectionMatrix(); }
  // hold a fixed view: from, at, and how fast to get there
  cut(from, at, { speed = 3, fov = 40, snap = false } = {}) { this.shot = { from: new THREE.Vector3(...from), at: new THREE.Vector3(...at), speed, fov }; if (snap) { this.pos.copy(this.shot.from); this.look.copy(this.shot.at); this.apply(); } }
  free() { if (this.shot) this.manual = 0.6; this.shot = null; } // a moment to look before the camera swings round
  // which way is "up" for the stick and the keys: always away from the camera, as it is seen right now
  steer(dt, inp) { this.push = Math.hypot(inp.x, inp.y); inp.wheel = !!F.wheel && this.mode === 'behind'; return this.yaw; }
  feel() { this.wantDist = F.dist; this.pitch = F.pitch; this.spin = this.manual = 0; }
  // turning round the pet, in short even steps so every screen turns alike
  follow(dt, body, sp) {
    const d = wrap(body.yaw + Math.PI - this.yaw), run = sp > 1, led = this.push > 0.1; this.rest = run || led || !body.ground && !body.swim ? 0 : this.rest + dt; this.alone = run && !led ? this.alone + dt : 0; let goal = 0, ease = 7; const behind = this.mode === 'behind', wheel = F.wheel && behind; if (wheel && led && this.manual < 1.1) this.manual = 0;
    if (this.manual <= 0) {
      if (wheel && (led || Math.abs(d) < 0.8 || this.alone > 0.4 || this.rest > 0.7)) { const top = led ? 3 : 1.6; goal = clamp(d * 6, -top, top); ease = 14; } // straight behind the pet, always
      else if (run && led) { const s = Math.sin(d); goal = (body.gliding ? 0.9 : (behind ? F.drift : 0)) * Math.sign(s) * smooth(0.04, 0.9, Math.abs(s)) * Math.min(1, sp / 6); ease = 3.5; }
      else if (behind && F.follow && this.alone > 0.4) { const q = Math.abs(d) > 2.4 && Math.abs(this.spin) > 0.1 && d * this.spin < 0 ? d + Math.sign(this.spin) * Math.PI * 2 : d; goal = clamp(q * 2, -1.4, 1.4); ease = 4; }
      if (behind && run && F.id !== 'steady') this.pitch = damp(this.pitch, body.gliding ? Math.max(0.42, F.pitch) : F.pitch, 0.6, dt);
    }
    this.spin = damp(this.spin, goal, ease, dt); this.yaw += this.spin * dt;
  }
  snap(body) { this.spin = this.manual = this.rest = this.alone = this.yV = this.over = this.push = 0; this.lag.set(0, 0, 0); this.offP.set(0, 0, 0); this.offL.set(0, 0, 0); this.yaw = body.yaw + Math.PI; this.y = body.p.y; this.update(0.001, body, { camX: 0, camY: 0, zoom: 0 }, true); }
  apply(dt = 0) { this.cam.position.copy(this.pos); if (this.shake > 0.001) { this.cam.position.x += (Math.random() - 0.5) * this.shake; this.cam.position.y += (Math.random() - 0.5) * this.shake; this.shake *= Math.exp(-7 * dt); } this.cam.up.copy(UP); this.cam.lookAt(this.look); }
  update(dt, body, input, snap = false) {
    if (this.shot) { const s = this.shot, k = 1 - Math.exp(-s.speed * dt); this.pos.lerp(s.from, k); this.look.lerp(s.at, k); this.setFov(s.fov * (this.cam.aspect < 1 ? 1.35 : 1), dt); this.apply(dt); input.camX = input.camY = 0; return; }
    const p = body.p, v = body.v, sp = Math.hypot(v.x, v.z), n = Math.max(1, Math.ceil(dt / TICK - 0.01)), h = dt / n;
    if (input.camX || input.camY || input.drag) { this.yaw -= input.camX * 0.0062; this.spin = 0; this.pitch = clamp(this.pitch + input.camY * 0.0042, -0.12, 1.15); this.manual = 1.4; input.camX = input.camY = 0; }
    if (input.zoom) { this.wantDist = clamp(this.wantDist + input.zoom, 4.5, F.far); input.zoom = 0; }
    this.manual -= dt; if (this.mode === 'still') this.spin = 0; else for (let i = 0; i < n; i++) this.follow(h, body, sp);
    if (snap) this.y = p.y; else for (let i = 0; i < n; i++) spring(this, 'y', 'yV', p.y, body.ground || body.swim ? 11 : p.y < this.y ? 14 : 4.5, h); if (Math.abs(this.y - p.y) > 5) { this.y = p.y + Math.sign(this.y - p.y) * 5; this.yV = 0; }
    // a little further back when the pet runs at the camera, to show what it is running to
    const at0 = Math.max(0, -Math.cos(body.yaw + Math.PI - this.yaw)) * Math.min(1, sp / 6), D = (this.wantDist + (body.gliding ? 2.5 : at0 * 1.6) + sp * 0.06) * this.k; this.dist = snap ? D : damp(this.dist, D, body.gliding ? 3 : 2, dt);
    // the view hangs back a touch as the pet gathers speed. It is measured from the pet itself, never chased, so an uneven screen cannot make the pet tremble in the picture
    this.lag.x = damp(this.lag.x, v.x * 0.05, 5, dt); this.lag.z = damp(this.lag.z, v.z * 0.05, 5, dt);
    const at = _a.set(p.x - this.lag.x, this.y + 1.35, p.z - this.lag.z), dist0 = this.dist, sy = Math.sin(this.yaw), cy = Math.cos(this.yaw); let dist = dist0, pit = this.pitch;
    // climb over hills instead of going through them
    for (let t = 1; t <= 6; t++) { const d = dist0 * t / 6, cq = Math.cos(this.pitch), need = Math.atan2(this.w.ground(at.x + sy * cq * d, at.z + cy * cq * d) + 1.1 - at.y, cq * d); if (need > pit) pit = Math.min(1.25, need); }
    this.lifted = snap ? pit : damp(this.lifted ?? pit, pit, pit > (this.lifted ?? pit) ? 7 : 2.2, dt); const P = this.lifted, cp = Math.cos(P), sn = Math.sin(P);
    // pull in only when a cliff is in the way: buildings and trees melt away instead (see mat({fade}))
    for (let t = 1, was = -1; t <= 8; t++) { const d = dist0 * t / 8, in_ = this.w.ground(at.x + sy * cp * d, at.z + cy * cp * d) - (at.y + sn * d - 0.2); if (in_ > 0) { dist = Math.max(3.2, dist0 / 8 * (t - 1 + clamp(-was / (in_ - was))) - 0.6); break; } was = Math.min(in_, -0.001); }
    this.near = snap ? dist : damp(this.near ?? dist, dist, dist < (this.near ?? dist) ? 10 : 2.5, dt);
    _b.set(at.x + sy * cp * this.near, at.y + sn * this.near, at.z + cy * cp * this.near); const low = Math.max(0, Math.max(this.w.ground(_b.x, _b.z), -0.2) + 0.7 - _b.y); this.over = snap ? low : damp(this.over, low, low > this.over ? 12 : 3, dt); _b.y += Math.max(this.over, low - 0.45);
    // after a fixed shot the view glides back from wherever it was
    if (snap) { this.offP.set(0, 0, 0); this.offL.set(0, 0, 0); } else { if (!this.pos.equals(this.mine)) { this.offP.copy(this.pos).sub(_b); this.offL.copy(this.look).sub(at); } const k = Math.exp(-5 * dt); this.offP.multiplyScalar(k); this.offL.multiplyScalar(k); }
    this.pos.copy(_b).add(this.offP); this.look.copy(at).add(this.offL); this.mine.copy(this.pos);
    this.setFov(this.fovBase + (body.gliding ? 7 : 0) + clamp((sp - 8) * 1.2, 0, 10), dt, snap); this.apply(dt);
  }
  setFov(f, dt, snap) { this.fov = snap ? f : damp(this.fov, f, 4, dt); if (Math.abs(this.cam.fov - this.fov) > 0.05) { this.cam.fov = this.fov; this.cam.updateProjectionMatrix(); } }
}
const _a = new THREE.Vector3(), _b = new THREE.Vector3();
