// Real fur. The skin is drawn again and again, each time a little further out, and of every layer only the hairs are left. From close by it
// is fur, with dark roots, light tips and the sun shining through its edge. From afar the layers are too fine to see and are left out.
import { THREE, covered, U, told, rng, clamp, NOISE } from '../gfx/core.js';

// ---------- the hairs, seen from above: r how long each one is, g how light, b which way it curls ----------
let hairs = null; const N = 256, C = 26;
export function hairMap() {
  if (hairs) return hairs; const R = rng(9), pt = Array.from({ length: C * C }, (_, k) => [(k % C + 0.5 + (R() - 0.5) * 0.9) * N / C, (Math.floor(k / C) + 0.5 + (R() - 0.5) * 0.9) * N / C, 0.62 + R() * 0.38, R(), R()]), d = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const ci = Math.floor(x / N * C), cj = Math.floor(y / N * C); let best = 0, g = 0, b = 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const I = (ci + i + C) % C, J = (cj + j + C) % C, p = pt[J * C + I], dx = p[0] + (ci + i - I) * N / C - x, dy = p[1] + (cj + j - J) * N / C - y, h = p[2] * clamp(1 - Math.hypot(dx, dy) / (N / C * 0.80)); if (h > best) { best = h; g = p[3]; b = p[4]; } } d.set([Math.pow(best, 0.8) * 255, g * 255, b * 255, 255], (y * N + x) * 4); }
  const t = hairs = new THREE.DataTexture(d, N, N, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
// how long it is on each part, in metres
const LONG = { cat: { head: 0.043, body: 0.052, limb: 0.029, tail: 0.058, ear: 0.017 }, dog: { head: 0.043, body: 0.058, limb: 0.035, tail: 0.080, ear: 0.043 }, bunny: { head: 0.052, body: 0.061, limb: 0.038, tail: 0.072, ear: 0.020 }, bird: { head: 0.029, body: 0.038, limb: 0.014, tail: 0.014, ear: 0.014 }, bear: { head: 0.055, body: 0.070, limb: 0.046, tail: 0.058, ear: 0.032 }, fox: { head: 0.043, body: 0.061, limb: 0.026, tail: 0.109, ear: 0.020 } };
export const HAIR = /* glsl */`
uniform sampler2D tHair; varying vec3 vF, vFn;
vec4 hairAt( vec3 p, vec3 n ) { vec3 a = abs( n ); vec2 q = a.y > a.x && a.y > a.z ? p.xz + 0.37 : a.x > a.z ? p.zy : p.xy + 0.71; return texture2D( tHair, q * 6.0 ); }`;

// layers on top of a part: geo and coat are the part's own. o.eye: where the eyes are, so that no hair hangs over them
export function furOn(geo, coat, kind, sp, { bend = null, BEND = '', eye = null, cut } = {}) {
  const long = (LONG[sp] || LONG.cat)[kind] || 0.02, m = new THREE.MeshLambertMaterial({ side: THREE.FrontSide }); m.defines = { CC_RIM: '', CC_THIN: '', ROUGH: '0.62' }; covered(m);
  const n = { value: 12 }, u = { ...coat.userData.u, tHair: { value: hairMap() }, uLong: { value: long }, uLayers: n, uBare: { value: kind === 'ear' && sp !== 'dog' && sp !== 'bunny' ? 1 : 0 }, uEyeAt: { value: new THREE.Vector4(...(eye || [0, 0, 0, 0])) }, uCut: cut || { value: 1 }, uWind: U.wind };
  m.onBeforeCompile = s => { told(s); Object.assign(s.uniforms, u);
    s.vertexShader = `uniform vec3 uNorm; uniform vec4 uEyeAt; uniform float uBare, uLong, uLayers, uCut, uTime, uWind; varying vec3 vO, vF, vFn; varying float vL;\n${bend ? BEND : ''}\n` + s.vertexShader
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n vec3 bp = position; vFn = normal; float l = ( float( gl_InstanceID ) + 1.0 ) / uLayers, len = uLong; vO = position / uNorm; vF = position; vL = l;
        if ( uEyeAt.w > 0.0 ) { vec3 d = normalize( vO ); float yaw = atan( abs( d.x ), d.z ), pit = asin( clamp( d.y, -1.0, 1.0 ) ), e = length( vec2( ( yaw - uEyeAt.x ) / uEyeAt.z, ( pit - uEyeAt.y ) / uEyeAt.w ) ); len *= smoothstep( 0.86, 1.45, e ) * ( 1.0 - 0.72 * smoothstep( 0.35, 0.95, d.z ) * smoothstep( 0.75, -0.1, d.y ) ); len *= mix( uCut, 1.0, smoothstep( 0.62, 0.30, d.y ) ); } else len *= uCut; len *= 1.0 - uBare * ( 1.0 - smoothstep( 0.55, 0.0, normal.z ) ); // inside an ear that stands up there is no fur
        ${bend ? 'bendIt( bp, objectNormal );' : ''}
        // hairs grow outward, then hang and lie back
        vec3 comb = vec3( 0.0, -0.70, -0.55 ) + vec3( sin( uTime * 2.1 + position.y * 9.0 ), 0.0, cos( uTime * 1.7 + position.x * 9.0 ) ) * 0.10 * uWind; comb -= objectNormal * dot( comb, objectNormal ); bp += ( objectNormal * l + comb * l * l * 1.45 ) * len; vL = len < 0.0015 ? 2.0 : l;`)
      .replace('#include <begin_vertex>', 'vec3 transformed = bp;').replace('#include <uv_vertex>', '#include <uv_vertex>');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vL;\n' + coat.userData.frag + HAIR).replace('#include <color_fragment>', `
      vec4 hr = hairAt( vF, vFn ); float a = ( hr.r - vL * 0.96 ) / max( fwidth( hr.r ) * 0.9, 0.035 ) + 0.5; if ( a <= 0.02 || vL > 1.5 ) discard;
      #ifdef ALPHA_TO_COVERAGE
        diffuseColor.a = clamp( a, 0.0, 1.0 );
      #endif
      diffuseColor.rgb = furTone( coat( vO + ( hr.gbr - 0.5 ) * vec3( 0.05 ) ) ) * ( 0.90 + 0.22 * hr.g ) * mix( 0.70, 1.14, vL ); occ = mix( 0.50, 1.0, sqrt( vL ) ); through = diffuseColor.rgb * vL;`);
  };
  m.customProgramCacheKey = () => 'fur' + (bend ? 'b' : ''); const o = new THREE.InstancedMesh(geo, m, 24), I = new THREE.Matrix4(); for (let i = 0; i < 24; i++) o.setMatrixAt(i, I); o.receiveShadow = true; o.castShadow = false; o.count = 12; o.name = 'fur';
  // as many layers as the distance deserves
  o.onBeforeRender = (r, sc, cam) => { const e = o.matrixWorld.elements, d = cam.isOrthographicCamera ? 3 : Math.hypot(e[12] - cam.matrixWorld.elements[12], e[13] - cam.matrixWorld.elements[13], e[14] - cam.matrixWorld.elements[14]) * (cam.fov || 50) / 50, k = Math.round(U.fur.value * clamp(1.5 - d / 11)); o.count = k < 3 ? 0 : Math.min(24, k); if (n.value !== o.count && o.count) { n.value = o.count; m.uniformsNeedUpdate = true; } };
  return o;
}
