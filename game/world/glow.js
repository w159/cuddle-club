// The island's light map: one small picture that says, for every spot on the ground, how much lamplight falls there, how
// shaded it is by what stands on it, and how high the ground is. Every material reads it, so a lamp warms the path, the
// bench and the pet under it alike, and a hundred lamps cost the same as one. Nothing here is a real light.
// To light a new place, add a line to LIGHTS. Second island or stage: make your own Glow and hand it to U.isle.
import { THREE, U, clamp, smooth, col } from '../gfx/core.js';
import { SIZE as ISLAND, PLACES } from './layout.js';
import { Solids } from './collide.js';

// x, z, reach in metres, strength, height of the flame over the ground (0: no halo), kind: 'lamp' is honey, 'magic' is teal
export const LIGHTS = [
  [0, -1.6, 5.2, 0.9, 0], [-3.4, -3.2, 3.8, 0.75, 0], [3.4, -3.2, 3.8, 0.75, 0], // the clubhouse door and windows
  [PLACES.lighthouse[0] + 1, PLACES.lighthouse[1] + 3.4, 6, 0.8, 0], [PLACES.bakery[0] - 0.2, PLACES.bakery[1] + 1.6, 4.6, 1, 0], [PLACES.shop[0] - 1.4, PLACES.shop[1] - 0.6, 5, 0.85, 0],
  [PLACES.fountain[0], PLACES.fountain[1], 5.4, 0.55, 0, 'magic'], [PLACES.treehouse[0], PLACES.treehouse[1], 7, 0.8, 0], [PLACES.stage[0], PLACES.stage[1], 7.5, 0.85, 0],
  [PLACES.mushrooms[0], PLACES.mushrooms[1], 8, 0.8, 0, 'magic'], [PLACES.easel[0], PLACES.easel[1], 2.6, 0.35, 0],
];
export class Glow {
  // bulbs: small lights in the air, [x, y, z, size]. n: dots along a side of the map, size: metres, own: leave out LIGHTS
  constructor(T, solids, lamps = [], bulbs = [], { n: N = 1024, size: SIZE = ISLAND, own = false } = {}) {
    const PX = N / SIZE;
    const d = this.data = new Uint8Array(N * N * 4), r = new Float32Array(N * N), g = new Float32Array(N * N), a = new Float32Array(N * N);
    const blob = (to, x, z, reach, k) => { const cx = (x / SIZE + 0.5) * N, cy = (z / SIZE + 0.5) * N, R = reach * PX, x0 = Math.max(0, Math.floor(cx - R)), x1 = Math.min(N - 1, Math.ceil(cx + R)), y0 = Math.max(0, Math.floor(cy - R)), y1 = Math.min(N - 1, Math.ceil(cy + R)); for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) { const q = 1 - ((i + 0.5 - cx) ** 2 + (j + 0.5 - cy) ** 2) / (R * R); if (q > 0) { const o = j * N + i; to[o] += k * q * q * (1 - to[o] * 0.45); } } };
    this.halos = []; [...(own ? [] : LIGHTS), ...lamps].forEach(([x, z, reach, k, h, kind]) => { blob(kind === 'magic' ? a : r, x, z, reach, k); if (h) this.halos.push([x, T.height(x, z) + h, z, kind, reach / 5.6]); }); bulbs.forEach(([x, y, z, s]) => this.halos.push([x, y, z, 'lamp', s]));
    // the soft dark foot under everything that stands on the ground
    const t = { nx: 0, nz: 0 }; solids.all.forEach(o => {
      if (o.tree) { blob(g, o.x, o.z, o.tree === 'palm' ? 2.1 : o.tree === 'woodTree' ? 3.6 * o.s : 2.5 * o.s, 0.62); blob(g, o.x, o.z, 0.9, 0.4); return; } if (o.y0 > T.height(o.x, o.z) + 0.9 || o.y1 < T.height(o.x, o.z)) return;
      const soft = clamp((o.y1 - T.height(o.x, o.z)) * 0.5, 0.35, 1.7), k = clamp(0.35 + o.R * 0.12, 0.35, 0.8), R = o.R + soft, i0 = Math.floor(((o.x - R) / SIZE + 0.5) * N), i1 = Math.ceil(((o.x + R) / SIZE + 0.5) * N), j0 = Math.floor(((o.z - R) / SIZE + 0.5) * N), j1 = Math.ceil(((o.z + R) / SIZE + 0.5) * N);
      for (let j = Math.max(0, j0); j <= Math.min(N - 1, j1); j++) for (let i = Math.max(0, i0); i <= Math.min(N - 1, i1); i++) { const s = Solids.side(o, ((i + 0.5) / N - 0.5) * SIZE, ((j + 0.5) / N - 0.5) * SIZE, t), v = k * smooth(soft, 0, Math.max(0, s)), q = j * N + i; if (v > 0) g[q] = Math.max(g[q], g[q] * 0.5 + v * 0.75); }
    });
    for (let j = 0; j < N; j += 2) for (let i = 0; i < N; i += 2) { const h = clamp((T.height(((i + 1) / N - 0.5) * SIZE, ((j + 1) / N - 0.5) * SIZE) + 8) / 64, 0, 1) * 255; for (const o of [j * N + i, j * N + i + 1, (j + 1) * N + i, (j + 1) * N + i + 1]) { const q = o * 4; d[q] = Math.min(1, r[o]) * 255; d[q + 1] = Math.min(1, g[o]) * 255; d[q + 2] = h; d[q + 3] = Math.min(1, a[o]) * 255; } }
    const tx = this.tex = new THREE.DataTexture(d, N, N, THREE.RGBAFormat); tx.magFilter = tx.minFilter = THREE.LinearFilter; tx.needsUpdate = true;
  }
  // round glows in the air where the flames are: one draw call, seen only after dark
  mesh() {
    const n = this.halos.length, p = new Float32Array(n * 3), c = new Float32Array(n * 3), z1 = new Float32Array(n), W = col('#ffc27a'), M = col('#7ff0de'); this.halos.forEach(([x, y, z, kind, size], i) => { p.set([x, y, z], i * 3); z1[i] = size; const q = kind === 'magic' ? M : W; c.set([q.r, q.g, q.b], i * 3); });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aC', new THREE.BufferAttribute(c, 3)); g.setAttribute('aS', new THREE.BufferAttribute(z1, 1)); const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uPx: this.px = { value: 800 }, uLamp: U.lamp, uTime: U.time }, vertexShader: 'attribute vec3 aC; attribute float aS; varying vec3 vC; varying float vK; uniform float uPx, uTime; void main(){ vC = aC; vec4 mv = modelViewMatrix * vec4( position, 1.0 ); mv.xyz *= 1.0 - 0.35 / max( length( mv.xyz ), 1.0 ); vK = smoothstep( 95.0, 40.0, - mv.z ) * smoothstep( 1.2, 4.0, - mv.z ) * ( 0.93 + 0.07 * sin( uTime * 3.1 + position.x * 7.0 ) ); gl_Position = projectionMatrix * mv; gl_PointSize = clamp( 2.9 * aS * uPx / - mv.z, 1.0, 300.0 ); }', fragmentShader: 'varying vec3 vC; varying float vK; uniform float uLamp; void main(){ float r = length( gl_PointCoord - 0.5 ) * 2.0; float a = max( 0.0, 1.0 - r ); gl_FragColor = vec4( vC * ( a * a * 0.42 + a * a * a * a * a * a * 0.5 ) * vK * uLamp, 1.0 );\n#include <colorspace_fragment>\n}' });
    const o = new THREE.Points(g, m); o.frustumCulled = false; o.renderOrder = 7; return o;
  }
}
// The painter's tile: cobbles, brush strokes for grass, and soft noise in one repeating picture. A picture is smoother in the
// distance and cheaper to read than working the same thing out for every dot on the screen.
// r: how high a stone stands over its gap, g: a number of its own for each stone, b: grass strokes, a: soft noise
let tile = null;
export function paintTile() {
  if (tile) return tile; const Q = 512, d = new Uint8Array(Q * Q * 4), h = (x, y, s) => { let q = Math.imul(x + s * 71, 374761393) + Math.imul(y + s * 13, 668265263); q = Math.imul(q ^ (q >>> 13), 1274126177); return ((q ^ (q >>> 16)) >>> 0) / 4294967296; };
  const C = 9, cell = Q / C, pt = Array.from({ length: C * C }, (_, k) => { const i = k % C, j = Math.floor(k / C); return [(i + 0.5 + (h(i, j, 1) - 0.5) * 0.62 + (j % 2) * 0.22) * cell, (j + 0.5 + (h(i, j, 2) - 0.5) * 0.62) * cell, h(i, j, 3)]; });
  const noise = (x, y, per, s) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v), m = q => ((q % per) + per) % per, A = h(m(i), m(j), s), B = h(m(i + 1), m(j), s), c = h(m(i), m(j + 1), s), D = h(m(i + 1), m(j + 1), s); return A + (B - A) * a + (c - A) * b + (A - B - c + D) * a * b; };
  const g = new Float32Array(Q * Q).fill(0.5); let sd = 7; const R = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
  for (let k = 0; k < 2600; k++) { let x = R() * Q, y = R() * Q; const L = 9 + R() * 15, lean = (R() - 0.5) * 0.8, c = (R() < 0.55 ? 1 : -1) * (0.10 + R() * 0.16), w = 1 + R() * 1.4; for (let i = 0; i < L; i++) { const t = i / L, r = w * (1 - t); for (let q = -Math.ceil(r); q <= Math.ceil(r); q++) { const X = ((Math.floor(x + q) % Q) + Q) % Q, Y = ((Math.floor(y) % Q) + Q) % Q, f = Math.max(0, 1 - Math.abs(q) / (r + 0.6)); g[Y * Q + X] += c * f * 0.5; } y -= 1; x += lean * t; } }
  const H = Q / 2, soft = new Float32Array(H * H); // the noise is soft, so half the dots will do
  for (let y = 0; y < H; y++) for (let x = 0; x < H; x++) { const u = x / H, v = y / H; soft[y * H + x] = noise(u * 5, v * 5, 5, 4) * 0.5 + noise(u * 11, v * 11, 11, 5) * 0.27 + noise(u * 23, v * 23, 23, 6) * 0.15 + noise(u * 47, v * 47, 47, 8) * 0.08; }
  for (let y = 0; y < Q; y++) for (let x = 0; x < Q; x++) {
    let a = 1e9, b = 1e9, id = 0; const ci = Math.floor(x / cell), cj = Math.floor(y / cell); for (let j = -1; j <= 1; j++) for (let i = -2; i <= 1; i++) { const I = ((ci + i) % C + C) % C, J = ((cj + j) % C + C) % C, p = pt[J * C + I], dx = p[0] + (ci + i - I) * cell - x, dy = p[1] + (cj + j - J) * cell - y, e = dx * dx + dy * dy; if (e < a) { b = a; a = e; id = p[2]; } else if (e < b) b = e; }
    const o = (y * Q + x) * 4, i0 = x >> 1, j0 = (y >> 1) * H, i1 = (x + 1 >> 1) % H, j1 = ((y + 1 >> 1) % H) * H, n = (soft[j0 + i0] + soft[j0 + i1] + soft[j1 + i0] + soft[j1 + i1]) / 4; const e = clamp((Math.sqrt(b) - Math.sqrt(a) - 3 + (n - 0.5) * 7) / 17); d[o] = Math.sqrt(e) * 255; d[o + 1] = id * 255; d[o + 2] = clamp(g[y * Q + x]) * 255; d[o + 3] = clamp((n - 0.5) * 1.5 + 0.5) * 255;
  }
  const t = tile = new THREE.DataTexture(d, Q, Q, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
