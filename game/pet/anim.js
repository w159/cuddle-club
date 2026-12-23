// Procedural animation for a pet: every pose is a small function that writes joint targets, blended by springs.
import { clamp, damp, lerp, THREE } from '../gfx/core.js';

export const RUN = 5.4; // how fast a pet runs, and the speed its running is drawn for
const S = Math.sin, C = Math.cos, PI = Math.PI;
const STEPS = { walk: 1, carry: 1, swim: 1 };

// Looping poses. t = seconds, o = target object, k = speed 0..1. Angles in radians.
const POSES = {
  idle(t, o) { const b = S(t * 2.1); o.hipsY = b * 0.012; o.headX = b * 0.02 + 0.02; o.headZ = S(t * 0.7) * 0.04; o.armLz = -0.22 - b * 0.03; o.armRz = 0.22 + b * 0.03; o.squash = b * 0.012; o.tailY = S(t * 1.6) * 0.35; },
  walk(t, o, k, a) { gait(a, o, k); },
  jump(t, o) { o.armLz = -2.3; o.armRz = 2.3; o.legLx = 0.55; o.legRx = -0.35; o.headX = -0.16; o.squash = 0.09; o.tailX = -0.4; },
  fall(t, o) { o.armLz = -1.9 + S(t * 22) * 0.28; o.armRz = 1.9 - S(t * 22) * 0.28; o.legLx = 0.25; o.legRx = -0.25; o.headX = 0.18; o.tailX = 0.55; },
  glide(t, o) { o.armLz = -2.75; o.armRz = 2.75; o.armLx = o.armRx = 0.1; o.hipsX = 0.32; o.legLx = 0.5 + S(t * 3) * 0.1; o.legRx = 0.42 - S(t * 3) * 0.1; o.headX = -0.35; o.tailX = 0.3; o.tailY = S(t * 4) * 0.3; },
  swim(t, o, k, a) { o.hipsX = 0.5 + 0.35 * k; o.hipsY = -0.10 + S(t * 2.4) * 0.03; o.headX = -0.5 - 0.3 * k; o.armLx = -1.4 + S(a) * 0.9; o.armRx = -1.4 + S(a + PI) * 0.9; o.armLz = -0.5; o.armRz = 0.5; o.legLx = 0.5 + S(a * 1.6) * 0.5; o.legRx = 0.5 - S(a * 1.6) * 0.5; o.tailY = S(a) * 0.4; },
  slide(t, o) { sit(o); o.hipsX = -0.35; o.armLz = -2.3 + S(t * 9) * 0.15; o.armRz = 2.3 - S(t * 9) * 0.15; o.headX = 0.1; },
  sit(t, o) { sit(o); o.headZ = S(t * 0.8) * 0.06; o.tailY = S(t * 1.8) * 0.4; o.squash = S(t * 2) * 0.012; },
  sleep(t, o) { sit(o); o.headX = 0.3 + S(t * 1.5) * 0.05; o.headZ = 0.26; o.armLx = o.armRx = -0.9; o.armLz = 0.25; o.armRz = -0.25; o.squash = S(t * 1.5) * 0.035; o.tailY = 0.6; },
  carry(t, o, k, a) { if (k > 0.02) gait(a, o, k * 0.8); else POSES.idle(t, o); o.armLx = o.armRx = -2.95; o.armLz = 0.12; o.armRz = -0.12; },
  hang(t, o) { o.armLz = -2.95; o.armRz = 2.95; o.legLx = S(t * 3) * 0.2; o.legRx = -S(t * 3) * 0.2; o.headX = -0.1; },
  dance1(t, o) { const b = t * PI * 2; o.hipsY = Math.abs(S(b)) * 0.09; o.hipsZ = S(b) * 0.16; o.headZ = -S(b) * 0.2; o.armLz = -1.6 - S(b) * 0.9; o.armRz = 1.6 - S(b) * 0.9; o.legLx = Math.max(0, S(b)) * 0.5; o.legRx = Math.max(0, -S(b)) * 0.5; o.tailY = S(b) * 0.7; },
  dance2(t, o) { const b = t * PI * 2; o.yaw = S(b * 0.5) * 0.9; o.hipsY = Math.abs(S(b)) * 0.13; o.armLx = -1.5 - S(b) * 0.8; o.armRx = -1.5 + S(b) * 0.8; o.headX = S(b * 2) * 0.12; o.tailY = S(b) * 0.6; },
  dance3(t, o) { const b = t * PI * 2; o.yaw = (t % 2) * PI; o.hipsY = Math.abs(S(b)) * 0.1; o.armLz = -2.7; o.armRz = 2.7; o.headX = -0.15; },
  cheer(t, o) { const b = t * 9; o.hipsY = Math.abs(S(b)) * 0.2; o.armLz = -2.6 + S(b * 2) * 0.25; o.armRz = 2.6 - S(b * 2) * 0.25; o.headX = -0.18; o.legLx = 0.2; o.legRx = -0.2; o.tailY = S(b) * 0.6; },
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
function sit(o) { o.lift = -0.17; o.legLx = o.legRx = -1.45; o.legSpread = 0.12; o.armLz = -0.3; o.armRz = 0.3; }
// Running on short legs: each foot goes round in a loop, back along the ground and forward through the air, and between two steps the whole pet leaves the ground. a = 0 is the left foot far in front, a quarter turn later it stands right under the pet.
function gait(a, o, k) {
  const go = Math.min(1, k * 4), run = clamp((k - 0.25) / 0.6), reach = go * lerp(0.62, 1.08, run), up = go * lerp(0.06, 0.16, run), c = C(a), s = S(a);
  o.legLx = -c * reach; o.legRx = c * reach; o.legLy = Math.max(0, -s) * up; o.legRy = Math.max(0, s) * up; o.leg = go * run * 0.36; o.hop = c * c * go * lerp(0.03, 0.09, run) + 0.27 * o.leg; // a run is on longer legs than a walk
  o.hipsX = lerp(0.04, 0.30, run) * go; o.headX = -o.hipsX * 0.62 - c * c * 0.05 * run; o.hipsZ = s * 0.06 * go; o.headZ = -s * 0.05 * go; o.twist = -c * 0.16 * go; o.squash = (c * c - 0.55) * 0.13 * run;
  o.armLx = c * lerp(0.5, 1.15, run) * go - 0.35 * run; o.armRx = -c * lerp(0.5, 1.15, run) * go - 0.35 * run; o.armLz = -0.3 - 0.25 * run; o.armRz = 0.3 + 0.25 * run; o.tailY = s * 0.4; o.tailX = 0.25 * k;
}

const KEYS = ['hipsY', 'hipsX', 'hipsZ', 'headX', 'headY', 'headZ', 'armLx', 'armLz', 'armRx', 'armRz', 'legLx', 'legRx', 'legSpread', 'tailX', 'tailY', 'squash', 'lift', 'hop', 'legLy', 'legRy', 'twist', 'leg', 'pitch', 'yaw'];

export class Animator {
  constructor(pet) {
    this.p = pet; this.pose = 'idle'; this.t = Math.random() * 10; this.poseT = 0; this.cur = Object.fromEntries(KEYS.map(k => [k, 0])); this.o = {};
    this.blinkAt = 1 + Math.random() * 3; this.mood = 'happy'; this.speed = 0; this.shot = null; this.lookYaw = 0; this.lookPitch = 0; this.kickSquash = 0; this.sqV = 0; this.talking = 0; this.lag = 0; this.stride = 0; this.bank = 0; this.tip = 0;
    this.tailRest = pet.j.tail.rotation.clone(); this.hipY = pet.j.hips.position.y; this.legY = pet.j.legL.position.y; this.bend0 = pet.bends.tail.value.clone(); this.ear0 = { L: pet.bends.earL.value.clone(), R: pet.bends.earR.value.clone() };
    this.faceKey = '';
  }
  set(pose) { if (this.pose !== pose) { if (!STEPS[this.pose]) this.stride = 0; this.pose = pose; this.poseT = 0; } }
  // The legs keep a count of their own that only ever moves on, faster or slower with the pet. (Worked out as time times speed, every change of speed made them leap to another part of the step.)
  steps(dt) { const v = this.speed * RUN; this.stride += dt * (this.pose === 'swim' ? lerp(3.4, 8, this.speed) : Math.PI * v / (0.45 + 0.195 * v)); }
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
    j.hips.position.y = this.hipY + c.hipsY + c.lift + c.hop; const hip = this.legY + c.lift * 0.75 + c.hop; j.legL.position.y = hip + c.legLy; j.legR.position.y = hip + c.legRy; j.legL.scale.y = j.legR.scale.y = 1 + c.leg; j.hips.rotation.set(c.hipsX, c.twist, c.hipsZ); j.hips.scale.set(1 - sq * 0.5, 1 + sq, 1 - sq * 0.5);
    this.lookYaw = damp(this.lookYaw, clamp(this.wantYaw || 0, -1.1, 1.1), 7, dt); this.lookPitch = damp(this.lookPitch, clamp(this.wantPitch || 0, -0.5, 0.6), 7, dt);
    const lk = this.shot ? 0.4 : 1;
    j.head.rotation.set(c.headX + this.lookPitch * lk, c.headY + this.lookYaw * lk, c.headZ - turn * 0.08);
    j.armL.rotation.set(c.armLx, 0, c.armLz); j.armR.rotation.set(c.armRx, 0, c.armRz);
    j.legL.rotation.set(c.legLx, 0, -c.legSpread * 2); j.legR.rotation.set(c.legRx, 0, c.legSpread * 2);
    this.lag = damp(this.lag, clamp(turn, -1, 1), 6, dt);
    j.tail.rotation.set(this.tailRest.x + c.tailX * 0.5, 0, c.tailY * 0.55);
    if (this.bend0.z > 0.3) bends.tail.value.set(this.bend0.x + c.tailX * 0.4 + S(this.t * 2.2) * 0.07, c.tailY * 0.8 + this.lag * 0.6, this.bend0.z);
    // ears trail behind the motion
    const fl = clamp(-(this.vy || 0) * 0.06, -0.9, 0.9) + this.speed * 0.28 * (1 + S(this.t * 13) * 0.3) + S(this.t * 1.3) * 0.03;
    ['L', 'R'].forEach(s => { const e = j['ear' + s], b = this.ear0[s]; if (!e) return; const tw = this.twitch === s ? S(this.t * 40) * 0.12 : 0;
      if (this.p.species === 'bunny') bends['ear' + s].value.set(b.x - fl * 1.1, b.y, b.z); else if (this.p.species === 'dog') { bends['ear' + s].value.set(b.x, b.y - (s === 'L' ? -1 : 1) * fl * 0.7, b.z); }
      e.rotation.x = e.userData.rest.x - (this.p.species === 'dog' ? 0 : fl * 0.25) + tw; });
    if (Math.random() < dt * 0.12) { this.twitch = Math.random() < 0.5 ? 'L' : 'R'; setTimeout(() => { this.twitch = null; }, 260); }
    this.bank = damp(this.bank, STEPS[pose] ? -turn * 0.17 * Math.min(1, this.speed * 1.5) : 0, 8, dt); this.tip = damp(this.tip, clamp((this.pull || 0) * 0.004, -0.15, 0.13), 9, dt); // leans into a bend, forward to set off and back to stop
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
