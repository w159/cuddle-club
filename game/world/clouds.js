// Clouds with a real inside. Light is followed through them step by step, which is far too much work for every picture. So the whole
// sky is kept as one panorama, and only a small piece of it is worked out afresh each time: clouds move slowly, nobody can tell.
// The panorama holds no colours: r is how much sunlight reaches the eye from a cloud, g how much sky light, a how much of the sky
// behind it still shows. The colours come from the air of the moment.
import { THREE, U } from '../gfx/core.js';

// a cube of soft lumps that repeats: r big cells, g smooth noise. Read at several sizes it gives billows
function lumps(N = 32) {
  const d = new Uint8Array(N * N * N * 2), h = (x, y, z, s) => { let q = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1440662683) + s * 974711; q = Math.imul(q ^ (q >>> 13), 1274126177); return ((q ^ (q >>> 16)) >>> 0) / 4294967296; };
  const cells = 4, k = N / cells, pt = new Float32Array(cells ** 3 * 3); for (let z = 0, i = 0; z < cells; z++) for (let y = 0; y < cells; y++) for (let x = 0; x < cells; x++) for (let c = 0; c < 3; c++) pt[i++] = h(x, y, z, c + 1);
  const m = (a, n) => ((a % n) + n) % n, sm = t => t * t * (3 - 2 * t), val = (x, y, z, n) => { const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), a = sm(x - X), b = sm(y - Y), c = sm(z - Z); let r = 0; for (let i = 0; i < 8; i++) r += h(m(X + (i & 1), n), m(Y + (i >> 1 & 1), n), m(Z + (i >> 2), n), 9) * (i & 1 ? a : 1 - a) * (i & 2 ? b : 1 - b) * (i & 4 ? c : 1 - c); return r; };
  for (let z = 0, o = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++, o += 2) { const px = x / k, py = y / k, pz = z / k, X = Math.floor(px), Y = Math.floor(py), Z = Math.floor(pz); let best = 9; for (let c = -1; c < 2; c++) for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) { const i = (m(Z + c, cells) * cells * cells + m(Y + b, cells) * cells + m(X + a, cells)) * 3, dx = X + a + pt[i] - px, dy = Y + b + pt[i + 1] - py, dz = Z + c + pt[i + 2] - pz, q = dx * dx + dy * dy + dz * dz; if (q < best) best = q; } d[o] = Math.max(0, 1 - Math.sqrt(best)) * 255; d[o + 1] = (val(px, py, pz, cells) * 0.65 + val(px * 2, py * 2, pz * 2, cells * 2) * 0.35) * 255; }
  const t = new THREE.Data3DTexture(d, N, N, N); t.format = THREE.RGFormat; t.type = THREE.UnsignedByteType; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t;
}
let cube = null;
// where a direction is in the panorama, and back. Finer near the horizon, where clouds stand close together
export const PANO = /* glsl */`
vec2 panoAt( vec3 d ) { return vec2( atan( d.x, d.z ) / 6.2831853 + 0.5, sqrt( asin( clamp( d.y, 0.0, 1.0 ) ) / 1.5707963 ) ); }
vec3 panoDir( vec2 p ) { float a = ( p.x - 0.5 ) * 6.2831853, e = p.y * p.y * 1.5707963; return vec3( sin( a ) * cos( e ), sin( e ), cos( a ) * cos( e ) ); }`;

