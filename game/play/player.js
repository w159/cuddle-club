// The player: your own pet, driven by the controls, with everything a move should give back (dust, sound, squash, trails).
import { THREE, U, clamp, damp, mesh, wrap } from '../gfx/core.js';
import { Body } from './body.js';
import { wheel } from './feel.js';
import { Actor, gliderMesh } from './actor.js';
import { sfx, loop } from '../audio.js';
import { S, cur, track } from '../save.js';
import { A } from '../app.js';
import { matStill } from '../world/props.js';

const DUST = { grass: '#cfe8a8', sand: '#f7e2b4', snow: '#ffffff', rock: '#e8c9a8', wood: '#ead2b0' };
const TRAIL = { stars: { shape: 'star', color: ['#ffd84d', '#fff2b0', '#ffc53d'], size: 0.26, spin: 3 }, bubbles: { shape: 'bubble', color: ['#ffffff', '#d3f3ff'], size: 0.3, grav: -1.2 }, petals: { shape: 'petal', color: ['#ffb0c8', '#ff8fb0', '#fff0f5'], size: 0.24, spin: 3, grav: 0.8 }, flames: { shape: 'flame', color: ['#ff6f59', '#ffc53d', '#ff9a3d'], size: 0.36, up: true, grav: -1.6 }, rainbow: { shape: 'puff', color: ['#ff5c6f', '#ffc53d', '#35c081', '#38a9f5', '#8f6bf2'], size: 0.38, grow: 0.4 }, notes: { shape: 'note', color: ['#8f6bf2', '#38a9f5', '#ff5c8a'], size: 0.32, up: true, grav: -0.8 } };
export class Player {
  constructor(world, scene, fx, x, z) {
    this.world = world; this.fx = fx; this.body = new Body(world, x, z); this.actor = new Actor(cur(), scene); this.p = this.body.p; this.trailT = 0; this.glideT = 0; this.dashT = 0; this.dashWait = 0; this.held = null; this.busy = null; this.still = 0; this.puff = 0; this.kit = {}; this.foot = 0; this.wasSp = 0; this.lastYaw = 0; this.late = 0;
    const b = this.body; b.ev = {
      jump: n => { n > 1 ? sfx.jump2() : sfx.jump(); this.actor.anim.boing(0.32); fx.dust(b.p.x, b.p.y, b.p.z, DUST[b.surface], 4); if (n > 1) { fx.burst(b.p.x, b.p.y, b.p.z, 8, { shape: 'ring', color: '#fff', size: 0.3, speed: 1.5, flat: true, life: 0.4 }); this.actor.anim.play('roll', 0.42); } },
      land: d => { const v = Math.abs(d.v); if (v > 3) { sfx.land(); this.actor.anim.boing(-Math.min(0.55, v * 0.032)); fx.dust(b.p.x, b.p.y, b.p.z, DUST[b.surface], Math.min(10, 3 + v)); } if (d.on && d.on.bounce) { b.launch(d.on.bounce); b.jumps = 0; sfx.boing(d.on.pitch || 1); this.actor.anim.boing(0.6); if (d.on.hit) d.on.hit(); } if (this.onLand) this.onLand(d); },
      splash: k => { sfx.splash(k); fx.splash(b.p.x, b.p.z, k); track('splash'); }, glide: () => { sfx.glide(); if (this.gm) this.gm.visible = true; this.pop = 0; }, glideEnd: () => { if (this.gm) this.gm.visible = false; loop('wind', 0); },
      bump: o => { if (o.tree && b.speed > 5.5) this.bonk(o); },
    }; this.gear();
  }
  bonk() { sfx.land(); }
  gear() { if (this.gm) { this.actor.g.remove(this.gm); this.gm.geometry.dispose(); } this.gm = gliderMesh(S.gear.glider); this.gm.position.set(0, 1.75, 0); this.gm.visible = false; this.actor.g.add(this.gm); }
  swap() { const { yaw } = this.actor; this.actor.remove(); this.actor = new Actor(cur(), this.world.scene); this.actor.yaw = yaw; this.gear(); }
  abilities(stars) { const b = this.body; b.canGlide = stars >= 4; b.maxJumps = stars >= 28 ? 3 : stars >= 10 ? 2 : 1; this.canDash = stars >= 18; }
  dash() { if (!this.canDash || this.dashWait > 0 || this.busy) return false; const b = this.body, y = b.yaw; b.v.x = Math.sin(y) * 19; b.v.z = Math.cos(y) * 19; if (!b.ground) b.v.y = Math.max(b.v.y, 2.5); b.boost = 0.34; this.dashT = 0.34; this.dashWait = 1.1; sfx.whoosh ? sfx.whoosh() : sfx.jump2(); this.actor.anim.boing(0.4); return true; }
  // lift something over your head
  carry(o, y = 1.72) { this.drop(); this.held = o; o.position.set(0, y, 0); o.rotation.set(0, 0, 0); this.actor.g.add(o); this.body.carry = true; }
  drop() { const o = this.held; if (!o) return null; this.actor.g.remove(o); this.held = null; this.body.carry = false; return o; }
  update(dt, inp, camYaw, on = true) {
    const b = this.body, a = this.actor; let wx = 0, wz = 0; b.drive = null; if (on && !this.busy) { if (inp.wheel && (inp.x || inp.y)) b.drive = wheel(inp); const s = Math.sin(camYaw), c = Math.cos(camYaw); wx = inp.x * c + inp.y * s; wz = -inp.x * s + inp.y * c; if (this.auto) { if (inp.x || inp.y) this.auto = null; else { const dx = this.auto.x - b.p.x, dz = this.auto.z - b.p.z, d = Math.hypot(dx, dz); this.auto.t += dt; if (d < (this.auto.r || 0.4) || this.auto.t > 14 || (this.auto.t > 0.6 && b.speed < 0.4)) { const f = this.auto.done; this.auto = null; f && f(); } else { const k = Math.min(1, d / 1.2) || 1; wx = dx / d * Math.max(0.35, k); wz = dz / d * Math.max(0.35, k); } } } }
    if (this.dashT > 0) { this.dashT -= dt; if (this.dashT > 0 && Math.random() < 0.9) this.fx.add(b.p.x, b.p.y + 0.6 + Math.random() * 0.5, b.p.z, 0, 0, 0, { shape: 'spark', color: ['#ffd84d', '#ff9a3d', '#fff'], size: 0.5, life: 0.4 }); } this.dashWait -= dt;
    if (!this.busy) b.update(dt, wx, wz, on && inp.held); const sp = b.speed || 0; U.player.value.copy(b.p);
    // pose
    const an = a.anim; let pose = 'idle'; if (this.busy) pose = this.busy.pose || an.pose; else if (b.swim) pose = 'swim'; else if (b.gliding) pose = 'glide'; else if (!b.ground && b.air > 0.06) pose = b.v.y > 0.5 ? 'jump' : 'fall'; else if (this.held) pose = 'carry'; else if (sp > (an.pose === 'walk' ? 0.25 : 0.5)) pose = 'walk'; an.set(pose); a.speed = clamp(sp / 7.4, 0, 1.15); a.vy = b.ground || b.swim ? 0 : b.v.y;
    this.still = sp > 0.3 || this.busy ? 0 : this.still + dt; if (this.still > 9 && !this.held && b.ground && !an.shot && on) { this.still = 0; an.play(['think', 'wave', 'tickle', 'dance1', 'sneeze'][Math.floor(Math.random() * 5)], 1.8); }
    // told to face something, the pet swings round to it instead of being there at once
    const by = wrap(b.yaw - this.lastYaw); this.lastYaw = b.yaw; if (Math.abs(by) > 0.15 + 20 * dt && a.yaw !== b.yaw) this.late = wrap(this.late - by); this.late *= Math.exp(-13 * dt); an.pull = b.ground && !this.busy ? (sp - this.wasSp) / dt : 0; this.wasSp = sp;
    // turning on the spot takes small steps, and backing up walks the legs the other way
    const spot = b.drive && b.ground && !this.busy ? Math.abs(b.yawV) * 0.07 : 0; if (spot > 0.04 && pose === 'idle') an.set('walk'); if (spot > a.speed) a.speed = spot; an.back = !!b.drive && b.drive.go < 0 && sp > 0.3;
    if (!this.busy || !this.busy.own) { a.g.position.copy(b.p); a.g.position.y += b.lift; a.yaw = b.yaw + this.late; } a.update(dt, b.turn);
    // steps, trails, wind
    // a sound and a puff each time a foot comes down
    const foot = Math.floor(an.stride / Math.PI + 0.5); if (b.ground && sp > 1.2) { if (foot !== this.foot) { sfx.step(b.surface); if (sp > 5.5) this.fx.dust(b.p.x - Math.sin(b.yaw) * 0.3, b.p.y, b.p.z - Math.cos(b.yaw) * 0.3, DUST[b.surface], 1); if (b.surface === 'water') this.fx.splash(b.p.x, b.p.z, 0.1); } }
    this.foot = foot; const tr = TRAIL[S.gear.trail]; if (tr && (sp > 2 || b.gliding) && !this.busy) { this.trailT -= dt; if (this.trailT < 0) { this.trailT = 0.055; const q = 0.3; this.fx.add(b.p.x - Math.sin(b.yaw) * 0.45 + (Math.random() - 0.5) * q, b.p.y + 0.25 + Math.random() * 0.5, b.p.z - Math.cos(b.yaw) * 0.45 + (Math.random() - 0.5) * q, 0, 0.3, 0, { life: 0.95, drag: 1, ...tr }); } }
    if (b.gliding) { this.pop = Math.min(1, (this.pop || 0) + dt * 6); this.gm.scale.setScalar(this.pop < 1 ? this.pop * 1.15 : 1); this.gm.rotation.set(0.06, 0, -b.turn * 0.35); loop('wind', 0.05 + sp * 0.007, 0.8 + sp * 0.04); this.glideT += dt; if (this.glideT > 1) { this.glideT -= 1; track('glidesec'); } }
  }
}
export { TRAIL, DUST };
