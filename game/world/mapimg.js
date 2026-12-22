// The island drawn from above for the live map and the big map.
import { SIZE, MESAS } from './layout.js';
export function drawIsland(T, px = 528) {
  const c = document.createElement('canvas'); c.width = c.height = px; const g = c.getContext('2d'), id = g.createImageData(px, px), d = id.data, st = SIZE / px;
  for (let j = 0; j < px; j++) for (let i = 0; i < px; i++) {
    const x = i * st - SIZE / 2, z = j * st - SIZE / 2, h = T.height(x, z), k = (j * px + i) * 4; let r, q, b;
    if (h < 0) { const t = Math.min(1, -h / 4); r = 110 - 74 * t; q = 214 - 46 * t; b = 232 - 18 * t; if (h > -0.35) { r = 220; q = 246; b = 250; } }
    else { const sn = T.maskAt(x, z, 2), ca = T.maskAt(x, z, 3), sa = T.maskAt(x, z, 1), pa = T.maskAt(x, z, 0), wd = Math.max(0, 1 - Math.hypot(x + 64, z + 2) / 44); r = 142 - 48 * wd; q = 212 - 34 * wd; b = 98 - 8 * wd; const mix = (R, Q, B, a) => { r += (R - r) * a; q += (Q - q) * a; b += (B - b) * a; }; mix(240, 172, 108, ca); mix(250, 226, 170, sa); mix(250, 253, 255, sn); mix(236, 208, 158, pa * 0.95); const s = T.height(x + 1, z + 1) - T.height(x - 1, z - 1), l = Math.max(0.68, Math.min(1.14, 1 - s * 0.09)); const band = h > 5 ? 1 + ((Math.floor(h / 2.5) % 2) * 0.035) : 1; r *= l * band; q *= l * band; b *= l * band; }
    d[k] = r; d[k + 1] = q; d[k + 2] = b; d[k + 3] = 255;
  } g.putImageData(id, 0, 0); return c;
}
