// Procedural animation for a pet: every pose is a small function that writes joint targets, blended by springs.
import { beatHop } from '../physics/laws.js';
import { clamp, damp, lerp, THREE } from '../gfx/core.js';
import { HIP, ANKLE } from './model.js';

export const RUN = 5.4; // how fast a pet runs, and the speed its running is drawn for
const S = Math.sin, C = Math.cos, PI = Math.PI;
const STEPS = { walk: 1, carry: 1, swim: 1 }, FOOT = HIP - ANKLE;
const pace = v => 0.30 + 0.172 * v; // how far one step goes at a speed: short quick steps in a walk, long ones in a run

// Looping poses. t = seconds, o = target object, k = speed 0..1. Angles in radians.
const POSES = {
  idle(t, o) { const b = S(t * 2.1); o.hipsY = b * 0.012; o.headX = b * 0.02 + 0.02; o.headZ = S(t * 0.7) * 0.04; o.armLz = -0.22 - b * 0.03; o.armRz = 0.22 + b * 0.03; o.squash = b * 0.012; o.tailY = S(t * 1.6) * 0.35; },
  walk(t, o, k, a) { gait(a, o, k); },
  jump(t, o, k) { const r = clamp(k * 2); o.armLz = -1.9; o.armRz = 1.9; o.armLx = -0.5 * r; o.armRx = 0.4 * r; air(o, 0.27 * r, 0.10 + 0.08 * r, -0.2 * r, -0.08 - 0.28 * r, 0.03 + 0.1 * r, 0.9); o.hipsX = 0.16 * r; o.headX = -0.16 - 0.12 * r; o.squash = 0.09; o.tailX = -0.4; },
  fall(t, o, k) { const r = clamp(k * 2), f = S(t * 16) * 0.16; o.armLz = -2.1 + f; o.armRz = 2.1 - f; air(o, 0.08 + 0.13 * r, 0.02, -0.35, -0.02 - 0.12 * r, 0.05, 0.35); o.hipsX = 0.05 * r; o.headX = 0.14; o.tailX = 0.55; },
  glide(t, o) { o.armLz = -2.75; o.armRz = 2.75; o.armLx = o.armRx = 0.1; o.hipsX = 0.32; o.legLx = 0.5 + S(t * 3) * 0.1; o.legRx = 0.42 - S(t * 3) * 0.1; o.headX = -0.35; o.tailX = 0.3; o.tailY = S(t * 4) * 0.3; },
  swim(t, o, k, a) { o.hipsX = 0.5 + 0.35 * k; o.hipsY = -0.10 + S(t * 2.4) * 0.03; o.headX = -0.5 - 0.3 * k; o.armLx = -1.4 + S(a) * 0.9; o.armRx = -1.4 + S(a + PI) * 0.9; o.armLz = -0.5; o.armRz = 0.5; o.legLx = 0.5 + S(a * 1.6) * 0.5; o.legRx = 0.5 - S(a * 1.6) * 0.5; o.tailY = S(a) * 0.4; },
  slide(t, o) { sit(o); o.hipsX = -0.35; o.armLz = -2.3 + S(t * 9) * 0.15; o.armRz = 2.3 - S(t * 9) * 0.15; o.headX = 0.1; },
  sit(t, o) { sit(o); o.headZ = S(t * 0.8) * 0.06; o.tailY = S(t * 1.8) * 0.4; o.squash = S(t * 2) * 0.012; },
  sleep(t, o) { sit(o); o.headX = 0.3 + S(t * 1.5) * 0.05; o.headZ = 0.26; o.armLx = o.armRx = -0.9; o.armLz = 0.25; o.armRz = -0.25; o.squash = S(t * 1.5) * 0.035; o.tailY = 0.6; },
  carry(t, o, k, a) { if (k > 0.02) gait(a, o, k); else POSES.idle(t, o); o.armLx = o.armRx = -2.95; o.armLz = 0.12; o.armRz = -0.12; },
  hang(t, o) { o.armLz = -2.95; o.armRz = 2.95; o.legLx = S(t * 3) * 0.2; o.legRx = -S(t * 3) * 0.2; o.headX = -0.1; },
  dance1(t, o) { const b = t * PI * 2; o.hipsY = beatHop(b, 0.65) * 0.09; o.hipsZ = S(b) * 0.16; o.headZ = -S(b) * 0.2; o.armLz = -1.6 - S(b) * 0.9; o.armRz = 1.6 - S(b) * 0.9; o.legLx = Math.max(0, S(b)) * 0.5; o.legRx = Math.max(0, -S(b)) * 0.5; o.tailY = S(b) * 0.7; },
  dance2(t, o) { const b = t * PI * 2; o.yaw = S(b * 0.5) * 0.9; o.hipsY = beatHop(b, 0.8) * 0.13; o.armLx = -1.5 - S(b) * 0.8; o.armRx = -1.5 + S(b) * 0.8; o.headX = S(b * 2) * 0.12; o.tailY = S(b) * 0.6; },
  dance3(t, o) { const b = t * PI * 2; o.yaw = (t % 2) * PI; o.hipsY = beatHop(b, 0.7) * 0.1; o.armLz = -2.7; o.armRz = 2.7; o.headX = -0.15; },
  cheer(t, o) { const b = t * 9; o.hipsY = beatHop(b, 0.72) * 0.2; o.armLz = -2.6 + S(b * 2) * 0.25; o.armRz = 2.6 - S(b * 2) * 0.25; o.headX = -0.18; o.legLx = 0.2; o.legRx = -0.2; o.tailY = S(b) * 0.6; },
  wave(t, o) { POSES.idle(t, o); o.armRz = 2.45 + S(t * 11) * 0.4; o.headZ = 0.12; },
  hug(t, o) { POSES.idle(t, o); o.armLx = o.armRx = -1.55; o.armLz = 0.45; o.armRz = -0.45; o.headZ = 0.16; o.headX = 0.1; },
  eat(t, o) { POSES.idle(t, o); o.armLx = o.armRx = -1.95; o.armLz = 0.4; o.armRz = -0.4; o.headX = 0.1 + S(t * 14) * 0.05; },
  talk(t, o) { POSES.idle(t, o); o.headX = S(t * 7) * 0.05; o.armRx = -0.5 + S(t * 3.3) * 0.35; o.armRz = 0.5; o.headZ = S(t * 2.2) * 0.07; },
  think(t, o) { POSES.idle(t, o); o.armRx = -2.1; o.armRz = -0.45; o.headZ = 0.2; o.headX = -0.08; },
  spin(t, o) { o.yaw = t * 13; o.armLz = -1.5; o.armRz = 1.5; o.hipsY = 0.05; },
  roll(t, o) { o.pitch = t * 11; o.legLx = o.legRx = -1.3; o.armLx = o.armRx = -1.2; o.headX = 0.6; o.lift = -0.1; },
  dizzy(t, o) { o.hipsZ = S(t * 5) * 0.16; o.headZ = S(t * 5 + 1) * 0.3; o.headX = C(t * 5) * 0.12; o.armLz = -0.7; o.armRz = 0.7; },
  tickle(t, o) { o.hipsZ = S(t * 26) * 0.09; o.headX = -0.25; o.headZ = S(t * 17) * 0.14; o.armLx = o.armRx = -0.9; o.armLz = 0.35 + S(t * 25) * 0.15; o.armRz = -0.35 - S(t * 25) * 0.15; o.legLx = S(t * 20) * 0.25; o.legRx = -S(t * 20) * 0.25; },
  sneeze(t, o) { const a = Math.min(1, t / 1.1); if (t < 1.1) { o.headX = -0.5 * a; o.armLx = o.armRx = -0.6 * a; o.squash = 0.08 * a; } else { o.headX = 0.6; o.hipsX = 0.35; o.squash = -0.12; } },
  push(t, o, k) { gait(t * 8, o, Math.max(0.3, k) * 0.7); o.hipsX = 0.3; o.armLx = o.armRx = -1.5; },
  dig(t, o) { o.hipsX = 0.55; o.headX = -0.1; o.armLx = -1.2 + S(t * 17) * 0.7; o.armRx = -1.2 - S(t * 17) * 0.7; o.hipsY = Math.abs(S(t * 17)) * 0.04; },
  kick(t, o) { const a = S(Math.min(1, t / 0.35) * PI); o.legRx = -1.4 * a + 0.5 * (1 - a) * (t < 0.1 ? 1 : 0); o.hipsX = -0.15 * a; o.armLz = -1; o.armRz = 1; },
  swing(t, o) { sit(o); o.armLx = o.armRx = -0.5; o.armLz = -0.85; o.armRz = 0.85; },
};
// where the feet are in the air: forwards, up and tipped, first the left and then the right
function air(o, lz, ly, lx, rz, ry, rx) { o.ik = 1; o.hop = 0.07; o.footLz = lz; o.footLy = ly; o.footLx = lx; o.footRz = rz; o.footRy = ry; o.footRx = rx; }
function sit(o) { o.lift = -0.17; o.legLx = o.legRx = -1.45; o.legSpread = 0.12; o.armLz = -0.3; o.armRz = 0.3; }
// Running on short legs, drawn from the feet up. A foot comes down in front, stands still on the ground while the pet passes over it, pushes off behind, swings up at the back with its sole showing, and comes through to the front. The leg simply reaches from the hip to the foot.
// a = 0 is the moment the left foot comes down, and a step later (half a turn) the right one does.
function gait(a, o, k) {
  const v = k * RUN, go = clamp(k * 6), run = clamp((k - 0.3) / 0.5), step = pace(v), down = clamp(lerp(0.60, 0.78, run) / (2 * step), 0.28, 0.62), far = 2 * step * down * go; // down: the part of its round that a foot is on the ground, far: how far the pet travels meanwhile
  for (const n of ['L', 'R']) {
    const p = (a / (2 * PI) + (n === 'L' ? 0 : 0.5)) % 1; let z, y, tip;
    if (p < down) { const u = p / down; z = far * (0.5 - u); y = lerp(0.02, 0.07, run) * go * clamp((u - 0.6) / 0.4) ** 2; tip = go * (-0.35 * run * (1 - clamp(u / 0.25)) + 0.75 * clamp((u - 0.55) / 0.45) ** 2); } // the heel comes up last
    else { const u = (p - down) / (1 - down), m = -far * (1 - down) / down, u2 = u * u, u3 = u2 * u; z = (2 * u3 - 3 * u2 + 1) * -far / 2 + (u3 - 2 * u2 + u) * m + (3 * u2 - 2 * u3) * far / 2 + (u3 - u2) * m; // leaves the ground and meets it again at the ground's own speed
      y = go * (lerp(0.02, 0.07, run) * (1 - u) ** 2 + lerp(0.09, 0.27, run) * S(PI * u ** 0.8)); tip = go * lerp(0.75, -0.35 * run, clamp(u * 1.25)) + go * run * 0.75 * S(PI * clamp(u * 1.4)); }
    o['foot' + n + 'z'] = z - 0.05 * run * go; o['foot' + n + 'y'] = y; o['foot' + n + 'x'] = tip;
  }
  const q = a - PI * down, s = S(q), c = C(a - PI * down), high = 1.22 * Math.sqrt(s * s + 0.12) - 0.42; // q = 0 is the middle of the left foot's time on the ground: the pet is lowest there, and highest between two steps
  o.ik = 1; o.hop = go * (0.10 * run + lerp(0.035, 0.115, run) * (high - 0.35)); o.sway = -c * 0.022 * go; o.squash = go * lerp(0.02, 0.10, run) * (high - 0.5);
  o.hipsX = lerp(0.05, 0.27, run) * go; o.headX = -o.hipsX * 0.8; o.hipsZ = c * lerp(0.05, 0.075, run) * go; o.headZ = -o.hipsZ * 0.85; o.twist = C(a) * lerp(0.10, 0.20, run) * go; o.headY = -o.twist * 0.9;
  const arm = lerp(0.45, 0.95, run) * go; o.armLx = C(a - 0.25) * arm - 0.25 * run; o.armRx = -C(a - 0.25) * arm - 0.25 * run; o.armLz = -0.3 - 0.18 * run; o.armRz = 0.3 + 0.18 * run; o.tailY = S(a - 0.9) * 0.45 * go; o.tailX = 0.3 * k;
}

