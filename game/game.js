// The island while you play: ties the world, the player, friends, stars, activities and the display together.
import { THREE, U, clamp, damp, lerp, col, smooth, starShape } from './gfx/core.js';
import { World, PLACES, ZONES } from './world/world.js';
import { drawIsland } from './world/mapimg.js';
import { FX } from './play/fx.js';
import { Player, TRAIL } from './play/player.js';
import { Rig } from './play/camera.js';
import { Input } from './play/input.js';
import { Stars, GEAR, HIDDEN } from './play/stars.js';
import { Friends, FRIENDS } from './play/friends.js';
import { Garden } from './play/garden.js';
import { Toys } from './play/toys.js';
import { Loose } from './play/loose.js';
import { island } from './world/litter.js';
import { GRAV } from './physics/laws.js';
import { ACTS, FUN, runAct, actPosts } from './play/act.js';
import { visit } from './play/chat.js';
import { watchMail } from './data/mail.js';
import { Hud, talking, talkNext } from './ui/hud.js';
import { panel, panelOpen, onPanels, toast, confetti, el, root, icon, escape, $, kidMark } from './ui/kit.js';
import { petThumb } from './gfx/thumbs.js';
import { THING } from './world/things.js';
import { S, save, cur, track, reward, bus, level, love, kid, kids } from './save.js';
import { sfx, playSong, speak, wake, loop } from './audio.js';
import { A, wait, tickWaits } from './app.js';
import { ambience } from './ambience.js';
import { Solids } from './world/collide.js';

const SONG = { green: 'green', woods: 'woods', beach: 'beach', canyon: 'canyon', peak: 'peak' };
const WAY = {};
TRAIL.aurora = { shape: 'puff', color: ['#7dffd0', '#a8f0ff', '#c39bff', '#ffa8e8'], size: 0.42, grow: 0.7, grav: -0.5 }; // a gift from the Drift
export class Game {
  constructor(quality) { this.W = new World(quality); this.scene = this.W.scene; this.fx = new FX(this.scene); this.fx.windy = true; this.fx.ground = (x, z) => Math.max(0, this.W.T.height(x, z)); this.tweens = []; this.clock = 0.1; this.zone = 'green'; this.act = null; this.mode = 'title'; this.goalT = 0; this.cam = new THREE.PerspectiveCamera(48, 1, 0.1, 700); this.rig = new Rig(this.cam, this.W); A.mapImg = drawIsland(this.W.T); }
  start() { // once there is a pet to play as
    const at = S.at && this.safe(S.at) ? S.at : PLACES.spawn; this.player = new Player(this.W, this.scene, this.fx, at[0], at[1]); this.body = this.player.body; this.body.yaw = Math.PI; const L = this.loose = this.W.loose = new Loose(this.W, { sea: true }); L.fx = this.fx; L.me = L.walker(this.body.p, this.body); L.onKick = () => this.player.actor.anim.play('kick', 0.3); this.stars = new Stars(this.W, this.fx); this.stars.game = this; this.friends = new Friends(this.W, this.fx, this); this.W.life.onFly = () => { sfx.rustle(); }; this.garden = new Garden(this); this.toys = new Toys(this); actPosts(this); this.places(); island(L); if (L.pins) L.group(L.pins, (n, of) => { sfx.yay(); toast(n === of ? 'All ten! A strike!' : `${n} of ${of} skittles!`, 'ball', 1700); if (n === of) { const q = L.pins[4].home; this.fx.confetti(q.x, q.y + 1, q.z, 40); } }); if (L.line) L.group(L.line, (n, of) => { if (n < of) return; sfx.yay(); toast('Every single domino!', 'star', 1700); }); this.player.abilities(S.stars.length); this.pals(); this.lamp();
    this.hud = new Hud(k => this.press(k)); this.input = new Input(A.canvas, this.hud); const on = this.input.on; on.jump = () => this.press('jump'); on.jumpUp = () => this.press('jumpUp'); on.act = () => this.press('act'); on.map = () => this.press('map'); on.menu = () => this.press('menu'); on.emote = () => this.emote(); on.find = () => this.press('goal'); on.wake = () => wake(); on.tap = e => { if (!A.stage) this.tap(e); else if (A.stage.tap) A.stage.tap(e); }; on.menuKey = (k, e) => this.menuKey(k, e);
    onPanels(n => { this.syncInput(); if (n) this.input.release(); }); this.mailDot(); this.portrait(); bus.on('pet', () => { this.player.swap(); this.portrait(); this.palsRefresh(); }); bus.on('dress', () => { this.player.actor.redress(); this.portrait(); }); bus.on('gear', () => this.player.gear()); bus.on('mail', () => this.mailDot()); watchMail(); this.rig.aspect(innerWidth / innerHeight); this.rig.snap(this.body); this.boat();
  }
  // all 50 stars home: a cloud boat waits at the pier (the Drift, game/drift/)
  boat() { if (S.stars.length >= 50) import('./drift/gate.js').then(m => m.gate(this)).catch(e => console.warn('no boat', e)); }
  safe(p) { return Array.isArray(p) && Number.isFinite(p[0] + p[1]) && this.W.T.height(p[0], p[1]) > 0.3; }
  portrait() { this.hud.portrait(petThumb(cur(), 'head'), kids().length > 1 ? kidMark(kid().mark) : ''); }
  play() { this.mode = 'play'; this.began = performance.now(); this.hud.show(true); this.syncInput(); this.rig.free(); this.song(); }
  hold(v = true) { this.mode = v ? 'cut' : 'play'; this.hud.show(!v); this.syncInput(); if (v) this.input.release(); }
  song() { if (this.act && this.act.song) return; playSong(SONG[this.zone]); }

