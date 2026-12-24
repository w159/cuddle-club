// Height field, ground painting and height queries.
import { THREE, U, onIsle, lerp, smooth, clamp, KIND } from '../gfx/core.js';
import { SIZE, GRID, ZONES, PATHS, TRAIL, SLED, RIVER, MESAS, ISLETS, PLACES, POND } from './layout.js';

const N = GRID + 1, HALF = SIZE / 2, CELL = SIZE / GRID;

// value noise in JS, matching nothing in particular: only the island shape uses it
const hash = (x, y) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export function noise(x, y) { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return lerp(lerp(hash(i, j), hash(i + 1, j), u), lerp(hash(i, j + 1), hash(i + 1, j + 1), u), v); }
const fbm = (x, y) => noise(x, y) * 0.6 + noise(x * 2.03 + 9, y * 2.03 + 4) * 0.28 + noise(x * 4.1 + 3, y * 4.1 + 8) * 0.12;

// smooth curve through control points, sampled finely: [x, z, h, distance along]
export function sampleCurve(path, step = 1) {
  const has = path.p[0].length > 2, c = new THREE.CatmullRomCurve3(path.p.map(q => new THREE.Vector3(q[0], has ? q[2] : 0, q[1])), false, 'centripetal');
  const n = Math.max(4, Math.round(c.getLength() / step)); return c.getSpacedPoints(n).map((v, i) => [v.x, v.z, v.y, i / n]);
}
function nearest(pts, x, z) { // distance, height and progress at the closest point of a sampled curve
  let best = 1e9, h = 0, t = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], k = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)), ex = a[0] + dx * k - x, ez = a[1] + dz * k - z, d = ex * ex + ez * ez;
    if (d < best) { best = d; h = a[2] + (b[2] - a[2]) * k; t = a[3] + (b[3] - a[3]) * k; }
  }
  return [Math.sqrt(best), h, t];
}
const bbox = (pts, m) => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; pts.forEach(p => { a = Math.min(a, p[0]); b = Math.min(b, p[1]); c = Math.max(c, p[0]); d = Math.max(d, p[1]); }); return (x, z) => x > a - m && x < c + m && z > b - m && z < d + m; };

