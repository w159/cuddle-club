// Things that are simply fun to run into: slide, swings, trampoline, big mushrooms, a football, a bubble machine, buried treasure.
import { THREE, G, Builder, mesh, mat, clamp, damp, lerp, rng, col } from '../gfx/core.js';
import { THING } from '../world/things.js';
import { matStill } from '../world/props.js';
import { PLACES } from '../world/layout.js';
import { S, save, track, reward, love, cur } from '../save.js';
import { sfx } from '../audio.js';
import { A, wait } from '../app.js';
import { toast } from '../ui/kit.js';

export class Ball { // a football that rolls, bounces off things and can be kicked
  constructor(W, x, z, make) { this.W = W; this.r = 0.42; this.o = (make || THING.ball)(); W.scene.add(this.o); this.v = new THREE.Vector3(); this.p = this.o.position; this.home = [x, z]; this.reset(); }
  reset(x = this.home[0], z = this.home[1]) { this.p.set(x, Math.max(0, this.W.T.height(x, z)) + this.r, z); this.v.set(0, 0, 0); this.still = 0; }
  update(dt) {
    const { T, solids } = this.W, p = this.p, v = this.v; v.y -= 20 * dt; const k = Math.max(1, Math.ceil(v.length() * dt / 0.3)); for (let i = 0; i < k; i++) { p.addScaledVector(v, dt / k); _q.set(p.x, p.y - this.r, p.z); const o = solids.push(_q, this.r, this.r * 2, 0.1); if (o) { const nx = _q.x - p.x, nz = _q.z - p.z, l = Math.hypot(nx, nz) || 1, into = (v.x * nx + v.z * nz) / l; p.x = _q.x; p.z = _q.z; if (into < 0) { v.x -= nx / l * into * 1.6; v.z -= nz / l * into * 1.6; } } }
    let g = Math.max(T.height(p.x, p.z), solids.floor(p.x, p.z, p.y - this.r, this.r, 0.2, _h)); const sea = g < -0.15; if (sea) g = -0.12; this.low = p.y - this.r <= g + 0.02; if (p.y - this.r < g) { p.y = g + this.r; if (v.y < -2.2) { v.y *= -0.52; sfx.step('wood'); } else v.y = 0; T.normal(p.x, p.z, _n); if (!sea) { v.x += _n.x * 9 * dt; v.z += _n.z * 9 * dt; } const f = Math.exp(-(sea ? 1.6 : 0.75) * dt); v.x *= f; v.z *= f; }
    const s = Math.hypot(v.x, v.z); if (s > 0.02) { _a.set(v.z / s, 0, -v.x / s); this.o.quaternion.premultiply(_r.setFromAxisAngle(_a, s * dt / this.r)); } if (Math.hypot(p.x, p.z) > 128) this.reset();
  }
  kick(fx, dx, dz, pow, up = 2.6) { const l = Math.hypot(dx, dz) || 1; this.v.set(dx / l * pow, up, dz / l * pow); sfx.kick ? sfx.kick() : sfx.land(); fx.dust(this.p.x, this.p.y - 0.3, this.p.z, '#fff', 5); }
}
const _q = new THREE.Vector3(), _n = new THREE.Vector3(), _a = new THREE.Vector3(), _r = new THREE.Quaternion(), _h = { o: null };

