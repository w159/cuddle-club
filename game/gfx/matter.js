// What things are made of. Fifteen kinds of matter, each a colour picture and a picture of its surface (made by tools/textures/make.py).
// All of them sit in one pile of pictures on the graphics chip, so a whole house of wood, stone and cloth is still drawn in one go.
import * as THREE from '../vendor/three.js';
import { U, BARE } from './light.js';

export const LAYER = ['grass', 'litter', 'dirt', 'sand', 'rock', 'redrock', 'snow', 'wood', 'bark', 'stone', 'plaster', 'paint', 'cloth', 'metal', 'clay'], SIDE = 512;
export const KIND = { ...Object.fromEntries(LAYER.map((n, i) => [n, i + 1])), gloss: 16, gold: 17 }; // 0 is a smooth thing with no pattern, gloss is glazed or wet, gold is polished metal
// one picture covers so many metres; how deep its surface goes; how much of its own colour shows
const HOW = { wood: [1.5, 0.8, 0.75], bark: [1.7, 1.1, 0.8], stone: [1.9, 0.9, 0.9], plaster: [2.4, 0.7, 0.8], paint: [1.3, 0.35, 0.5], cloth: [0.62, 0.9, 0.8], metal: [1.6, 0.5, 0.6], clay: [1.8, 0.8, 0.9] };
const vec = n => { const h = HOW[n] || [2.6, 1, 1]; return `vec3( ${(1 / h[0]).toFixed(4)}, ${h[1].toFixed(2)}, ${h[2].toFixed(2)} )`; };