  // ---------- places to use ----------
  places() {
    const W = this.W, open = n => () => A.open(n);
    W.spot({ x: 0, z: -1.7, r: 2.1, icon: 'house', label: 'Go inside', act: open('home') });
    W.spot({ x: PLACES.shop[0] - 1.7, z: PLACES.shop[1] - 0.8, r: 3.1, icon: 'bag', label: 'Shop', act: open('shop') });
    W.spot({ x: PLACES.mailbox[0], z: PLACES.mailbox[1], r: 2.1, icon: 'letter', label: "Daddy's mail", act: open('mail') });
    W.spot({ x: PLACES.easel[0], z: PLACES.easel[1], r: 2.4, icon: 'palette', label: 'Paint', act: open('paint') });
    W.spot({ x: PLACES.board[0], z: PLACES.board[1], r: 2.4, icon: 'check', label: 'Helper jobs', act: open('jobs') });
    W.spot({ x: PLACES.lighthouse[0] + 1, z: PLACES.lighthouse[1] + 3.2, r: 2.3, icon: 'lighthouse', label: 'Lighthouse', act: open('lighthouse') });
    if (W.xmas) W.spot({ x: W.xmas.at[0], z: W.xmas.at[1], r: 3.4, icon: 'gift', label: 'Merry Christmas!', act: () => this.merry() });
    W.solids.all.filter(s => s.seat).forEach(s => W.spot({ x: s.x, z: s.z, r: 1.6, icon: 'moon', label: 'Sit down', act: () => this.sit(s) }));
  }
  sit(s) { const p = this.player, y = s.y1; p.busy = { pose: 'sit' }; p.body.p.set(s.x, y - 0.12, s.z); p.body.yaw = s.yaw; p.actor.yaw = s.yaw; sfx.land(); const off = () => { if (p.busy && p.busy.pose === 'sit') { p.busy = null; p.body.p.set(s.x + Math.sin(s.yaw) * 1.2, y, s.z + Math.cos(s.yaw) * 1.2); p.body.v.set(0, 0, 0); } }; this.leave = off; }
  // the Christmas tree: everyone near it dances while its star throws sparks
  merry() { const X = this.W.xmas, p = this.player, [x, z] = X.at, y = this.W.T.height(x, z); if (p.busy) return; p.body.v.set(0, 0, 0); p.body.yaw = Math.atan2(x - p.p.x, z - p.p.z); sfx.fanfare(); p.actor.anim.play('dance2', 3.6); this.palList.filter(a => Math.hypot(a.p.x - x, a.p.z - z) < 14).forEach((a, i) => { a.go = null; a.idle = 4; a.anim.play(['dance1', 'cheer', 'dance2'][i % 3], 3.6); }); let t = 0; this.tween(3.4, (u, dt) => { X.star.rotation.y = u * u * (3 - 2 * u) * Math.PI * 4; t -= dt; if (t < 0) { t = 0.11; const a = Math.random() * 6.28; this.fx.add(x, y + 6.1, z, Math.cos(a) * 3.2, 2.5 + Math.random() * 2, Math.sin(a) * 3.2, { shape: 'star', color: ['#ffd84d', '#fff2b0', '#ff8fb0'], size: 0.5, life: 1.7, grav: 5, spin: 3 }); const h = Math.random() * 5; this.fx.sparkle(x + Math.sin(a) * (2 - h * 0.36), y + 1 + h, z + Math.cos(a) * (2 - h * 0.36), 1); } }, () => { X.star.rotation.y = 0; }); }
  // her other pets potter about the green
  pals() { this.palList = []; this.palsRefresh(); }
  palsRefresh() { const want = S.pets.filter(p => p.id !== S.cur).slice(0, 5); this.palList.filter(a => !want.some(w => w.id === a.pet.id)).forEach(a => { this.W.unspot(a.spot); this.loose.leave(a.walks); a.remove(); }); this.palList = want.map((p, i) => { const old = this.palList.find(a => a.pet.id === p.id); if (old) { old.pet = p; old.redress(); return old; } const { Actor } = A.lib, a = new Actor(p, this.scene), t = 0.7 + i * 1.15, x = Math.cos(t) * 8, z = 3 + Math.sin(t) * 6; a.at(x, this.W.T.height(x, z), z, i); a.walks = this.loose.walker(a.p); a.go = null; a.idle = 1 + i; a.spot = this.W.spot({ x, z, y: a.p.y, r: 1.9, icon: 'heart', label: `Hug ${p.name}`, act: () => this.hugPal(a) }); return a; }); }
  hugPal(a) { const p = this.player; a.go = null; a.idle = 4; const d = Math.atan2(a.p.x - p.p.x, a.p.z - p.p.z); p.body.yaw = d; p.body.v.set(0, 0, 0); a.yaw = d + Math.PI; p.actor.anim.play('hug', 1.6); a.anim.play('hug', 1.6); a.say(); this.fx.hearts((a.p.x + p.p.x) / 2, a.p.y + 1.5, (a.p.z + p.p.z) / 2, 7); if ((a.lastHug || -99) < A.time - 20) { a.lastHug = A.time; love(a.pet, 2); reward(1); track('pet'); } A.open('swap', a.pet); }
  updatePals(dt, p) { for (const a of this.palList) { const d = Math.hypot(a.p.x - p.x, a.p.z - p.z); a.g.visible = d < 60 && !(this.pair && Math.hypot(a.p.x - this.pair[0], a.p.z - this.pair[1]) < this.pair[2]); a.walks.on = a.g.visible; if (!a.g.visible) continue; if (a.go) { const dx = a.go[0] - a.p.x, dz = a.go[1] - a.p.z, l = Math.hypot(dx, dz); a.goT += dt; if (l < 0.4 || a.goT > 9) { a.go = null; a.idle = 2 + Math.random() * 5; } else { a.faceTo(a.go[0], a.go[1], dt, 6); const v = 2.6; let x = a.p.x + Math.sin(a.yaw) * v * dt, z = a.p.z + Math.cos(a.yaw) * v * dt; _p.set(x, a.p.y, z); this.W.solids.push(_p, 0.4, 1.4, 0.4); a.p.set(_p.x, this.W.T.height(_p.x, _p.z), _p.z); a.speed = 0.35; a.anim.set('walk'); } } else { a.speed = 0; a.anim.set('idle'); a.idle -= dt; if (d < 5) a.faceTo(p.x, p.z, dt, 4); if (a.idle < 0) { const t = Math.random() * 6.28, r = 4 + Math.random() * 7; a.go = [Math.cos(t) * r, 3 + Math.sin(t) * r]; a.goT = 0; if (Math.random() < 0.4) { a.go = null; a.idle = 3; a.anim.play(['dance1', 'cheer', 'wave', 'spin'][Math.floor(Math.random() * 4)], 1.5); } } } a.spot.x = a.p.x; a.spot.z = a.p.z; a.spot.y = a.p.y; a.update(dt); } }

