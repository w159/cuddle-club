// The night over the Drift: a dome with stars, a huge moon and northern lights, the sea of clouds, and the soft halo round every lamp.
import { THREE, U, NOISE, col, Air, smooth } from '../gfx/core.js';

const COLORS = { top: '#151246', mid: '#3a2f8f', low: '#c07ad6', haze: '#9276d4' };
export class NightSky {
  constructor(scene) {
    this.scene = scene; this.song = { value: 0 }; this.moon = new THREE.Vector3(-0.42, 0.27, -0.87).normalize();
    this.air = new Air(); this.haze = col(COLORS.haze); const sun = this.sun = new THREE.DirectionalLight('#dfe4ff', 3.2); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); this.span = 30; Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 190 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.06; sun.shadow.radius = 2.2; scene.add(sun, sun.target); this.dir = new THREE.Vector3(-0.42, 0.78, 0.46).normalize();
    // the wide shadow map of all the isles, as on Star Island. The moon stands still here, so it is drawn once. Two lamps like there also means that the shaders of Star Island fit, and only the new ones have to be put together at the crossing
    const far = this.farSun = new THREE.DirectionalLight('#000', 1); far.castShadow = true; far.shadow.mapSize.set(2048, 2048); Object.assign(far.shadow.camera, { left: -115, right: 115, top: 115, bottom: -115, near: 40, far: 420 }); far.shadow.bias = -0.0011; far.shadow.normalBias = 0.22; far.shadow.radius = 1.1; far.shadow.autoUpdate = false; far.shadow.needsUpdate = true; far.target.position.set(0, 6, 0); far.position.copy(far.target.position).addScaledVector(this.dir, 230); scene.add(far, far.target);
    // a night that is made up: its light comes from this violet sky and a huge moon, by the same rules as on Star Island
    { const c = ['haze', 'low', 'mid', 'top'].map(k => col(COLORS[k]).toArray()), mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), el = Math.asin(this.dir.y), az = Math.atan2(this.dir.x, this.dir.z), g = 0.95; this.air.dream((h, away) => mix(mix(mix(c[0], c[1], smooth(0, 0.09, h)), c[2], smooth(0.03, 0.32, h)), c[3], smooth(0.28, 0.85, h)).map(v => v * g * (1.25 - 0.5 * away)), [2.6, 2.7, 3.3], el, az, [0.26, 0.20, 0.46]); this.air.haze.set(0.0052, 0.0060, 0.0044, 40); }
    const dome = this.dome = new THREE.Mesh(new THREE.SphereGeometry(420, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { uTime: U.time, uMoon: { value: this.moon }, uSong: this.song, cTop: { value: col(COLORS.top) }, cMid: { value: col(COLORS.mid) }, cLow: { value: col(COLORS.low) }, cHaze: { value: col(COLORS.haze) } },
      vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * mat4( mat3( modelViewMatrix ) ) * vec4( position, 1.0 ); gl_Position = p.xyww; }',
      fragmentShader: `varying vec3 vD; uniform vec3 uMoon, cTop, cMid, cLow, cHaze; uniform float uTime, uSong; ${NOISE}
        void main(){ vec3 d = normalize( vD ); float h = d.y; vec3 c = mix( cHaze, cLow, smoothstep( 0.0, 0.09, h ) ); c = mix( c, cMid, smoothstep( 0.03, 0.32, h ) ); c = mix( c, cTop, smoothstep( 0.28, 0.85, h ) );
          float m = max( dot( d, uMoon ), 0.0 ), r = acos( min( m, 1.0 ) ); c += vec3( 0.75, 0.72, 1.0 ) * ( exp( -r * 5.5 ) * 0.42 + exp( -r * 18.0 ) * 0.35 );
          if ( h > 0.0 ) {
            // a river of faint stars, then the bright ones that twinkle
            float mw = exp( -pow( ( d.x * 0.6 + d.y * 0.35 - d.z * 0.35 ) * 3.0, 2.0 ) ); c += vec3( 0.45, 0.38, 0.75 ) * mw * fbm( d.xz * 6.0 + d.y * 3.0 ) * 0.42 * smoothstep( 0.05, 0.4, h );
            for ( int k = 0; k < 2; k ++ ) { vec2 q = d.xz / ( h + 0.4 ) * ( k == 0 ? 30.0 : 64.0 ); vec2 i = floor( q ); float s = h21( i + float( k ) * 7.0 ); vec2 o = vec2( h21( i + 3.1 ), h21( i + 8.7 ) ) * 0.7 + 0.15; float t = 0.6 + 0.4 * sin( uTime * 1.7 + s * 40.0 ); c += mix( vec3( 1.0, 0.93, 0.8 ), vec3( 0.8, 0.9, 1.0 ), h21( i + 5.0 ) ) * smoothstep( k == 0 ? 0.12 : 0.16, 0.02, length( fract( q ) - o ) ) * step( k == 0 ? 0.70 : 0.62 - mw * 0.25, s ) * t * ( k == 0 ? 1.0 : 0.55 ) * smoothstep( 0.03, 0.22, h ); }
            // curtains of northern light: faint at first, wide and bright once the song is whole
            vec2 a = d.xz / ( h + 0.22 ); vec3 au = vec3( 0.0 ); for ( int k = 0; k < 3; k ++ ) { float f = float( k ); float w = a.y * 0.9 + sin( a.x * 0.8 + f * 1.7 + uTime * 0.05 ) * 0.9 + sin( a.x * 2.1 - uTime * 0.08 + f ) * 0.22 + 1.2 + f * 1.1; float b = smoothstep( 0.55, 0.0, w ) * smoothstep( -0.03, 0.02, w ); float ray = 0.45 + 0.55 * vnoise( vec2( a.x * 9.0 + f * 11.0 + uTime * 0.12, f ) ); au += mix( vec3( 0.25, 1.0, 0.72 ), vec3( 0.85, 0.42, 1.0 ), clamp( w * 2.2 + 0.15 * f, 0.0, 1.0 ) ) * b * ray; }
            c += au * ( 0.16 + 0.12 * uSong ) * smoothstep( 0.04, 0.22, h ) * smoothstep( 1.0, 0.55, h );
          }
          // the moon: big enough to read its face
          float R = 0.115; if ( r < R + 0.01 ) { vec3 up = vec3( 0.0, 1.0, 0.0 ), x = normalize( cross( up, uMoon ) ), y = cross( uMoon, x ); vec2 p = vec2( dot( d, x ), dot( d, y ) ) / R; float l = length( p ); vec3 k = mix( vec3( 1.0, 0.97, 0.86 ), vec3( 0.90, 0.84, 0.96 ), smoothstep( 0.42, 0.62, fbm( p * 2.3 + 4.0 ) ) ); vec2 q = p * 3.1 + 1.7; vec2 ci = floor( q ); vec2 cc = fract( q ) - 0.5 - ( vec2( h21( ci ), h21( ci + 4.0 ) ) - 0.5 ) * 0.4; float cr = step( 0.45, h21( ci + 2.0 ) ) * ( 0.14 + 0.24 * h21( ci + 9.0 ) ) + 0.001; float cd = length( cc ) / cr; k -= 0.12 * smoothstep( 1.0, 0.8, cd ); k += 0.10 * smoothstep( 0.2, 0.0, abs( cd - 1.0 ) ); k *= 1.0 - 0.22 * pow( l, 4.0 ); c = mix( c, k, smoothstep( 1.0, 0.975, l ) ); }
          gl_FragColor = vec4( c, 1.0 );
          #include <colorspace_fragment>
        }` })); dome.renderOrder = -10; dome.frustumCulled = false; scene.add(dome); this.sea();
  }
  // billows: round heads of cloud, worked out per corner so the picture stays cheap
  sea() {
    const N = 150, L = 330, g = new THREE.PlaneGeometry(L, L, N, N).rotateX(-Math.PI / 2), u = this.cu = { uTime: U.time, uDir: { value: this.dir }, uMoon: { value: this.moon }, uPlayer: U.player, fogColor: { value: col(COLORS.haze) }, fogNear: { value: 60 }, fogFar: { value: 190 }, uSong: this.song, uHole: { value: new THREE.Vector3(0, 0, 0) } }; this.hole = { x: 0, z: 0, r: 0, want: 0 };
    const o = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u, vertexShader: `varying vec3 vW; varying vec3 vN; varying float vH; varying float vZ; uniform float uTime; uniform vec3 uPlayer; ${NOISE}
        float heads( vec2 p ){ vec2 i = floor( p ), f = fract( p ); float m = 0.0; for ( int y = -1; y <= 1; y ++ ) for ( int x = -1; x <= 1; x ++ ) { vec2 g = vec2( x, y ), q = i + g; vec2 o = vec2( h21( q ), h21( q + 17.3 ) ) * 0.8 + 0.1; float r = 0.62 + 0.38 * h21( q + 5.0 ); float d = length( g + o - f ) / r; m = max( m, sqrt( max( 0.0, 1.0 - d * d ) ) * r ); } return m; }
        float H( vec2 w ){ vec2 q = w + vec2( uTime * 0.35, uTime * 0.12 ); float h = heads( q / 11.0 ) * 2.7 + heads( q / 5.0 + 9.0 ) * 1.0; float d = length( w - uPlayer.xz ); h -= exp( -d * d * 0.16 ) * smoothstep( 3.0, 0.0, uPlayer.y ) * 0.9; return h - 3.25; }
        void main(){ vec3 p = position; float e = 0.9; float h = H( p.xz ), a = H( p.xz + vec2( e, 0.0 ) ), b = H( p.xz + vec2( 0.0, e ) ); p.y = h; vH = h; vN = normalize( vec3( h - a, e, h - b ) ); vW = p; vec4 mv = modelViewMatrix * vec4( p, 1.0 ); vZ = -mv.z; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `varying vec3 vW; varying vec3 vN; varying float vH; varying float vZ; uniform float uTime, fogNear, fogFar, uSong; uniform vec3 uDir, uMoon, fogColor, uHole; ${NOISE}
        void main(){ float hd = length( vW.xz - uHole.xy ) + ( vnoise( vW.xz * 0.35 ) - 0.5 ) * 7.0; if ( hd < uHole.z ) discard; vec3 n = normalize( vN + vec3( vnoise( vW.xz * 1.1 + uTime * 0.05 ) - 0.5, 0.0, vnoise( vW.zx * 1.1 + 5.0 ) - 0.5 ) * 0.5 ); float l = smoothstep( -0.15, 0.9, dot( n, uDir ) ); float up = smoothstep( -3.2, 0.4, vH );
          vec3 c = mix( vec3( 0.08, 0.06, 0.28 ), vec3( 0.34, 0.27, 0.70 ), up ); c = mix( c, vec3( 0.74, 0.66, 0.98 ), l * ( 0.2 + 0.8 * up ) * 0.8 ); vec3 V = normalize( cameraPosition - vW ); c += vec3( 1.0, 0.72, 0.95 ) * pow( 1.0 - max( dot( n, V ), 0.0 ), 3.0 ) * 0.26 * up; c += vec3( 0.75, 0.85, 1.0 ) * pow( max( dot( reflect( -uMoon, n ), V ), 0.0 ), 6.0 ) * 0.12;
          c += vec3( 1.0, 0.85, 0.6 ) * smoothstep( 4.0, 0.0, hd - uHole.z ) * step( 0.3, uHole.z ) * 0.5; c = mix( c, fogColor, smoothstep( fogNear, fogFar, vZ ) ); gl_FragColor = vec4( c, 1.0 );
          #include <colorspace_fragment>
        }` })); o.frustumCulled = false; this.scene.add(o); this.clouds = o; const far = new THREE.Mesh(new THREE.RingGeometry(120, 520, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: COLORS.haze, fog: false })); far.position.y = -2.4; far.renderOrder = -9; this.scene.add(far); this.far = far;
  }
  update(focus, cam) {
    const s = this.sun, texel = this.span * 2 / s.shadow.mapSize.x; s.target.position.copy(focus); s.position.copy(focus).addScaledVector(this.dir, 90); s.updateMatrixWorld(); s.target.updateMatrixWorld(); _m.lookAt(s.position, s.target.position, UP); _i.copy(_m).invert(); _v.copy(focus).applyMatrix4(_i); _v.x = Math.round(_v.x / texel) * texel; _v.y = Math.round(_v.y / texel) * texel; _v.applyMatrix4(_m); s.target.position.copy(_v); s.position.copy(_v).addScaledVector(this.dir, 90); this.dome.position.copy(cam.position);
  }
}
const _m = new THREE.Matrix4(), _i = new THREE.Matrix4(), _v = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);

// Halos: one draw call of soft round lights that shine through the haze. add() gives a handle: move it, or set a (how bright) and s (how wide).
export class Halos {
  constructor(scene, cap = 420) {
    this.list = []; this.cap = cap; const g = this.geo = new THREE.BufferGeometry(); this.p = new Float32Array(cap * 3); this.c = new Float32Array(cap * 4); g.setAttribute('position', new THREE.BufferAttribute(this.p, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('aC', new THREE.BufferAttribute(this.c, 4).setUsage(THREE.DynamicDrawUsage)); g.setDrawRange(0, 0); this.px = { value: 800 };
    const o = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uPx: this.px }, vertexShader: 'attribute vec4 aC; varying vec3 vC; uniform float uPx; void main(){ vC = aC.rgb; vec4 mv = modelViewMatrix * vec4( position, 1.0 ); mv.z += 0.5; gl_Position = projectionMatrix * mv; gl_PointSize = clamp( aC.a * uPx / max( 1.0, -mv.z ), 0.0, 380.0 ); }', fragmentShader: 'varying vec3 vC; void main(){ float d = length( gl_PointCoord - 0.5 ) * 2.0; if ( d > 1.0 ) discard; float a = pow( 1.0 - d, 2.4 ); gl_FragColor = vec4( vC * a, 1.0 );\n}' })); o.frustumCulled = false; o.renderOrder = 6; scene.add(o); this.o = o;
  }
  add(x, y, z, s, color, a = 0.5) { const h = { x, y, z, s, a, c: col(color) }; if (this.list.length < this.cap) this.list.push(h); return h; }
  drop(h) { const i = this.list.indexOf(h); if (i >= 0) this.list.splice(i, 1); }
  update(t) { let n = 0; for (const h of this.list) { if (h.a <= 0.004) continue; const k = h.a * (h.still ? 1 : 0.9 + 0.1 * Math.sin(t * 2.3 + h.x * 3 + h.z)); this.p[n * 3] = h.x; this.p[n * 3 + 1] = h.y; this.p[n * 3 + 2] = h.z; this.c[n * 4] = h.c.r * k; this.c[n * 4 + 1] = h.c.g * k; this.c[n * 4 + 2] = h.c.b * k; this.c[n * 4 + 3] = h.s; n++; } this.geo.setDrawRange(0, n); this.geo.attributes.position.needsUpdate = this.geo.attributes.aC.needsUpdate = true; }
}
