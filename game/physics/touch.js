// Where things touch. Each function finds the points at which body A meets something else and reports them with
// hit( nx, ny, nz, px, py, pz, deep, feature ): n points out of the other thing into A, p is the point of touch, deep how far A has gone in
// (less than nothing: how far it still has to go). A body is a ball (0), a capsule (1: two balls and what lies between) or a box (2).
const abs = Math.abs, sqrt = Math.sqrt;

// a small ball against a standing cylinder or a turned box with a floor and a roof (world/collide.js). Gives the distance, and the way out in N
export const N = { x: 0, y: 1, z: 0 };
export function toSolid(o, x, y, z) {
  const hy = (o.y1 - o.y0) / 2, dy = y - (o.y1 + o.y0) / 2, qy = abs(dy) - hy, sy = dy < 0 ? -1 : 1, dx = x - o.x, dz = z - o.z;
  if (o.t === 0) {
    const l = sqrt(dx * dx + dz * dz), ux = l > 1e-6 ? dx / l : 1, uz = l > 1e-6 ? dz / l : 0, qr = l - o.r;
    if (qr > 0 && qy > 0) { const d = sqrt(qr * qr + qy * qy); N.x = ux * qr / d; N.y = sy * qy / d; N.z = uz * qr / d; return d; }
    if (qy > qr) { N.x = 0; N.y = sy; N.z = 0; return qy; } N.x = ux; N.y = 0; N.z = uz; return qr;
  }
  const lx = dx * o.c - dz * o.s, lz = dx * o.s + dz * o.c, qx = abs(lx) - o.hx, qz = abs(lz) - o.hz, sx = lx < 0 ? -1 : 1, sz = lz < 0 ? -1 : 1, ax = Math.max(qx, 0), ay = Math.max(qy, 0), az = Math.max(qz, 0); let nx = 0, nz = 0, d;
  if (ax + ay + az > 0) { d = sqrt(ax * ax + ay * ay + az * az); nx = sx * ax / d; N.y = sy * ay / d; nz = sz * az / d; } else if (qy >= qx && qy >= qz) { d = qy; N.y = sy; } else { N.y = 0; if (qx > qz) { d = qx; nx = sx; } else { d = qz; nz = sz; } }
  N.x = nx * o.c + nz * o.s; N.z = -nx * o.s + nz * o.c; return d;
}
// the same against a box that lies any way it likes (body B): where the ball is, in the box's own directions
function toBox(B, x, y, z) {
  const R = B.R, dx = x - B.p.x, dy = y - B.p.y, dz = z - B.p.z, a = R[0] * dx + R[3] * dy + R[6] * dz, b = R[1] * dx + R[4] * dy + R[7] * dz, c = R[2] * dx + R[5] * dy + R[8] * dz, qa = abs(a) - B.hx, qb = abs(b) - B.hy, qc = abs(c) - B.hz, sa = a < 0 ? -1 : 1, sb = b < 0 ? -1 : 1, sc = c < 0 ? -1 : 1; let na = 0, nb = 0, nc = 0, d;
  const ea = Math.max(qa, 0), eb = Math.max(qb, 0), ec = Math.max(qc, 0); if (ea + eb + ec > 0) { d = sqrt(ea * ea + eb * eb + ec * ec); na = sa * ea / d; nb = sb * eb / d; nc = sc * ec / d; } else if (qa > qb && qa > qc) { d = qa; na = sa; } else if (qb > qc) { d = qb; nb = sb; } else { d = qc; nc = sc; }
  N.x = R[0] * na + R[1] * nb + R[2] * nc; N.y = R[3] * na + R[4] * nb + R[5] * nc; N.z = R[6] * na + R[7] * nb + R[8] * nc; return d;
}
// the balls that stand for a body: one for a ball, both ends and the middle for a capsule
const P = new Float64Array(24);
export function balls(A) { if (A.kind === 0) { P[0] = A.p.x; P[1] = A.p.y; P[2] = A.p.z; return 1; } const R = A.R, x = R[1] * A.half, y = R[4] * A.half, z = R[7] * A.half; P[0] = A.p.x + x; P[1] = A.p.y + y; P[2] = A.p.z + z; P[3] = A.p.x - x; P[4] = A.p.y - y; P[5] = A.p.z - z; return 2; }
export function corners(A, out = P) { const R = A.R; for (let i = 0; i < 8; i++) { const a = i & 1 ? A.hx : -A.hx, b = i & 2 ? A.hy : -A.hy, c = i & 4 ? A.hz : -A.hz; out[i * 3] = A.p.x + R[0] * a + R[1] * b + R[2] * c; out[i * 3 + 1] = A.p.y + R[3] * a + R[4] * b + R[5] * c; out[i * 3 + 2] = A.p.z + R[6] * a + R[7] * b + R[8] * c; } return out; }


