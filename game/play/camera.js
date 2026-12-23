// The follow camera. It works like the one children know from Roblox (its "Follow" mode, the way it plays on a tablet):
// 1. A push means the same thing at every moment: up is away from the camera, right is right on the screen. steer() hands out the camera's way and nothing else.
// 2. It trails behind on a long lead. Running away from it or towards it turns nothing; running to one side brings it round gently, and it ends up behind.
// 3. It never turns while the pet stands. A drag, a sideways swipe or the Z and X keys turn it.
import { THREE, clamp, damp, smooth, spring, wrap } from '../gfx/core.js';
const UP = new THREE.Vector3(0, 1, 0), TICK = 1 / 120, FAR = 6.8, TILT = 0.4, LEAD = 11, TRAIL = 0.11, RISE = 0.1; // RISE: the view looks a little over the pet's head, so more of the way ahead shows and less empty ground in front. LEAD: the longer, the slower the view comes round. TRAIL: seconds the view hangs behind
export class Rig {
  constructor(cam, world) { this.cam = cam; this.w = world; this.yaw = 0; this.pitch = TILT; this.dist = this.wantDist = FAR; this.look = new THREE.Vector3(); this.pos = new THREE.Vector3(); this.manual = 0; this.shake = 0; this.shot = null; this.y = 0; this.k = 1; this.fov = 50; this.mode = 'behind'; this.spin = 0; this.yV = 0; this.push = 0; this.fx = this.fz = this.ox = this.oz = 0; this.over = 0; this.offP = new THREE.Vector3(); this.offL = new THREE.Vector3(); this.mine = new THREE.Vector3(); }
  aspect(a) { this.k = a < 1 ? 1.24 : a < 1.4 ? 1.06 : 1; this.fovBase = a < 1 ? 60 : 48; this.cam.aspect = a; this.cam.updateProjectionMatrix(); }
  // hold a fixed view: from, at, and how fast to get there
  cut(from, at, { speed = 3, fov = 40, snap = false } = {}) { this.shot = { from: new THREE.Vector3(...from), at: new THREE.Vector3(...at), speed, fov }; if (snap) { this.pos.copy(this.shot.from); this.look.copy(this.shot.at); this.apply(); } }
  free() { if (this.shot) this.manual = 0.6; this.shot = null; } // a moment to look before the camera swings round
  // which way is "up" for the stick and the keys: always away from the camera, as it is seen right now
  steer(dt, inp) { this.push = Math.hypot(inp.x, inp.y); return this.yaw; }
  home() { this.wantDist = FAR; this.pitch = TILT; } // after an activity with a view of its own
  // turning round the pet, in short even steps so every screen turns alike
  follow(dt, v) {
    let goal = 0; if (this.mode === 'behind' && this.manual <= 0) { const side = v.z * Math.sin(this.yaw) - v.x * Math.cos(this.yaw), sp = Math.hypot(v.x, v.z); if (sp > 1) { goal = side / (this.push > 0.1 ? LEAD : LEAD * 0.6) * smooth(0.12, 0.35, Math.abs(side) / sp); this.pitch = damp(this.pitch, TILT, 0.6, dt); } }
    this.spin = damp(this.spin, goal, 5, dt); this.yaw += this.spin * dt;
  }
  snap(body) { this.spin = this.manual = this.yV = this.over = this.push = 0; this.offP.set(0, 0, 0); this.offL.set(0, 0, 0); this.yaw = body.yaw + Math.PI; this.y = body.p.y; this.update(0.001, body, { camX: 0, camY: 0, zoom: 0 }, true); }
  apply(dt = 0) { this.cam.position.copy(this.pos); if (this.shake > 0.001) { this.cam.position.x += (Math.random() - 0.5) * this.shake; this.cam.position.y += (Math.random() - 0.5) * this.shake; this.shake *= Math.exp(-7 * dt); } this.cam.up.copy(UP); this.cam.lookAt(this.look); }
  update(dt, body, input, snap = false) {
    if (this.shot) { const s = this.shot, k = 1 - Math.exp(-s.speed * dt); this.pos.lerp(s.from, k); this.look.lerp(s.at, k); this.setFov(s.fov * (this.cam.aspect < 1 ? 1.35 : 1), dt); this.apply(dt); input.camX = input.camY = 0; return; }
    const p = body.p, v = body.v, sp = Math.hypot(v.x, v.z), n = Math.max(1, Math.ceil(dt / TICK - 0.01)), h = dt / n;
    if (input.camX || input.camY || input.drag) { this.yaw -= input.camX * 0.0062; this.spin = 0; this.pitch = clamp(this.pitch + input.camY * 0.0042, -0.12, 1.15); this.manual = 1.4; input.camX = input.camY = 0; }
    if (input.zoom) { this.wantDist = clamp(this.wantDist + input.zoom, 4, 14); input.zoom = 0; }
    this.manual -= dt; if (this.mode === 'still') this.spin = 0; else for (let i = 0; i < n; i++) this.follow(h, v);
    if (snap) this.y = p.y; else for (let i = 0; i < n; i++) spring(this, 'y', 'yV', p.y, body.ground || body.swim ? 9 : p.y < this.y ? 12 : 3.5, h); if (Math.abs(this.y - p.y) > 5) { this.y = p.y + Math.sign(this.y - p.y) * 5; this.yV = 0; }
    const wide = this.mode === 'calm'; if (wide && this.manual <= 0) this.pitch = damp(this.pitch, 0.56, 2, dt); // a game on a field is seen from further off
    const D = (this.wantDist * (wide ? 1.4 : 1) + (body.gliding ? 2.5 : 0)) * this.k; this.dist = snap ? D : damp(this.dist, D, 3, dt);
    // the view starts and stops a blink after the pet, so a sudden push moves the pet and not the whole world. Worked out for a pet that moved evenly since the last picture, so no screen makes it tremble
    if (snap || Math.hypot(p.x - this.ox, p.z - this.oz) > 3) { this.fx = this.fz = 0; } else { const k = Math.exp(-dt / TRAIL), q = (1 - k) * TRAIL / dt; this.fx = this.fx * k + (p.x - this.ox) * q; this.fz = this.fz * k + (p.z - this.oz) * q; } this.ox = p.x; this.oz = p.z;
    const at = _a.set(p.x - this.fx, this.y + 1.15, p.z - this.fz), dist0 = this.dist, sy = Math.sin(this.yaw), cy = Math.cos(this.yaw); let dist = dist0, pit = this.pitch;
    // climb over hills instead of going through them
    for (let t = 1; t <= 6; t++) { const d = dist0 * t / 6, cq = Math.cos(this.pitch), need = Math.atan2(this.w.ground(at.x + sy * cq * d, at.z + cy * cq * d) + 1.1 - at.y, cq * d); if (need > pit) pit = Math.min(1.25, need); }
    this.lifted = snap ? pit : damp(this.lifted ?? pit, pit, pit > (this.lifted ?? pit) ? 7 : 2.2, dt); const P = this.lifted, cp = Math.cos(P), sn = Math.sin(P);
    // pull in only when a cliff is in the way: buildings and trees melt away instead (see mat({fade}))
    for (let t = 1, was = -1; t <= 8; t++) { const d = dist0 * t / 8, in_ = this.w.ground(at.x + sy * cp * d, at.z + cy * cp * d) - (at.y + sn * d - 0.2); if (in_ > 0) { dist = Math.max(2.8, dist0 / 8 * (t - 1 + clamp(-was / (in_ - was))) - 0.6); break; } was = Math.min(in_, -0.001); }
    this.near = snap ? dist : damp(this.near ?? dist, dist, dist < (this.near ?? dist) ? 10 : 2.5, dt);
    _b.set(at.x + sy * cp * this.near, at.y + sn * this.near, at.z + cy * cp * this.near); const low = Math.max(0, Math.max(this.w.ground(_b.x, _b.z), -0.2) + 0.7 - _b.y); this.over = snap ? low : damp(this.over, low, low > this.over ? 12 : 3, dt); _b.y += Math.max(this.over, low - 0.45);
    // after a fixed shot the view glides back from wherever it was
    if (snap) { this.offP.set(0, 0, 0); this.offL.set(0, 0, 0); } else { if (!this.pos.equals(this.mine)) { this.offP.copy(this.pos).sub(_b); this.offL.copy(this.look).sub(at); } const k = Math.exp(-5 * dt); this.offP.multiplyScalar(k); this.offL.multiplyScalar(k); }
    at.y += this.near * RISE; this.pos.copy(_b).add(this.offP); this.look.copy(at).add(this.offL); this.mine.copy(this.pos);
    this.setFov(this.fovBase + (body.gliding ? 7 : 0) + clamp((sp - 7) * 0.6, 0, 5), dt, snap); this.apply(dt);
  }
  setFov(f, dt, snap) { this.fov = snap ? f : damp(this.fov, f, 4, dt); if (Math.abs(this.cam.fov - this.fov) > 0.05) { this.cam.fov = this.fov; this.cam.updateProjectionMatrix(); } }
}
const _a = new THREE.Vector3(), _b = new THREE.Vector3();
