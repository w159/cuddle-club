// Shared tools: materials, wind, colour helpers and a geometry builder. How light falls on things is in light.js.
import * as THREE from '../vendor/three.js';

import { BARE, U, told, NO_ISLE, wear, expose, Air, ROOM } from './light.js';
import { flow, guess, KIND } from './matter.js';
export { KIND };
export { BARE, bare } from './light.js';
// edges of leaves and hair: how solid a dot is decides how many of its samples are drawn
export function covered(m) { if (BARE.on) return m; if (BARE.soft) BARE.soft.push(m); m.alphaToCoverage = true; m.blendSrc = THREE.OneFactor; m.blendDst = THREE.ZeroFactor; m.blendSrcAlpha = THREE.OneFactor; m.blendDstAlpha = THREE.OneMinusSrcAlphaFactor; return m; }
// such an edge also leaves holes in the picture through which the page would shine. On the screen they are closed in one go after everything is drawn:
// that is far cheaper than blending every leaf. A little picture with nothing behind it needs the blending, or it would lose its outline
export function solid(r) { if (BARE.on || r.getRenderTarget()) return; const gl = r.getContext(), c = r.state.buffers.color; c.setMask(true); c.setClear(0, 0, 0, 1); gl.colorMask(false, false, false, true); gl.clear(gl.COLOR_BUFFER_BIT); gl.colorMask(true, true, true, true); }
export function blended(o, f) { const l = new Set(); o.traverse(q => { if (q.isMesh) [].concat(q.material).forEach(m => { if (m.alphaToCoverage) l.add(m); }); }); l.forEach(m => { m.blending = THREE.CustomBlending; }); f(); l.forEach(m => { m.blending = THREE.NormalBlending; }); }
export { U, told, told as onIsle, NO_ISLE, wear, expose, Air, ROOM };

export const NOISE = /* glsl */`
float h21( vec2 p ) { p = fract( p * vec2( 123.34, 456.21 ) ); p += dot( p, p + 45.32 ); return fract( p.x * p.y ); }
float vnoise( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f );
  return mix( mix( h21( i ), h21( i + vec2( 1, 0 ) ), f.x ), mix( h21( i + vec2( 0, 1 ) ), h21( i + vec2( 1, 1 ) ), f.x ), f.y ); }
float fbm( vec2 p ) { return vnoise( p ) * 0.6 + vnoise( p * 2.1 + 7.3 ) * 0.28 + vnoise( p * 4.3 + 1.7 ) * 0.12; }
`;