// ---------- the ground ----------
export function onGround(A, G, near, hit) {
  if (A.kind === 2) { const Q = corners(A, Q8); for (let i = 0; i < 8; i++) { const x = Q[i * 3], y = Q[i * 3 + 1], z = Q[i * 3 + 2], h = G.height(x, z, A.p.y); if (y - h > near) continue; G.normal(x, z, V, A.p.y); hit(V.x, V.y, V.z, x, y, z, (h - y) * V.y, i); } return; }
  const n = balls(A), r = A.r; for (let i = 0; i < n; i++) { const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], h = G.height(x, z, y); if (y - h > r * 1.7 + near) continue; G.normal(x, z, V, y); const d = r - (y - h) * V.y; if (d > -near) hit(V.x, V.y, V.z, x - V.x * r, y - V.y * r, z - V.z * r, d, i); }
}
class Vec { constructor() { this.x = 0; this.y = 1; this.z = 0; } set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; } normalize() { const l = sqrt(this.x * this.x + this.y * this.y + this.z * this.z) || 1; this.x /= l; this.y /= l; this.z /= l; return this; } }
const V = new Vec(), Q8 = new Float64Array(24);

// ---------- things that stand still ----------
export function onSolid(A, o, near, hit) {
  if (A.p.y - A.R0 > o.y1 + near || A.p.y + A.R0 < o.y0 - near) return; const dx = A.p.x - o.x, dz = A.p.z - o.z, far = A.R0 + o.R + near; if (dx * dx + dz * dz > far * far) return;
  if (A.kind !== 2) {
    const n = balls(A), r = A.r; let best = 0; for (let i = 0; i < n; i++) { const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], d = toSolid(o, x, y, z) - r; if (d < near) { best = 1; hit(N.x, N.y, N.z, x - N.x * r, y - N.y * r, z - N.z * r, -d, i); } }
    if (n === 2) { // and the place along the capsule that is nearest to the thing's middle
      const ax = P[3] - P[0], ay = P[4] - P[1], az = P[5] - P[2], ty = Math.max(o.y0, Math.min(o.y1, A.p.y)); const t = ((o.x - P[0]) * ax + (ty - P[1]) * ay + (o.z - P[2]) * az) / (ax * ax + ay * ay + az * az || 1); if (t > 0.08 && t < 0.92) { const x = P[0] + ax * t, y = P[1] + ay * t, z = P[2] + az * t, d = toSolid(o, x, y, z) - r; if (d < near && (d < -0.02 || !best)) hit(N.x, N.y, N.z, x - N.x * r, y - N.y * r, z - N.z * r, -d, 2); }
    } return;
  }
  if (o.t === 1) { boxBox(A, asBody(o), near, hit); return; }
  // a box and a round post: the box's corners in the post, the rim of the post's top in the box, and the post's side against the box
  corners(A); let any = false; for (let i = 0; i < 8; i++) { const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], d = toSolid(o, x, y, z); if (d < near) { any = true; hit(N.x, N.y, N.z, x, y, z, -d, i); } }
  if (A.p.y > o.y1 - 0.02) { for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3, x = o.x + Math.cos(a) * o.r, z = o.z + Math.sin(a) * o.r, d = toBox(A, x, o.y1, z); if (d < near && N.y < -0.5) hit(-N.x, -N.y, -N.z, x, o.y1, z, -d, 8 + i); } } else if (!any) { const y = Math.max(o.y0, Math.min(o.y1, A.p.y)), d = toBox(A, o.x, y, o.z) - o.r; if (d < near && abs(N.y) < 0.7) hit(-N.x, -N.y, -N.z, o.x + N.x * o.r, y, o.z + N.z * o.r, -d, 15); }
}
const S = { p: { x: 0, y: 0, z: 0 }, R: new Float64Array(9), hx: 0, hy: 0, hz: 0 };
function asBody(o) { S.p.x = o.x; S.p.y = (o.y0 + o.y1) / 2; S.p.z = o.z; S.hx = o.hx; S.hz = o.hz; S.hy = (o.y1 - o.y0) / 2; const R = S.R; R[0] = o.c; R[1] = 0; R[2] = o.s; R[3] = 0; R[4] = 1; R[5] = 0; R[6] = -o.s; R[7] = 0; R[8] = o.c; return S; }

