// The sea, the river and the ponds: one sheet of water. It mirrors the sky and its clouds more the flatter you look at it, lets you see
// the ground through it where it is shallow (gfx/light.js takes the red out of what lies below), and breaks into foam at the shore.
import { THREE, U, NOISE } from '../gfx/core.js';
import { BARE, AIR, SOFT, airUniforms } from '../gfx/light.js';
import { SIZE, GRID, POND } from './layout.js';
import { CLOUDY } from './sky.js';
import { WAVES } from '../physics/waves.js'; // the water that is drawn and the water that carries a swimmer are one

// rings that grow with the distance, so the swell has corners to move near by and the sheet still reaches the horizon
function sheet(R = 900, rings = 64, seg = 96) {
  const p = [], ix = []; for (let r = 0; r <= rings; r++) { const d = r ? 0.9 * r + Math.pow(r / rings, 5) * (R - 0.9 * rings) : 0; for (let s = 0; s < seg; s++) { const a = (s + (r % 2) / 2) / seg * Math.PI * 2; p.push(Math.cos(a) * d, 0, Math.sin(a) * d); } }
  for (let r = 0; r < rings; r++) for (let s = 0; s < seg; s++) { const a = r * seg + s, b = r * seg + (s + 1) % seg, c = a + seg, d = b + seg; ix.push(a, b, c, b, d, c); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); return g;
}
// ripples: a picture of small wind waves that repeats. rg the slope, b the height
let rip = null;
export function ripples(N = 256) {
  if (rip) return rip; const h = new Float32Array(N * N), T = Math.PI * 2 / N; let sd = 11; const R = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
  for (let k = 0; k < 90; k++) { const f = 2 + Math.pow(R(), 1.6) * 22, a = (R() - 0.5) * 3.6, i = Math.round(Math.cos(a) * f), j = Math.round(Math.sin(a) * f), l = Math.hypot(i, j) || 1, am = Math.pow(l, -1.25), ph = R() * 6.28; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) h[y * N + x] += Math.sin((x * i + y * j) * T + ph) * am; }
  let top = 0; for (const v of h) top = Math.max(top, Math.abs(v)); const d = new Uint8Array(N * N * 4), at = (x, y) => h[((y + N) % N) * N + (x + N) % N] / top; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const o = (y * N + x) * 4; d[o] = Math.max(0, Math.min(255, 128 + (at(x - 1, y) - at(x + 1, y)) * 700)); d[o + 1] = Math.max(0, Math.min(255, 128 + (at(x, y - 1) - at(x, y + 1)) * 700)); d[o + 2] = (at(x, y) * 0.5 + 0.5) * 255; d[o + 3] = 255; }
  rip = new THREE.DataTexture(d, N, N, THREE.RGBAFormat); rip.wrapS = rip.wrapT = THREE.RepeatWrapping; rip.magFilter = THREE.LinearFilter; rip.minFilter = THREE.LinearMipmapLinearFilter; rip.generateMipmaps = true; rip.anisotropy = 8; rip.needsUpdate = true; return rip;
}
export function sea(T, sky) {
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: true, uniforms: { ...airUniforms(), ...sky.cu, tH: { value: T.heightTexture() }, tRip: { value: ripples() }, tTile: U.tile, uTime: U.time, uPlayer: U.player, uNight: U.night, uIsle: U.isle, uLamp: U.lamp },
    vertexShader: `varying vec3 vW; uniform float uTime; uniform sampler2D tH; ${WAVES}
      float depthAt( vec2 w ) { vec2 uv = w / ${SIZE}.0 + 0.5; float inside = smoothstep( 0.5, 0.40, max( abs( uv.x - 0.5 ), abs( uv.y - 0.5 ) ) ); return mix( 6.0, texture2D( tH, uv * ( ${GRID}.0 / ${GRID + 1}.0 ) + 0.5 / ${GRID + 1}.0 ).r * 7.0 - 1.0, inside ); }
      void main(){ vec4 w = modelMatrix * vec4( position, 1.0 ); w.y += waveAt( w.xz, uTime ) * waveShoal( depthAt( w.xz ) ); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `varying vec3 vW; uniform sampler2D tH, tRip, tTile, uIsle; uniform float uTime, uNight, uLamp; uniform vec3 uPlayer; ${AIR} ${SOFT} ${CLOUDY} ${WAVES}
      void main(){ vec2 w = vW.xz, uv = w / ${SIZE}.0 + 0.5; float inside = smoothstep( 0.5, 0.40, max( abs( uv.x - 0.5 ), abs( uv.y - 0.5 ) ) ), dep = mix( 7.0, texture2D( tH, uv * ( ${GRID}.0 / ${GRID + 1}.0 ) + 0.5 / ${GRID + 1}.0 ).r * 7.0 - 1.0, inside ), shoal = waveShoal( dep ); dep += vW.y;
        vec3 v = cameraPosition - vW; float dist = length( v ); vec3 V = v / dist; float open = smoothstep( 0.2, 2.5, dep );
        // the shape of the water: the swell, then wind ripples of three sizes that cross each other
        float e = 0.12, h0 = waveAt( w, uTime ); vec2 n = ${BARE.on ? 'vec2( 0.0 )' : 'vec2( h0 - waveAt( w + vec2( e, 0.0 ), uTime ), h0 - waveAt( w + vec2( 0.0, e ), uTime ) ) / e * shoal'};
        vec3 r1 = texture2D( tRip, w * 0.072 + uTime * vec2( 0.011, 0.007 ) ).rgb - 0.5, r2 = texture2D( tRip, w.yx * 0.19 + uTime * vec2( -0.019, 0.016 ) ).rgb - 0.5, r3 = ${BARE.on ? 'vec3( 0.0 )' : 'texture2D( tRip, w * 0.61 + uTime * vec2( 0.045, -0.035 ) ).rgb - 0.5'};
        float calm = mix( 0.45, 1.0, open ); n += ( r1.xy * 0.30 + r2.yx * 0.26 + r3.xy * 0.20 * smoothstep( 60.0, 8.0, dist ) ) * calm;
        // rings round whoever swims
        float pd = length( w - uPlayer.xz ), swim = step( uPlayer.y, 0.35 ) * step( -3.0, uPlayer.y ) * step( 0.2, dep ); n += ( w - uPlayer.xz ) / max( pd, 0.05 ) * sin( pd * 7.0 - uTime * 7.5 ) * 0.22 * smoothstep( 3.4, 0.4, pd ) * swim;
        vec3 N = normalize( vec3( n.x, 1.0, n.y ) ); float nv = max( dot( N, V ), 0.02 ), F = 0.02 + 0.98 * pow( 1.0 - nv, 5.0 ); float blur = clamp( dist / 260.0, 0.0, 1.0 ); F = mix( F, min( F, 0.55 ), blur ); // far off, countless little slopes keep the sea from being a mirror
        vec3 R = reflect( - V, N ); R.y = abs( R.y ) + 0.02; R = normalize( mix( R, vec3( R.x, R.y + 0.22, R.z ), blur ) ); vec3 sky = ${BARE.on ? 'softLight( vec3( R.x, R.y * 0.7, R.z ) ) / 3.14159' : 'cloudy( airSky( R ), R )'};
        // the sun on the water: a mirror for each little slope
        vec3 H = normalize( uSunDir + V ); float nh = max( dot( N, H ), 0.0 ), a = mix( 0.045, 0.13, blur ), a2 = a * a, k = nh * nh * ( a2 - 1.0 ) + 1.0; float glint = a2 / ( 3.14159 * k * k ) * 0.25 * ( 0.02 + 0.98 * pow( 1.0 - max( dot( V, H ), 0.0 ), 5.0 ) ) / max( nv, 0.15 ); vec3 sun = cCloudSun / 0.30; float under = 1.0 - 0.55 * smoothstep( 0.50, 0.68, texture2D( tTile, w / 190.0 + vec2( uTime * 0.0042, uTime * 0.0016 ) ).a );
        // light that went in and came back out: green over sand, deep blue further out, brighter where a wave is thin against the sun
        vec3 lit = ( softLight( vec3( 0.0, 1.0, 0.0 ) ) + sun * max( uSunDir.y, 0.0 ) * under ) / 3.14159; float way = max( dep, 0.0 ) * ( 1.0 + 0.6 / max( V.y, 0.22 ) ); vec3 body = mix( vec3( 0.030, 0.205, 0.195 ), vec3( 0.006, 0.070, 0.125 ), smoothstep( 0.6, 5.5, dep ) ) * lit; body += vec3( 0.02, 0.15, 0.13 ) * lit * clamp( h0 * 6.0 + r1.z * 0.8, 0.0, 1.0 ) * pow( 1.0 - V.y, 2.0 ) * open;
        float thick = 1.0 - exp( - way * 0.40 );
        // foam: the last thin sheet that runs up the sand, and torn lines of surf behind it. A pond lies still
        float t1 = texture2D( tTile, w * 0.33 + uTime * vec2( 0.012, 0.018 ) ).a, t2 = texture2D( tTile, w * 0.87 - uTime * vec2( 0.021, 0.012 ) ).a, lace = smoothstep( 0.47, 0.60, t1 * 0.55 + t2 * 0.45 ), swash = 0.16 + 0.10 * sin( uTime * 0.75 + texture2D( tTile, w * 0.021 ).a * 14.0 );
        float edge = smoothstep( swash, 0.0, dep ), roll = fract( uTime * 0.085 + texture2D( tTile, w * 0.017 ).a * 1.7 ), steep = clamp( length( vec2( dFdx( dep ), dFdy( dep ) ) ) / max( length( vec2( dFdx( w.x ), dFdy( w.y ) ) ) + length( vec2( dFdy( w.x ), dFdx( w.y ) ) ), 1e-4 ) * 1.6, 0.05, 0.36 ), line = smoothstep( steep, 0.0, abs( dep - ( 1.55 - roll * 1.5 ) ) ) * smoothstep( 0.0, 0.3, roll ) * smoothstep( 1.0, 0.85, roll ), surf = smoothstep( ${POND[2] + 4}.0, ${POND[2] + 9}.0, distance( w, vec2( ${POND[0]}.0, ${POND[1]}.0 ) ) ); float foam = clamp( max( edge * ( 0.45 + 0.75 * lace ) * ( 0.25 + 0.75 * surf ), surf * line * smoothstep( 0.50, 0.62, t1 * 0.5 + t2 * 0.5 ) * 0.8 ), 0.0, 1.0 ) * inside; foam = max( foam, swim * smoothstep( 0.75, 0.35, pd ) * lace * 0.8 );
        vec3 c = mix( body * thick, sky, F ); float al = clamp( 1.0 - ( 1.0 - thick ) * ( 1.0 - F ), 0.0, 1.0 ); vec3 g = sun * under * glint; c += g; al = clamp( al + dot( g, vec3( 0.3 ) ), 0.0, 1.0 ); c = mix( c, lit * 0.86, foam ); al = mix( al, 1.0, foam * 0.92 );
        vec4 isl = texture2D( uIsle, uv ); c += ( vec3( 1.0, 0.50, 0.17 ) * isl.r * 0.35 + vec3( 0.05, 0.5, 0.45 ) * isl.a * 0.2 ) * uLamp * ( 0.3 + F );
        al *= smoothstep( -0.02, 0.05, dep ); c = inAir( c, vW, cameraPosition ); gl_FragColor = vec4( c / max( al, 1e-3 ) * al, al );
        #include <colorspace_fragment>
      }` });
  m.premultipliedAlpha = true; const o = new THREE.Mesh(sheet(), m); o.renderOrder = 1; o.frustumCulled = false; return o;
}