export class Terrain {
  constructor() {
    this.h = new Float32Array(N * N);
    this.mask = new Uint8Array(N * N * 4); // path, sand, snow, canyon
    this.wood = new Float32Array(N * N);
    this.curves = { trail: sampleCurve(TRAIL), sled: sampleCurve(SLED), river: sampleCurve(RIVER, 2), paths: PATHS.map(p => sampleCurve(p, 1.5)) };
    this.build();
  }
  build() {
    const { trail, sled, river, paths } = this.curves, inTrail = bbox(trail, 12), inSled = bbox(sled, 14), inRiver = bbox(river, 24), inPath = paths.map(p => bbox(p, 5));
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const x = i * CELL - HALF, z = j * CELL - HALF, k = j * N + i;
      const n = fbm(x * 0.022 + 5, z * 0.022 + 5), n2 = fbm(x * 0.07 + 40, z * 0.07 + 13);
      const ang = Math.atan2(z, x), r = Math.hypot(x * 0.98, z * 1.0) + (n - 0.5) * 26 + Math.sin(ang * 3 + 1) * 4;
      const south = smooth(28, 66, z) * smooth(70, 30, Math.abs(x)); // the beach side slopes gently
      let h = lerp(-7, 3.3, Math.pow(smooth(lerp(114, 118, south), lerp(98, 66, south), r), lerp(0.8, 1.1, south)));
      const land = smooth(0.4, 2.6, h);
      // rolling ground, calm near the clubhouse
      const calm = smooth(20, 44, Math.hypot(x, z - 4));
      h += land * calm * (n2 - 0.45) * 3.4 * (1 - south * 0.85);
      const wood = smooth(44, 26, Math.hypot(x - ZONES.woods.x, z - ZONES.woods.z));
      h += wood * land * (Math.max(0, fbm(x * 0.05, z * 0.05) - 0.35) * 9);
      this.wood[k] = wood;
      // the peak
      const pr = Math.hypot(x, z + 76), cone = clamp(1 - pr / 47), ridge = 1 + 0.16 * Math.sin(ang * 0 + Math.atan2(z + 76, x) * 7 + pr * 0.12) * cone;
      const peak = Math.pow(cone, 1.16) * 38 * ridge + smooth(0, 0.2, cone) * n2 * 3; h = Math.max(h, h * 0.3 + peak * 0.98 * land + land * 1.6 * smooth(0, 0.15, cone));
      // the lighthouse knoll
      const kn = Math.hypot(x - PLACES.lighthouse[0], z - PLACES.lighthouse[1]); h = lerp(h, 8.6, smooth(15, 6.2, kn) * (1 - smooth(0.2, 0.5, cone)));
      // canyon: stacked flat-topped mesas
      const cd = Math.hypot(x - ZONES.canyon.x, z - ZONES.canyon.z), canyon = smooth(44, 34, cd) * smooth(36, 42, x);
      if (canyon > 0) { h = lerp(h, 3.1 + n2 * 0.7, canyon * land); for (const m of MESAS) if (m[2]) { const wob = (noise(x * 0.35, z * 0.35) - 0.5) * 1.6, d = Math.hypot(x - m[0], z - m[1]) + wob; h = Math.max(h, lerp(h, m[3], smooth(m[2] + 1.5, m[2], d) * land)); } }
      for (const s of ISLETS) { const d = Math.hypot(x - s[0], z - s[1]) + (n2 - 0.5) * 3; h = Math.max(h, lerp(-6, s[3], smooth(s[2] + 6, s[2] - 3, d))); }
      // carved shapes
      let mPath = 0, mSand = 0, mSnow = 0;
      if (inRiver(x, z)) { const [d, , t] = nearest(river, x, z), w = RIVER.w * lerp(0.8, 1.5, t); const bed = lerp(-1.9, h, smooth(w * 0.55, w + 6.5, d)); h = Math.min(h, bed); mSand = Math.max(mSand, smooth(w + 2.2, w - 1, d) * 0.8); }
      { const [bx, bz] = PLACES.bridge, far = Math.abs(x - bx), k = smooth(3.6, 2.1, Math.abs(z - bz)) * smooth(6.4, 7.4, far) * smooth(13, 10, far); h = Math.max(h, lerp(h, 2.9, k)); mSand *= 1 - k; } // the banks come up to meet both ends of the bridge
      { const d = Math.hypot(x - POND[0], z - POND[1]) + (n2 - 0.5) * 2; h = lerp(-1.3, h, smooth(POND[2] * 0.5, POND[2] + 5, d)); mSand = Math.max(mSand, smooth(POND[2] + 2.4, POND[2], d) * 0.75); }
      if (inTrail(x, z)) { const [d, hh] = nearest(trail, x, z), f = smooth(TRAIL.w + 3.5, TRAIL.w - 0.6, d); h = lerp(h, hh, f); mPath = Math.max(mPath, smooth(TRAIL.w - 0.3, TRAIL.w - 1.3, d)); }
      if (inSled(x, z)) { const [d, hh, t] = nearest(sled, x, z), edge = 0.05 * Math.min(d, SLED.w) * Math.min(d, SLED.w), f = smooth(SLED.w + 4.5, SLED.w - 0.2, d) * smooth(1, 0.93, t); h = lerp(h, hh + edge, f); mSnow = Math.max(mSnow, smooth(SLED.w + 1.2, SLED.w - 0.4, d) * smooth(1.0, 0.9, t)); }
      paths.forEach((p, q) => { if (!inPath[q](x, z)) return; const [d] = nearest(p, x, z); mPath = Math.max(mPath, smooth(PATHS[q].w + 0.5, PATHS[q].w - 0.7, d)); });
      const plaza = Math.hypot(x, z - 3); mPath = Math.max(mPath, smooth(6.6, 5.2, plaza), smooth(4.6, 3.4, Math.hypot(x - PLACES.fountain[0], z - PLACES.fountain[1])));
      if (pr < 6.5) { h = lerp(h, 33.5, smooth(6.5, 4.4, pr)); }
      if (plaza < 21) h = lerp(h, 3.3, smooth(21, 13, plaza) * (h > 1 ? 1 : 0));
      this.h[k] = h;
      const snowLine = smooth(11.5, 15.5, h + (n2 - 0.5) * 5) * smooth(52, 44, pr); mSnow = Math.max(mSnow, snowLine);
      const beachy = Math.max(smooth(2.5, 1.5, h + (n - 0.5) * 1.4), south * smooth(48, 58, z + (n - 0.5) * 18) * smooth(5, 3.4, h));
      mSand = Math.max(mSand, beachy);
      this.mask.set([mPath * 255 * (1 - mSnow * 0.5), mSand * 255 * (1 - mSnow), mSnow * 255, canyon * 255 * smooth(-2, 1, h)], k * 4);
    }
    // normals from the grid
    this.n = new Float32Array(N * N * 3);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const g = (a, b) => this.h[clamp(b, 0, N - 1) * N + clamp(a, 0, N - 1)], dx = g(i - 1, j) - g(i + 1, j), dz = g(i, j - 1) - g(i, j + 1), l = Math.hypot(dx, 2 * CELL, dz), k = (j * N + i) * 3;
      this.n[k] = dx / l; this.n[k + 1] = 2 * CELL / l; this.n[k + 2] = dz / l;
    }
  }
  // Bilinear lookups; far outside the map is deep sea.
  sample(arr, x, z, stride = 1, off = 0) {
    const fx = clamp((x + HALF) / CELL, 0, GRID - 0.001), fz = clamp((z + HALF) / CELL, 0, GRID - 0.001), i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, k = (j * N + i) * stride + off, K = k + N * stride;
    return lerp(lerp(arr[k], arr[k + stride], u), lerp(arr[K], arr[K + stride], u), v);
  }
  height(x, z) { return Math.abs(x) > HALF || Math.abs(z) > HALF ? -7 : this.sample(this.h, x, z); }
  normal(x, z, out = new THREE.Vector3()) { return out.set(this.sample(this.n, x, z, 3, 0), this.sample(this.n, x, z, 3, 1), this.sample(this.n, x, z, 3, 2)).normalize(); }
  slope(x, z) { return this.sample(this.n, x, z, 3, 1); }
  maskAt(x, z, ch) { return this.sample(this.mask, x, z, 4, ch) / 255; }
  zoneAt(x, z) {
    if (Math.hypot(x, z + 76) < 47 && z < -34 || this.height(x, z) > 12 && z < -20) return 'peak';
    if (x > 40 && Math.hypot(x - 72, z - 2) < 46) return 'canyon';
    if (x < -34 && Math.hypot(x + 64, z + 2) < 44 && z < 44) return 'woods';
    if (z > 48) return 'beach';
    return 'green';
  }

  mesh() {
    const group = new THREE.Group(), CH = 6, step = GRID / CH, maskTex = new THREE.DataTexture(this.mask, N, N, THREE.RGBAFormat);
    maskTex.magFilter = THREE.LinearFilter; maskTex.minFilter = THREE.LinearFilter; maskTex.needsUpdate = true;
    const m = groundMaterial(maskTex); this.maskTex = maskTex;
    for (let cj = 0; cj < CH; cj++) for (let ci = 0; ci < CH; ci++) {
      const w = step + 1, pos = new Float32Array(w * w * 3), nor = new Float32Array(w * w * 3), cl = new Float32Array(w * w * 3), ix = [];
      let deep = true;
      for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) {
        const gi = ci * step + i, gj = cj * step + j, k = gj * N + gi, q = (j * w + i) * 3, x = gi * CELL - HALF, z = gj * CELL - HALF;
        pos[q] = x; pos[q + 1] = this.h[k]; pos[q + 2] = z; if (this.h[k] > -6.8) deep = false;
        nor[q] = this.n[k * 3]; nor[q + 1] = this.n[k * 3 + 1]; nor[q + 2] = this.n[k * 3 + 2];
        cl[q] = this.wood[k]; // how deep in the woods
        if (i < step && j < step) { const a = j * w + i; if ((gi + gj) & 1) ix.push(a, a + w, a + 1, a + 1, a + w, a + w + 1); else ix.push(a, a + w, a + w + 1, a, a + w + 1, a + 1); }
      }
      if (deep) continue;
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(cl, 3)); g.setIndex(ix); g.computeBoundingSphere();
      const o = new THREE.Mesh(g, m); o.receiveShadow = true; o.castShadow = true; o.matrixAutoUpdate = false; group.add(o);
    }
    this.material = m; return group;
  }
  heightTexture() { // sea depth for the water shader
    const d = new Uint8Array(N * N * 4); for (let i = 0; i < N * N; i++) { const v = clamp((-this.h[i] + 1) / 7) * 255; d.set([v, v, v, 255], i * 4); }
    const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
  }
}

