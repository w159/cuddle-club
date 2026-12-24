// A pet that moves itself, in the world of physics/: run, jump, glide, swim, slide down steep ground, stand on things.
// It is a body like any other. It weighs 14 kg and falls, floats, slides and flies by the same laws (physics/laws.js); what makes it a pet
// is that it can also push: with its legs against the ground, never harder than its paws grip, and in the air with a breeze of its own.
import { THREE, clamp, damp, spring, wrap } from '../gfx/core.js';
import { Solids, NRM } from '../world/collide.js';
import { RUN } from '../pet/anim.js';
import { GRAV, UNIT3, airDrag, resist, sunkPet } from '../physics/laws.js';

// how fast a pet runs. Its other numbers follow those of well-known games, measured in body heights: see docs/architecture.md
const LEAP = 6.4; // in a jump; on the ground it is RUN
const STEP = 0.42, TICK = 1 / 120, hit = { o: null }, n = new THREE.Vector3();
// how well paws hold on to what they stand on. Claws in grass or wood grip better than any shoe; on snow a pet slips a little
const PAWS = { grass: 2.7, wood: 2.7, rock: 2.6, sand: 2.0, snow: 1.55, water: 1.8 }, SLIDES = 0.55; // SLIDES: loose stones on a steep bank, where nothing can hold on
export const PET = { mass: 14, r: 0.38, h: 1.45 }; // fur full of air: 43% as heavy as water, so it swims with its head and shoulders out
const DRAG = airDrag(PET.mass, Math.PI * PET.r ** 2, 1), LIGHT = PET.mass / (Math.PI * PET.r ** 2 * (PET.h - 2 * PET.r / 3) * UNIT3 * 1000), SAIL = 4.4, OPEN = 4.8, TUCK = 90; // SAIL: how fast a glider sinks at full speed, OPEN: when it hangs still. TUCK: how hard a pet pulls itself down when it wants a small jump
export class Body {
  constructor(world, x, z) {
    this.w = world; this.p = new THREE.Vector3(x, 0, z); this.v = new THREE.Vector3(); this.r = 0.38; this.h = 1.45; this.yaw = 0; this.ground = true; this.air = 0; this.buf = 0; this.jumps = 0; this.maxJumps = 1; this.canGlide = false; this.gliding = false; this.swim = false;
    this.max = RUN; this.jumpV = 9.6; this.turn = 0; this.on = null; this.surface = 'grass'; this.ev = {}; this.power = 1; this.p.y = this.floorAt(x, z, 50); this.safe = this.p.clone(); this.safeT = 0; this.carry = false; this.frozen = false; this.speed = 0;
    this.wind = 0; this.steep = false; this.a = { x: 0, z: 0 }; this.yawV = 0; this.lift = this.liftV = this.slope = 0; this.was = { x: 0, z: 0, yaw: 0 }; this.by = { x: 0, z: 0, side: 1, left: -9, held: 0, o: null }; // how the speed and the turn are changing, how far the drawn pet still trails a step or a sudden slope (soft knees), what this code last set, and the round thing it is running round
  }
  floorAt(x, z, y) { let f = this.w.solids.floor(x, z, y, this.r, STEP, hit); const E = this.w.loose; if (E) { const b = E.under(x, z, y, this.r, STEP); if (b && E.top > f) { f = E.top; const o = b.top = b.top || { surface: 'wood' }; o.y1 = f; o.body = b; o.vx = b.v.x; o.vy = 0; o.vz = b.v.z; hit.o = o; } } return Math.max(this.w.T.height(x, z), f); }
  emit(k, d) { if (this.ev[k]) this.ev[k](d); }
  launch(vy, vx, vz) { this.v.y = vy; if (vx !== undefined) { this.v.x = vx; this.v.z = vz; } this.ground = false; this.air = 1; this.gliding = false; this.jumps = 1; this.boost = 0.25; this.cut = false; }
  teleport(x, z, y) { this.p.set(x, y ?? this.floorAt(x, z, 60), z); this.v.set(0, 0, 0); this.safe.copy(this.p); this.ground = true; this.lift = this.liftV = this.slope = 0; }
  jump() { this.buf = 0.14; }
  stopInto(x, z) { const a = this.a, k = a.x * x + a.z * z; if (k < 0) { a.x -= x * k; a.z -= z * k; } } // a wall also stops the pushing against it