const KEYS = ['hipsY', 'hipsX', 'hipsZ', 'headX', 'headY', 'headZ', 'armLx', 'armLz', 'armRx', 'armRz', 'legLx', 'legRx', 'legSpread', 'tailX', 'tailY', 'squash', 'lift', 'hop', 'sway', 'twist', 'ik', 'footLx', 'footLy', 'footLz', 'footRx', 'footRy', 'footRz', 'pitch', 'yaw'];

export class Animator {
  constructor(pet) {
    this.p = pet; this.pose = 'idle'; this.t = Math.random() * 10; this.poseT = 0; this.cur = Object.fromEntries(KEYS.map(k => [k, 0])); this.o = {};
    this.blinkAt = 1 + Math.random() * 3; this.mood = 'happy'; this.speed = 0; this.shot = null; this.lookYaw = 0; this.lookPitch = 0; this.kickSquash = 0; this.sqV = 0; this.talking = 0; this.lag = 0; this.stride = 0; this.bank = 0; this.tip = this.tipV = 0;
    this.tailRest = pet.j.tail.rotation.clone(); this.hipY = pet.j.hips.position.y; this.legY = pet.j.legL.position.y; this.neckY = pet.j.head.position.y; this.soft = { y: 0, v: 0 }; this.loose = { y: 0, v: 0 }; this.bend0 = pet.bends.tail.value.clone(); this.ear0 = { L: pet.bends.earL.value.clone(), R: pet.bends.earR.value.clone() };
    this.faceKey = '';
  }
  set(pose) { if (this.pose !== pose) { if (!STEPS[this.pose]) this.stride = 0; this.pose = pose; this.poseT = 0; } }
  // The legs keep a count of their own that only ever moves on, faster or slower with the pet. (Worked out as time times speed, every change of speed made them leap to another part of the step.)
  steps(dt) { const v = this.speed * RUN; this.stride += dt * (this.pose === 'swim' ? lerp(3.4, 8, this.speed) : PI * v / pace(v)); }
  // plays a pose for a while, then returns to whatever the controller asks for
  play(pose, secs = 1.2, done) { this.shot = { pose, left: secs, done }; this.poseT = 0; this.shotT = 0; }
  stop() { this.shot = null; }
  boing(v = 0.25) { this.sqV += v * 14; } // squash on landing, stretch on take-off
  face(l, r, m) { this.override = l ? [l, r, m] : null; }