// ---------- two bodies ----------
export function between(A, B, near, hit) {
  if (A.kind === 2 && B.kind === 2) { boxBox(A, B, near, hit); return; }
  if (A.kind === 2) { between(B, A, near, (nx, ny, nz, x, y, z, d, f) => hit(-nx, -ny, -nz, x, y, z, d, f)); return; }
  const r = A.r;
  if (B.kind === 2) {
    const n = balls(A); for (let i = 0; i < n; i++) { const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], d = toBox(B, x, y, z) - r; if (d < near) hit(N.x, N.y, N.z, x - N.x * r, y - N.y * r, z - N.z * r, -d, i); }
    if (n === 2) { const ax = P[3] - P[0], ay = P[4] - P[1], az = P[5] - P[2], L = ax * ax + ay * ay + az * az || 1; let t = 0.5; for (let k = 0; k < 4; k++) { const x = P[0] + ax * t, y = P[1] + ay * t, z = P[2] + az * t, d = toBox(B, x, y, z), cx = x - N.x * d, cy = y - N.y * d, cz = z - N.z * d; t = Math.max(0, Math.min(1, ((cx - P[0]) * ax + (cy - P[1]) * ay + (cz - P[2]) * az) / L)); } if (t > 0.06 && t < 0.94) { const x = P[0] + ax * t, y = P[1] + ay * t, z = P[2] + az * t, d = toBox(B, x, y, z) - r; if (d < near) hit(N.x, N.y, N.z, x - N.x * r, y - N.y * r, z - N.z * r, -d, 2); } }
    return;
  }
  // round against round: the nearest points of the two middle lines
  const ha = A.kind ? A.half : 0, hb = B.kind ? B.half : 0, ax = A.R[1], ay = A.R[4], az = A.R[7], bx = B.R[1], by = B.R[4], bz = B.R[7], wx = A.p.x - B.p.x, wy = A.p.y - B.p.y, wz = A.p.z - B.p.z, dab = ax * bx + ay * by + az * bz, da = ax * wx + ay * wy + az * wz, db = bx * wx + by * wy + bz * wz, D = 1 - dab * dab, cl = (v, h) => Math.max(-h, Math.min(h, v));
  const one = (s, t, f) => { const x = A.p.x + ax * s, y = A.p.y + ay * s, z = A.p.z + az * s; let nx = x - B.p.x - bx * t, ny = y - B.p.y - by * t, nz = z - B.p.z - bz * t; const l = sqrt(nx * nx + ny * ny + nz * nz), d = l - r - B.r; if (d > near) return; if (l < 1e-6) { nx = 0; ny = 1; nz = 0; } else { nx /= l; ny /= l; nz /= l; } hit(nx, ny, nz, x - nx * r, y - ny * r, z - nz * r, -d, f); };
  if (ha && hb && D < 0.03) { const k = dab < 0 ? -1 : 1, m = -da, lo = Math.max(-ha, m - hb), hi = Math.min(ha, m + hb); if (hi - lo > 0.05) { one(lo, cl((lo - m) * k, hb), 0); one(hi, cl((hi - m) * k, hb), 1); return; } }
  let s = ha && D > 1e-6 ? cl((dab * db - da) / D, ha) : 0, t = hb ? cl(db + dab * s, hb) : 0; if (ha) s = cl(dab * t - da, ha); if (hb) t = cl(db + dab * s, hb); one(s, t, 2);
}

