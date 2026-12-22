// Simple solid shapes in a grid: upright cylinders and turned boxes, each with a floor and a roof you can stand on.
const CELL = 6;
export class Solids {
  constructor() { this.grid = new Map(); this.all = []; }
  key(i, j) { return i * 4096 + j; }
  cyl(x, z, r, y0, y1, data = {}) { return this.put({ t: 0, x, z, r, y0, y1, R: r, ...data }); }
  box(x, z, hx, hz, y0, y1, yaw = 0, data = {}) { return this.put({ t: 1, x, z, hx, hz, y0, y1, c: Math.cos(yaw), s: Math.sin(yaw), R: Math.hypot(hx, hz), ...data }); }
  put(o) { this.all.push(o); this.link(o); return o; }
  link(o) { o.cells = []; for (let i = Math.floor((o.x - o.R) / CELL); i <= Math.floor((o.x + o.R) / CELL); i++) for (let j = Math.floor((o.z - o.R) / CELL); j <= Math.floor((o.z + o.R) / CELL); j++) { const k = this.key(i, j); if (!this.grid.has(k)) this.grid.set(k, []); this.grid.get(k).push(o); o.cells.push(k); } }
  unlink(o) { o.cells.forEach(k => { const l = this.grid.get(k), i = l ? l.indexOf(o) : -1; if (i >= 0) l.splice(i, 1); }); o.cells = []; }
  remove(o) { this.unlink(o); const i = this.all.indexOf(o); if (i >= 0) this.all.splice(i, 1); }
  move(o, x, z, y0, y1) { this.unlink(o); o.x = x; o.z = z; if (y0 !== undefined) { o.y0 = y0; o.y1 = y1; } this.link(o); }
  // adds a model's local colliders at a world position
  model(list, x, y, z, yaw = 0, s = 1, data) { const c = Math.cos(yaw), n = Math.sin(yaw); return list.map(q => { const wx = x + (q[1] * c + q[2] * n) * s, wz = z + (-q[1] * n + q[2] * c) * s; return q[0] === 'cyl' ? this.cyl(wx, wz, q[3] * s, y + q[4] * s, y + q[5] * s, data) : this.box(wx, wz, q[3] * s, q[4] * s, y + q[5] * s, y + q[6] * s, yaw + (q[7] || 0), data); }); }
  near(x, z) { return this.grid.get(this.key(Math.floor(x / CELL), Math.floor(z / CELL))) || EMPTY; }
  // distance from a point to a shape's side in plan, and the way out
  static side(o, x, z, out) {
    if (o.t === 0) { const dx = x - o.x, dz = z - o.z, d = Math.hypot(dx, dz) || 1e-4; out.nx = dx / d; out.nz = dz / d; return d - o.r; }
    const dx = x - o.x, dz = z - o.z, lx = dx * o.c - dz * o.s, lz = dx * o.s + dz * o.c, qx = Math.abs(lx) - o.hx, qz = Math.abs(lz) - o.hz; let nx = 0, nz = 0, d;
    if (qx > 0 && qz > 0) { d = Math.hypot(qx, qz); nx = Math.sign(lx) * qx / d; nz = Math.sign(lz) * qz / d; } else if (qx > qz) { d = qx; nx = Math.sign(lx) || 1; } else { d = qz; nz = Math.sign(lz) || 1; }
    out.nx = nx * o.c + nz * o.s; out.nz = -nx * o.s + nz * o.c; return d;
  }
  // highest roof under the feet; feet may be up to `step` below it
  floor(x, z, feet, r, step, hit) {
    let best = -1e9; hit.o = null; const l = this.near(x, z);
    for (let i = 0; i < l.length; i++) { const o = l[i]; if (o.off || o.y1 > feet + step || o.y1 < best) continue; if (Solids.side(o, x, z, T) < r * 0.55) { best = o.y1; hit.o = o; } }
    return best;
  }
  push(p, r, h, step) { // slides a standing body out of every wall it touches
    let any = null; const l = this.near(p.x, p.z);
    for (let i = 0; i < l.length; i++) { const o = l[i]; if (o.off || o.ghost || p.y + step >= o.y1 || p.y + h <= o.y0) continue; const d = Solids.side(o, p.x, p.z, T) - r; if (d < 0) { p.x -= T.nx * d; p.z -= T.nz * d; any = o; NRM.x = T.nx; NRM.z = T.nz; } }
    return any;
  }
  ceiling(x, z, y, h, r) { const l = this.near(x, z); let best = 1e9; for (let i = 0; i < l.length; i++) { const o = l[i]; if (!o.off && !o.ghost && o.y0 > y + h * 0.6 && Solids.side(o, x, z, T) < r * 0.5) best = Math.min(best, o.y0); } return best; }
}
const EMPTY = [], T = { nx: 0, nz: 0 };
export const NRM = { x: 0, z: 0 };