  // Always in short, nearly equal steps, so a slow or uneven screen moves the pet the same way as a fast one.
  update(dt, wx, wz, held) { const n = Math.max(1, Math.ceil(dt / TICK - 0.01)); for (let i = 0; i < n; i++) this.tick(dt / n, wx, wz, held); }
  tick(dt, wx, wz, held) {
    if (this.frozen) { this.v.set(0, 0, 0); this.speed = 0; return; }
    const { T, solids } = this.w, p = this.p, v = this.v, a = this.a, was = this.was, want = Math.min(1, Math.hypot(wx, wz));
    const wade = clamp(-p.y / 0.7);
    let top = this.max * this.power; if (this.swim) top *= 0.75; else if (wade > 0.15) top *= 0.78; if (this.gliding) top = 9.4;
    if (!this.ground && !this.swim && !this.gliding) top *= LEAP / RUN;
    if (v.x !== was.x || v.z !== was.z) a.x = a.z = 0; if (this.yaw !== was.yaw) this.yawV = 0; // something else moved or turned the pet: start afresh from there
    // turn: the pet looks where it is pushed, in about a quarter of a second, with a soft start and end. Half way round it keeps to the side it began on. With no push the swing dies out.
    if (want > 0.08) { let off = wrap(Math.atan2(wx, wz) - this.yaw); if (Math.abs(off) > 2.4 && Math.abs(this.yawV) > 1 && off * this.yawV < 0) off += Math.sign(this.yawV) * Math.PI * 2; spring(this, 'yaw', 'yawV', this.yaw + off, this.gliding ? 6 : this.ground ? 17 : 14, dt); } else { this.yaw += this.yawV * dt; this.yawV *= Math.exp(-16 * dt); }
    this.turn = damp(this.turn, clamp(this.yawV / 6, -1, 1), 9, dt);
    // run: the pet goes straight where it is pushed, whichever way it still faces, and is at full speed in a fifth of a second
    const slow = this.boost > 0 ? 0.15 : 1, vx0 = v.x, vz0 = v.z; if (want || this.ground || this.swim) { const w = (this.ground ? (want > 0.08 ? 24 : 19) : this.gliding ? 5.5 : 11) * slow, q = _q; q.x = v.x; q.z = v.z; q.ax = a.x; q.az = a.z; let gx = wx * top, gz = wz * top; const by = this.by; by.left -= dt;
      if (by.left > 0 && this.ground && wx * by.x + wz * by.z < -0.35 * want) { const k = Math.max(0.75 * want, Math.abs(wz * by.x - wx * by.z)) * top * by.side; gx = -by.z * k; gz = by.x * k; } // pushed straight at a tree, a stump or a friend, the pet runs round it instead of stopping dead
      spring(q, 'x', 'ax', gx, w, dt); spring(q, 'z', 'az', gz, w, dt); v.x = q.x; v.z = q.z; a.x = q.ax; a.z = q.az;
      if (this.ground) { const most = (this.steep ? SLIDES : PAWS[this.surface] || 2.6) * GRAV * dt, dx = v.x - vx0, dz = v.z - vz0, l = Math.hypot(dx, dz); if (l > most && !(this.boost > 0)) { v.x = vx0 + dx * most / l; v.z = vz0 + dz * most / l; const k = most / dt / (Math.hypot(a.x, a.z) || 1); if (k < 1) { a.x *= k; a.z *= k; } } } // no paw pushes harder than it grips
    } else { const k = Math.exp(-0.6 * dt); v.x *= k; v.z *= k; a.x = a.z = 0; }
    if (this.boost > 0) this.boost -= dt;

    // jump: a little early or a little late still counts
    this.buf -= dt; this.air = this.ground || this.swim ? 0 : this.air + dt;
    if (this.buf > 0) {
      if (this.ground || this.swim || (this.air < 0.13 && this.jumps === 0)) { v.y = this.swim ? this.jumpV * 0.86 : this.jumpV; this.ground = false; this.swim = false; this.jumps = 1; this.buf = 0; this.air = 0.2; this.cut = true; this.emit('jump', 1); if (this.on && this.on.vy) v.y += Math.max(0, this.on.vy); }
      else if (this.jumps < this.maxJumps) { v.y = this.jumpV * 0.92; this.jumps++; this.buf = 0; this.gliding = false; this.cut = true; this.emit('jump', 2); }
    }
    if (this.cut && !held && v.y > 4.2) v.y = Math.max(4.2, v.y - TUCK * dt); if (v.y <= 0) this.cut = false; // let go early for a small jump
    const wasGlide = this.gliding; this.gliding = this.canGlide && held && !this.ground && !this.swim && v.y < 1.2 && this.air > 0.22 && !this.carry; if (this.gliding !== wasGlide) this.emit(this.gliding ? 'glide' : 'glideEnd');

    // weight, and what carries it: the water that is pushed out of the way, or the air under a wing
    const vy0 = v.y; let fall = GRAV;
    if (this.swim) { const s = this.w.water ? this.w.water(p.x, p.z) : 0; fall = GRAV * (1 - sunkPet(PET.r, PET.h, p.y, s) / LIGHT); v.y = (v.y - fall * dt) / (1 + (5.5 + 0.8 * Math.abs(v.y)) * dt); }
    else {
      if (this.gliding) { const up = this.w.lift ? this.w.lift(p) : 0; this.wind = damp(this.wind, up ? up + SAIL : 0, up ? 5 : 3, dt); const sink = this.wind - v.y, own = OPEN + (SAIL - OPEN) * clamp(Math.hypot(v.x, v.z) / 9.4), load = sink > 0 ? Math.min(4, (sink / own) ** 2) : 0; fall = GRAV * (1 - load); } else this.wind = 0; // the air under the wing pushes with the square of the speed, and holds the pet up when that is as much as it weighs
      v.y -= fall * dt; if (!this.ground) resist(v, DRAG, dt);
    }

    // move in small steps so nothing is skipped at speed
    if (this.ground && this.on && (this.on.vx || this.on.vz)) { p.x += this.on.vx * dt; p.z += this.on.vz * dt; }
    const len = Math.hypot(v.x, v.z) * dt, k = Math.max(1, Math.ceil(len / 0.25)); let bumped = null; const fx = p.x, fz = p.z;
    for (let i = 0; i < k; i++) {
      const ox = p.x, oz = p.z; p.x += v.x * dt / k; p.z += v.z * dt / k;
      const b = solids.push(p, this.r, this.h, STEP); if (b) { bumped = b; const into = v.x * NRM.x + v.z * NRM.z; if (into < 0) { v.x -= NRM.x * into; v.z -= NRM.z * into; } this.stopInto(NRM.x, NRM.z); if (this.by.left > 0 || (b.t === 0 && b.r < 1.6 && want > 0.08)) { const by = this.by; if (by.left <= 0 && (by.o !== b || by.left < -1)) { by.o = b; by.held = 0; by.t = 0; by.px = p.x; by.pz = p.z; by.side = wz * NRM.x - wx * NRM.z < 0 ? -1 : 1; } const dx = p.x - by.o.x, dz = p.z - by.o.z, l = Math.hypot(dx, dz) || 1; by.x = dx / l; by.z = dz / l; by.left = 0.08; } }
      // too steep to walk up: slide along it instead
      const gh = T.height(p.x, p.z); if (gh > p.y + 0.02) { T.normal(p.x, p.z, n); if (n.y < 0.70 && gh - T.height(ox, oz) > 0) { const l = Math.hypot(n.x, n.z) || 1, ax = n.x / l, az = n.z / l, into = v.x * ax + v.z * az; if (gh > p.y + STEP * 0.6 || this.ground) { p.x = ox; p.z = oz; if (into < 0) { v.x -= ax * into; v.z -= az * into; this.stopInto(ax, az); p.x += v.x * dt / k; p.z += v.z * dt / k; if (T.height(p.x, p.z) > p.y + STEP) { p.x = ox; p.z = oz; } } } } }
    }
    if (bumped) { const l = Math.hypot(v.x, v.z), real = Math.hypot(p.x - fx, p.z - fz) / dt, by = this.by; by.held = by.left > 0 && real < 0.6 ? by.held + dt : Math.min(0, by.held); if (by.left > 0) { by.t = (by.t || 0) + dt; if (by.t > 0.5) { if (Math.hypot(p.x - by.px, p.z - by.pz) < 0.4 && real >= 0.6) by.held = 1; by.t = 0; by.px = p.x; by.pz = p.z; } } /* thrown to and fro between a tree and a wall it runs, but gets nowhere */ if (by.held > 0.18) { by.side = -by.side; by.held = -0.5; } /* no way through on this side: try the other */ if (l > 0.1 && real < l) { v.x *= real / l; v.z *= real / l; } } // held fast between two things the pet stands still, and does not run on the spot
    if (bumped && !this.lastBump) this.emit('bump', bumped); this.lastBump = bumped;

    // up and down
    const wasGround = this.ground, fallV = v.y, before = p.y; p.y += (this.swim || this.gliding ? v.y : (v.y + vy0) / 2) * dt; // exactly what falling is, whatever the step
    if (v.y > 0) { const c = solids.ceiling(p.x, p.z, p.y, this.h, this.r); if (p.y + this.h > c) { p.y = c - this.h; v.y = Math.min(v.y, 0); } }
    const fl = this.floorAt(p.x, p.z, Math.max(p.y, p.y - v.y * dt)); const obj = hit.o && hit.o.y1 >= T.height(p.x, p.z) - 0.01 ? hit.o : null;
    if (this.swim ? fl > -0.55 : false) this.swim = false;
    if (!this.swim) {
      const snap = wasGround && v.y <= 0.01 ? STEP + 0.1 : 0.0;
      if (v.y <= 0.01 && p.y <= fl + snap) { const by = fl - before, stepped = Math.abs(by) > 0.03 + len * 1.3; if (wasGround && stepped) this.lift = clamp(this.lift - by, -0.6, 0.6); else if (wasGround) { this.liftV -= by / dt - this.slope; this.slope = by / dt; } else this.slope = 0; p.y = fl; v.y = 0; if (!wasGround) this.emit('land', { v: fallV, on: obj }); this.ground = true; this.on = obj; this.jumps = 0; this.gliding = false; }
      else if (p.y < fl) { p.y = fl; } else { this.ground = false; this.on = null; }
      if (p.y < -0.55 && fl < -0.75) { this.swim = true; this.ground = false; this.gliding = false; this.jumps = 0; this.emit('splash', Math.min(1, Math.abs(fallV) / 10)); }
    } else { this.on = null; if (p.y < fl) p.y = fl; }
    // on a bank steeper than 45 degrees the ground is loose: what lies along the slope of the pet's weight is more than its paws can hold
    this.steep = false; if (this.ground && !obj) { T.normal(p.x, p.z, n); if (n.y < 0.70) { this.steep = true; const l = Math.hypot(n.x, n.z) || 1, s = GRAV * l * n.y * dt; v.x += n.x / l * s; v.z += n.z / l * s; } }
    // the sea turns you back
    const far = Math.hypot(p.x, p.z - 4); if (far > 126) { const s = (far - 126) * 3; v.x -= p.x / far * s * dt * 9; v.z -= (p.z - 4) / far * s * dt * 9; if (far > 130) { p.x *= 130 / far; p.z = 4 + (p.z - 4) * 130 / far; } }
    this.surface = p.y < -0.05 ? 'water' : obj ? (obj.surface || 'wood') : T.maskAt(p.x, p.z, 2) > 0.5 ? 'snow' : T.maskAt(p.x, p.z, 1) > 0.5 ? 'sand' : T.maskAt(p.x, p.z, 3) > 0.5 || T.slope(p.x, p.z) < 0.75 ? 'rock' : 'grass';
    if (this.ground && !obj && (this.safeT += dt) > 1) { this.safeT = 0; if (T.slope(p.x, p.z) > 0.85) this.safe.copy(p); }
    if (!Number.isFinite(p.x + p.y + p.z)) { p.copy(this.safe); v.set(0, 0, 0); }
    if (!this.ground) this.slope = 0; spring(this, 'lift', 'liftV', 0, 24, dt); was.x = v.x; was.z = v.z; was.yaw = this.yaw; this.speed = Math.hypot(v.x, v.z);
  }
}
const _q = { x: 0, z: 0, ax: 0, az: 0 };
export { Solids };