// ---------- box against box ----------
// Looks along the 15 directions in which two boxes can be kept apart for the one where they overlap least. A face against something gives
// up to four points, cut out of the other box's face; two edges that cross give one.
const cut = new Float64Array(64), cut2 = new Float64Array(64), rel = new Float64Array(9), arel = new Float64Array(9);
export function boxBox(A, B, near, hit) {
  const a = A.R, b = B.R, ea = [A.hx, A.hy, A.hz], eb = [B.hx, B.hy, B.hz], dx = A.p.x - B.p.x, dy = A.p.y - B.p.y, dz = A.p.z - B.p.z, ta = [a[0] * dx + a[3] * dy + a[6] * dz, a[1] * dx + a[4] * dy + a[7] * dz, a[2] * dx + a[5] * dy + a[8] * dz], tb = [b[0] * dx + b[3] * dy + b[6] * dz, b[1] * dx + b[4] * dy + b[7] * dz, b[2] * dx + b[5] * dy + b[8] * dz];
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { const v = a[i] * b[j] + a[i + 3] * b[j + 3] + a[i + 6] * b[j + 6]; rel[i * 3 + j] = v; arel[i * 3 + j] = abs(v) + 1e-7; }
  let best = -1e9, kind = 0, ix = 0, nx = 0, ny = 1, nz = 0; // sep: how far apart along each direction
  for (let i = 0; i < 3; i++) { const s = abs(ta[i]) - ea[i] - eb[0] * arel[i * 3] - eb[1] * arel[i * 3 + 1] - eb[2] * arel[i * 3 + 2]; if (s > near) return; if (s > best + 0.002) { best = s; kind = 1; ix = i; const g = ta[i] < 0 ? -1 : 1; nx = a[i] * g; ny = a[i + 3] * g; nz = a[i + 6] * g; } }
  for (let j = 0; j < 3; j++) { const s = abs(tb[j]) - eb[j] - ea[0] * arel[j] - ea[1] * arel[3 + j] - ea[2] * arel[6 + j]; if (s > near) return; if (s > best + 0.002) { best = s; kind = 2; ix = j; const g = tb[j] < 0 ? -1 : 1; nx = b[j] * g; ny = b[j + 3] * g; nz = b[j + 6] * g; } }
  let ei = 0, ej = 0; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { let cx = a[i + 3] * b[j + 6] - a[i + 6] * b[j + 3], cy = a[i + 6] * b[j] - a[i] * b[j + 6], cz = a[i] * b[j + 3] - a[i + 3] * b[j]; const l = sqrt(cx * cx + cy * cy + cz * cz); if (l < 0.02) continue; cx /= l; cy /= l; cz /= l; let t = cx * dx + cy * dy + cz * dz, ra = 0, rb = 0; for (let k = 0; k < 3; k++) { ra += ea[k] * abs(cx * a[k] + cy * a[k + 3] + cz * a[k + 6]); rb += eb[k] * abs(cx * b[k] + cy * b[k + 3] + cz * b[k + 6]); } const s = abs(t) - ra - rb; if (s > near) return; if (s > best + 0.012) { best = s; kind = 3; ei = i; ej = j; const g = t < 0 ? -1 : 1; nx = cx * g; ny = cy * g; nz = cz * g; } }
  if (kind === 3) { // the two edges that meet
    const pa = [A.p.x, A.p.y, A.p.z], pb = [B.p.x, B.p.y, B.p.z]; for (let k = 0; k < 3; k++) { if (k !== ei) { const g = (nx * a[k] + ny * a[k + 3] + nz * a[k + 6]) > 0 ? -ea[k] : ea[k]; pa[0] += a[k] * g; pa[1] += a[k + 3] * g; pa[2] += a[k + 6] * g; } if (k !== ej) { const g = (nx * b[k] + ny * b[k + 3] + nz * b[k + 6]) > 0 ? eb[k] : -eb[k]; pb[0] += b[k] * g; pb[1] += b[k + 3] * g; pb[2] += b[k + 6] * g; } }
    const ux = a[ei], uy = a[ei + 3], uz = a[ei + 6], vx = b[ej], vy = b[ej + 3], vz = b[ej + 6], wx = pa[0] - pb[0], wy = pa[1] - pb[1], wz = pa[2] - pb[2], uv = ux * vx + uy * vy + uz * vz, uw = ux * wx + uy * wy + uz * wz, vw = vx * wx + vy * wy + vz * wz, D = 1 - uv * uv, s = D > 1e-6 ? (uv * vw - uw) / D : 0; hit(nx, ny, nz, pa[0] + ux * s, pa[1] + uy * s, pa[2] + uz * s, -best, 24 + ei * 3 + ej); return;
  }
  // F: the box whose face it is, O: the other one. m: out of that face
  const F = kind === 1 ? A : B, O = kind === 1 ? B : A, f = F.R, o = O.R, ef = kind === 1 ? ea : eb, eo = kind === 1 ? eb : ea, g = kind === 1 ? -1 : 1, mx = nx * g, my = ny * g, mz = nz * g; let k0 = 0, most = -1, sg = 1; for (let k = 0; k < 3; k++) { const d = o[k] * mx + o[k + 3] * my + o[k + 6] * mz; if (abs(d) > most) { most = abs(d); k0 = k; sg = d > 0 ? -1 : 1; } }
  const k1 = (k0 + 1) % 3, k2 = (k0 + 2) % 3, u = (ix + 1) % 3, v = (ix + 2) % 3; let n = 4, P1 = cut, P2 = cut2; for (let c = 0; c < 4; c++) { const p1 = c === 0 || c === 3 ? -eo[k1] : eo[k1], p2 = c < 2 ? -eo[k2] : eo[k2]; for (let q = 0; q < 3; q++) P1[c * 3 + q] = (q === 0 ? O.p.x : q === 1 ? O.p.y : O.p.z) + o[k0 + q * 3] * eo[k0] * sg + o[k1 + q * 3] * p1 + o[k2 + q * 3] * p2; }
  for (const [ax, sgn] of [[u, 1], [u, -1], [v, 1], [v, -1]]) { const wx = f[ax] * sgn, wy = f[ax + 3] * sgn, wz = f[ax + 6] * sgn, lim = wx * F.p.x + wy * F.p.y + wz * F.p.z + ef[ax]; let m = 0; for (let c = 0; c < n; c++) { const i = c * 3, j = ((c + 1) % n) * 3, d1 = wx * P1[i] + wy * P1[i + 1] + wz * P1[i + 2] - lim, d2 = wx * P1[j] + wy * P1[j + 1] + wz * P1[j + 2] - lim; if (d1 <= 0) { P2[m * 3] = P1[i]; P2[m * 3 + 1] = P1[i + 1]; P2[m * 3 + 2] = P1[i + 2]; m++; } if (d1 * d2 < 0) { const t = d1 / (d1 - d2); P2[m * 3] = P1[i] + (P1[j] - P1[i]) * t; P2[m * 3 + 1] = P1[i + 1] + (P1[j + 1] - P1[i + 1]) * t; P2[m * 3 + 2] = P1[i + 2] + (P1[j + 2] - P1[i + 2]) * t; m++; } } n = m; const s = P1; P1 = P2; P2 = s; if (!n) return; }
  const top = mx * F.p.x + my * F.p.y + mz * F.p.z + ef[ix]; for (let c = 0; c < n; c++) { const d = top - (mx * P1[c * 3] + my * P1[c * 3 + 1] + mz * P1[c * 3 + 2]); if (d > -near) hit(nx, ny, nz, P1[c * 3] + mx * d / 2, P1[c * 3 + 1] + my * d / 2, P1[c * 3 + 2] + mz * d / 2, d, (kind - 1) * 8 + c); }
}
export { toBox };