export class Toys {
  constructor(game) {
    const g = this.g = game, W = g.W, T = W.T, [px, pz] = PLACES.playground; this.bubbles = []; this.t = 0;
    // slide
    const n = W.nodes.slide; this.curve = n.userData.def.curve; this.slideM = n.matrixWorld; W.spot({ ...this.world(0, 2.3, -1.3), y: n.position.y + 2.4, r: 1.5, icon: 'slide', label: 'Slide!', act: () => this.slide() });
    // swings
    const f = W.nodes.swingFrame; this.swings = [-1.15, 1.15].map((x, i) => { const s = new THREE.Group(), b = new Builder(); [-0.42, 0.42].forEach(q => b.add(G.cyl(0.03, 0.03, 2.65, 6), '#8c9ab3', { p: [q, -1.3, 0] })); b.add(G.rbox(1.0, 0.12, 0.46, 0.05), i ? '#ff6f59' : '#35c081', { p: [0, -2.65, 0] }); s.add(mesh(b.build(), matStill)); s.position.set(x, 3.4, 0); f.add(s); s.updateMatrixWorld(true); const w = new THREE.Vector3(x, 0, 0.2).applyMatrix4(f.matrixWorld); const q = { s, a: 0, v: 0 }; q.spot = W.spot({ x: w.x, z: w.z, y: f.position.y, r: 1.25, icon: 'swing', label: 'Swing', act: () => this.swing(q, f) }); return q; });
    // trampoline and bouncy mushrooms
    const tx = px - 1, tz = pz + 7.5, ty = T.height(tx, tz), tb = new Builder(); tb.add(G.tor(2.0, 0.2, 10, 40), '#38a9f5', { r: [Math.PI / 2, 0, 0], p: [0, 0.75, 0] }); tb.add(G.cyl(1.95, 1.95, 0.05, 36), ['#2f3b62', '#4a5a8c'], { p: [0, 0.74, 0] }); tb.add(G.ext(starS(0.9), 0.02, 0.01), '#ffc53d', { r: [-Math.PI / 2, 0, 0], p: [0, 0.78, 0] }); for (let i = 0; i < 6; i++) tb.add(G.cyl(0.08, 0.1, 0.8, 8), '#ffc53d', { p: [Math.cos(i * 1.047) * 1.95, 0.35, Math.sin(i * 1.047) * 1.95] }); const tr = mesh(tb.build(), matStill); tr.position.set(tx, ty, tz); W.scene.add(tr); W.solids.cyl(tx, tz, 2.1, ty - 1, ty + 0.8, { bounce: 15.5, pitch: 1, hit: () => this.park() });
    [[0, 0, 1.9, 1.4, 17.5, '#ff6f59'], [3.5, 1.5, 1.35, 0.75, 13.5, '#ff9a3d'], [-2.7, 2.9, 1.5, 0.95, 14, '#8f6bf2'], [1.2, -3.7, 1.3, 0.55, 13, '#ff5c8a'], [-3.6, -1.8, 1.4, 0.85, 13.5, '#35c081']].forEach(([x, z, r, h, b, c], i) => { const X = PLACES.mushrooms[0] + x, Z = PLACES.mushrooms[1] + z, y = T.height(X, Z), o = THING.bigMushroom(r, h, c); o.position.set(X, y, Z); W.scene.add(o); const m = { o, x: X, z: Z, y, r, h, i, sq: 0, v: 0, c }; m.col = W.solids.cyl(X, Z, r * 0.92, y + h * 0.5, y + h + r * 0.62, { bounce: b, pitch: 1.3 - i * 0.14, hit: () => { m.v = -7; g.fx.sparkle(X, y + h + r * 0.8, Z, 8); if (this.onMush) this.onMush(m); } }); W.solids.cyl(X, Z, r * 0.42, y - 1, y + h * 0.7); (this.mush = this.mush || []).push(m); });
    // football
    this.ball = new Ball(W, PLACES.goal[0] + 8.5, PLACES.goal[1]);
    // bubble machine
    const bx = px + 1.2, bz = pz - 5.5, by = T.height(bx, bz), bb = new Builder(); bb.add(G.rbox(1.0, 0.8, 0.8, 0.12), ['#6b47cc', '#a98bff'], { p: [0, 0.5, 0] }); bb.add(G.cyl(0.32, 0.18, 0.5, 18), ['#ffc53d', '#ffe08a'], { p: [0, 1.1, 0] }); bb.add(G.sph(0.12, 10, 8), '#ff6f59', { p: [0.3, 0.62, 0.42] }); bb.add(G.sph(0.12, 10, 8), '#35c081', { p: [-0.3, 0.62, 0.42] }); const bm = mesh(bb.build(), matStill); bm.position.set(bx, by, bz); W.scene.add(bm); W.solids.cyl(bx, bz, 0.6, by - 1, by + 0.95); this.bm = { x: bx, z: bz, y: by }; W.spot({ x: bx, z: bz, r: 1.9, icon: 'bubble', label: 'Bubbles!', act: () => { this.blow = 7; sfx.toot(); this.park(); } }); this.bubMat = new THREE.MeshLambertMaterial({ color: '#dff6ff', transparent: true, opacity: 0.42, depthWrite: false, emissive: '#7fd0ff', emissiveIntensity: 0.25 }); this.bubMat.defines = { CC_RIM: '' }; this.bubG = G.sph(0.42, 16, 12);
    this.treasure(); this.seesaw = null;
  }
  park() { const t = A.time; if (t - (this.lastPark ?? -99) > 25) { this.lastPark = t; track('park'); } }
  world(x, y, z) { const v = new THREE.Vector3(x, y, z).applyMatrix4(this.slideM); return { x: v.x, y: v.y, z: v.z }; }
  slide() { const g = this.g, p = g.player; p.busy = { pose: 'slide' }; sfx.whoosh(); this.park(); let u = 0, v = 0.25; const L = this.curve.getLength(); g.tween(9, (_, dt) => { if (!p.busy) return; v = Math.min(8, v + dt * 9); u += v * dt / L; const a = this.curve.getPointAt(Math.min(1, u)), b = this.curve.getTangentAt(Math.min(1, u)); const w = a.clone().applyMatrix4(this.slideM), d = b.clone().transformDirection(this.slideM); p.body.p.set(w.x, w.y + 0.12, w.z); p.body.yaw = Math.atan2(d.x, d.z); if (Math.random() < 0.3) g.fx.sparkle(w.x, w.y + 0.6, w.z, 1); if (u >= 1) { p.busy = null; p.body.launch(6.5, d.x * 8.5, d.z * 8.5); sfx.boing(1.2); g.fx.stars(w.x, w.y + 0.5, w.z, 8); g.tweens.forEach(t => { if (t.slide) t.t = t.secs; }); } }); g.tweens[g.tweens.length - 1].slide = 1; }
  swing(q, f) {
    const g = this.g, p = g.player; q.v = 1.2; const yaw = f.rotation.y; p.busy = { pose: 'swing' }; this.sw = q; g.leave = () => { p.busy = null; this.sw = null; p.body.launch(8 + Math.abs(q.v) * 1.6, Math.sin(yaw) * q.v * 4.4, Math.cos(yaw) * q.v * 4.4); p.body.jumps = 0; sfx.whoosh(); if (q.best > 1.05) { track('park:swings'); toast('Super high!', 'swing'); } }; q.best = 0; q.yaw = yaw; this.park(); g.hud.hint('Tap <b>Jump</b> to fly off when you are high!', 'swing'); wait(5, () => g.hud.clearHint());
  }
  treasure() { // a few red X marks each day, in new places
    const W = this.g.W, day = new Date(), R = rng(day.getFullYear() * 400 + day.getMonth() * 31 + day.getDate()), key = `${day.getFullYear()}-${day.getMonth()}-${day.getDate()}`; if (S.seen.digDay !== key) { S.seen.digDay = key; S.dug = []; }
    let k = 0; for (let t = 0; t < 400 && k < 7; t++) { const x = (R() - 0.5) * 190, z = (R() - 0.5) * 180; if (W.T.height(x, z) < 0.6 || W.T.slope(x, z) < 0.93 || W.T.maskAt(x, z, 0) > 0.2 || Math.hypot(x, z) < 16 || W.solids.near(x, z).some(o => Math.hypot(o.x - x, o.z - z) < o.R + 1.2)) continue; const id = k++; if (S.dug.includes(id)) continue; this.mound(x, z, () => { S.dug.push(id); track('dig'); const r = Math.random(); if (r < 0.75) { const n = 3 + Math.floor(Math.random() * 6); reward(n); this.g.fx.hearts(x, W.T.height(x, z) + 0.8, z, 12); sfx.yay(); toast(`You dug up ${n} hearts!`, 'heart', 1800); } else { reward(12); sfx.fanfare(); this.g.fx.stars(x, W.T.height(x, z) + 1, z, 18); toast('A sparkly gem! That is worth 12 hearts.', 'gem', 2200); } }); }
    const s = this.g.stars.list.find(s => s.dig); if (s && !s.got) this.mound(s.x, s.z, () => { this.g.stars.free(s); s.y = W.T.height(s.x, s.z) + 1; sfx.sparkle(); });
  }
  mound(x, z, done) { const g = this.g, W = g.W, o = THING.mound(); o.position.set(x, W.T.height(x, z) - 0.03, z); W.T.normal(x, z, _n); W.scene.add(o); const s = W.spot({ x, z, r: 1.7, icon: 'shovel', label: 'Dig!', act: () => g.dig(o, () => { W.unspot(s); W.scene.remove(o); const h = THING.hole(); h.position.copy(o.position); W.scene.add(h); wait(20, () => W.scene.remove(h)); done(); }) }); return s; }
  update(dt, on) {
    this.t += dt; const g = this.g, p = g.player, b = p.body, fx = g.fx;
    // swings keep swinging
    for (const q of this.swings) { q.v += -Math.sin(q.a) * 5.2 * dt; if (this.sw === q) { q.v += Math.sign(q.v || 1) * dt * 0.95 * (Math.abs(q.a) < 1.25 ? 1 : -1.4); q.best = Math.max(q.best, Math.abs(q.a)); } else q.v *= 1 - dt * 0.7; q.a += q.v * dt; q.s.rotation.x = -q.a; if (this.sw === q && p.busy) { _q.set(0, -2.5, 0.05).applyMatrix4(q.s.updateWorldMatrix(true, false) || q.s.matrixWorld); b.p.set(_q.x, _q.y - 0.12, _q.z); b.yaw = q.yaw; p.actor.anim.vy = 0; p.actor.inner.rotation.x = -q.a; } else if (this.sw === q) this.sw = null; }
    // mushrooms wobble
    for (const m of this.mush) { m.v += (-m.sq * 260 - m.v * 9) * dt; m.sq += m.v * dt; const s = clamp(m.sq, -0.35, 0.35); m.o.scale.set(1 - s * 0.5, 1 + s, 1 - s * 0.5); if (m.glow > 0) m.glow -= dt; }
    // football
    const B = this.ball; if (!B.off) { const near = Math.hypot(B.p.x - p.p.x, B.p.z - p.p.z); if (near < 60) { B.update(dt); this.touch(B, p, dt); const [gx, gz] = PLACES.goal, gy = g.W.T.height(gx, gz); if (!this.goalT && B.p.x < gx - 0.1 && B.p.x > gx - 1.2 && Math.abs(B.p.z - gz) < 2.1 && B.p.y < gy + 2.3) { this.goalT = 2; sfx.yay(); toast('Goal!', 'ball', 1400); fx.confetti(gx, gy + 2, gz, 46); reward(1); track('goal'); p.actor.anim.play('cheer', 1.2); } } } if (this.goalT > 0) { this.goalT -= dt; if (this.goalT <= 0) { this.goalT = 0; B.reset(); } }
    // bubbles
    if (this.blow > 0) { this.blow -= dt; this.bt = (this.bt || 0) - dt; if (this.bt < 0 && this.bubbles.length < 24) { this.bt = 0.28; const o = new THREE.Mesh(this.bubG, this.bubMat); o.position.set(this.bm.x, this.bm.y + 1.5, this.bm.z); o.scale.setScalar(0.1); g.scene.add(o); this.bubbles.push({ o, vx: (Math.random() - 0.5) * 2.4, vz: (Math.random() - 0.5) * 2.4, vy: 1 + Math.random() * 0.7, s: 0.7 + Math.random() * 0.9, t: 0 }); } }
    for (let i = this.bubbles.length - 1; i >= 0; i--) { const q = this.bubbles[i], o = q.o; q.t += dt; q.vy = damp(q.vy, 0.12, 0.7, dt); o.position.x += (q.vx + Math.sin(q.t * 1.6 + i) * 0.4) * dt; o.position.z += (q.vz + Math.cos(q.t * 1.3 + i) * 0.4) * dt; o.position.y += q.vy * dt; q.vx *= 1 - dt * 0.3; q.vz *= 1 - dt * 0.3; const s = Math.min(1, q.t * 3) * q.s; o.scale.set(s * (1 + Math.sin(q.t * 5) * 0.05), s * (1 - Math.sin(q.t * 5) * 0.05), s); const d = Math.hypot(o.position.x - p.p.x, o.position.y - p.p.y - 0.8, o.position.z - p.p.z); if (d < 0.9 + s * 0.35 || q.t > 14) { if (q.t <= 14) { track('park:bubbles'); sfx.pop ? sfx.pop() : sfx.tap(); fx.burst(o.position.x, o.position.y, o.position.z, 8, { shape: 'ring', color: ['#fff', '#bfe9ff'], size: 0.2, speed: 2, life: 0.4, ball: true }); } g.scene.remove(o); this.bubbles.splice(i, 1); } }
    // fountain spray and chimney smoke
    if (Math.random() < dt * 34) { const [x, z] = PLACES.fountain; if (Math.hypot(x - p.p.x, z - p.p.z) < 45) { const a = Math.random() * 6.28; fx.add(x, 5.25, z, Math.cos(a) * 1.1, 3.2, Math.sin(a) * 1.1, { shape: 'drop', color: ['#ffffff', '#bff0ff'], size: 0.2, grav: 8, life: 1.05, up: true, drag: 0.2 }); } } if (Math.random() < dt * 1.6) fx.add(-2.3 + PLACES.clubhouse[0], 11.8, PLACES.clubhouse[1] - 0.8, 0.3, 0.8, 0.1, { shape: 'puff', color: '#ffffff', size: 0.7, life: 3.2, grow: 1.6, alpha: 0.65, drag: 0.2 });
  }
  touch(B, p, dt) { const b = p.body, dx = B.p.x - b.p.x, dz = B.p.z - b.p.z, d = Math.hypot(dx, dz); if (B.cool > 0) { B.cool -= dt; } if (d < 0.86 && Math.abs(B.p.y - 0.42 - b.p.y) < 1.2 && !(B.cool > 0) && !p.busy) { const s = b.speed || 0; if (s > 2) { const vx = b.v.x / s, vz = b.v.z / s, nx = dx / (d || 1), nz = dz / (d || 1); B.kick(this.g.fx, vx * 0.65 + nx * 0.35, vz * 0.65 + nz * 0.35, 5 + s * 1.15, 1.6 + s * 0.28); p.actor.anim.play('kick', 0.3); B.cool = 0.25; return true; } B.v.x += dx / (d || 1) * 2; B.v.z += dz / (d || 1) * 2; } return false; }
}
import { starShape } from '../gfx/core.js';
const starS = r => starShape(r, r * 0.52);