  // ---------- the lighthouse gets brighter with every star ----------
  lamp() { if (!this.beams) { const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { k: { value: 0 } }, vertexShader: 'varying float vX; varying vec3 vN, vV; void main(){ vX = position.x; vN = normalMatrix * normal; vec4 p = modelViewMatrix * vec4( position, 1.0 ); vV = -p.xyz; gl_Position = projectionMatrix * p; }', fragmentShader: 'uniform float k; varying float vX; varying vec3 vN, vV; void main(){ float f = abs( dot( normalize( vN ), normalize( vV ) ) ); gl_FragColor = vec4( 1.0, 0.92, 0.6, k * f * ( 1.0 - vX / 46.0 ) ); }' }), g = new THREE.CylinderGeometry(0.5, 5.5, 46, 20, 1, true).rotateZ(Math.PI / 2).translate(23, 0, 0); const o = this.beams = new THREE.Group(); [0, Math.PI].forEach(a => { const q = new THREE.Mesh(g, m); q.rotation.y = a; q.renderOrder = 7; o.add(q); }); const [x, z] = PLACES.lighthouse; o.position.set(x, this.W.T.height(x, z) + 11.3, z); this.scene.add(o); this.beamM = m; } this.beamM.uniforms.k.value = 0.06 + S.stars.length / 50 * 0.5; this.lights(); }

  // fifty small stars wind up the tower: a lit one for every Star Light brought home
  lights(n = S.stars.length) {
    if (!this.bulbs) { const g = new THREE.ExtrudeGeometry(starShape(0.3, 0.15), { depth: 0.08, bevelEnabled: false }), o = this.bulbs = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial(), 50), [x, z] = PLACES.lighthouse, y0 = this.W.T.height(x, z), d = new THREE.Object3D(); for (let i = 0; i < 50; i++) { const t = i / 49, y = 1.7 + t * 7.9, r = lerp(2.25, 1.45, (y - 0.4) / 9.5) + 0.02, a = 0.35 + 0.6 + t * 6.283 * 4; d.position.set(x + Math.sin(a) * r, y0 + y, z + Math.cos(a) * r); d.rotation.set(0, a, 0); d.scale.setScalar(1.05 - t * 0.25); d.updateMatrix(); o.setMatrixAt(i, d.matrix); } this.scene.add(o); }
    for (let i = 0; i < 50; i++) this.bulbs.setColorAt(i, i < n ? _on : _off); this.bulbs.instanceColor.needsUpdate = true;
  }

  // ---------- stars ----------
  async gotStar(id, title) {
    if (S.stars.includes(id)) return; const it = this.stars.list.find(s => s.id === id); if (it) this.stars.take(it); S.stars.push(id); save(true); const p = this.player; this.hold(true); if (p.held) p.drop();
    p.busy = { pose: 'cheer' }; p.body.v.set(0, 0, 0); const b = p.body.p; if (!p.body.ground && !p.body.swim) b.y = Math.max(b.y, this.body.floorAt(b.x, b.z, b.y)); this.loopsOff(); const yaw = Math.atan2(this.cam.position.x - b.x, this.cam.position.z - b.z); p.body.yaw = p.actor.yaw = yaw; const s = THING.star(); s.scale.setScalar(0.1); this.scene.add(s); sfx.star(); playSong('');
    this.rig.cut([b.x + Math.sin(yaw) * 4.6, b.y + 1.7, b.z + Math.cos(yaw) * 4.6], [b.x, b.y + 1.55, b.z], { speed: 5, fov: 42 }); this.fx.stars(b.x, b.y + 2.4, b.z, 22); const n = S.stars.length;
    const card = el(`<div class="starcard thru">${icon('star')}<h2>${title || (it && it.name) || 'Star Light!'}</h2><p>${n} of 50</p></div>`); root().appendChild(card); await this.tween(2.5, (u, dt) => { s.position.set(b.x, b.y + 2.55 + Math.sin(u * 14) * 0.07, b.z); s.rotation.y += dt * (3 + (1 - u) * 14); s.scale.setScalar(Math.min(1, u * 5) * (u > 0.88 ? (1 - u) / 0.12 : 1)); if (Math.random() < dt * 14) this.fx.sparkle(b.x + (Math.random() - 0.5) * 2, b.y + 2.4 + (Math.random() - 0.5), b.z, 2); });
    this.scene.remove(s); card.classList.add('out'); setTimeout(() => card.remove(), 300); p.busy = null; this.lamp(); track('star'); love(cur(), 3); reward(5); bus.emit('star'); const g = GEAR.find(q => q.n === n); if (g) await this.unlock(g); this.freeShot(); this.hold(false); this.hud.refresh(); this.song(); this.goalT = 0; save(true);
  }
  unlock(g) {
    this.player.abilities(S.stars.length); if (g.id === 'rainbow') { if (!S.owned.includes('rainbow')) S.owned.push('rainbow'); S.gear.trail = 'rainbow'; } save(true); if (g.id === 'festival') return this.festival(); sfx.fanfare(); confetti(90); this.player.actor.anim.play('dance1', 9);
    return new Promise(r => { const p = panel({ cls: 'prize', html: `<div class="ray"></div><div class="mid">${icon(g.icon, 'huge')}<p class="soft">The lighthouse is brighter!</p><h2>${g.name}</h2><p class="say">${g.text}</p></div>`, buttons: [{ label: 'Yay!', icon: 'check', cls: 'big' }], say: `You got the ${g.name.replace(/^The /, '')}! ${g.text}`, keep: true, onClose: () => { this.player.actor.anim.stop(); r(); } }); p.el.classList.add('clear'); });
  }
  async festival() { this.clock = 0.8; this.W.sky.setClock(0.8); playSong('dance2'); this.beamM.uniforms.k.value = 0.9; const [x, z] = PLACES.lighthouse, y = this.W.T.height(x, z); let t = 0; await this.look([x + 30, y + 9, z + 40], [x, y + 9, z], 14, dt => { t -= dt; if (t < 0) { t = 0.42; this.firework(x + (Math.random() - 0.5) * 50, y + 14 + Math.random() * 16, z - 5 + (Math.random() - 0.5) * 24); } }, 1.2); await A.open('festival'); this.boat(); }
  firework(x, y, z) { sfx.firework(); const c = ['#ff6f59', '#ffc53d', '#35c081', '#6cc5ff', '#b79bff', '#ff8fb0'][Math.floor(Math.random() * 6)]; this.fx.burst(x, y, z, 44, { shape: 'star', color: [c, '#ffffff'], size: 0.95, speed: 13, grav: 4, life: 1.7, drag: 1.5, ball: true, spin: 2 }); }

  // ---------- small helpers ----------
  tween(secs, f, done) { return new Promise(r => { this.tweens.push({ t: 0, secs, f, done: () => { done && done(); r(); } }); }); }
  look(from, at, secs, f, speed = 3) { this.hold(true); this.rig.cut(from, at, { speed }); return this.tween(secs, (u, dt) => f && f(dt)).then(() => { this.freeShot(); this.hold(false); }); }
  inWay(f, p) { let n = 0; for (let i = 0; i < 9; i++) { const t = i / 10, x = f[0] + (p.x - f[0]) * t, y = f[1] + (p.y + 0.6 - f[1]) * t, z = f[2] + (p.z - f[2]) * t; if (Math.hypot(p.x - x, p.z - z) < 0.75) break; if (this.W.T.height(x, z) > y || this.W.solids.near(x, z).some(o => !o.off && Math.hypot(o.x - p.x, o.z - p.z) > 0.7 && (o.tree ? y > o.y1 - 1.2 && y < o.y1 + 2.5 && Solids.side(o, x, z, WAY) < 1.2 : false) || (!o.off && o.y1 > y - 0.3 && o.y0 < y + 0.5 && Math.hypot(o.x - p.x, o.z - p.z) > 0.7 && Solids.side(o, x, z, WAY) < 0.35))) n++; } return n; }
  twoShot(a) { this.hold(true); const p = this.player, b = p.body; if (b.ground) b.v.set(0, 0, 0); const mx = (b.p.x + a.p.x) / 2, mz = (b.p.z + a.p.z) / 2, y = Math.max(b.p.y, a.p.y), an = Math.atan2(a.p.x - b.p.x, a.p.z - b.p.z), c = this.cam.position, side = Math.sin(Math.atan2(c.x - mx, c.z - mz) - an) > 0 ? 1 : -1; b.yaw = an; const far = Math.min(10, Math.max(5.4, 4.2 / this.cam.aspect)); let from = null, least = 99;
    // the first angle with nothing in front of the two of them; if every angle has something, the one with the least
    for (const t of this.angles || [1.25, 1.7, 0.85, 2.1, -1.25, -1.7, -0.85, -2.1]) { const q = an + side * t, f = [mx + Math.sin(q) * far, y + 1.4 + far * 0.13, mz + Math.cos(q) * far]; f[1] = Math.max(f[1], this.W.ground(f[0], f[2]) + 1); const n = this.inWay(f, b.p) + this.inWay(f, a.p); if (n < least) { least = n; from = f; } if (!n) break; }
    this.pair = [mx, mz, far + 0.6]; this.rig.cut(from, [mx, y + 0.75, mz], { speed: 5, fov: 40 }); } // no other pet wanders in front of the two of them
  freeShot() { this.pair = null; this.rig.free(); if (this.mode === 'cut' && !this.tweens.length) this.hold(false); }
  loopsOff() { loop('wind', 0); loop('sled', 0); if (this.player.gm) this.player.gm.visible = false; }
  dig(o, done) { const p = this.player; p.body.yaw = Math.atan2(o.position.x - p.p.x, o.position.z - p.p.z); p.busy = { pose: 'dig' }; let t = 0; this.tween(1.25, (u, dt) => { t -= dt; if (t < 0) { t = 0.2; sfx.dig(); this.fx.burst(o.position.x, o.position.y + 0.2, o.position.z, 5, { shape: 'crumb', color: ['#e9c07a', '#c79a5c'], size: 0.2, speed: 2.4, lift: 2.5, grav: 11, life: 0.7 }); } }, () => { p.busy = null; done(); }); }
  emote() { const an = this.player.actor.anim, k = ['wave', 'dance1', 'spin', 'dance2', 'roll', 'cheer']; if (this.player.busy || !this.body.ground) return; this.em = ((this.em ?? -1) + 1) % k.length; an.play(k[this.em], k[this.em] === 'roll' ? 0.6 : 1.4); this.player.actor.say(); }
  startRace(n, done) { this.runAct('climb', { friend: n, done }); }
  runAct(id, o) { return runAct(this, id, o); }

  press(k) {
    wake(); if (A.stage) { if (!panelOpen() && A.stage.press) A.stage.press(k); return; } if (talking()) { if (k === 'jump' || k === 'act') talkNext(); return; } if (this.mode === 'title') return; const p = this.player;
    if (k === 'jumpUp') { this.jumpHeld = false; this.input.jumpHeld = false; return; }
    if (this.mode === 'cut') return; if (this.act && this.act.press && this.act.press(k)) return;
    if (k === 'jump') { this.jumpHeld = true; if (this.leave) { const f = this.leave; this.leave = null; f(); } p.body.jump(); return; }
    if (k === 'act') { if (this.near && !p.busy) { if (this.leave) this.leave = null; sfx.tap(); p.auto = null; this.near.act(); } return; }
    if (k === 'dash') { p.dash(); return; } if (this.act) { if (k === 'menu') this.act.pause(); return; }
    if (k === 'goal') { A.open('goals'); return; } A.open(k);
  }
  menuKey(k, e) { if (talking()) { if (k === ' ' || k === 'Enter' || k === 'e') { if (document.activeElement && document.activeElement.closest('.talk')) return; e.preventDefault(); talkNext(); } return; } if (k === 'Escape' && panelOpen()) escape(); }
  tap(e) { // tap the ground to walk there, tap a friend to visit
    if (performance.now() - this.began < 400) return; // still the tap that pressed Play
    if (this.act || this.mode !== 'play') return; const w = A.canvas.clientWidth, h = A.canvas.clientHeight; _n.set(e.x / w * 2 - 1, -(e.y / h) * 2 + 1); _r.setFromCamera(_n, this.cam); const o = _r.ray.origin, d = _r.ray.direction; let hit = null; for (let t = 1; t < 70; t += 0.35) { const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t; const f = this.friends.list.concat(this.palList.map(a => ({ a }))).find(f => Math.hypot(f.a.p.x - x, f.a.p.z - z) < 0.8 && y > f.a.p.y && y < f.a.p.y + 1.9); if (f) { hit = { x: f.a.p.x, z: f.a.p.z, r: 1.7, done: () => { const s = f.spot || f.a.spot; if (s && this.W.nearest(this.player.p) === s) s.act(); } }; break; } if (y < Math.max(0, this.W.T.height(x, z))) { hit = { x, z, r: 0.4 }; break; } }
    if (!hit) return; this.player.auto = { ...hit, t: 0 }; this.fx.add(hit.x, Math.max(0.05, this.W.T.height(hit.x, hit.z)) + 0.15, hit.z, 0, 0, 0, { shape: 'ring', color: '#fff', size: 0.9, life: 0.5, grow: 0.8 }); if (this.leave) { const f = this.leave; this.leave = null; f(); }
  }
  // ---------- what the pointer says ----------
  goal() { const p = this.player.p; if (this.track) { const t = this.track(p); if (t) return t; this.track = null; } const q = this.friends.target(p); if (q) return q; if (!S.seen.pip) return { x: 3.4, z: -0.6, y: 3.3, text: 'Say hello to Captain Pip' }; const s = this.stars.next(p, this.zone); if (s && Math.hypot(s.x - p.x, s.z - p.z) < 95) return { x: s.x, y: s.y, z: s.z, text: `${s.name}: ${s.hint}`, star: true }; const f = this.friends.list.filter(f => this.friends.q(f.id).s === 0 && (f.need || 0) <= S.stars.length).sort((a, b) => Math.hypot(a.at[0] - p.x, a.at[1] - p.z) - Math.hypot(b.at[0] - p.x, b.at[1] - p.z))[0]; if (f) return { x: f.at[0], y: f.a.p.y, z: f.at[1], text: `${f.pet.name.replace('Captain ', '')} needs help` }; if (s) return { x: s.x, y: s.y, z: s.z, text: `${s.name}: ${s.hint}`, star: true }; const a = ACTS.find(a => !S.stars.includes(`a-${a.id}-2`)); if (a) return { x: a.at[0], y: this.W.T.height(...a.at), z: a.at[1], text: S.stars.includes(`a-${a.id}-1`) ? `Win gold in ${a.name}` : `Try ${a.name}` }; return this.boatGoal ? this.boatGoal() : null; }
  pointer(dt) {
    this.goalT -= dt; const p = this.player.p, h = this.hud; if (this.goalT < 0) { this.goalT = 0.2; this.g = this.act ? null : this.goal(); if (this.g && !this.g.soft) { const d = Math.hypot(this.g.x - p.x, this.g.z - p.z); if (d > 7) this.stars.point(this.g.x, Math.min(this.g.y, this.W.T.height(this.g.x, this.g.z) + 1), this.g.z); else this.stars.point(); } else this.stars.point(); this.mapNow(); }
    this.mapT = (this.mapT || 0) - dt; if (this.mapT < 0) { this.mapT = 0.1; h.heading = this.body.yaw; h.drawMap(p.x, p.z, this.rig.yaw, this.marks); } // the little map turns with the view, so it is drawn far more often than its marks are worked out
    const g = this.g; if (!g) { h.setGoal(); return; } const dx = g.x - p.x, dz = g.z - p.z, d = Math.hypot(dx, dz), y = this.rig.yaw, c = Math.cos(y), n = Math.sin(y); h.setGoal(g.text, Math.atan2(dx * c - dz * n, -(dx * n + dz * c)), d);
  }
  // what the camera is looking at, for melting trees that get in the way
  eye() { const c = this.cam, t = this.rig.shot ? _e.lerpVectors(c.position, this.rig.shot.at, 0.62) : _e.set(this.player.p.x, this.player.p.y + 0.8, this.player.p.z); c.updateMatrixWorld(); U.eye.value.copy(t).applyMatrix4(c.matrixWorldInverse.copy(c.matrixWorld).invert()); }
  mapNow() { const p = this.player.p, m = []; [...ACTS, ...FUN].forEach(a => m.push({ x: a.at[0], z: a.at[1], icon: a.icon })); this.friends.list.forEach(f => { if (this.friends.q(f.id).s !== 2) m.push({ x: f.at[0], z: f.at[1], icon: f.pet.species }); }); [['clubhouse', 'house'], ['shop', 'bag'], ['mailbox', 'letter'], ['easel', 'palette'], ['garden', 'sprout'], ['lighthouse', 'lighthouse']].forEach(([k, i]) => m.push({ x: PLACES[k][0], z: PLACES[k][1], icon: i })); if (this.g) m.push({ x: this.g.x, z: this.g.z, icon: 'star', edge: true, big: true }); this.marks = m; }

  update(dt) {
    const W = this.W; A.time += dt; U.time.value += dt; if (!panelOpen() || this.mode !== 'play') tickWaits(dt); for (const t of this.tweens.slice()) { t.t += dt; t.f && t.f(Math.min(1, t.t / t.secs), dt); if (t.t >= t.secs) { this.tweens.splice(this.tweens.indexOf(t), 1); t.done(); } }
    if (!this.player) { W.update(dt, this.focus || _z, this.cam); this.fx.update(dt); if (this.titleCam) this.titleCam(dt); return; }
    if (this.night) { this.rig.update(dt, this.body, this.input); U.eye.value.set(0, 0, 0); this.beams.rotation.y += dt * 0.25; this.loose.update(dt, p0(this)); this.toys.update(dt, false); W.update(dt, _z, this.cam); this.fx.update(dt); this.hear(dt); return; } // everyone is asleep, see opening.js
    const stop = panelOpen(), play = this.mode === 'play' && !stop, p = this.player, inp = this.input.read(dt); if (!play || this.act && this.act.locks) { inp.x = inp.y = 0; }
    this.rig.mode = p.busy ? 'still' : this.act && this.act.calm ? 'calm' : 'behind'; this.hud.pad(this.input.touch && this.input.enabled);
    inp.held = this.jumpHeld || this.input.jumpHeld; if (!stop || !this.act) { if (this.act) this.act.update(dt, inp, play); else p.update(dt, inp, this.rig.steer(dt, inp), play); this.friends.update(dt, p.p, play && !this.act); this.garden.update(dt); this.loose.update(dt, p.p); this.toys.update(dt, play); this.updatePals(dt, p.p); }
    const hit = this.stars.update(dt, p.p, play && !this.act); if (hit) this.gotStar(hit.id);
    if (play && !this.act) { let n = p.busy ? null : W.nearest(p.p); if (!n && !p.busy && !p.held) { const c = W.shakeNear(p.p, 0.75); if (c) n = { icon: 'tree', label: c.tree ? 'Shake' : 'Rustle', act: () => this.shake(c) }; } if (!p.busy && (!n || p.held || this.loose.facing(p))) n = this.loose.offer(p) || n; this.near = n; this.hud.setAct(n); } else { this.near = null; if (!this.act) this.hud.setAct(null); }
    this.hud.dashEl.hidden = !p.canDash; this.hud.dashEl.classList.toggle('wait', p.dashWait > 0);
    if (!(this.act && this.act.cam)) this.rig.update(dt, this.body, this.input); if (this.act && this.act.cam) this.act.cam(dt); p.actor.floor = p.body.swim ? null : p.body.floorAt(p.p.x, p.p.z, p.p.y); this.eye(); this.pointer(dt); W.update(dt, p.p, this.cam); this.fx.update(dt); this.air(dt); this.hear(dt); if (play) visit(this);
    // where am I
    const z = W.T.zoneAt(p.p.x, p.p.z) || 'green'; if (z !== this.zone && ZONES[z]) { this.zone = z; this.goalT = 0; if (!this.act) { this.hud.zone(ZONES[z].name); this.song(); } if (!S.seen['z-' + z]) { S.seen['z-' + z] = 1; save(); } }
    this.clock += dt / 660; if (this.beams) this.beams.rotation.y += dt * 0.4; this.ct = (this.ct || 0) - dt; if (this.ct < 0) { this.ct = 0.2; W.sky.setClock(this.clock); if (p.body.ground && !this.act && p.p.y > 0.5) S.at = [Math.round(p.p.x * 10) / 10, Math.round(p.p.z * 10) / 10]; }
    if (!S.seen.summit && Math.hypot(p.p.x, p.p.z + 76) < 5 && p.p.y > 32) { S.seen.summit = 1; track('summit'); toast('Top of the world!', 'mountain'); }
  }
  shake(c) { const p = this.player; p.body.yaw = Math.atan2(c.x - p.p.x, c.z - p.p.z); p.actor.anim.play('push', 0.5); sfx.step('grass'); sfx.brush(); const y = c.y1 + (c.bush ? 0 : 1.2); this.fx.leaves(c.x, y, c.z, c.bush ? 7 : 16, c.tree === 'treePink' ? ['#ffb0c8', '#ff8fb0'] : c.tree === 'pineSnow' ? ['#ffffff', '#dcebff'] : undefined); this.rig.shake = 0.06; const s = this.stars.list.find(s => s.tree && !s.got && s.col === c); if (s) { s.hidden = false; s.o.visible = true; const a = Math.atan2(p.p.x - c.x, p.p.z - c.z); s.x = c.x + Math.sin(a) * 1.9; s.z = c.z + Math.cos(a) * 1.9; const g = this.W.T.height(s.x, s.z) + 1, y0 = s.y; s.o.position.x = s.x; s.o.position.z = s.z; sfx.sparkle(); this.tween(Math.sqrt(2 * Math.max(0.1, y0 - g) / GRAV), u => { s.y = lerp(y0, g, u * u); }); return; } if (this.friends.shaken(c)) { sfx.chime(); return; } c.n = (c.n || 0) + 1; if (c.n === 1 && Math.random() < 0.6) { const n = 1 + Math.floor(Math.random() * 3); this.fx.hearts(c.x, y - 0.5, c.z, n + 3); reward(n); sfx.heart(); } }
  // what the place sounds like: how near the shore and the fountain are is looked up now and then
  hear(dt) { const p = this.player.p, T = this.W.T; this.ht = (this.ht || 0) - dt; if (this.ht < 0) { this.ht = 0.7; let sea = 0; for (let i = 0; i < 8; i++) for (const r of [5, 12, 22]) if (T.height(p.x + Math.cos(i * 0.785) * r, p.z + Math.sin(i * 0.785) * r) < 0) sea = Math.max(sea, 1 - r / 30); const [fx, fz] = PLACES.fountain; this.at = { zone: this.zone, night: U.night.value, snow: U.snow.value, sea: sea * (this.zone === 'beach' ? 1 : 0.35), water: clamp(1 - Math.hypot(p.x - fx, p.z - fz) / 15), high: clamp(p.y / 34) }; } ambience(dt, this.at); }
  // nobody about: for the picture of the island asleep
  sleep(v) { this.night = v; this.player.actor.g.visible = !v; [...this.palList, ...this.friends.list.map(f => f.a)].forEach(a => { a.g.visible = !v; }); if (this.stars.beam) this.stars.beam.visible = false; }
  // drifting petals and snow round the player
  air(dt) { const p = this.player.p, r = Math.random; if (r() > dt * (this.zone === 'peak' ? 26 : U.snow.value && this.zone !== 'beach' && this.zone !== 'canyon' ? 18 : 7)) return; const x = p.x + (r() - 0.5) * 26, z = p.z + (r() - 0.5) * 26; if (this.zone === 'peak') this.fx.add(x, p.y + 7 + r() * 3, z, 0.6, -1.4, 0.2, { shape: r() < 0.3 ? 'snow' : 'puff', color: '#fff', size: r() < 0.3 ? 0.2 : 0.11, life: 5, grav: 25, fall: 1.6 + r(), spin: 1 }); else if (U.snow.value && (this.zone === 'green' || this.zone === 'woods')) this.fx.add(x, p.y + 6 + r() * 3, z, 0.35, -1.1, 0.15, { shape: r() < 0.35 ? 'snow' : 'puff', color: '#fff', size: r() < 0.35 ? 0.2 : 0.11, life: 6, grav: 25, fall: 1.3 + r(), spin: 1 }); else if (this.zone === 'green' || this.zone === 'woods') this.fx.add(x, this.W.T.height(x, z) + 4 + r() * 2, z, 0.9, -0.8, 0.3, { shape: this.zone === 'green' ? 'petal' : 'leaf', color: this.zone === 'green' ? ['#ffc3d6', '#fff0f5'] : ['#ffc95e', '#b5e65f'], size: 0.15, life: 6, grav: 25, fall: 1.2 + r(), spin: 2 }); }
}
const p0 = g => g.player.p, _n = new THREE.Vector2(), _r = new THREE.Raycaster(), _p = new THREE.Vector3(), _z = new THREE.Vector3(0, 4, 0), _e = new THREE.Vector3(), _on = new THREE.Color('#ffc928'), _off = new THREE.Color('#aebccd');
export { GEAR, FRIENDS, HIDDEN };