export const col = c => new THREE.Color(c);
export const mixc = (a, b, t) => col(a).lerp(col(b), t);
export const shade = (c, t) => t < 0 ? col(c).multiplyScalar(1 + t) : col(c).lerp(new THREE.Color(1, 1, 1), t);
export const lum = c => { const k = col(c); return 0.3 * k.r + 0.59 * k.g + 0.11 * k.b; };
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export const wrap = a => a - Math.PI * 2 * Math.round(a / Math.PI / 2); // an angle as the short way round
// One step of a spring that never overshoots, worked out exactly, so it ends in the same place at any frame rate. o[x] is the value, o[v] its speed, w how quick it is.
export function spring(o, x, v, goal, w, dt) { const d = o[x] - goal, t = (o[v] + w * d) * dt, e = Math.exp(-w * dt); o[x] = goal + (d + t) * e; o[v] = (o[v] - w * t) * e; }
export function dampAngle(a, b, k, dt) {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2; else if (d < -Math.PI) d += Math.PI * 2;
  return a + d * (1 - Math.exp(-k * dt));
}
export function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => { s = (s + 0x6D2B79F5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// ---------- materials ----------
// opts: matter (reads what each corner is made of), leaf (has sprigs of leaves on it), rough (0 a mirror, 1 chalk), sway (metres of wind sway at the top), push (bends away from the player), rim, side, map, emissive, glow
export function mat(opts = {}) {
  const { leaf = false, matter = true, rough, metal = 0, sway = 0, push = 0, rim = true, glow = 0, flat = false, fade = false, snow = false, ...rest } = opts;
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, ...rest });
  m.defines = { ...(m.defines || {}) }; if (matter) m.defines.CC_MATTER = ''; if (leaf) { m.defines.CC_LEAF = m.defines.CC_THIN = ''; m.side = THREE.DoubleSide; covered(m); } if (rough !== undefined) m.defines.ROUGH = rough.toFixed(2); if (metal) m.defines.METAL = metal.toFixed(2); if (rim) m.defines.CC_RIM = ''; if (snow) m.defines.CC_SNOW = ''; if (snow === 'tips') m.defines.CC_TIPS = 'smoothstep( 0.30, 0.95, vColor.g )';
  if (sway || push || glow || flat || fade) {
    m.onBeforeCompile = s => { told(s);
      s.uniforms.uTime = U.time; s.uniforms.uWind = U.wind; s.uniforms.uPlayer = U.player; s.uniforms.uNight = U.night; s.uniforms.uEye = U.eye;
      if (snow === 'tips') s.vertexShader = 'uniform float uSnow;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
        transformed.y *= 1.0 - 0.45 * uSnow * ( 1.0 - smoothstep( 30.0, 44.0, instanceMatrix[3].x ) ) * ( 1.0 - smoothstep( 40.0, 56.0, instanceMatrix[3].z ) ); // only the tops look out of the snow
        #endif`);
      if (sway || push) s.vertexShader = swayVertex(s.vertexShader, sway, push, leaf);
      // thin leaves are lit as if they faced the sky from both sides
      if (flat) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', 'normal = normalize( vNormal );');
      // whatever stands between the camera and the pet melts away in a dot pattern
      if (fade) s.fragmentShader = 'uniform vec3 uEye;\n' + s.fragmentShader.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        { float fz = vViewPosition.z, ez = -uEye.z; if ( fz < ez - 1.3 ) { float r = length( ( vViewPosition.xy / -fz - uEye.xy / -ez ) * vec2( 1.0, 0.85 ) ); float a = max( smoothstep( 0.27, 0.33, r ), smoothstep( ez - 1.9, ez - 1.3, fz ) ) * smoothstep( 0.52, 0.6, fz / ez );
          vec2 q = mod( floor( gl_FragCoord.xy ), 4.0 ); float b = mod( q.x * 5.0 + q.y * 7.0 + q.x * q.y * 2.0, 16.0 ) / 16.0; if ( a < b + 0.04 ) discard; } }`);
      if (glow) s.fragmentShader = 'uniform float uNight;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * ${glow.toFixed(2)} * ( 0.35 + 0.65 * uNight );`);
    };
    m.customProgramCacheKey = () => `cc${sway}|${push}|${glow}|${rim}|${flat}|${fade}|${snow}|${matter}|${rough}|${metal}|${leaf}`;
    if (fade) m.userData.solid = mat({ ...opts, fade: false }); // the same look for things that cannot stand in the way. Phones and tablets draw a melting material far slower, even where nothing melts
  }
  return m;
}
// glass, glaze, noses and pearls: smooth things that mirror the sky
export const wet = ({ shininess, specular, vertexColors = false, ...o }) => mat({ matter: false, rim: false, rough: shininess > 90 ? 0.12 : 0.2, vertexColors, ...o });
const swayVertex = (vs, sway, push, leaf) => 'uniform float uTime; uniform float uWind; uniform vec3 uPlayer;\n' + vs.replace('#include <begin_vertex>', `
  vec3 transformed = vec3( position );
  {
    mat4 im = mat4( 1.0 );
    #ifdef USE_INSTANCING
      im = instanceMatrix;
    #endif
    vec4 wp = modelMatrix * im * vec4( position, 1.0 );
    vec3 base = ( modelMatrix * im * vec4( 0.0, 0.0, 0.0, 1.0 ) ).xyz;
    float up = max( position.y, 0.0 );
    float ph = uTime * 1.7 + base.x * 0.35 + base.z * 0.27;
    vec2 off = vec2( sin( ph ) + 0.4 * sin( ph * 2.3 + wp.y ), cos( ph * 0.8 ) * 0.6 ) * ${sway.toFixed(4)} * uWind * up;
    ${push ? `vec2 away = base.xz - uPlayer.xz; float d = length( away );
    float near = ( 1.0 - smoothstep( 0.25, 1.35, d ) ) * ( 1.0 - smoothstep( 0.6, 1.8, abs( base.y - uPlayer.y ) ) );
    off += normalize( away + 0.001 ) * near * ${push.toFixed(3)} * up; transformed.y *= 1.0 - near * 0.45;` : ''}
    ${leaf ? 'if ( aMat.z < - 0.5 ) off += vec2( sin( uTime * 4.1 + wp.x * 2.3 + wp.y * 3.1 ), cos( uTime * 3.3 + wp.z * 2.7 + wp.y * 1.9 ) ) * 0.018 * uWind;' : ''}
    // the offset is in world space, so take it back through the instance rotation
    mat3 r = mat3( modelMatrix ) * mat3( im );
    float sc = max( dot( r[0], r[0] ), 0.0001 );
    transformed += ( transpose( r ) * vec3( off.x, 0.0, off.y ) ) / sc;
  }`);