const CH = THREE.ShaderChunk;
// bends the normal by a picture laid along a pair of coordinates, without storing which way they run
export const BUMP = /* glsl */`
vec3 bumpBy( vec3 n, vec2 t, vec2 uv ) { vec3 p1 = dFdx( - vViewPosition ), p2 = dFdy( - vViewPosition ); vec2 u1 = dFdx( uv ), u2 = dFdy( uv ); vec3 a = cross( p2, n ), b = cross( n, p1 ), T = a * u1.x + b * u2.x, B = a * u1.y + b * u2.y; float d = max( dot( T, T ), dot( B, B ) ); float s = d == 0.0 ? 0.0 : faceDirection0 * inversesqrt( d ); return normalize( T * ( t.x * s ) + B * ( t.y * s ) + n ); }`;
CH.matter_pars = `uniform sampler2DArray tMat, tMatN; uniform sampler2D tLeaf;
#define faceDirection0 ( gl_FrontFacing ? 1.0 : - 1.0 )
${BUMP}
#ifdef CC_MATTER
varying vec2 vMu; flat varying float vKind;
const vec3 HOW[ ${LAYER.length} ] = vec3[ ${LAYER.length} ]( ${LAYER.map(vec).join(', ')} );
#endif`;
CH.matter_fragment = /* glsl */`
#ifdef CC_MATTER
if ( vKind < - 0.5 ) { // a sprig of leaves, cut out of its picture. Far away the gaps close, as they do for the eye
  #ifdef CC_LEAF
  vec4 lf = texture2D( tLeaf, vMu ); vec2 du = fwidth( vMu ) * vec2( 2048.0, 1024.0 ); float a = lf.a * ( 1.0 + 0.32 * max( 0.0, log2( max( du.x, du.y ) ) ) );
  #ifndef CC_BARE
  { vec2 jx = dFdx( vMu ) * vec2( 2.0, 1.0 ), jy = dFdy( vMu ) * vec2( 2.0, 1.0 ); float on = 2.0 * abs( jx.x * jy.y - jx.y * jy.x ) / max( dot( jx, jx ) + dot( jy, jy ), 1e-12 ); if ( vMu.y < 0.5 && ( vMu.x < 0.5 || vMu.x > 0.75 ) ) a *= smoothstep( 0.16, 0.55, on ); } // a card seen from its edge would be a streak: a real twig is round
  #endif
  #ifdef ALPHA_TO_COVERAGE
    a = ( a - 0.42 ) / max( fwidth( a ), 1e-3 ) + 0.5; if ( a <= 0.0 ) discard; diffuseColor.a = min( a, 1.0 );
  #else
    if ( a < 0.42 ) discard;
  #endif
  vec3 c = lf.rgb / max( lf.a, 0.02 ); diffuseColor.rgb *= c * c * 3.0; normal = normalize( vNormal ); rough = 0.58; through = diffuseColor.rgb * mix( vec3( 1.0 ), vec3( 1.3, 1.35, 0.45 ), step( diffuseColor.r, diffuseColor.g ) );
  #endif
} else { float gray = dot( diffuseColor.rgb, vec3( 0.2126, 0.7152, 0.0722 ) ); diffuseColor.rgb = mix( vec3( gray ), diffuseColor.rgb, 0.90 ) * 0.93; // no paint is as pure and bright as light on a screen
  int k = int( vKind + 0.5 ) - 1; if ( k > 14 ) { rough = k == 15 ? 0.24 : 0.30; metal = k == 16 ? 1.0 : 0.0; } else if ( k >= 0 && FINE ) { vec3 how = HOW[ k ]; vec3 q = vec3( vMu * how.x, float( k ) ); vec3 c = texture( tMat, q ).rgb; diffuseColor.rgb *= mix( vec3( 1.0 ), c * c * 3.0, how.z ); vec4 s = texture( tMatN, q ); float near = smoothstep( 46.0, 14.0, vViewPosition.z );
    if ( near > 0.0 ) normal = bumpBy( normal, ( s.xy * 2.0 - 1.0 ) * how.y * near, vMu ); rough = s.z; occ *= s.w; if ( k == ${KIND.metal - 1} ) { metal = 0.92; rough = clamp( rough, 0.24, 1.0 ); } }
  }
#endif
#ifdef CC_LAND
#ifndef CC_PATH
#define CC_PATH false
#endif
{ // land without patterns of its own: turf on top, rock on the sides, tinted by what is painted there
  vec3 N = inverseTransformDirection( normal, viewMatrix ), w = vWorld; float steep = smoothstep( 0.72, 0.52, N.y ); bool ax = abs( N.x ) > abs( N.z ); vec2 q = steep > 0.5 ? ( ax ? w.zy : w.xy ) * 0.20 : w.xz * 0.72; float k = steep > 0.5 ? ${KIND.rock - 1}.0 : ( CC_PATH ) ? ${KIND.stone - 1}.0 : CC_LAND;
  vec3 c = texture( tMat, vec3( q, k ) ).rgb; vec4 s = texture( tMatN, vec3( q, k ) ); c *= c; float l = dot( c, vec3( 0.2126, 0.7152, 0.0722 ) ) / ( steep > 0.5 ? 0.20 : k == ${KIND.sand - 1}.0 ? 0.55 : k == ${KIND.stone - 1}.0 ? 0.33 : 0.17 ); diffuseColor.rgb *= mix( 1.0, clamp( l, 0.25, 1.9 ), 0.8 ); vec2 t = s.xy * 2.0 - 1.0; float near = smoothstep( 60.0, 12.0, vViewPosition.z );
  vec3 b = steep > 0.5 ? ( ax ? vec3( 0.0, t.y, t.x ) : vec3( t.x, t.y, 0.0 ) ) : vec3( t.x, 0.0, t.y ); normal = normalize( ( viewMatrix * vec4( normalize( N + b * near * 0.7 ), 0.0 ) ).xyz ); rough = clamp( s.z, 0.45, 1.0 ); occ *= s.w; }
#endif`;
CH.fog_pars_vertex += '\n#ifdef CC_MATTER\nattribute vec3 aMat; varying vec2 vMu; flat varying float vKind;\n#endif\n';
CH.fog_vertex += '\n#ifdef CC_MATTER\nvMu = aMat.xy; vKind = aMat.z;\n#endif\n';

