// The air. Sunlight is scattered on its way through 60 km of it: that is why the sky is blue, why the evening is red, and why far
// hills are pale. This works it out for a planet like ours, so the sky, the light on the ground and the haze always belong together.
// Plain numbers, no drawing: gfx/light.js reads the result from a small picture. Units are kilometres until the picture is made.
const GROUND = 6360, TOP = 6420, HR = 8, HM = 1.2; // the planet, the end of the air, and how fast air and haze thin out with height
const RAY = [0.005802, 0.013558, 0.0331], MIE = 0.003996, MIE_ALL = 0.00444, OZONE = [0.00065, 0.001881, 0.000085];
const { exp, sqrt, max, min, cos, sin, acos, abs, PI } = Math;

// how much light comes through from a height (0 to 60 km) along a way (mu: the cosine of its angle to straight up). Worked out once
const TH = 24, TM = 96, THRU = new Float32Array(TH * TM * 3), muAt = m => { const x = m / (TM - 1) * 2 - 1; return x * abs(x) * 1.0; }, mAt = mu => (sqrt(abs(mu)) * (mu < 0 ? -1 : 1) + 1) / 2 * (TM - 1);
const far = (r, mu) => { const b = r * mu, d = b * b - r * r + TOP * TOP; return -b + sqrt(max(0, d)); }, hits = (r, mu) => mu < 0 && r * r * (mu * mu - 1) + GROUND * GROUND > 0;
{ for (let i = 0; i < TH; i++) for (let j = 0; j < TM; j++) { const r = GROUND + 0.01 + (i / (TH - 1)) ** 2 * 59.9, mu = muAt(j), L = far(r, mu), n = 40; let R = 0, M = 0, O = 0; for (let k = 0; k < n; k++) { const t = (k + 0.5) / n * L, h = sqrt(r * r + t * t + 2 * r * mu * t) - GROUND; R += exp(-h / HR); M += exp(-h / HM); O += max(0, 1 - abs(h - 25) / 15); }
  const s = L / n, dark = hits(r, mu) ? 0 : 1; for (let c = 0; c < 3; c++) THRU[(i * TM + j) * 3 + c] = dark * exp(-(R * RAY[c] + M * MIE_ALL + O * OZONE[c]) * s); } }
function thru(h, mu, out) { const a = min(TH - 1.001, sqrt(max(0, h) / 59.9) * (TH - 1)), b = min(TM - 1.001, max(0, mAt(mu))), i = a | 0, j = b | 0, u = a - i, v = b - j, k = (i * TM + j) * 3, q = k + TM * 3; for (let c = 0; c < 3; c++) out[c] = (THRU[k + c] * (1 - v) + THRU[k + 3 + c] * v) * (1 - u) + (THRU[q + c] * (1 - v) + THRU[q + 3 + c] * v) * u; return out; }

// The picture: across, how far round from the sun (0 towards it, 1 away). Up, the height over the horizon, finer near it.
export const AW = 48, AH = 32;
const upAt = j => { const v = j / (AH - 1); return v * v * PI / 2; };
const _t = [0, 0, 0], STEPS = 16;
// sky light without the bright glow round the sun, which the shader adds itself from the fourth number (the haze that glows)
function ray(az, el, se, o, haze) {
  const r0 = GROUND + 0.05, ce = cos(el), dy = sin(el), sy = sin(se), sc = cos(se), nu = cos(az) * ce * sc + dy * sy, L = far(r0, dy), pr = 3 / (16 * PI) * (1 + nu * nu); let R = 0, M = 0, O = 0, r = 0, g = 0, b = 0, m = 0, was = 0;
  for (let k = 0; k < STEPS; k++) { const t1 = ((k + 1) / STEPS) ** 2 * L, t = (was + t1) / 2, s = t1 - was; was = t1; const d = sqrt(r0 * r0 + t * t + 2 * r0 * dy * t), h = d - GROUND, dr = exp(-h / HR), dm = exp(-h / HM) * haze, dz = max(0, 1 - abs(h - 25) / 15), mu = (r0 * sy + t * nu) / d; thru(h, mu, _t);
    const mid = c => exp(-((R + dr * s / 2) * RAY[c] + (M + dm * s / 2) * MIE_ALL + (O + dz * s / 2) * OZONE[c])), x = mid(0), y = mid(1), z = mid(2), all = 0.075 * smooth01((mu + 0.14) / 0.5); // light that was scattered more than once comes from everywhere
    r += x * s * (RAY[0] * dr * (_t[0] * pr + all * 0.75) + MIE * dm * (_t[0] * 0.045 + all)); g += y * s * (RAY[1] * dr * (_t[1] * pr + all * 0.9) + MIE * dm * (_t[1] * 0.045 + all)); b += z * s * (RAY[2] * dr * (_t[2] * pr + all) + MIE * dm * (_t[2] * 0.045 + all)); m += y * s * MIE * dm * _t[1]; R += dr * s; M += dm * s; O += dz * s; }
  o[0] = r; o[1] = g; o[2] = b; o[3] = m;
}
const smooth01 = x => { const t = min(1, max(0, x)); return t * t * (3 - 2 * t); };