// Shadow material that sways with the plant it belongs to.
export function swayDepth(sway, push = 0) {
  const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
  d.onBeforeCompile = s => { s.uniforms.uTime = U.time; s.uniforms.uWind = U.wind; s.uniforms.uPlayer = U.player; s.uniforms.tLeaf = U.leaf; s.vertexShader = swayVertex('attribute vec3 aMat; varying vec3 vMa;\n' + s.vertexShader, sway, push).replace('#include <begin_vertex>', '').replace('vec3 transformed = vec3( position );', 'vMa = aMat; vec3 transformed = vec3( position );'); s.fragmentShader = 'varying vec3 vMa; uniform sampler2D tLeaf;\n' + s.fragmentShader.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n if ( vMa.z < - 0.5 && texture2D( tLeaf, vMa.xy ).a < 0.45 ) discard;'); };
  d.customProgramCacheKey = () => `ccd${sway}|${push}`;
  return d;
}

// ---------- geometry builder ----------
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
// Collects coloured primitives and merges them into one geometry with vertex colours.
// color: a colour, or [bottom, top] for a gradient along local Y, or fn(x, y, z, normal) -> THREE.Color
export class Builder {
  constructor(k) { this.parts = []; this.k = k; }
  // leaf: [x, y, wide, high], the part of the picture of leaves that lies on it
  // k: what it is made of (a name from gfx/matter.js, '' for smooth). '~cloth' means cloth, but what is brown stays wood. Without it the colour decides
  add(geo, color, { p = [0, 0, 0], r = [0, 0, 0], s = 1, flat = false, jitter = 0, seed = 1, k = this.k, leaf = null } = {}) {
    let g = geo; const run = flow(geo, leaf ? 0 : this.parts.length + 1); if (leaf) { const u = geo.attributes.uv; for (let i = 0; i < u.count; i++) { run[i * 2] = leaf[0] + u.getX(i) * leaf[2]; run[i * 2 + 1] = leaf[1] + (1 - u.getY(i)) * leaf[3]; } } if (!geo.attributes.mu) geo.setAttribute('mu', new THREE.BufferAttribute(run, 2)); else geo.attributes.mu.array.set(run);
    if (flat && g.index) g = g.toNonIndexed(); else if (g === geo) g = geo.clone();
    if (!flat && !g.index) { const n = g.attributes.position.count, ix = []; for (let i = 0; i < n; i++) ix.push(i); g.setIndex(ix); }
    if (flat) { g.deleteAttribute('normal'); }
    if (jitter) {
      const a = g.attributes.position, map = new Map(), rand = rng(seed);
      for (let i = 0; i < a.count; i++) {
        const k = a.getX(i).toFixed(3) + a.getY(i).toFixed(3) + a.getZ(i).toFixed(3);
        if (!map.has(k)) map.set(k, [rand() - 0.5, rand() - 0.5, rand() - 0.5]);
        const j = map.get(k); a.setXYZ(i, a.getX(i) + j[0] * jitter, a.getY(i) + j[1] * jitter, a.getZ(i) + j[2] * jitter);
      }
    }
    if (flat || jitter) g.computeVertexNormals();
    const pos = g.attributes.position, n = pos.count, c = new Float32Array(n * 3);
    g.computeBoundingBox();
    const y0 = g.boundingBox.min.y, y1 = g.boundingBox.max.y;
    const grad = Array.isArray(color) ? [col(color[0]), col(color[1])] : null, flatC = !grad && typeof color !== 'function' ? col(color) : null, t = new THREE.Color();
    for (let i = 0; i < n; i++) {
      const k = grad ? t.copy(grad[0]).lerp(grad[1], (pos.getY(i) - y0) / (y1 - y0 || 1)) : flatC || color(pos.getX(i), pos.getY(i), pos.getZ(i));
      c[i * 3] = k.r; c[i * 3 + 1] = k.g; c[i * 3 + 2] = k.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    ['uv', 'uv1', 'uv2', 'tangent'].forEach(a => g.attributes[a] && g.deleteAttribute(a));
    _s.set(...(Array.isArray(s) ? s : [s, s, s])); { const mu = g.attributes.mu, big = leaf ? 1 : (Math.abs(_s.x) + Math.abs(_s.y) + Math.abs(_s.z)) / 3, of = k === undefined || k[0] === '~' ? guess(t.setRGB(c[(n - 1) * 3], c[(n - 1) * 3 + 1], c[(n - 1) * 3 + 2])) : k, kind = leaf ? -1 : KIND[k && k[0] === '~' && !/wood|metal/.test(of) ? k.slice(1) : of] || 0, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = mu.getX(i) * big; a[i * 3 + 1] = mu.getY(i) * big; a[i * 3 + 2] = kind; } g.setAttribute('aMat', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('mu'); }
    g.applyMatrix4(_m.compose(_p.set(...p), _q.setFromEuler(_e.set(...r)), _s));
    if (flat) { const ix = []; for (let i = 0; i < n; i++) ix.push(i); g.setIndex(ix); }
    this.parts.push(g);
    return this;
  }
  // adds an already coloured geometry
  put(geo, o = {}) {
    const g = geo.clone(); const { p = [0, 0, 0], r = [0, 0, 0], s = 1, k = this.k } = o; if (!g.attributes.aMat) { const q = g.attributes.position, a = new Float32Array(q.count * 3), kind = KIND[k] || 0; for (let i = 0; i < q.count; i++) a.set([q.getX(i) + q.getZ(i) * 0.6, q.getY(i) + q.getZ(i) * 0.4, kind], i * 3); g.setAttribute('aMat', new THREE.BufferAttribute(a, 3)); }
    _s.set(...(Array.isArray(s) ? s : [s, s, s]));
    g.applyMatrix4(_m.compose(_p.set(...p), _q.setFromEuler(_e.set(...r)), _s));
    this.parts.push(g); return this;
  }
  build() { this.parts.forEach(g => { if (!g.attributes.aMat) g.setAttribute('aMat', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3), 3)); }); const g = THREE.mergeGeometries(this.parts, false); g.computeBoundingSphere(); g.computeBoundingBox(); return g; }
}