  update(dt, { turn = 0 } = {}) {
    dt = Math.min(dt, 0.05); this.t += dt; this.steps(dt); this.poseT += dt;
    let pose = this.pose, t = this.t;
    if (this.shot) { this.shot.left -= dt; this.shotT += dt; pose = this.shot.pose; t = this.shotT; if (this.shot.left <= 0) { const d = this.shot.done; this.shot = null; if (d) d(); } }
    const o = this.o; KEYS.forEach(k => { o[k] = 0; });
    (POSES[pose] || POSES.idle)(t, o, this.speed, this.stride);
    const c = this.cur, rate = pose === 'spin' || pose === 'dance3' || pose === 'roll' ? 60 : !this.shot && (pose === 'walk' || pose === 'carry') ? 24 + 900 * Math.min(1, this.poseT * 4) ** 2 : 15; // once it is under way a run is not smoothed: the feet would come down late and the legs would hardly move
    KEYS.forEach(k => { c[k] = (k === 'yaw' || k === 'pitch') ? (o[k] ? o[k] : 0) : damp(c[k], o[k], rate, dt); });
    // squash spring
    this.sqV += (-this.kickSquash * 190 - this.sqV * 13) * dt; this.kickSquash = clamp(this.kickSquash + this.sqV * dt, -0.34, 0.34);
    const { j, bends } = this.p, sq = c.squash - this.kickSquash;
    // what hangs on the pet follows a moment later: the head sinks and nods as it lands, ears and tail swing after it
    const rise = c.hop + c.hipsY; [['soft', 17, 0.55], ['loose', 11, 0.4]].forEach(([n, w, z]) => { const f = this[n]; f.v += ((rise - f.y) * w * w - 2 * z * w * f.v) * dt; f.y += f.v * dt; }); const nod = clamp(this.soft.y - rise, -0.12, 0.12), flap = clamp(this.loose.y - rise, -0.15, 0.15);
    j.hips.position.set(c.sway, this.hipY + c.hipsY + c.lift + c.hop, 0); j.hips.rotation.set(c.hipsX, c.twist, c.hipsZ); j.hips.scale.set(1 - sq * 0.5, 1 + sq, 1 - sq * 0.5); j.head.position.y = this.neckY + nod * 0.35;
    const hip = this.legY + c.lift * 0.75 + c.hop; for (const n of ['L', 'R']) { // each leg points from the hip to its foot and is as long as that takes
      const z = c['foot' + n + 'z'], h = Math.max(0.05, hip - FOOT - c['foot' + n + 'y']), l = Math.hypot(z, h), a = c.ik * -Math.atan2(z, h), long = lerp(ANKLE, clamp(l, 0.1, 0.36), c.ik), g = j['leg' + n], x = c['leg' + n + 'x'] + a;
      g.position.y = hip; g.rotation.set(x, 0, (n === 'L' ? -2 : 2) * c.legSpread); j['shin' + n].scale.set(1 - (long / ANKLE - 1) * 0.12, long / ANKLE, 1 - (long / ANKLE - 1) * 0.12); j['foot' + n].position.y = -long; j['foot' + n].rotation.x = c.ik * (c['foot' + n + 'x'] - x); }
    this.lookYaw = damp(this.lookYaw, clamp(this.wantYaw || 0, -1.1, 1.1), 7, dt); this.lookPitch = damp(this.lookPitch, clamp(this.wantPitch || 0, -0.5, 0.6), 7, dt);
    const lk = this.shot ? 0.4 : 1;
    j.head.rotation.set(c.headX - nod * 1.3 - this.tip * 0.7 + this.lookPitch * lk, c.headY + this.lookYaw * lk, c.headZ - turn * 0.08);
    j.armL.rotation.set(c.armLx, 0, c.armLz); j.armR.rotation.set(c.armRx, 0, c.armRz);
    this.lag = damp(this.lag, clamp(turn, -1, 1), 6, dt);
    j.tail.rotation.set(this.tailRest.x + c.tailX * 0.5 + flap * 2.2 - this.tip * 1.2, 0, c.tailY * 0.55);
    if (this.bend0.z > 0.3) bends.tail.value.set(this.bend0.x + c.tailX * 0.4 + flap * 4 + S(this.t * 2.2) * 0.07, c.tailY * 0.8 + this.lag * 0.6, this.bend0.z);
    // ears trail behind the motion
    const fl = clamp(-(this.vy || 0) * 0.06, -0.9, 0.9) + this.speed * 0.28 - flap * 3 + S(this.t * 1.3) * 0.03;
    ['L', 'R'].forEach(s => { const e = j['ear' + s], b = this.ear0[s]; if (!e) return; const tw = this.twitch === s ? S(this.t * 40) * 0.12 : 0;
      if (this.p.species === 'bunny') bends['ear' + s].value.set(b.x - fl * 1.1, b.y, b.z); else if (this.p.species === 'dog') { bends['ear' + s].value.set(b.x, b.y - (s === 'L' ? -1 : 1) * fl * 0.7, b.z); }
      e.rotation.x = e.userData.rest.x - (this.p.species === 'dog' ? 0 : fl * 0.25) + tw; });
    if (Math.random() < dt * 0.12) { this.twitch = Math.random() < 0.5 ? 'L' : 'R'; setTimeout(() => { this.twitch = null; }, 260); }
    this.bank = damp(this.bank, STEPS[pose] ? -turn * 0.17 * Math.min(1, this.speed * 1.5) : 0, 8, dt); const lean = clamp((this.pull || 0) * 0.005, -0.24, 0.16); this.tipV += ((lean - this.tip) * 150 - this.tipV * 9.5) * dt; this.tip += this.tipV * dt; // leans into a bend, forward to set off, and back to stop, with a little rock before it stands
    this.inner && (this.inner.rotation.set(c.pitch + this.tip, c.yaw, this.bank));
    this.updateFace(dt, pose);
  }
  updateFace(dt, pose) {
    this.blinkAt -= dt; if (this.blinkAt < -0.13) this.blinkAt = 1.6 + Math.random() * 3.6;
    const blink = this.blinkAt < 0;
    let f = { happy: ['open', 'open', 'smile'], joy: ['joy', 'joy', 'grin'], sad: ['sad', 'sad', 'sad'], sleep: ['sleep', 'sleep', 'smile'], wow: ['wow', 'wow', 'oh'], silly: ['open', 'joy', 'tongue'] }[this.mood] || ['open', 'open', 'smile'];
    const byPose = { sleep: ['sleep', 'sleep', 'smile'], cheer: ['joy', 'joy', 'grin'], tickle: ['joy', 'joy', 'grin'], hug: ['joy', 'joy', 'smile'], jump: ['open', 'open', 'grin'], glide: ['open', 'open', 'grin'], slide: ['joy', 'joy', 'grin'], fall: ['wow', 'wow', 'oh'], dance1: ['joy', 'joy', 'grin'], dance2: ['open', 'joy', 'tongue'], dance3: ['joy', 'joy', 'grin'], spin: ['joy', 'joy', 'grin'], dizzy: ['wow', 'sleep', 'tongue'], swing: ['joy', 'joy', 'grin'], think: ['look', 'look', 'smile'] }[pose];
    if (byPose) f = byPose;
    if (pose === 'eat') f = ['joy', 'joy', S(this.t * 14) > 0 ? 'chew' : 'oh'];
    if (pose === 'sneeze') f = this.shotT < 1.1 ? ['sleep', 'sleep', 'oh'] : ['joy', 'joy', 'grin'];
    if (this.override) f = this.override;
    f = f.slice();
    if (this.talking > 0) { this.talking -= dt; f[2] = S(this.t * 21) > 0.1 ? 'grin' : 'smile'; }
    if (blink && f[0] !== 'joy' && f[0] !== 'sleep') f[0] = f[1] = 'sleep';
    const key = f.join(); if (key !== this.faceKey) { this.faceKey = key; this.p.setFace(...f); }
  }
}
export const DANCES = ['dance1', 'dance2', 'dance3'];