// Fills the picture for a sun at a height (radians) and gives the light that goes with it.
// o: { data (Float32Array, AW x AH x 4), power, tint, haze, glow (a dim light of the sky's own), ground (what the ground throws back) }
// returns { sun: [r, g, b], sh: 9 x 3 numbers for the soft light by direction, the sun at azimuth 0 = +z }
export function sky(el, o) {
  const d = o.data, P = o.power, T = o.tint || [1, 1, 1], G = o.glow || [0, 0, 0], q = [0, 0, 0, 0];
  for (let j = 0; j < AH; j++) { const e = max(0.004, upAt(j)); for (let i = 0; i < AW; i++) { ray(i / (AW - 1) * PI, e, el, q, o.haze ?? 1); const k = (j * AW + i) * 4; for (let c = 0; c < 3; c++) d[k + c] = q[c] * P * T[c] + G[c] * (1.25 - 0.5 * e); d[k + 3] = q[3] * P; } }
  const sun = thru(0.05, sin(max(el, -0.03)), [0, 0, 0]).map((v, c) => v * P * T[c]); if (el < 0) sun.fill(0); return { sun, sh: soft(d, sun, el, o.ground || [0.1, 0.12, 0.06]) };
}
// the light from all over the sky and from the ground, boiled down to nine numbers for each colour
export function soft(d, sun, el, ground) {
  const sh = new Float32Array(27), add = (x, y, z, w, r, g, b) => { const Y = [0.282095, 0.488603 * y, 0.488603 * z, 0.488603 * x, 1.092548 * x * y, 1.092548 * y * z, 0.315392 * (3 * z * z - 1), 1.092548 * x * z, 0.546274 * (x * x - y * y)]; for (let n = 0; n < 9; n++) { const k = Y[n] * w; sh[n * 3] += r * k; sh[n * 3 + 1] += g * k; sh[n * 3 + 2] += b * k; } };
  const N = 16, M = 8, up = [0, 0, 0]; for (let j = 0; j < M; j++) { const y = (j + 0.5) / M, e = Math.asin(y), c = sqrt(1 - y * y), v = sqrt(e / (PI / 2)) * (AH - 1), a = min(AH - 2, v | 0), f = v - a; for (let i = 0; i < N; i++) { const az = (i + 0.5) / N * 2 * PI, u = min(az, 2 * PI - az) / PI * (AW - 1), b = min(AW - 2, u | 0), h = u - b, w = 2 * PI / (N * M), l = [0, 1, 2].map(q => { const A = (a * AW + b) * 4 + q, B = A + AW * 4; return (d[A] * (1 - h) + d[A + 4] * h) * (1 - f) + (d[B] * (1 - h) + d[B + 4] * h) * f; }), nu = cos(az) * c * cos(el) + y * sin(el), k = ((a * AW + b) * 4) + 3, gl = d[k] * hg(nu) * 0.8; for (let q = 0; q < 3; q++) { l[q] += gl * (sun[q] / (max(sun[0], sun[1], sun[2]) || 1)); up[q] += l[q] * y * w; } add(sin(az) * c, y, cos(az) * c, w, ...l); } }
  const back = [0, 1, 2].map(q => (up[q] * 0.85 + sun[q] * max(0, sin(el)) * 0.8) * ground[q] / PI); for (let j = 0; j < 4; j++) { const y = -(j + 0.5) / 4, c = sqrt(1 - y * y); for (let i = 0; i < 8; i++) { const az = (i + 0.5) / 8 * 2 * PI; add(sin(az) * c, y, cos(az) * c, 2 * PI / 32, ...back); } }
  // from light that arrives to light that lands: a rough surface gathers it from half the world
  const A = [PI, 2.094395, 2.094395, 2.094395, 0.785398, 0.785398, 0.785398, 0.785398, 0.785398], Y = [0.282095, 0.488603, 0.488603, 0.488603, 1.092548, 1.092548, 0.315392, 1.092548, 0.546274]; for (let n = 0; n < 9; n++) for (let q = 0; q < 3; q++) sh[n * 3 + q] *= A[n] * Y[n]; return { sh, up, back };
}
export const hg = (nu, g = 0.76) => (1 - g * g) / (4 * PI * Math.pow(1 + g * g - 2 * g * nu, 1.5));
// how bright a direction (the normal of a surface) is lit by it. The same sum as softLight() in gfx/light.js
export const lit = (sh, x, y, z) => [0, 1, 2].map(q => sh[q] + sh[3 + q] * y + sh[6 + q] * z + sh[9 + q] * x + sh[12 + q] * x * y + sh[15 + q] * y * z + sh[18 + q] * (3 * z * z - 1) + sh[21 + q] * x * z + sh[24 + q] * (x * x - y * y));