// ---------- loading ----------
const pile = (d, srgb) => { const t = new THREE.DataArrayTexture(d, SIDE, SIDE, LAYER.length); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t; };
// until the pictures are there, and if one is missing: flat matter of the right colour
const PLAIN = { grass: [102, 115, 57], litter: [108, 91, 49], dirt: [156, 134, 103], sand: [221, 198, 155], rock: [129, 123, 115], redrock: [176, 110, 70], snow: [238, 242, 247] };
const flat = () => { const t = new THREE.DataArrayTexture(new Uint8Array(LAYER.flatMap(n => [...(PLAIN[n] || [147, 147, 147]), 255])), 1, 1, LAYER.length), s = new THREE.DataArrayTexture(new Uint8Array(LAYER.flatMap(n => [128, 128, n === 'metal' ? 90 : n === 'paint' ? 120 : 205, 255])), 1, 1, LAYER.length); [t, s].forEach(q => { q.format = THREE.RGBAFormat; q.needsUpdate = true; }); return [t, s]; };
[U.mat.value, U.matN.value] = flat();
const get = async u => { const r = await fetch(u); if (!r.ok) throw new Error(`${r.status} ${u}`); return new Blob([await r.arrayBuffer()], { type: 'image/webp' }); };
const picture = async b => { if (typeof createImageBitmap === 'function') return createImageBitmap(b); const u = URL.createObjectURL(b), i = await new Promise((r, x) => { const e = new Image(); e.onload = () => r(e); e.onerror = x; e.src = u; }); URL.revokeObjectURL(u); return i; };
async function pixels(url, n) {
  const i = await picture(await get(url));
  const c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(i, 0, 0, n, n); if (i.close) i.close(); const d = g.getImageData(0, 0, n, n).data; c.width = c.height = 0; return d; // Safari keeps the memory of a canvas until it is made small
}
// the sprigs of leaves (tools/textures/leaves.py). Colour is kept multiplied by how solid a dot is, so no rim shows round a leaf
async function leaves() {
  const W = 2048, H = 1024, b = await get(new URL('../tex/leaves.webp', import.meta.url)), i = await picture(b), c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(i, 0, 0, W, H); if (i.close) i.close(); const d = new Uint8Array(g.getImageData(0, 0, W, H).data.buffer); c.width = c.height = 0; for (let o = 0; o < d.length; o += 4) { const a = d[o + 3]; if (a < 255) { const k = a / 255; d[o] *= k; d[o + 1] *= k; d[o + 2] *= k; } }
  const t = new THREE.DataTexture(d, W, H, THREE.RGBAFormat); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 2; t.needsUpdate = true; U.leaf.value = t;
}
U.leaf.value = new THREE.DataTexture(new Uint8Array([147, 147, 147, 255]), 1, 1, THREE.RGBAFormat); U.leaf.value.needsUpdate = true;
let done = null;
export function loadMatter(on = () => {}) {
  return done = done || (async () => {
    if (BARE.on) { await leaves().catch(() => {}); on(0.5); return; } // the shaders have no use for the rest
    const S = SIDE, one = S * S * 4, A = new Uint8Array(one * LAYER.length), B = new Uint8Array(one * LAYER.length); let n = 0, bad = 0;
    await Promise.all([leaves().catch(() => { bad++; }), ...LAYER.map(async (name, l) => { const at = l * one, [f0, f1] = [new URL(`../tex/${name}.webp`, import.meta.url), new URL(`../tex/${name}-n.webp`, import.meta.url)];
      try { A.set(await pixels(f0, S), at); } catch (e) { bad++; const p = PLAIN[name] || [147, 147, 147]; for (let i = at; i < at + one; i += 4) { A[i] = p[0]; A[i + 1] = p[1]; A[i + 2] = p[2]; } } on(++n / LAYER.length / 2);
      try { const p = await pixels(f1, S * 2); for (let y = 0; y < S; y++) for (let x = 0, o = at + y * S * 4, a = y * S * 2 * 4, b = a + S * 4, c = a + S * S * 2 * 4, d = c + S * 4; x < S; x++, o += 4, a += 4, b += 4, c += 4, d += 4) { B[o] = p[a]; B[o + 1] = p[b]; B[o + 2] = p[c]; B[o + 3] = p[d]; } } catch (e) { bad++; for (let i = at; i < at + one; i += 4) { B[i] = B[i + 1] = 128; B[i + 2] = 200; B[i + 3] = 255; } } on(++n / LAYER.length / 2); })]);
    if (bad) console.warn(`${bad} pictures of matter are missing, plain colours stand in`); U.mat.value = pile(A); U.matN.value = pile(B);
  })();
}

