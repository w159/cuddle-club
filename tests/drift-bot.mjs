// Plays the games of the Drift the way a child would: with a direction and a jump. Used in node (tests/drift.mjs) and in real browsers (tests/play.mjs).
// It pushes the stick in world directions, so it does not depend on the camera, and it knows nothing about how fast the pet runs.
import { SPOTS } from '../game/drift/layout.js';
const hyp = Math.hypot;
export function toward(p, x, z, stop = 0.25) { const dx = x - p.x, dz = z - p.z, d = hyp(dx, dz) || 1, k = d < stop ? 0 : Math.min(1, d / 0.9); return { x: dx / d * k, y: dz / d * k, d }; }
// one step of the tower: what to press now. next is where to go: {x, z, y, r}, on is what the pet stands on
export function climber(b, on, next, held) {
  const p = b.p, w = toward(p, next.x, next.z, 0.3), rise = next.y - p.y, r = on ? hyp(p.x - on.x, p.z - on.z) : 0, d = w.d - next.r; if (b.ground) { if (on && (rise > 1.7 || rise < -2.2)) { const c = toward(p, on.x, on.z, 0.4); return { x: c.x, y: c.y, jump: false, held: false }; } const edge = on ? r > on.r - 0.55 || d < 1.4 : d < 2.6; return { x: w.x, y: w.y, jump: edge && d > -0.2, held: true }; }
  return { x: w.x, y: w.y, jump: !b.gliding && b.jumps < b.maxJumps && b.v.y < 0.5 && p.y < next.y + 0.35 && d > -0.6, held: d > -0.6 ? held : false };
}
// takes the stick. kind: lamps, flock, mirrors, gears, post, oona. skill 0 to 1: how well it plays. Returns a function that gives the stick back
export function bot(g, kind, skill = 1) {
  const input = g.input, read = input.read, steer = g.rig.steer, W = g.W, b = g.body, free = () => { input.read = read; g.rig.steer = steer; g.jumpHeld = false; }; let t = 0, wait = 0; const none = { x: 0, y: 0 }; g.rig.steer = () => 0;
  // a child who gets nowhere for a while walks round in a curve, each time longer and the other way: past a post, or to the other side of a fluffle that stands behind one
  let from = null, still = 0, round = 0, side = 1, tries = 0; const past = (w, q) => {
    if (!from || hyp(b.p.x - from.x, b.p.z - from.z) > 1.2) { from = { x: b.p.x, z: b.p.z }; still = 0; } else if (++still > 50 && !round) { still = 0; round = 20 + 12 * (++tries % 5); side = -side; } if (!round) return w;
    round--; const d = toward(b.p, q.x, q.z, 0); return { x: -d.y * side + d.x * 0.15, y: d.x * side + d.y * 0.15 }; };
  input.read = () => {
    const a = g.act; t++; if (!a || !a.live) return { ...none }; a.way = 0; // stick directions are world directions here
    if (kind === 'lamps') { const n = a.aim; return n ? toward(b.p, n.x, n.z, 0.1) : { ...none }; }
    if (kind === 'flock') { const q = a.far && a.far(); if (!q) return { ...none }; const dx = q.x - q.px, dz = q.z - q.pz, l = hyp(dx, dz); { const [cx, cz] = SPOTS.pen, gx = q.px - cx, gz = q.pz - cz, out = (b.p.x - cx) * gx + (b.p.z - cz) * gz; if (hyp(b.p.x - cx, b.p.z - cz) < 6.6 && out < (gx * gx + gz * gz) * 1.35) return past(toward(b.p, cx + gx * 1.8, cz + gz * 1.8, 0.2), q); } /* out of the pen through its gate first, never into the fence */ const tx = q.x + dx / l * 2.6, tz = q.z + dz / l * 2.6, w = toward(b.p, tx, tz, 0.2); const nx = q.x - b.p.x, nz = q.z - b.p.z, nd = hyp(nx, nz), front = (nx * dx + nz * dz) / (nd * l); if (front > -0.2 && nd < 6) { const s = Math.sign(nx * dz - nz * dx) || 1; return past({ x: -nz / nd * s * 0.9 - nx / nd * (nd < 4 ? 0.5 : 0), y: nx / nd * s * 0.9 - nz / nd * (nd < 4 ? 0.5 : 0) }, q); } return past(w, q); }
    if (kind === 'mirrors') { if (++wait % 40 === 0) { const m = a.wrong && a.wrong(); if (m) { if (skill < Math.random()) a.turn(a.any()); else a.turn(m); } } return { ...none }; }
    if (kind === 'gears') { const i = b.on ? W.gears.findIndex(q => q.s === b.on) : -1, at = W.gears.map(q => ({ x: q.x, z: q.z, y: q.o.position.y, r: q.r })), next = at[a.step() + 1], bell = { ...a.top, y: a.top.y, r: 1.2 }; const c = climber(b, i >= 0 ? at[i] : null, next || bell, true); if (g.lifted) return { ...none }; if (c.jump && b.ground && ++wait < 4) c.jump = false; else if (c.jump) { wait = 0; b.jump(); } g.jumpHeld = c.held; return { x: c.x, y: c.y }; }
    if (kind === 'post') { const q = a.want && a.want(); if (!q) return { ...none }; if (a.good && a.good() && t % 3 === 0) g.press('act'); const f = Math.atan2(q.x - b.p.x, q.z - b.p.z); let e = f - b.yaw; e -= Math.PI * 2 * Math.round(e / Math.PI / 2); const d = hyp(q.x - b.p.x, q.z - b.p.z); if (Math.abs(e) > 1.2 && d < 14) e = 0; return { x: Math.max(-1, Math.min(1, -e * 1.6)) * skill, y: 0 }; }
    if (kind === 'oona') { const s = a.steer ? a.steer() : none; return { x: s.x * skill, y: s.y * skill }; } return { ...none };
  }; return free;
}
