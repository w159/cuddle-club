// Height field, ground painting and height queries.
import { THREE, U, onIsle, col, lerp, smooth, clamp } from '../gfx/core.js';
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
    const m = groundMaterial(maskTex), tint = new THREE.Color(), gA = col('#7fd64f'), gB = col('#3fae63'), gC = col('#a9dc5a');
    for (let cj = 0; cj < CH; cj++) for (let ci = 0; ci < CH; ci++) {
      const w = step + 1, pos = new Float32Array(w * w * 3), nor = new Float32Array(w * w * 3), cl = new Float32Array(w * w * 3), ix = [];
      let deep = true;
      for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) {
        const gi = ci * step + i, gj = cj * step + j, k = gj * N + gi, q = (j * w + i) * 3, x = gi * CELL - HALF, z = gj * CELL - HALF;
        pos[q] = x; pos[q + 1] = this.h[k]; pos[q + 2] = z; if (this.h[k] > -6.8) deep = false;
        nor[q] = this.n[k * 3]; nor[q + 1] = this.n[k * 3 + 1]; nor[q + 2] = this.n[k * 3 + 2];
        tint.copy(gA).lerp(gB, this.wood[k] * 0.9).lerp(gC, clamp((noise(x * 0.05, z * 0.05) - 0.5) * 1.6) * (1 - this.wood[k])); cl[q] = tint.r; cl[q + 1] = tint.g; cl[q + 2] = tint.b;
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

// The ground is painted, not photographed: flat patches of colour with a clean edge, strokes of grass, stones laid by hand.
// Everything fine comes from the painter's tile (world/glow.js), which stays calm in the distance.
function groundMaterial(maskTex) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true }); m.defines = { CC_WORLD: '' };
  const u = { tMask: { value: maskTex }, tTile: U.tile, uTime: U.time, uNight: U.night, uSize: { value: SIZE }, uHome: { value: new THREE.Vector4(0, 3, PLACES.fountain[0], PLACES.fountain[1]) }, cPath: { value: col('#e8c994') }, cPath2: { value: col('#d6ae76') }, cStone: { value: col('#efe0c8') }, cStone2: { value: col('#c9b49c') }, cSand: { value: col('#ffe5ae') }, cSand2: { value: col('#f6d190') }, cWet: { value: col('#d3ad72') },
    cSnow: { value: col('#fbfdff') }, cSnow2: { value: col('#cfe0fa') }, cCan: { value: col('#f3aa69') }, cCan2: { value: col('#e4874c') }, cRock: { value: col('#a7a3b4') }, cRock2: { value: col('#8683a0') }, cRed: { value: col('#d66a3c') }, cRed2: { value: col('#f2a864') }, cIce: { value: col('#a9bbde') } };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u); onIsle(s);
    s.vertexShader = 'varying vec3 vW; varying vec3 vWN;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vW = position; vWN = normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vW; varying vec3 vWN; uniform sampler2D tMask, tTile; uniform float uSize, uTime, uNight; uniform vec4 uHome;
      uniform vec3 cPath, cPath2, cStone, cStone2, cSand, cSand2, cWet, cSnow, cSnow2, cCan, cCan2, cRock, cRock2, cRed, cRed2, cIce;
      // a clean hand-cut edge: the noise bends it, and it is never blurrier than the screen needs
      float edge( float m, float n ) { float d = m + ( n - 0.5 ) * 0.34 - 0.5, w = clamp( fwidth( d ), 0.02, 0.4 ); return smoothstep( - w, w, d ); }
      float cut( float v, float at ) { float w = clamp( fwidth( v ), 0.004, 0.2 ); return smoothstep( at - w, at + w, v ); }`)
      .replace('#include <color_fragment>', `
      vec2 w = vW.xz; vec4 mk = texture2D( tMask, ( w / uSize + 0.5 ) * ( ${GRID}.0 / ${GRID + 1}.0 ) + 0.5 / ${GRID + 1}.0 );
      vec4 near = texture2D( tTile, w / 3.6 ), mid = texture2D( tTile, w / 13.0 + 0.31 ), far = texture2D( tTile, w / 61.0 + 0.13 ); float n1 = mid.a, n3 = far.a, st = 1.0 - normalize( vWN ).y;
      // grass: broad painted patches, then strokes of a brush
      vec3 g = vColor.rgb; g = mix( g, g * vec3( 0.80, 0.93, 0.80 ), cut( n3 + ( n1 - 0.5 ) * 0.22, 0.54 ) * 0.62 ); g = mix( g, g * vec3( 1.14, 1.08, 0.80 ), cut( 1.0 - n3 + ( n1 - 0.5 ) * 0.25, 0.60 ) * 0.5 );
      g *= 0.80 + 0.40 * near.b;
      float dry = edge( mk.a, n1 ); vec3 can = mix( cCan, cCan2, cut( n3 + ( n1 - 0.5 ) * 0.3, 0.53 ) * 0.85 ); can *= 0.95 + 0.10 * near.a; g = mix( g, can, dry );
      // sand: long ripples, darker where the sea has been
      float rip = texture2D( tTile, vec2( w.x * 0.05 + n1 * 0.03, w.y * 0.21 ) ).a; vec3 sand = mix( cSand, cSand2, cut( rip, 0.55 ) * 0.7 ); sand *= 0.97 + 0.06 * near.a; float wet = 1.0 - cut( vW.y + ( n1 - 0.5 ) * 0.5 - 0.05 * sin( uTime * 1.3 + w.x * 0.2 ), 0.34 ); sand = mix( sand, cWet, wet * 0.85 );
      g = mix( g, sand, edge( mk.g, n1 ) );
      // paths: packed earth with stones set in it; round the clubhouse and the fountain the stones lie close together
      float pm = mk.r, pe = edge( pm, n1 ), rim = edge( pm + 0.17, n1 ); g = mix( g, g * vec3( 0.70, 0.80, 0.66 ), rim * ( 1.0 - pe ) );
      vec4 stn = texture2D( tTile, w / 4.3 ); float close = max( smoothstep( 9.0, 6.6, length( w - uHome.xy ) ), smoothstep( 6.2, 4.6, length( w - uHome.zw ) ) ) * ( 1.0 - mk.b ), laid = max( step( 1.0 - close * 1.02, stn.g + 0.001 ) * step( 0.02, close ), step( 0.80, stn.g ) * step( 0.86, pm ) * ( 1.0 - dry ) );
      vec3 pth = mix( cPath, cPath2, cut( texture2D( tTile, w / 7.7 + 0.5 ).a, 0.55 ) * 0.7 ) * ( 0.95 + 0.10 * near.a ); pth = mix( pth, mix( vec3( 0.93, 0.62, 0.36 ), vec3( 0.86, 0.50, 0.26 ), cut( n3, 0.5 ) ), dry * 0.9 ); pth = mix( pth, cSand2 * 0.94, mk.g * 0.8 );
      float up2 = smoothstep( 0.12, 0.42, stn.r ) * laid; vec3 stone = mix( cStone, cStone2, fract( stn.g * 7.3 ) ) * ( 0.80 + 0.24 * stn.r ) * ( 0.96 + 0.08 * near.a ); pth = mix( pth * ( 1.0 - 0.24 * laid * ( 1.0 - stn.r ) ), stone, up2 ); g = mix( g, pth, pe );
      // snow, with a glitter that comes and goes as you walk
      vec3 snow = mix( cSnow, cSnow2, cut( n3 + ( n1 - 0.5 ) * 0.4, 0.55 ) * 0.7 ) * ( 0.81 + 0.05 * near.a ) * vec3( 0.84, 0.94, 1.12 ); snow = mix( snow, cSnow2 * vec3( 0.90, 0.94, 1.0 ), pe * 0.8 ); float gl = texture2D( tTile, w * 1.9 ).a * texture2D( tTile, w * 1.7 + cameraPosition.xz * 0.02 ).a; snow += smoothstep( 0.50, 0.62, gl ) * 0.35 * smoothstep( 26.0, 8.0, distance( cameraPosition, vW ) ) * ( 1.0 - uNight * 0.6 );
      float win = uSnow * ( 1.0 - smoothstep( 30.0, 44.0, w.x ) ) * ( 1.0 - smoothstep( 40.0, 56.0, w.y ) ) * ( 1.0 - mk.g ); // winter: drifts on the grass, the swept paths keep their stones
      g = mix( g, vec3( 0.50, 0.72, 0.55 ), win * 0.45 * ( 1.0 - pe ) ); g = mix( g, snow, max( edge( mk.b, n1 ), win * edge( 0.80 + ( n3 - 0.5 ) * 1.1 - pm * 1.15, n1 ) ) ); g = mix( g, cSnow2, win * step( 0.5, pe ) * smoothstep( 0.46, 0.30, stn.r ) * laid * 0.5 );
      // steep ground is cut rock in painted layers, with a lip of whatever grows on top
      float rock = st - mk.b * 0.10 + ( n1 - 0.5 ) * 0.16; float cliff = cut( rock, 0.235 );
      float band = vW.y * 0.40 + n3 * 1.1 + 0.10 * sin( w.x * 0.5 + w.y * 0.4 ), lay = cut( abs( fract( band ) - 0.5 ) * 2.0 + ( n1 - 0.5 ) * 0.3, 0.5 ); vec2 rw = vec2( ( w.x + w.y ) * 0.16, vW.y * 0.30 ); vec4 rt = texture2D( tTile, rw );
      vec3 rk = mix( cRock, cRock2, lay * 0.8 ); rk = mix( rk, mix( cRed2, cRed, lay ), smoothstep( 0.3, 0.6, mk.a ) ); rk = mix( rk, mix( cIce, cIce * 0.90, lay ), smoothstep( 0.3, 0.7, mk.b ) );
      rk *= 0.86 + 0.26 * rt.a + 0.06 * rt.r; rk *= 1.0 - 0.16 * smoothstep( 0.30, 0.235, rock );
      g = mix( g, rk, cliff * ( 1.0 - smoothstep( 0.35, 0.8, mk.g ) * step( vW.y, 1.6 ) ) );
      // clouds pass over: their shade drifts across the hills
      float cl = texture2D( tTile, w / 170.0 + vec2( uTime * 0.0042, uTime * 0.0016 ) ).a; g *= 1.0 - 0.17 * smoothstep( 0.52, 0.66, cl ) * ( 1.0 - uNight );
      diffuseColor.rgb = g;`);
  };
  return m;
}