export class Clouds {
  // w: dots round the whole horizon. parts: in how many pieces the panorama is renewed
  constructor(w = 1536, parts = 96) {
    this.w = w; this.hgt = w / 4; this.parts = parts; this.n = 0; const o = { magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter, depthBuffer: false, generateMipmaps: false }; this.rt = new THREE.WebGLRenderTarget(w, this.hgt, o); this.rt.texture.wrapS = THREE.RepeatWrapping; this.rt.scissorTest = true; this.tex = this.rt.texture; this.much = { value: 0.46 };
    this.scene = new THREE.Scene(); this.cam = new THREE.Camera(); cube = cube || lumps(); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    const m = this.m = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { tC: { value: cube }, uTime: { value: 0 }, uSunDir: U.sunDir, uMuch: this.much, uSize: { value: new THREE.Vector2(w, this.hgt) } }, vertexShader: 'void main(){ gl_Position = vec4( position.xy, 0.0, 1.0 ); }',
      fragmentShader: `uniform highp sampler3D tC; uniform float uTime, uMuch; uniform vec3 uSunDir; uniform vec2 uSize; ${PANO}
        // kilometres. Fair weather heaps: flat below, round heads above
        const float LOW = 1.1, HIGH = 2.5;
        float dens( vec3 p, float h, int fine ) { p.x += uTime * 0.0075; p.z += uTime * 0.003; vec2 a = textureLod( tC, p * vec3( 0.075, 0.12, 0.075 ), 0.0 ).rg; float big = textureLod( tC, vec3( p.x * 0.021, 0.3, p.z * 0.021 ), 0.0 ).g;
          float c = a.r * 0.72 + a.g * 0.5 + ( big - 0.5 ) * 0.75 - ( 1.04 - uMuch ); c -= pow( h, 1.6 ) * 0.42 + smoothstep( 0.10, 0.0, h ) * 0.5; if ( c <= 0.0 ) return 0.0;
          vec2 b = textureLod( tC, p * 0.33, 0.0 ).rg; c -= ( 1.0 - b.r ) * 0.20 * ( 0.35 + h ); if ( fine > 0 ) { float f = textureLod( tC, p * 1.13, 0.0 ).r; c -= ( 1.0 - f ) * 0.13; } return clamp( c * 4.2, 0.0, 1.0 ); }
        void main(){ vec3 d = panoDir( gl_FragCoord.xy / uSize ); float y = max( d.y, 0.012 ); // the land is round, so clouds far off sink to the horizon
          const float R = 1100.0; float b = R * y, t0 = sqrt( b * b + 2.0 * R * LOW ) - b, t1 = sqrt( b * b + 2.0 * R * HIGH ) - b; const int N = 44; float s = ( t1 - t0 ) / float( N ), seed = fract( 52.98 * fract( dot( gl_FragCoord.xy, vec2( 0.0671, 0.00584 ) ) ) ), thru = 1.0, sun = 0.0, amb = 0.0; float far = smoothstep( 60.0, 22.0, t0 );
          if ( far > 0.0 ) for ( int i = 0; i < N; i ++ ) { float t = t0 + ( float( i ) + seed ) * s; vec3 p = d * t; float hh = ( p.y + t * t * ( 1.0 - y * y ) / ( 2.0 * R ) ), h = ( hh - LOW ) / ( HIGH - LOW ); float q = dens( p, h, 1 ); if ( q < 0.004 ) continue;
            float o = 0.0; for ( int k = 0; k < 4; k ++ ) { float l = 0.06 * pow( 2.1, float( k ) ); vec3 a = p + uSunDir * l; o += dens( a, h + uSunDir.y * l / ( HIGH - LOW ), k < 2 ? 1 : 0 ) * l * 0.62; }
            float ext = q * 7.0, tr = exp( - ext * min( s, 0.25 ) ); float li = exp( - o * 9.0 ) * 0.78 + exp( - o * 2.2 ) * 0.22, powder = 1.0 - 0.55 * exp( - q * 5.0 ); sun += thru * ( 1.0 - tr ) * li * powder; amb += thru * ( 1.0 - tr ) * ( 0.36 + 0.64 * clamp( h * 1.25, 0.0, 1.0 ) ); thru *= tr; if ( thru < 0.012 ) break; }
          float a = ( 1.0 - thru ) * far; gl_FragColor = vec4( sun * far, amb * far, 0.0, 1.0 - a ); }` });
    m.toneMapped = false; const o3 = new THREE.Mesh(g, m); o3.frustumCulled = false; this.scene.add(o3);
  }
  // draws pieces of the panorama. all: the whole of it at once, before anybody looks
  draw(r, time, all) {
    const old = r.getRenderTarget(), auto = r.autoClear, sh = r.shadowMap.autoUpdate, t = this.rt; r.autoClear = false; r.shadowMap.autoUpdate = false; this.m.uniforms.uTime.value = time;
    if (all) t.scissor.set(0, 0, this.w, this.hgt); else { const rows = 4, cols = this.parts / rows, i = this.n % this.parts, x = i % cols, y = Math.floor(i / cols); this.n++; t.scissor.set(Math.floor(x * this.w / cols), Math.floor(y * this.hgt / rows), Math.ceil(this.w / cols), Math.ceil(this.hgt / rows)); }
    r.setRenderTarget(t); r.render(this.scene, this.cam); r.setRenderTarget(old); r.autoClear = auto; r.shadowMap.autoUpdate = sh;
  }
}