// short names for primitives
export const G = {
  sph: (r = 1, w = 24, h = 16) => new THREE.SphereGeometry(r, w, h),
  ico: (r = 1, d = 1) => new THREE.IcosahedronGeometry(r, d),
  cyl: (a, b, h, n = 16, open = false) => new THREE.CylinderGeometry(a, b, h, n, 1, open),
  cone: (r, h, n = 16) => new THREE.ConeGeometry(r, h, n),
  box: (x, y, z) => new THREE.BoxGeometry(x, y, z),
  tor: (R, r, a = 10, b = 24, arc = Math.PI * 2) => new THREE.TorusGeometry(R, r, a, b, arc),
  cap: (r, l, a = 6, b = 14) => new THREE.CapsuleGeometry(r, l, a, b),
  lathe: (pts, n = 24) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), n),
  // rounded box: a box with softened edges, reads as moulded plastic or carved wood
  rbox: (x, y, z, r = 0.08, seg = 3) => {
    const g = new THREE.BoxGeometry(x, y, z, seg * 2, seg * 2, seg * 2), a = g.attributes.position, nrm = g.attributes.normal, v = new THREE.Vector3(), c = new THREE.Vector3();
    const hx = x / 2 - r, hy = y / 2 - r, hz = z / 2 - r;
    // push grid lines into the corners so the rounding has vertices to work with
    for (let i = 0; i < a.count; i++) {
      v.fromBufferAttribute(a, i);
      const f = (p, h, full) => { const s = Math.sign(p), k = Math.abs(p) / (full / 2); return k < 0.01 ? 0 : s * (h + (full / 2 - h) * clamp((k - 1 / seg) / (1 - 1 / seg))); };
      v.set(f(v.x, hx, x), f(v.y, hy, y), f(v.z, hz, z));
      c.set(clamp(v.x, -hx, hx), clamp(v.y, -hy, hy), clamp(v.z, -hz, hz));
      v.sub(c); if (v.lengthSq() > 1e-9) v.normalize(); else v.fromBufferAttribute(nrm, i);
      nrm.setXYZ(i, v.x, v.y, v.z);
      a.setXYZ(i, c.x + v.x * r, c.y + v.y * r, c.z + v.z * r);
    }
    return g;
  },
  // flat shape pushed into 3D with a soft bevel
  ext: (shape, depth = 0.1, bevel = 0.03, seg = 10) => { const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: seg }); g.translate(0, 0, -depth / 2); return g; },
  tube: (pts, r = 0.05, n = 20, k = 8) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), n, r, k, false),
};
export function starShape(R = 1, r = 0.5, n = 5) {
  const s = new THREE.Shape();
  for (let i = 0; i < n * 2; i++) { const a = Math.PI / 2 + i * Math.PI / n, k = i % 2 ? r : R; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * k, Math.sin(a) * k); }
  s.closePath(); return s;
}
export function heartShape(k = 1) {
  const s = new THREE.Shape();
  s.moveTo(0, -0.85 * k); s.bezierCurveTo(-1.35 * k, 0.05 * k, -0.75 * k, 1.05 * k, 0, 0.35 * k); s.bezierCurveTo(0.75 * k, 1.05 * k, 1.35 * k, 0.05 * k, 0, -0.85 * k);
  return s;
}
export const mesh = (geo, m, shadow = true) => { const o = new THREE.Mesh(geo, m); o.castShadow = shadow; o.receiveShadow = true; return o; };
export { THREE };
