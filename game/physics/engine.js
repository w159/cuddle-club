// The physics engine: everything loose in the world lives in here. Bodies have a mass, a shape, a speed and a spin. They fall, drag through
// the air, float, collide, rub, roll, stack, hang and swing by the laws in laws.js. It always thinks in steps of 1/120 of a second, whatever
// the screen does, so a slow or uneven device sees the same thing happen as a fast one; what is drawn lies between the last two steps.
import { GRAV, AIR, WATER, UNIT3, MAT, grip, bouncy, sunkBall } from './laws.js';
import { onGround, onSolid, between, corners } from './touch.js';

const abs = Math.abs, sqrt = Math.sqrt, PI = Math.PI, SLOP = 0.006, SOFT = 0.9; // SOFT: slower than this and a touch is a touch, not a bounce
export const STEP = 1 / 120;
const ROUNDS = 10, NONE = { x: 0, y: 0, z: 0 };
const V = (x = 0, y = 0, z = 0) => ({ x, y, z });

export class Engine {
  // ground: { height(x, z, y), normal(x, z, out, y), mat?(x, z, y) }. solids: world/collide.js. water(x, z, t): how high the water stands
  // there, or null where there is none. wind(p, t, out): how the air moves
  constructor({ ground = null, solids = null, water = null, wind = null, g = GRAV, air = AIR } = {}) {
    Object.assign(this, { ground, solids, water, wind, g, air }); this.bodies = []; this.joints = []; this.t = 0; this.left = 0; this.id = 1; this.hits = []; this.n = 0; this.last = new Map(); this.next = new Map(); this.focus = null; this.far = 48; this.onHit = null; this.stats = { awake: 0, touches: 0 };
  }
  // shape: 'ball' {r}, 'capsule' {r, half} (upright), 'box' {hx, hy, hz}. mat: what it is made of. mass: in kg, or worked out from that
  add(o) {
    const kind = { ball: 0, capsule: 1, box: 2 }[o.shape], b = { id: this.id++, kind, r: o.r || 0, half: o.half || 0, hx: o.hx || 0, hy: o.hy || 0, hz: o.hz || 0, mat: typeof o.mat === 'string' ? MAT[o.mat] : o.mat || MAT.wood, p: V(o.x, o.y, o.z), q: { x: 0, y: 0, z: 0, w: 1 }, v: V(o.vx, o.vy, o.vz), w: V(), was: { x: o.x || 0, y: o.y || 0, z: o.z || 0, qx: 0, qy: 0, qz: 0, qw: 1 }, R: new Float64Array(9), J: new Float64Array(6), u: V(), asleep: false, still: 0, off: false, wet: 0, air: true, on: null, touched: 0, data: o.data || null, hit: o.hit || null, cd: o.cd, fixed: !!o.fixed, stands: !!o.stands, g: o.g ?? 1, keep: !!o.keep, d: V(), dw: V(), root: 0 };
    b.vol = kind === 0 ? 4 / 3 * PI * b.r ** 3 : kind === 1 ? PI * b.r ** 2 * (2 * b.half + 4 / 3 * b.r) : 8 * b.hx * b.hy * b.hz; b.mass = o.mass || b.vol * UNIT3 * b.mat.density; b.R0 = kind === 0 ? b.r : kind === 1 ? b.r + b.half : sqrt(b.hx ** 2 + b.hy ** 2 + b.hz ** 2);
    b.area = kind === 0 ? PI * b.r ** 2 : kind === 1 ? PI * b.r ** 2 + 3 * b.r * b.half : (b.hx * b.hy + b.hy * b.hz + b.hz * b.hx) * 2; b.im = b.fixed ? 0 : 1 / b.mass; const m = b.mass, hollow = o.hollow ? 5 / 3 : 1; // a hollow ball turns a little less easily than a full one
    if (kind === 0) b.ix = b.iy = b.iz = 0.4 * m * b.r ** 2 * hollow; else if (kind === 1) { const c = 2 * b.half, mc = m * c / (c + 4 / 3 * b.r), ms = m - mc; b.iy = mc * b.r ** 2 / 2 + ms * 0.4 * b.r ** 2; b.ix = b.iz = mc * (c * c / 12 + b.r ** 2 / 4) + ms * (0.4 * b.r ** 2 + c * c / 4 + 3 / 8 * c * b.r); } else { b.ix = m / 3 * (b.hy ** 2 + b.hz ** 2); b.iy = m / 3 * (b.hx ** 2 + b.hz ** 2); b.iz = m / 3 * (b.hx ** 2 + b.hy ** 2); }
    b.lx = b.fixed || b.stands ? 0 : 1 / b.ix; b.ly = b.fixed || b.stands ? 0 : 1 / b.iy; b.lz = b.fixed || b.stands ? 0 : 1 / b.iz; b.k = this.air * (o.cd ?? (kind === 0 ? 0.47 : 1.0)) * b.area / 2 / m; if (o.yaw || o.q) this.turn(b, o.q || { x: 0, y: Math.sin(o.yaw / 2), z: 0, w: Math.cos(o.yaw / 2) }); this.frame(b); this.put(b); this.bodies.push(b); return b;
  }
  remove(b) { const i = this.bodies.indexOf(b); if (i >= 0) this.bodies.splice(i, 1); this.joints = this.joints.filter(j => j.a !== b && j.b !== b); this.wakeNear(b); b.gone = true; }
  put(b) { const w = b.was; w.x = b.p.x; w.y = b.p.y; w.z = b.p.z; w.qx = b.q.x; w.qy = b.q.y; w.qz = b.q.z; w.qw = b.q.w; } // it is here now, and was not anywhere else a moment ago
  turn(b, q) { b.q.x = q.x; b.q.y = q.y; b.q.z = q.z; b.q.w = q.w; this.frame(b); }
  place(b, x, y, z, yaw) { b.p.x = x; b.p.y = y; b.p.z = z; b.v.x = b.v.y = b.v.z = b.w.x = b.w.y = b.w.z = 0; if (yaw !== undefined) this.turn(b, { x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) }); this.put(b); this.wake(b); }
  // a knock: J is the push times the time it lasts, at a point of the body or, with none given, at its middle
  push(b, x, y, z, at) { if (b.fixed) return; b.v.x += x * b.im; b.v.y += y * b.im; b.v.z += z * b.im; if (at && !b.stands) { const rx = at.x - b.p.x, ry = at.y - b.p.y, rz = at.z - b.p.z; spin(b, ry * z - rz * y, rz * x - rx * z, rx * y - ry * x); } this.wake(b); }
  wake(b) { if (b.fixed) return; b.still = 0; if (b.asleep) { b.asleep = false; this.wakeNear(b); } }
  wakeNear(b) { for (const o of this.bodies) if (o.asleep && o !== b) { const d = o.R0 + b.R0 + 0.1; if (abs(o.p.x - b.p.x) < d && abs(o.p.y - b.p.y) < d && abs(o.p.z - b.p.z) < d) { o.asleep = false; o.still = 0; this.wakeNear(o); } } }
  // which way it lies, as a table of directions, and how hard it is to turn that way round
  frame(b) {
    const { x, y, z, w } = b.q, R = b.R; R[0] = 1 - 2 * (y * y + z * z); R[1] = 2 * (x * y - w * z); R[2] = 2 * (x * z + w * y); R[3] = 2 * (x * y + w * z); R[4] = 1 - 2 * (x * x + z * z); R[5] = 2 * (y * z - w * x); R[6] = 2 * (x * z - w * y); R[7] = 2 * (y * z + w * x); R[8] = 1 - 2 * (x * x + y * y);
    const J = b.J, a = b.lx, c = b.ly, d = b.lz; if (b.kind === 0) { J[0] = J[3] = J[5] = a; J[1] = J[2] = J[4] = 0; return; } J[0] = R[0] * R[0] * a + R[1] * R[1] * c + R[2] * R[2] * d; J[1] = R[0] * R[3] * a + R[1] * R[4] * c + R[2] * R[5] * d; J[2] = R[0] * R[6] * a + R[1] * R[7] * c + R[2] * R[8] * d; J[3] = R[3] * R[3] * a + R[4] * R[4] * c + R[5] * R[5] * d; J[4] = R[3] * R[6] * a + R[4] * R[7] * c + R[5] * R[8] * d; J[5] = R[6] * R[6] * a + R[7] * R[7] * c + R[8] * R[8] * d;
  }
  // a ball that grows (a snowball) keeps its middle and what it is made of
  grow(b, r) { b.r = b.R0 = r; b.vol = 4 / 3 * PI * r ** 3; b.mass = b.vol * UNIT3 * b.mat.density; b.im = 1 / b.mass; b.area = PI * r * r; b.k = this.air * 0.47 * b.area / 2 / b.mass; b.ix = b.iy = b.iz = 0.4 * b.mass * r * r; b.lx = b.ly = b.lz = 1 / b.ix; this.frame(b); }
  // a and b: bodies, or b null for a fixed place in the world. la, lb: where it is tied, seen from each body (or the place itself).
  // rope: never further apart than long. rod: always that far. pin: the two places stay together. hinge: a pin that turns round one axis only
  join(o) { const j = { type: 'pin', la: V(), lb: V(), b: null, long: 0, imp: V(), axis: null, rub: 0, i1: 0, i2: 0, ...o }; if (j.axis) { const l = sqrt(j.axis.x ** 2 + j.axis.y ** 2 + j.axis.z ** 2); j.aa = into(j.a, j.axis.x / l, j.axis.y / l, j.axis.z / l); j.ab = j.b ? into(j.b, j.axis.x / l, j.axis.y / l, j.axis.z / l) : V(j.axis.x / l, j.axis.y / l, j.axis.z / l); } this.joints.push(j); this.wake(j.a); return j; }
  free(j) { const i = this.joints.indexOf(j); if (i >= 0) this.joints.splice(i, 1); this.wake(j.a); if (j.b) this.wake(j.b); }
  // everything it has: moving, turning and height
  energy(b) { const L = local(b, b.w.x, b.w.y, b.w.z); return b.mass * (b.v.x ** 2 + b.v.y ** 2 + b.v.z ** 2) / 2 + (b.stands ? 0 : (b.ix * L.x ** 2 + b.iy * L.y ** 2 + b.iz * L.z ** 2) / 2) + b.mass * this.g * b.p.y; }
  spinOf(b) { const L = local(b, b.w.x, b.w.y, b.w.z), R = b.R, x = L.x * b.ix, y = L.y * b.iy, z = L.z * b.iz; return V(R[0] * x + R[1] * y + R[2] * z, R[3] * x + R[4] * y + R[5] * z, R[6] * x + R[7] * y + R[8] * z); }

  // a frame of any length: as many whole steps as fit, and the rest is kept for the next one
  update(dt, before, after) { this.left = Math.min(this.left + dt, 0.12); let n = 0; while (this.left > STEP - 1e-9) { this.left -= STEP; if (before) before(this.left); this.step(STEP); if (after) after(); n++; } this.between = this.left / STEP; return n; }
  // where to draw it: between the last two steps. o is any three.js object
  show(b, o, dy = 0) { const k = this.between ?? 1, w = b.was, a = 1 - k; o.position.set(w.x * a + b.p.x * k, w.y * a + b.p.y * k + dy, w.z * a + b.p.z * k); const s = w.qx * b.q.x + w.qy * b.q.y + w.qz * b.q.z + w.qw * b.q.w < 0 ? -k : k; o.quaternion.set(w.qx * a + b.q.x * s, w.qy * a + b.q.y * s, w.qz * a + b.q.z * s, w.qw * a + b.q.w * s).normalize(); }

  step(h) {
    this.t += h; const act = this.act = [], f = this.focus, far = this.far; for (const b of this.bodies) { if (b.off || b.gone) continue; if (f && !b.keep) { const dx = b.p.x - f.x, dz = b.p.z - f.z; if (dx * dx + dz * dz > far * far) { if (!b.away) { this.put(b); b.away = true; } continue; } } b.away = false; act.push(b); }
    let awake = 0; for (const b of act) { if (b.fixed) continue; this.put(b); if (b.asleep) continue; awake++; if (!b.stands) this.forces(b, h); }
    this.touch(h, act); this.ready(h); for (let i = 0; i < ROUNDS; i++) this.solve(i); this.move(h, act); this.apart(act); this.rest(h, act); this.stats.awake = awake; this.stats.touches = this.n; const s = this.last; this.last = this.next; this.next = s; s.clear();
  }
  // weight, air, wind and water
  forces(b, h) {
    const v = b.v, w = b.w, u = b.u; u.x = v.x; u.y = v.y; u.z = v.z; b.wet = 0; let a = NONE; if (this.wind) a = this.wind(b.p, this.t, W1) || NONE; const rx = v.x - a.x, ry = v.y - a.y, rz = v.z - a.z, s = sqrt(rx * rx + ry * ry + rz * rz); v.y -= this.g * b.g * h;
    if (b.kind === 0 && s > 2) { const k = this.air * b.area * b.r * 0.5 * b.im * h, mx = w.y * rz - w.z * ry, my = w.z * rx - w.x * rz, mz = w.x * ry - w.y * rx, top = 0.35 * s * s * this.air * b.area / 2 * b.im * h, l = k * sqrt(mx * mx + my * my + mz * mz), c = l > top ? top / l : 1; v.x += mx * k * c; v.y += my * k * c; v.z += mz * k * c; } // a ball that spins bends its way, like a corner kick
    const d = 1 / (1 + b.k * s * h); v.x = a.x + (v.x - a.x) * d; v.y = a.y + (v.y - a.y) * d; v.z = a.z + (v.z - a.z) * d; const t = 1 / (1 + b.k * b.R0 * sqrt(w.x * w.x + w.y * w.y + w.z * w.z) * h + (this.air ? 0.02 * h : 0)); w.x *= t; w.y *= t; w.z *= t;
    if (this.water) this.swim(b, h);
  }
  // slow: what bobs makes ripples, and they carry the bobbing off.
  // Archimedes: the water pushes up with the weight of the water that is out of the way, at the middle of the part that is under.
  // It is also thick: it slows what moves through it, part by part, so a tipped box rights itself and a log settles
  swim(b, h) {
    if (b.p.y - b.R0 > 1.2) return; const top = this.water(b.p.x, b.p.z, this.t); if (top === null || b.p.y - b.R0 > top + 0.3) return; const n = b.kind === 0 ? 1 : b.kind === 1 ? 5 : 8, vol = b.vol / n, slow = 0.7 * sqrt(this.g / Math.max(0.1, b.R0)), wa = b.w.x, wb = b.w.y, wc = b.w.z; let wet = 0;
    for (let i = 0; i < n; i++) {
      let x = b.p.x, y = b.p.y, z = b.p.z, tall; const R = b.R; if (b.kind === 1) { const t = (i - 2) / 2 * (b.half + b.r * 0.35); x += R[1] * t; y += R[4] * t; z += R[7] * t; } else if (b.kind === 2) { const c = (i & 1 ? 0.5 : -0.5) * b.hx, d = (i & 2 ? 0.5 : -0.5) * b.hy, e = (i & 4 ? 0.5 : -0.5) * b.hz; x += R[0] * c + R[1] * d + R[2] * e; y += R[3] * c + R[4] * d + R[5] * e; z += R[6] * c + R[7] * d + R[8] * e; tall = (abs(R[3]) * b.hx + abs(R[4]) * b.hy + abs(R[5]) * b.hz) / 2; }
      const s = i || n > 1 ? this.water(x, z, this.t) : top; if (s === null) continue; const k = b.kind === 2 ? Math.max(0, Math.min(1, (s - y + tall) / (2 * tall))) : sunkBall(b.r, s - y); if (k <= 0) continue; wet += k / n; const m = vol * k * WATER, rx = x - b.p.x, ry = y - b.p.y, rz = z - b.p.z, vx = b.u.x + wb * rz - wc * ry, vy = b.u.y + wc * rx - wa * rz, vz = b.u.z + wa * ry - wb * rx, sp = sqrt(vx * vx + vy * vy + vz * vz);
      const J = m * this.g * h, c = Math.min(m * (0.5 + 0.9 * sp / Math.max(0.3, b.R0)) * h, 0.4 * b.mass / n), fx = -vx * c, fy = J - vy * Math.min(c + m * slow * h, 0.4 * b.mass / n), fz = -vz * c; b.v.x += fx * b.im; b.v.y += fy * b.im; b.v.z += fz * b.im; if (b.kind) spin(b, ry * fz - rz * fy, rz * fx - rx * fz, rx * fy - ry * fx); else { const q = 1 / (1 + 1.2 * k * h); b.w.x *= q; b.w.y *= q; b.w.z *= q; }
    }
    b.wet = wet; if (wet) { const share = b.mass / (b.mass + 0.5 * wet * b.vol * WATER); b.v.x = b.u.x + (b.v.x - b.u.x) * share; b.v.y = b.u.y + (b.v.y - b.u.y) * share; b.v.z = b.u.z + (b.v.z - b.u.z) * share; } // it cannot move without moving water out of its way: half its own room of it has to come along
  }

  // ---------- finding what touches ----------
  touch(h, act) {
    this.n = 0; const G = this.ground, S = this.solids; for (const b of act) b.root = b;
    for (const b of act) {
      if (b.fixed || b.asleep || b.stands) continue; const near = 0.02 + sqrt(b.v.x ** 2 + b.v.y ** 2 + b.v.z ** 2) * h; b.touched = 0;
      if (G) onGround(b, G, near, (nx, ny, nz, x, y, z, d, f) => this.add2(b, null, null, G.mat ? G.mat(x, z, y) : MAT.grass, nx, ny, nz, x, y, z, d, f, 1));
      if (S) { const i0 = Math.floor((b.p.x - b.R0) / 6), i1 = Math.floor((b.p.x + b.R0) / 6), j0 = Math.floor((b.p.z - b.R0) / 6), j1 = Math.floor((b.p.z + b.R0) / 6); this.mark = (this.mark || 0) + 1; for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const l = S.near(i * 6 + 3, j * 6 + 3); for (let k = 0; k < l.length; k++) { const o = l[k]; if (o.off || o.ghost || o.mark === this.mark) continue; o.mark = this.mark; if (!o.pid) o.pid = ++ids; onSolid(b, o, near, (nx, ny, nz, x, y, z, d, f) => this.add2(b, null, o, matOf(o), nx, ny, nz, x, y, z, d, f, 4096 + o.pid)); } } }
    }
    for (let i = 0; i < act.length; i++) { const a = act[i]; for (let j = i + 1; j < act.length; j++) { const b = act[j]; if ((a.asleep || a.fixed) && (b.asleep || b.fixed) || a.stands && b.stands || a.pass && a.pass === b || b.pass && b.pass === a) continue; const R = a.R0 + b.R0 + 0.35, dx = a.p.x - b.p.x, dy = a.p.y - b.p.y, dz = a.p.z - b.p.z; if (dx > R || dx < -R || dz > R || dz < -R || dy > R || dy < -R) continue;
      const rx = a.v.x - b.v.x, ry = a.v.y - b.v.y, rz = a.v.z - b.v.z, near = 0.02 + sqrt(rx * rx + ry * ry + rz * rz) * h; between(a, b, near, (nx, ny, nz, x, y, z, d, f) => { if (d > -0.02) { if (a.asleep) this.wake(a); if (b.asleep) this.wake(b); } this.add2(a, b, null, b.mat, nx, ny, nz, x, y, z, d, f, b.id); }); } }
  }
  add2(a, b, o, mat, nx, ny, nz, x, y, z, d, f, who) {
    const c = this.hits[this.n] || (this.hits[this.n] = {}); this.n++; c.a = a; c.b = b; c.o = o; c.nx = nx; c.ny = ny; c.nz = nz; c.x = x; c.y = y; c.z = z; c.d = d; c.key = (a.id * 65536 + who) * 40 + f; c.mu = grip(a.mat, mat); c.e = bouncy(a.mat, mat); c.roll = a.kind === 2 && (!b || b.kind === 2) ? 0 : (a.mat.roll + mat.roll); const w = this.last.get(c.key); c.pn = w ? w[0] : 0; c.jx = w ? w[1] : 0; c.jy = w ? w[2] : 0; c.jz = w ? w[3] : 0; c.tx = c.ty = c.tz = 0; a.touched++; if (b) b.touched++; if (ny > 0.5 && d > -0.02) a.on = o || b || this.ground;
  }
  // how hard each touch is to push along, how fast it should part, and last step's push as a first guess
  ready(h) {
    for (let i = 0; i < this.n; i++) {
      const c = this.hits[i], { a, b, nx, ny, nz } = c, ax = c.ax = c.x - a.p.x, ay = c.ay = c.y - a.p.y, az = c.az = c.z - a.p.z; let bx = 0, by = 0, bz = 0; if (b) { bx = c.x - b.p.x; by = c.y - b.p.y; bz = c.z - b.p.z; } c.bx = bx; c.by = by; c.bz = bz;
      c.im = (a.im + (b ? b.im : 0)) + turnK(a, ax, ay, az, nx, ny, nz) + (b ? turnK(b, bx, by, bz, nx, ny, nz) : 0); c.kn = 1 / c.im;
      // two ways across the touch, for the rubbing
      if (abs(nx) < 0.7) { const l = 1 / sqrt(ny * ny + nz * nz); c.sx = 0; c.sy = nz * l; c.sz = -ny * l; } else { const l = 1 / sqrt(nx * nx + nz * nz); c.sx = -nz * l; c.sy = 0; c.sz = nx * l; } c.qx = ny * c.sz - nz * c.sy; c.qy = nz * c.sx - nx * c.sz; c.qz = nx * c.sy - ny * c.sx;
      c.k1 = 1 / (a.im + (b ? b.im : 0) + turnK(a, ax, ay, az, c.sx, c.sy, c.sz) + (b ? turnK(b, bx, by, bz, c.sx, c.sy, c.sz) : 0)); c.k2 = 1 / (a.im + (b ? b.im : 0) + turnK(a, ax, ay, az, c.qx, c.qy, c.qz) + (b ? turnK(b, bx, by, bz, c.qx, c.qy, c.qz) : 0));
      // ground that moves (a cog, a lift) takes along what stands on it
      const o = c.o; c.gx = o && o.vx || 0; c.gy = o && o.vy || 0; c.gz = o && o.vz || 0; if (o && o.spin) { c.gx += (c.z - o.z) * o.spin; c.gz -= (c.x - o.x) * o.spin; }
      // s: how fast it was at the very moment of touching, which lies somewhere inside this step. After that moment it is on its way back
      const vn = relN(c), grav = b && !b.fixed ? 0 : this.g * a.g * ny, before = vn + grav * h, s2 = before * before - 2 * grav * c.d, s = s2 > 0 ? sqrt(s2) : 0;
      c.to = c.d < 0 ? c.d / h : 0; c.hard = 0; if (vn < -SOFT && s > SOFT && -vn * h >= -c.d) {
        c.to = c.e * s; c.hard = s; if (!grav || c.to < SOFT) { if (c.d > 0) c.to = Math.max(c.to, 0); } else { const late = Math.max(0, Math.min(h, -c.d / s)), left = h - late; c.to -= grav * left; if (a.snap !== this.t) { a.snap = this.t; const m = c.d + c.to * -late + grav * left * left / 2; a.p.x += nx * m; a.p.y += ny * m; a.p.z += nz * m; c.d = 0; } }
        if (this.onHit) this.onHit(a, b || o, s, c); if (a.hit) a.hit(b || o, s, c); if (b && b.hit) b.hit(a, s, c); }
      c.j1 = c.jx * c.sx + c.jy * c.sy + c.jz * c.sz; c.j2 = c.jx * c.qx + c.jy * c.qy + c.jz * c.qz;
    }
    for (let i = 0; i < this.n; i++) { const c = this.hits[i]; if (c.hard) { c.pn = c.j1 = c.j2 = 0; continue; } give(c, c.nx * c.pn + c.sx * c.j1 + c.qx * c.j2, c.ny * c.pn + c.sy * c.j1 + c.qy * c.j2, c.nz * c.pn + c.sz * c.j1 + c.qz * c.j2); }
    for (const j of this.joints) this.jointReady(j);
  }
  solve(round) {
    for (const j of this.joints) this.jointSolve(j);
    for (let i = 0; i < this.n; i++) {
      const c = this.hits[i], { a, b } = c; let dv = 0, p, d;
      // rubbing: never more than the grip times how hard the two are pressed together
      const top = c.mu * c.pn; if (top > 0 || c.j1 || c.j2) { rel(c); const v1 = rv.x * c.sx + rv.y * c.sy + rv.z * c.sz, v2 = rv.x * c.qx + rv.y * c.qy + rv.z * c.qz; let n1 = c.j1 - v1 * c.k1, n2 = c.j2 - v2 * c.k2; const l = sqrt(n1 * n1 + n2 * n2); if (l > top) { n1 *= top / l; n2 *= top / l; } const d1 = n1 - c.j1, d2 = n2 - c.j2; c.j1 = n1; c.j2 = n2; give(c, c.sx * d1 + c.qx * d2, c.sy * d1 + c.qy * d2, c.sz * d1 + c.qz * d2); }
      if (c.roll && c.pn > 0) this.rolls(c); dv = relN(c); p = c.pn; d = (c.to - dv) * c.kn; c.pn = Math.max(0, p + d); d = c.pn - p; give(c, c.nx * d, c.ny * d, c.nz * d);
    }
  }
  // what rolls sinks in a little: soft ground turns the rolling down
  rolls(c) { const { a, b } = c, wx = a.w.x - (b ? b.w.x : 0), wy = a.w.y - (b ? b.w.y : 0), wz = a.w.z - (b ? b.w.z : 0), w2 = wx * wx + wy * wy + wz * wz; if (w2 < 1e-10) return; const k = 1 / (abs(quad(a.J, wx, wy, wz)) / w2 + (b ? abs(quad(b.J, wx, wy, wz)) / w2 : 0) + 1e-12), top = c.roll * c.pn * (a.r || (b && b.r) || 0.3), x = c.tx - wx * k, y = c.ty - wy * k, z = c.tz - wz * k, l = sqrt(x * x + y * y + z * z), s = l > top ? top / l : 1, dx = x * s - c.tx, dy = y * s - c.ty, dz = z * s - c.tz; c.tx += dx; c.ty += dy; c.tz += dz; spin(a, dx, dy, dz); if (b) spin(b, -dx, -dy, -dz); }

  // ---------- ropes, rods, pins and hinges ----------
  ends(j) { const a = out(j.a, j.la), b = j.b ? out(j.b, j.lb) : null; j.rx = a.x; j.ry = a.y; j.rz = a.z; j.sx = b ? b.x : 0; j.sy = b ? b.y : 0; j.sz = b ? b.z : 0; j.cx = j.a.p.x + a.x - (b ? j.b.p.x + b.x : j.lb.x); j.cy = j.a.p.y + a.y - (b ? j.b.p.y + b.y : j.lb.y); j.cz = j.a.p.z + a.z - (b ? j.b.p.z + b.z : j.lb.z); }
  jointReady(j) {
    if (j.a.asleep && (!j.b || j.b.asleep)) { j.idle = true; return; } j.idle = false; if (j.a.away || j.a.off) { j.idle = true; return; } this.ends(j); const { a, b } = j;
    if (j.type === 'rope' || j.type === 'rod') { const l = sqrt(j.cx ** 2 + j.cy ** 2 + j.cz ** 2) || 1e-6; j.nx = j.cx / l; j.ny = j.cy / l; j.nz = j.cz / l; j.over = l - j.long; j.k = 1 / (a.im + turnK(a, j.rx, j.ry, j.rz, j.nx, j.ny, j.nz) + (b ? b.im + turnK(b, j.sx, j.sy, j.sz, j.nx, j.ny, j.nz) : 0)); if (j.type === 'rope' && j.over < -0.02) j.imp.x = 0; pull(j, j.nx * j.imp.x, j.ny * j.imp.x, j.nz * j.imp.x); }
    else { j.K = inv3(pinK(j)); pull(j, j.imp.x, j.imp.y, j.imp.z); if (j.axis) { const x = out(a, j.aa); j.wx = x.x; j.wy = x.y; j.wz = x.z; if (abs(x.x) < 0.7) { const l = 1 / sqrt(x.y ** 2 + x.z ** 2); j.ux = 0; j.uy = x.z * l; j.uz = -x.y * l; } else { const l = 1 / sqrt(x.x ** 2 + x.z ** 2); j.ux = -x.z * l; j.uy = 0; j.uz = x.x * l; } j.tx = j.wy * j.uz - j.wz * j.uy; j.ty = j.wz * j.ux - j.wx * j.uz; j.tz = j.wx * j.uy - j.wy * j.ux; j.ku = 1 / (quad(a.J, j.ux, j.uy, j.uz) + (b ? quad(b.J, j.ux, j.uy, j.uz) : 0) || 1e9); j.kt = 1 / (quad(a.J, j.tx, j.ty, j.tz) + (b ? quad(b.J, j.tx, j.ty, j.tz) : 0) || 1e9); j.kw = 1 / (quad(a.J, j.wx, j.wy, j.wz) + (b ? quad(b.J, j.wx, j.wy, j.wz) : 0) || 1e9); j.iw = 0; } }
  }
  jointSolve(j) {
    if (j.idle) return; const { a, b } = j, w = a.w; let x = a.v.x + w.y * j.rz - w.z * j.ry, y = a.v.y + w.z * j.rx - w.x * j.rz, z = a.v.z + w.x * j.ry - w.y * j.rx; if (b) { const q = b.w; x -= b.v.x + q.y * j.sz - q.z * j.sy; y -= b.v.y + q.z * j.sx - q.x * j.sz; z -= b.v.z + q.x * j.sy - q.y * j.sx; }
    if (j.type === 'rope' || j.type === 'rod') { if (j.type === 'rope' && j.over < -0.02) return; const v = x * j.nx + y * j.ny + z * j.nz, p = j.imp.x; j.imp.x = p - v * j.k; if (j.type === 'rope') j.imp.x = Math.min(0, j.imp.x); const d = j.imp.x - p; pull(j, j.nx * d, j.ny * d, j.nz * d); return; }
    const K = j.K, ix = -(K[0] * x + K[1] * y + K[2] * z), iy = -(K[1] * x + K[3] * y + K[4] * z), iz = -(K[2] * x + K[4] * y + K[5] * z); j.imp.x += ix; j.imp.y += iy; j.imp.z += iz; pull(j, ix, iy, iz);
    if (j.axis) { const dot = (p, q, r) => (a.w.x - (b ? b.w.x : 0)) * p + (a.w.y - (b ? b.w.y : 0)) * q + (a.w.z - (b ? b.w.z : 0)) * r, tw = (p, q, r, l) => { spin(a, p * l, q * l, r * l); if (b) spin(b, -p * l, -q * l, -r * l); }; tw(j.ux, j.uy, j.uz, -dot(j.ux, j.uy, j.uz) * j.ku); tw(j.tx, j.ty, j.tz, -dot(j.tx, j.ty, j.tz) * j.kt); if (j.rub) { const p = j.iw, n = Math.max(-j.rub * STEP, Math.min(j.rub * STEP, p - dot(j.wx, j.wy, j.wz) * j.kw)); j.iw = n; tw(j.wx, j.wy, j.wz, n - p); } }
  }

  // ---------- moving ----------
  move(h, act) {
    for (const b of act) { if (b.fixed || b.asleep || b.stands) continue; const { p, v, u } = b, held = b.touched || b.tied; p.x += (held ? v.x : (v.x + u.x) / 2) * h; p.y += (held ? v.y : (v.y + u.y) / 2) * h; p.z += (held ? v.z : (v.z + u.z) / 2) * h; this.whirl(b, h); if (!Number.isFinite(p.x + p.y + p.z + v.x + v.y + v.z + b.q.w)) this.lost(b); }
  }
  // turning: with nothing touching it, a body keeps its swing (the angular momentum), so an odd shape tumbles the way a thrown one does
  whirl(b, h) { const w = b.w; if (b.kind === 0) { roll(b.q, w.x, w.y, w.z, h); this.frame(b); return; } const L = this.spinOf(b), J = b.J, q0 = { ...b.q }; roll(b.q, w.x, w.y, w.z, h / 2); this.frame(b); const mx = J[0] * L.x + J[1] * L.y + J[2] * L.z, my = J[1] * L.x + J[3] * L.y + J[4] * L.z, mz = J[2] * L.x + J[4] * L.y + J[5] * L.z; b.q.x = q0.x; b.q.y = q0.y; b.q.z = q0.z; b.q.w = q0.w; roll(b.q, mx, my, mz, h); this.frame(b); w.x = J[0] * L.x + J[1] * L.y + J[2] * L.z; w.y = J[1] * L.x + J[3] * L.y + J[4] * L.z; w.z = J[2] * L.x + J[4] * L.y + J[5] * L.z; }
  lost(b) { const w = b.was; b.p.x = Number.isFinite(w.x) ? w.x : 0; b.p.y = Number.isFinite(w.y) ? w.y : 5; b.p.z = Number.isFinite(w.z) ? w.z : 0; b.v.x = b.v.y = b.v.z = b.w.x = b.w.y = b.w.z = 0; b.q.x = b.q.y = b.q.z = 0; b.q.w = 1; this.frame(b); }
  // things that have sunk into each other are eased apart, which gives nobody any speed
  apart(act) {
    let any = false; for (const b of act) { b.d.x = b.d.y = b.d.z = b.dw.x = b.dw.y = b.dw.z = 0; } for (let i = 0; i < this.n; i++) if (this.hits[i].d > SLOP) { any = true; break; }
    if (any) for (let r = 0; r < 4; r++) for (let i = 0; i < this.n; i++) { const c = this.hits[i], { a, b } = c; if (c.d <= SLOP) continue; const A = a.d, B = a.dw; let s = c.nx * (A.x + B.y * c.az - B.z * c.ay) + c.ny * (A.y + B.z * c.ax - B.x * c.az) + c.nz * (A.z + B.x * c.ay - B.y * c.ax); if (b) { const C = b.d, D = b.dw; s -= c.nx * (C.x + D.y * c.bz - D.z * c.by) + c.ny * (C.y + D.z * c.bx - D.x * c.bz) + c.nz * (C.z + D.x * c.by - D.y * c.bx); } const l = Math.min(0.05, (c.d - SLOP) * 0.3) - s; if (l <= 0) continue; const j = l * c.kn; shift(a, j, c, c.ax, c.ay, c.az, 1); if (b) shift(b, j, c, c.bx, c.by, c.bz, -1); }
    if (any) for (const b of act) if (b.im && !b.asleep && (b.d.x || b.d.y || b.d.z)) { b.p.x += b.d.x; b.p.y += b.d.y; b.p.z += b.d.z; if (!b.stands) { roll(b.q, b.dw.x, b.dw.y, b.dw.z, 1); this.frame(b); } }
    for (const j of this.joints) { if (j.idle) continue; for (let r = 0; r < 2; r++) { this.ends(j); let x = j.cx, y = j.cy, z = j.cz; if (j.type === 'rope' || j.type === 'rod') { const l = sqrt(x * x + y * y + z * z) || 1e-6, o = l - j.long; if (j.type === 'rope' && o < 0) break; const f = -o * j.k; tug(this, j, x / l * f, y / l * f, z / l * f); } else { const K = inv3(pinK(j)); tug(this, j, -(K[0] * x + K[1] * y + K[2] * z), -(K[1] * x + K[3] * y + K[4] * z), -(K[2] * x + K[4] * y + K[5] * z)); if (j.axis) { const p = out(j.a, j.aa), q = j.b ? out(j.b, j.ab) : j.ab, k = j.b ? 0.5 : 1, ex = p.y * q.z - p.z * q.y, ey = p.z * q.x - p.x * q.z, ez = p.x * q.y - p.y * q.x; if (!j.a.fixed) { roll(j.a.q, ex * k, ey * k, ez * k, 1); this.frame(j.a); } if (j.b && !j.b.fixed) { roll(j.b.q, -ex * k, -ey * k, -ez * k, 1); this.frame(j.b); } } } } }
  }
  // what has lain still for a while goes to sleep together with all it leans on, and costs nothing until something knocks it
  rest(h, act) {
    const find = b => { while (b.root !== b) b = b.root = b.root.root; return b; }; for (let i = 0; i < this.n; i++) { const c = this.hits[i]; this.next.set(c.key, [c.pn, c.sx * c.j1 + c.qx * c.j2, c.sy * c.j1 + c.qy * c.j2, c.sz * c.j1 + c.qz * c.j2]); if (c.b && !c.b.fixed && !c.b.stands && !c.a.stands) { const a = find(c.a), b = find(c.b); if (a !== b) a.root = b; } if (c.o && (c.o.vx || c.o.vz || c.o.vy || c.o.spin)) c.a.still = 0; if (c.b && c.b.stands && c.pn > 0) c.a.still = 0; if (c.a.stands && c.b && c.pn > 0) c.b.still = 0; }
    for (const j of this.joints) { j.a.tied = true; if (j.b) { j.b.tied = true; if (!j.b.fixed) { const a = find(j.a), b = find(j.b); if (a !== b) a.root = b; } } }
    for (const b of act) { if (b.fixed || b.stands) continue; b.least = 9; } for (const b of act) { if (b.fixed || b.asleep || b.stands) continue; const { v, w } = b, slow = v.x * v.x + v.y * v.y + v.z * v.z < 0.012 && w.x * w.x + w.y * w.y + w.z * w.z < 0.03 && (b.touched > 0 || b.tied) && b.wet < 0.02; b.still = slow ? b.still + h : 0; const r = find(b); r.least = Math.min(r.least ?? 9, b.still); if (!b.touched) b.on = null; }
    for (const b of act) { if (b.fixed || b.asleep || b.stands) continue; if (find(b).least > 0.5) { b.asleep = true; b.v.x = b.v.y = b.v.z = b.w.x = b.w.y = b.w.z = 0; } }
  }
  // how high the highest loose thing under a spot is, for the pet's feet
  under(x, z, feet, r, step) { let best = null, top = -1e9; for (const b of this.bodies) { if (b.kind !== 2 || b.off || b.away || b.fixed) continue; const dx = x - b.p.x, dz = z - b.p.z; if (abs(dx) > b.R0 + r || abs(dz) > b.R0 + r || b.p.y - b.R0 > feet + step) continue; const up = topOf(b, x, z); if (up !== null && up <= feet + step && up > top) { top = up; best = b; } } this.top = top; return best; }
}
let ids = 0;
const rv = V(), W1 = V(), o1 = V();
const matOf = o => o.mat ? (typeof o.mat === 'string' ? (o.mat = MAT[o.mat]) : o.mat) : o.bounce ? MAT.spring : o.tree || o.surface === 'wood' ? MAT.wood : o.surface === 'snow' ? MAT.cloud : MAT.stone;
function quad(J, x, y, z) { return x * (J[0] * x + J[1] * y + J[2] * z) + y * (J[1] * x + J[3] * y + J[4] * z) + z * (J[2] * x + J[4] * y + J[5] * z); }
function turnK(b, rx, ry, rz, nx, ny, nz) { if (!b.lx) return 0; return quad(b.J, ry * nz - rz * ny, rz * nx - rx * nz, rx * ny - ry * nx); }
function spin(b, x, y, z) { const J = b.J, w = b.w; w.x += J[0] * x + J[1] * y + J[2] * z; w.y += J[1] * x + J[3] * y + J[4] * z; w.z += J[2] * x + J[4] * y + J[5] * z; }
function rel(c) { const { a, b } = c, v = a.v, w = a.w; rv.x = v.x + w.y * c.az - w.z * c.ay - c.gx; rv.y = v.y + w.z * c.ax - w.x * c.az - c.gy; rv.z = v.z + w.x * c.ay - w.y * c.ax - c.gz; if (b) { const u = b.v, q = b.w; rv.x -= u.x + q.y * c.bz - q.z * c.by; rv.y -= u.y + q.z * c.bx - q.x * c.bz; rv.z -= u.z + q.x * c.by - q.y * c.bx; } }
function relN(c) { rel(c); return rv.x * c.nx + rv.y * c.ny + rv.z * c.nz; }
function give(c, x, y, z) { const { a, b } = c; a.v.x += x * a.im; a.v.y += y * a.im; a.v.z += z * a.im; if (a.lx) spin(a, c.ay * z - c.az * y, c.az * x - c.ax * z, c.ax * y - c.ay * x); if (b && b.im) { b.v.x -= x * b.im; b.v.y -= y * b.im; b.v.z -= z * b.im; if (b.lx) spin(b, c.bz * y - c.by * z, c.bx * z - c.bz * x, c.by * x - c.bx * y); } }
function pull(j, x, y, z) { const { a, b } = j; a.v.x += x * a.im; a.v.y += y * a.im; a.v.z += z * a.im; if (a.lx) spin(a, j.ry * z - j.rz * y, j.rz * x - j.rx * z, j.rx * y - j.ry * x); if (b && b.im) { b.v.x -= x * b.im; b.v.y -= y * b.im; b.v.z -= z * b.im; if (b.lx) spin(b, j.sz * y - j.sy * z, j.sx * z - j.sz * x, j.sy * x - j.sx * y); } }
function shift(b, j, c, rx, ry, rz, g) { const x = c.nx * j * g, y = c.ny * j * g, z = c.nz * j * g, J = b.J; b.d.x += x * b.im; b.d.y += y * b.im; b.d.z += z * b.im; if (!b.lx) return; const tx = ry * z - rz * y, ty = rz * x - rx * z, tz = rx * y - ry * x; b.dw.x += J[0] * tx + J[1] * ty + J[2] * tz; b.dw.y += J[1] * tx + J[3] * ty + J[4] * tz; b.dw.z += J[2] * tx + J[4] * ty + J[5] * tz; }
function tug(E, j, x, y, z) { const go = (b, rx, ry, rz, g) => { if (!b.im) return; b.p.x += x * g * b.im; b.p.y += y * g * b.im; b.p.z += z * g * b.im; if (!b.lx) return; const J = b.J, tx = (ry * z - rz * y) * g, ty = (rz * x - rx * z) * g, tz = (rx * y - ry * x) * g; roll(b.q, J[0] * tx + J[1] * ty + J[2] * tz, J[1] * tx + J[3] * ty + J[4] * tz, J[2] * tx + J[4] * ty + J[5] * tz, 1); E.frame(b); }; go(j.a, j.rx, j.ry, j.rz, 1); if (j.b) go(j.b, j.sx, j.sy, j.sz, -1); }
// how a pin gives way to a push along each of the three directions: xx, xy, xz, yy, yz, zz
function pinK(j) { const K = [0, 0, 0, 0, 0, 0], add = (b, x, y, z) => { K[0] += b.im; K[3] += b.im; K[5] += b.im; if (!b.lx) return; const J = b.J, t = (ax, ay, az) => V(J[0] * ax + J[1] * ay + J[2] * az, J[1] * ax + J[3] * ay + J[4] * az, J[2] * ax + J[4] * ay + J[5] * az), p = t(0, z, -y), q = t(-z, 0, x), r = t(y, -x, 0); K[0] += p.y * z - p.z * y; K[1] += p.z * x - p.x * z; K[2] += p.x * y - p.y * x; K[3] += q.z * x - q.x * z; K[4] += q.x * y - q.y * x; K[5] += r.x * y - r.y * x; }; add(j.a, j.rx, j.ry, j.rz); if (j.b) add(j.b, j.sx, j.sy, j.sz); return K; }
function inv3(m) { const [a, b, c, d, e, f] = m, A = d * f - e * e, B = c * e - b * f, C = b * e - c * d, k = 1 / (a * A + b * B + c * C || 1e-12); return [A * k, B * k, C * k, (a * f - c * c) * k, (b * c - a * e) * k, (a * d - b * b) * k]; }
function out(b, l) { const R = b.R; return V(R[0] * l.x + R[1] * l.y + R[2] * l.z, R[3] * l.x + R[4] * l.y + R[5] * l.z, R[6] * l.x + R[7] * l.y + R[8] * l.z); }
function into(b, x, y, z) { const R = b.R; return V(R[0] * x + R[3] * y + R[6] * z, R[1] * x + R[4] * y + R[7] * z, R[2] * x + R[5] * y + R[8] * z); }
const local = into;
// turns q by a spin that lasts h
function roll(q, wx, wy, wz, h) { const s = sqrt(wx * wx + wy * wy + wz * wz), a = s * h / 2; if (a < 1e-9) return; const k = Math.sin(a) / s, c = Math.cos(a), x = wx * k, y = wy * k, z = wz * k, { x: a1, y: b1, z: c1, w: d1 } = q; q.x = c * a1 + x * d1 + y * c1 - z * b1; q.y = c * b1 + y * d1 + z * a1 - x * c1; q.z = c * c1 + z * d1 + x * b1 - y * a1; q.w = c * d1 - x * a1 - y * b1 - z * c1; const l = 1 / sqrt(q.x * q.x + q.y * q.y + q.z * q.z + q.w * q.w); q.x *= l; q.y *= l; q.z *= l; q.w *= l; }
// how high the top of a box is over a spot, or null beside it
function topOf(b, x, z) { const R = b.R; let k = 0, m = 0; for (let i = 0; i < 3; i++) if (abs(R[3 + i]) > m) { m = abs(R[3 + i]); k = i; } if (m < 0.9) return null; const h = [b.hx, b.hy, b.hz], s = R[3 + k] < 0 ? -1 : 1, nx = R[k] * s, ny = R[3 + k] * s, nz = R[6 + k] * s, cx = b.p.x + nx * h[k], cy = b.p.y + ny * h[k], cz = b.p.z + nz * h[k], y = cy - ((x - cx) * nx + (z - cz) * nz) / ny; const l = into(b, x - b.p.x, y - b.p.y, z - b.p.z), v = [l.x, l.y, l.z]; for (let i = 0; i < 3; i++) if (i !== k && abs(v[i]) > h[i] + 0.12) return null; return y; }
export { corners, topOf, out as fromBody, into as toBody, matOf };