// ---------- which matter a coloured shape is made of, and how the pattern runs over it ----------
const _h = {}; // for shapes nobody gave a kind: brown is wood, grey is stone, bright yellow is brass, and everything else is painted
export function guess(c) { c.getHSL(_h, THREE.SRGBColorSpace); const h = _h.h * 360, s = _h.s, l = _h.l; if (l > 0.9) return 'paint'; if (s < 0.16) return l > 0.82 ? 'paint' : 'stone'; if (h > 38 && h < 50 && s > 0.9 && l < 0.7) return 'metal'; if (h >= 17 && h < 42 && s < 0.86 && l < 0.82) return 'wood'; if (h > 75 && h < 165) return null; return 'paint'; }
// two coordinates in metres for every corner; the first runs along the length of the shape, as the grain of wood does
export function flow(g, seed = 0) {
  const p = g.attributes.position, uv = g.attributes.uv, n = p.count, o = new Float32Array(n * 2), a = g.parameters || {}, set = (i, x, y) => { o[i * 2] = x; o[i * 2 + 1] = y; }, all = (W, H, from = 0, to = n) => { for (let i = from; i < to; i++) { const x = uv.getX(i) * W, y = uv.getY(i) * H; H > W ? set(i, y, x) : set(i, x, y); } }, T = Math.PI * 2;
  if (!uv) for (let i = 0; i < n; i++) set(i, p.getX(i) + p.getZ(i) * 0.6, p.getY(i) + p.getZ(i) * 0.4);
  else switch (g.type) {
    case 'BoxGeometry': { const { width: w, height: h, depth: d, widthSegments: ws = 1, heightSegments: hs = 1, depthSegments: ds = 1 } = a, F = [[d, h, ds, hs], [d, h, ds, hs], [w, d, ws, ds], [w, d, ws, ds], [w, h, ws, hs], [w, h, ws, hs]]; let i = 0; if (g.index) F.forEach(([x, y, u, v], k) => { const m = (u + 1) * (v + 1); all(x, y, i, Math.min(n, i + m)); i += m; }); else all(Math.max(w, d), h); break; }
    case 'CylinderGeometry': case 'ConeGeometry': { const r = ((a.radiusTop ?? 0) + (a.radiusBottom ?? a.radius ?? 1)) / 2, m = ((a.radialSegments ?? 32) + 1) * ((a.heightSegments ?? 1) + 1), k = g.index ? Math.min(n, m) : n; for (let i = 0; i < k; i++) set(i, uv.getY(i) * a.height, uv.getX(i) * r * (a.thetaLength ?? T)); for (let i = k; i < n; i++) set(i, uv.getX(i) * r * 2, uv.getY(i) * r * 2); break; }
    case 'LatheGeometry': { const q = a.points || []; let len = 0, r = 0; q.forEach((v, i) => { r += v.x / q.length; if (i) len += Math.hypot(v.x - q[i - 1].x, v.y - q[i - 1].y); }); for (let i = 0; i < n; i++) set(i, uv.getY(i) * len, uv.getX(i) * r * T); break; }
    case 'SphereGeometry': all(T * a.radius, Math.PI * a.radius); break; case 'TorusGeometry': for (let i = 0; i < n; i++) set(i, uv.getX(i) * a.radius * (a.arc ?? T), uv.getY(i) * a.tube * T); break;
    case 'CapsuleGeometry': for (let i = 0; i < n; i++) set(i, uv.getY(i) * ((a.height ?? a.length ?? 1) + a.radius * 3), uv.getX(i) * a.radius * T); break; case 'TubeGeometry': { const len = a.path.getLength(); for (let i = 0; i < n; i++) set(i, uv.getX(i) * len, uv.getY(i) * a.radius * T); break; }
    case 'PlaneGeometry': all(a.width, a.height); break; case 'CircleGeometry': all(a.radius * 2, a.radius * 2); break; case 'ExtrudeGeometry': case 'ShapeGeometry': all(1, 1.0001); break; default: for (let i = 0; i < n; i++) set(i, p.getX(i) + p.getZ(i) * 0.6, p.getY(i) + p.getZ(i) * 0.4);
  }
  if (seed) { const x = (seed * 0.7548) % 1 * 7, y = (seed * 0.5698) % 1 * 7; for (let i = 0; i < o.length; i += 2) { o[i] += x; o[i + 1] += y; } } return o;
}