// The colour of the meadow at a spot, the same for the ground and for the blades that grow on it (world/grass.js)
export const MEADOW = /* glsl */`
vec3 meadow( float n1, float n3, float wood ) { vec3 g = mix( vec3( 0.150, 0.235, 0.044 ), vec3( 0.235, 0.262, 0.062 ), smoothstep( 0.42, 0.66, n3 + ( n1 - 0.5 ) * 0.5 ) ); g = mix( g, vec3( 0.098, 0.178, 0.042 ), smoothstep( 0.52, 0.34, n3 + ( n1 - 0.5 ) * 0.4 ) * 0.8 ); return mix( g, vec3( 0.082, 0.140, 0.040 ), wood * 0.75 ); }`;
// The ground is made of real matter: turf, fallen leaves, soil, sand, rock and snow from gfx/matter.js. A mask says what lies where, and
// where two of them meet the higher one shows first, as pebbles stick out of sand. Two kinds at most are read for any one spot.
const L = n => `${KIND[n] - 1}.0`;
function groundMaterial(maskTex) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true }); m.defines = { CC_SEA: '', ROUGH: '0.92' };
  const u = { tMask: { value: maskTex }, uSize: { value: SIZE }, uNight: U.night, uHome: { value: new THREE.Vector4(0, 3, PLACES.fountain[0], PLACES.fountain[1]) } };
  m.onBeforeCompile = s => {
    onIsle(s); Object.assign(s.uniforms, u);
    s.vertexShader = 'varying vec3 vW; varying vec3 vWN;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vW = position; vWN = normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vW; varying vec3 vWN; uniform sampler2D tMask; uniform float uSize, uNight; uniform vec4 uHome;
      ${MEADOW}
      struct Lay { vec4 c; vec4 s; };`)
      .replace('void main() {', `
      // one kind of ground, read at two sizes so that it does not repeat to the eye. c: colour and hollows, s: slope, roughness
      Lay lay( float k, vec2 w, vec2 dx, vec2 dy, float dist ) { float f = k == ${L('grass')} ? 0.55 : k == ${L('rock')} || k == ${L('redrock')} ? 0.17 : 0.36; vec3 a = vec3( w * f, k ); vec2 r = mat2( 0.80, 0.60, -0.60, 0.80 ) * w * f * 0.31; float b = clamp( 0.32 + dist * 0.012, 0.0, 0.72 );
        vec3 c = mix( textureGrad( tMat, a, dx * f, dy * f ).rgb, textureGrad( tMat, vec3( r + 0.37, k ), dx * f * 0.31, dy * f * 0.31 ).rgb, b ); vec4 s = textureGrad( tMatN, a, dx * f, dy * f ); return Lay( vec4( c * c, s.w ), vec4( s.xy * 2.0 - 1.0, s.z, 0.0 ) ); }
      void over( inout vec4 A, inout vec4 B, inout float t, vec4 X, float e ) { if ( e > 0.985 ) { A = B = X; t = 0.0; } else if ( e > 0.015 ) { if ( t > 0.5 ) A = B; B = X; t = e; } }
      void main() {`)
      .replace('#include <color_fragment>', '')
      .replace('#include <matter_fragment>', `
      { vec2 w = vW.xz; vec4 mk = texture2D( tMask, ( w / uSize + 0.5 ) * ( ${GRID}.0 / ${GRID + 1}.0 ) + 0.5 / ${GRID + 1}.0 );
      float n1 = texture2D( tTile, w / 13.0 + 0.31 ).a, n2 = texture2D( tTile, w / 3.1 ).a, n3 = texture2D( tTile, w / 61.0 + 0.13 ).a, dist = length( vViewPosition ), nn = n1 * 0.6 + n2 * 0.4; vec2 dx = dFdx( w ), dy = dFdy( w ); vec3 N = normalize( vWN );
      #define EDGE( m, w ) smoothstep( 0.5 - w, 0.5 + w, ( m ) + ( nn - 0.5 ) * 0.5 )
      float wood = vColor.r, foot = texture2D( tIsle, vWorld.xz / uIsleS + 0.5 ).g, path = EDGE( mk.r, 0.10 ), win = uSnow * ( 1.0 - smoothstep( 30.0, 44.0, w.x ) ) * ( 1.0 - smoothstep( 40.0, 56.0, w.y ) ) * ( 1.0 - mk.g );
      // what lies here: the kind, and the colour it is tinted with
      vec4 A = vec4( meadow( n1, n3, wood ) / vec3( 0.160, 0.203, 0.050 ), ${L('grass')} ), B = A; float t = 0.0;
      over( A, B, t, vec4( 1.0, 0.95, 0.85, ${L('litter')} ), smoothstep( 0.42, 0.72, wood * 0.62 + foot * 0.55 + ( n1 - 0.5 ) * 0.7 ) * 0.92 );
      over( A, B, t, vec4( mix( vec3( 1.05, 0.62, 0.40 ), vec3( 0.88, 0.47, 0.28 ), smoothstep( 0.35, 0.65, n3 ) ), ${L('sand')} ), EDGE( mk.a, 0.12 ) );
      over( A, B, t, vec4( 1.0, 0.97, 0.92, ${L('sand')} ), EDGE( mk.g, 0.10 ) );
      over( A, B, t, vec4( mix( mix( vec3( 1.02, 0.98, 0.90 ), vec3( 1.05, 0.66, 0.42 ), smoothstep( 0.3, 0.7, mk.a ) ), vec3( 1.3, 1.25, 1.15 ), mk.g * 0.7 ), ${L('dirt')} ), path );
      float drift = max( EDGE( mk.b, 0.12 ), win * smoothstep( 0.40, 0.62, 0.80 + ( n3 - 0.5 ) * 1.0 + ( n2 - 0.5 ) * 0.4 - mk.r * 1.0 - foot * 0.25 ) ); over( A, B, t, vec4( 1.0, 1.0, 1.0, ${L('snow')} ), drift );
      if ( uFine < 0.5 ) { // no graphics chip: only the colours
        #define FLAT( k ) ( k < 0.5 ? vec3( 0.16, 0.203, 0.050 ) : k < 1.5 ? vec3( 0.18, 0.127, 0.037 ) : k < 2.5 ? vec3( 0.374, 0.276, 0.163 ) : k < 3.5 ? vec3( 0.75, 0.60, 0.37 ) : vec3( 0.87, 0.90, 0.94 ) )
        float cl = smoothstep( 0.22, 0.26, 1.0 - N.y - mk.b * 0.10 ); vec3 rk = mix( vec3( 0.25, 0.23, 0.20 ), vec3( 0.478, 0.185, 0.076 ), smoothstep( 0.3, 0.6, mk.a ) ); diffuseColor.rgb = mix( mix( FLAT( A.a ) * A.rgb, FLAT( B.a ) * B.rgb, t ), rk, cl ) * ( 0.85 + 0.3 * n2 ); rough = 0.95; } else {
      Lay a = lay( A.a, w, dx, dy, dist ); a.c.rgb *= A.rgb; vec3 g = a.c.rgb, sl = a.s.xyz; float hol = a.c.a;
      if ( t > 0.0 ) { Lay b = lay( B.a, w, dx, dy, dist ); b.c.rgb *= B.rgb; float k = smoothstep( 0.30, 0.70, t + ( b.c.a - a.c.a ) * 0.9 * 4.0 * t * ( 1.0 - t ) ); g = mix( g, b.c.rgb, k ); sl = mix( sl, b.s.xyz, k ); hol = mix( hol, b.c.a, k ); }
      // flagstones: close together round the clubhouse and the fountain, single ones along the paths
      vec4 stn = texture2D( tTile, w / 4.3 ); float close = max( smoothstep( 9.0, 6.6, length( w - uHome.xy ) ), smoothstep( 6.2, 4.6, length( w - uHome.zw ) ) ) * ( 1.0 - mk.b ), laid = max( step( 1.0 - close * 1.02, stn.g + 0.001 ) * step( 0.02, close ), step( 0.80, stn.g ) * step( 0.86, mk.r ) * ( 1.0 - EDGE( mk.a, 0.1 ) ) ) * step( 0.55, path );
      if ( laid > 0.5 ) { float top = smoothstep( 0.20, 0.46, stn.r ); Lay b = lay( ${L('stone')}, w + stn.g * 7.0, dx, dy, dist ); vec3 id = fract( stn.g * vec3( 7.3, 13.7, 29.1 ) ); vec3 c = b.c.rgb * 3.0 * mix( vec3( 0.42, 0.37, 0.31 ), vec3( 0.33, 0.32, 0.31 ), id.x ) * ( 0.78 + 0.40 * id.y ); c *= 0.62 + 0.38 * smoothstep( 0.30, 0.75, stn.r );
        float e = 1.0 / 512.0; vec2 lean = vec2( texture2D( tTile, w / 4.3 + vec2( e * 2.0, 0.0 ) ).r - texture2D( tTile, w / 4.3 - vec2( e * 2.0, 0.0 ) ).r, texture2D( tTile, w / 4.3 + vec2( 0.0, e * 2.0 ) ).r - texture2D( tTile, w / 4.3 - vec2( 0.0, e * 2.0 ) ).r ) * smoothstep( 34.0, 10.0, dist );
        g = mix( g * ( 0.55 + 0.45 * smoothstep( 0.0, 0.16, stn.r ) ), c, top ); sl = mix( sl, vec3( b.s.xy * 0.8 + ( id.yz - 0.5 ) * 0.10, b.s.z * 0.82 ), top ); sl.xy -= lean * 1.5; hol = mix( hol * ( 0.45 + 0.55 * smoothstep( 0.0, 0.2, stn.r ) ), b.c.a, top ); g = mix( g, vec3( 0.72, 0.76, 0.82 ), win * smoothstep( 0.40, 0.20, stn.r ) * 0.7 ); }
      // steep ground is bare rock, seen from the side it faces
      float ny = min( N.y, abs( normalize( cross( dFdx( vW ), dFdy( vW ) ) ).y ) + 0.10 ), cliff = smoothstep( 0.20, 0.27, 1.0 - ny - mk.b * 0.10 + ( nn - 0.5 ) * 0.20 ) * ( 1.0 - smoothstep( 0.35, 0.8, mk.g ) * step( vW.y, 1.6 ) ); vec3 sN = vec3( sl.x, 0.0, sl.y );
      if ( cliff > 0.0 ) { float red = smoothstep( 0.3, 0.6, mk.a ), k = red > 0.5 ? ${L('redrock')} : ${L('rock')}; vec2 wx = vec2( vW.z, vW.y ), wz = vec2( vW.x, vW.y ); float q = smoothstep( 0.35, 0.65, abs( N.x ) / ( abs( N.x ) + abs( N.z ) + 1e-3 ) ); Lay ax = lay( k, wx, dFdx( wx ), dFdy( wx ), dist ), az = lay( k, wz, dFdx( wz ), dFdy( wz ), dist );
        vec4 c = mix( az.c, ax.c, q ); vec4 r = mix( az.s, ax.s, q ); float band = texture2D( tTile, vec2( ( w.x + w.y ) * 0.006, vW.y * 0.055 ) ).a; c.rgb *= mix( vec3( 1.0 ), vec3( 0.72, 0.70, 0.68 ), smoothstep( 0.45, 0.62, band ) * 0.8 ) * ( 1.0 + ( n3 - 0.5 ) * 0.5 ); c.rgb = mix( c.rgb, c.rgb * vec3( 0.92, 1.0, 1.12 ) + 0.03, smoothstep( 0.3, 0.7, mk.b ) );
        c.rgb = mix( c.rgb, meadow( n1, n3, wood ) * 0.7, ( 1.0 - red ) * ( 1.0 - mk.b ) * smoothstep( 0.55, 0.75, nn + N.y * 0.25 - 0.1 ) * 0.7 ); // moss
        g = mix( g, c.rgb, cliff ); hol = mix( hol, c.a, cliff ); sl.z = mix( sl.z, r.z, cliff ); sN = mix( sN, mix( vec3( r.x, r.y, 0.0 ), vec3( 0.0, r.y, r.x ), q ) * 1.3, cliff ); }
      // the edge of the water: wet sand is dark and mirrors the sky
      float wet = 1.0 - smoothstep( 0.10, 0.62, vW.y - max( uSea, 0.0 ) + ( n1 - 0.5 ) * 0.5 - 0.05 * sin( uTime * 1.3 + w.x * 0.2 ) ); wet *= 1.0 - cliff; g *= 1.0 - 0.52 * wet; sl.z = mix( sl.z, 0.24, wet * 0.9 ); sN *= 1.0 - wet * 0.8;
      // snow glitters: single crystals throw the sun at you, others a step further on
      if ( drift > 0.4 && cliff < 0.5 && dist < 16.0 ) { vec2 q = w * 58.0, cell = floor( q ); float s1 = fract( sin( dot( cell, vec2( 127.1, 311.7 ) ) ) * 43758.5 ), s2 = fract( s1 * 91.7 + dot( cameraPosition, vec3( 0.21, 0.17, 0.23 ) ) ), s3 = fract( s1 * 517.3 ); vec2 o = fract( q ) - 0.3 - 0.4 * vec2( s3, fract( s1 * 1733.1 ) ); spark = step( 0.965, s1 ) * smoothstep( 0.14, 0.0, abs( s2 - 0.5 ) ) * smoothstep( 0.34, 0.05, length( o ) ) * ( 0.8 + 5.0 * s3 * s3 ) * smoothstep( 15.0, 4.0, dist ) * drift; }
      diffuseColor.rgb = g; rough = clamp( sl.z, 0.2, 1.0 ); occ *= mix( 1.0, hol, 0.9 );
      normal = normalize( ( viewMatrix * vec4( normalize( N + sN * 0.95 * smoothstep( 70.0, 12.0, dist ) ), 0.0 ) ).xyz ); } }`);
  };
  return m;
}
