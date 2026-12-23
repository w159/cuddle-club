// Sky dome, clouds, sun, sea and the light of the day.
import { THREE, U, G, NOISE, Builder, col, lerp, smooth, mat, rng, mesh } from '../gfx/core.js';
import { SIZE, GRID } from './layout.js';

// Light at four times of day; the clock blends between neighbours.
const DAY = {
  morning: { top: '#5cb8f5', mid: '#a6e0fb', low: '#fff0cf', sun: '#ffe0ab', sunI: 2.5, sky: '#d5efff', ground: '#c3a5b8', hemi: 1.75, fog: '#cfecf7', sea: '#27b8d4', deep: '#1583c0', night: 0 },
  noon: { top: '#3fa7f3', mid: '#8dd6fb', low: '#dff6ff', sun: '#fff1d4', sunI: 2.7, sky: '#d9f0ff', ground: '#b9a3bd', hemi: 1.8, fog: '#c4eafa', sea: '#25bfd8', deep: '#1487c9', night: 0 },
  sunset: { top: '#6a78d6', mid: '#ffab8f', low: '#ffd98f', sun: '#ffb06a', sunI: 2.5, sky: '#ffd9d0', ground: '#b088b8', hemi: 1.6, fog: '#ffcfae', sea: '#4aa9c9', deep: '#5a6fc0', night: 0.25 },
  night: { top: '#121c4e', mid: '#2b4192', low: '#6f7fd0', sun: '#a9c2ff', sunI: 1.05, sky: '#7d95e6', ground: '#4a4788', hemi: 1.18, fog: '#4a62ad', sea: '#24589f', deep: '#152f74', night: 1 },
};
const ORDER = [['morning', 0], ['noon', 0.25], ['sunset', 0.62], ['night', 0.78], ['morning', 1]];

export class Sky {
  constructor(scene, terrain, { shadowSize = 2048 } = {}) {
    this.scene = scene; this.clock = 0.16; this.cur = {};
    this.hemi = new THREE.HemisphereLight('#fff', '#fff', 1); scene.add(this.hemi);
    const sun = this.sun = new THREE.DirectionalLight('#fff', 1); sun.castShadow = true; sun.shadow.mapSize.set(shadowSize, shadowSize);
    this.reach(34);
    sun.shadow.bias = -0.0002; sun.shadow.normalBias = 0.03; sun.shadow.radius = 2.2; scene.add(sun, sun.target);
    scene.fog = new THREE.Fog('#cfe', 55, 235); scene.background = null;
    this.u = { cTop: { value: col('#fff') }, cMid: { value: col('#fff') }, cLow: { value: col('#fff') }, uSun: { value: new THREE.Vector3(0.4, 0.5, 0.3) }, cSun: { value: col('#fff') }, uNight: U.night, uTime: U.time };
    const dome = this.dome = new THREE.Mesh(new THREE.SphereGeometry(420, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: this.u,
      vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * mat4( mat3( modelViewMatrix ) ) * vec4( position, 1.0 ); gl_Position = p.xyww; }',
      fragmentShader: `varying vec3 vD; uniform vec3 cTop, cMid, cLow, uSun, cSun; uniform float uNight, uTime; ${NOISE}
        void main(){ vec3 d = normalize( vD ); float h = d.y; vec3 c = mix( cLow, cMid, smoothstep( -0.02, 0.20, h ) ); c = mix( c, cTop, smoothstep( 0.16, 0.75, h ) );
          float s = max( dot( d, uSun ), 0.0 ); float disc = smoothstep( mix( 0.9972, 0.9945, uNight ), mix( 0.9980, 0.9951, uNight ), s ); c += vec3( 0.30, 0.38, 0.62 ) * uNight * ( pow( s, 60.0 ) * 0.5 + smoothstep( 0.988, 0.9952, s ) * 0.28 ); c += cSun * ( pow( s, 24.0 ) * 0.22 + pow( s, 220.0 ) * 0.4 ) ; c = mix( c, mix( vec3( 1.0, 0.97, 0.85 ), vec3( 1.0, 0.98, 0.90 ) * ( 0.90 + 0.10 * smoothstep( 0.40, 0.62, vnoise( d.xy * 34.0 + 3.0 ) ) ), uNight ), disc );
          if ( uNight > 0.05 && h > 0.0 ) { vec2 q = d.xz / ( h + 0.35 ) * 26.0; vec2 i = floor( q ); float r = h21( i ); vec2 o = vec2( h21( i + 3.1 ), h21( i + 8.7 ) ) * 0.7 + 0.15; float t = 0.6 + 0.4 * sin( uTime * 2.0 + r * 40.0 );
            c += vec3( 1.0, 0.97, 0.85 ) * smoothstep( 0.11, 0.02, length( fract( q ) - o ) ) * step( 0.72, r ) * t * uNight * smoothstep( 0.02, 0.2, h ); }
          gl_FragColor = vec4( c, 1.0 ); #include <colorspace_fragment>
        }`.replace('gl_FragColor = vec4( c, 1.0 ); #include', 'gl_FragColor = vec4( c, 1.0 );\n#include') }));
    dome.renderOrder = -10; dome.frustumCulled = false; scene.add(dome);
    this.clouds(); this.sea(terrain); this.setClock(this.clock);
  }
  clouds() {
    const r = rng(7), m = new THREE.MeshLambertMaterial({ color: '#ffffff', fog: false, emissive: '#ffffff', emissiveIntensity: 0.18 }); this.cloudMat = m; m.defines = { CC_RIM: '' };
    const shapes = [0, 1, 2].map(k => { const b = new Builder(), n = 5 + k * 2; for (let i = 0; i < n; i++) { const t = i / (n - 1) - 0.5, s = (1 - Math.abs(t) * 1.3) * 3 + 1.4; b.add(G.sph(s, 14, 10), '#fff', { p: [t * n * 2.1, s * 0.42 + (r() - 0.5), (r() - 0.5) * 3], s: [1.15, 0.72, 1] }); } b.add(G.sph(1, 14, 6), '#fff', { p: [0, 0.2, 0], s: [n * 1.35, 0.7, 2.8] }); return b.build(); });
    this.cloudSet = []; for (let i = 0; i < 20; i++) { const o = new THREE.Mesh(shapes[i % 3], m); const a = r() * 6.28, d = 130 + r() * 190; o.position.set(Math.cos(a) * d, 46 + r() * 48, Math.sin(a) * d); o.scale.setScalar(1.7 + r() * 2.6); o.rotation.y = r() * 6; this.scene.add(o); this.cloudSet.push([o, 0.4 + r() * 0.9]); }
  }
  sea(terrain) {
    this.w = { tH: { value: terrain.heightTexture() }, uTime: U.time, cSea: { value: col('#2bd') }, cDeep: { value: col('#18c') }, cSky: { value: col('#cef') }, uSize: { value: SIZE }, uSun: this.u.uSun, cSun: this.u.cSun, uNight: U.night, uPlayer: U.player, fogColor: { value: col('#cef') }, fogNear: { value: 55 }, fogFar: { value: 235 } };
    const m = new THREE.ShaderMaterial({ transparent: true, uniforms: this.w,
      vertexShader: 'varying vec3 vW; varying float vZ; uniform float uTime; void main(){ vec4 w = modelMatrix * vec4( position, 1.0 ); w.y += sin( uTime * 0.9 + w.x * 0.18 + w.z * 0.13 ) * 0.055; vW = w.xyz; vec4 mv = viewMatrix * w; vZ = - mv.z; gl_Position = projectionMatrix * mv; }',
      fragmentShader: `varying vec3 vW; varying float vZ; uniform sampler2D tH; uniform float uTime, uSize, uNight, fogNear, fogFar; uniform vec3 cSea, cDeep, cSky, uSun, cSun, fogColor, uPlayer; ${NOISE}
        float cells( vec2 p ){ vec2 i = floor( p ), f = fract( p ); float a = 1.0, b = 1.0; for ( int y = -1; y <= 1; y ++ ) for ( int x = -1; x <= 1; x ++ ) { vec2 g = vec2( x, y ); vec2 o = vec2( h21( i + g ), h21( i + g + 17.3 ) ); o = 0.5 + 0.38 * sin( uTime * 0.9 + 6.28 * o ); float d = length( g + o - f ); if ( d < a ) { b = a; a = d; } else if ( d < b ) b = d; } return b - a; }
        void main(){ vec2 w = vW.xz; vec2 uv = ( w / uSize + 0.5 ); float inside = smoothstep( 0.5, 0.40, max( abs( uv.x - 0.5 ), abs( uv.y - 0.5 ) ) ); // the shallows run out softly into the open sea
          float dep = mix( 6.0, texture2D( tH, uv * ( ${GRID}.0 / ${GRID + 1}.0 ) + 0.5 / ${GRID + 1}.0 ).r * 7.0 - 1.0, inside );
          float n = fbm( w * 0.35 + uTime * 0.05 );
          vec3 c = mix( cSea * vec3( 1.35, 1.18, 1.05 ), cSea, smoothstep( 0.1, 1.4, dep ) ); c = mix( c, cDeep, smoothstep( 1.6, 5.6, dep + ( n - 0.5 ) * 1.6 ) );
          float far = smoothstep( 90.0, 20.0, vZ );
          float ca = cells( w * 0.42 + vec2( n, -n ) ); c += vec3( 0.16, 0.20, 0.18 ) * ( 1.0 - smoothstep( 0.02, 0.09, ca ) ) * far * ( 0.35 + 0.65 * smoothstep( 4.5, 0.3, dep ) );
          vec3 V = normalize( cameraPosition - vW ); vec3 N = normalize( vec3( ( vnoise( w * 0.9 + uTime * 0.5 ) - 0.5 ) * 0.25, 1.0, ( vnoise( w * 0.9 + 9.0 - uTime * 0.4 ) - 0.5 ) * 0.25 ) );
          float fr = pow( 1.0 - max( dot( N, V ), 0.0 ), 4.0 ); c = mix( c, cSky, fr * 0.65 );
          float sp = pow( max( dot( reflect( - V, N ), uSun ), 0.0 ), 160.0 ); c += cSun * step( 0.35, sp ) * 0.55; c += vec3( 0.75, 0.80, 0.85 ) * uNight * step( 0.30, pow( max( dot( reflect( - V, normalize( N * vec3( 2.6, 1.0, 2.6 ) ) ), uSun ), 0.0 ), 38.0 ) ) * step( 0.5, vnoise( w * vec2( 2.2, 2.2 ) + uTime * 0.7 ) ) * 0.7;
          // foam: a solid lip at the shore and two rolling lines behind it
          float sh = dep + ( n - 0.5 ) * 0.55; float lip = 1.0 - smoothstep( 0.10, 0.16, sh - 0.05 * sin( uTime * 1.3 + w.x * 0.2 ) );
          float roll = fract( uTime * 0.16 + n * 0.3 ); float ln = abs( sh - ( 1.25 - roll * 1.15 ) ); float l1 = ( 1.0 - smoothstep( 0.05, 0.085, ln ) ) * smoothstep( 0.0, 0.25, roll ) * step( 0.36, vnoise( w * 0.8 + 3.0 ) );
          float pd = length( w - uPlayer.xz ); float rp = ( uPlayer.y < 0.35 && uPlayer.y > -3.0 ) ? ( 1.0 - smoothstep( 0.05, 0.10, abs( fract( pd * 0.8 - uTime * 1.1 ) - 0.5 ) * 0.5 ) ) * smoothstep( 2.6, 0.6, pd ) : 0.0;
          float fo = clamp( max( max( lip, l1 * 0.85 ), rp * 0.7 ), 0.0, 1.0 ); c = mix( c, mix( vec3( 1.0 ), vec3( 0.72, 0.80, 1.0 ), uNight ), fo );
          float a = mix( 0.6, 1.0, smoothstep( 0.0, 2.6, dep ) ); a = max( a, fo ); 
          c = mix( c, fogColor, smoothstep( fogNear, fogFar, vZ ) );
          gl_FragColor = vec4( c, a );
          #include <colorspace_fragment>
        }` });
    const g = new THREE.CircleGeometry(520, 64); g.rotateX(-Math.PI / 2); const o = this.water = new THREE.Mesh(g, m); o.renderOrder = 1; o.frustumCulled = false; this.scene.add(o);
  }
  reach(n) { this.span = n; const c = this.sun.shadow.camera; Object.assign(c, { left: -n, right: n, top: n, bottom: -n, near: 35, far: 145 }); c.updateProjectionMatrix(); }
  setClock(t) {
    this.clock = ((t % 1) + 1) % 1; let i = 0; while (i < ORDER.length - 2 && this.clock >= ORDER[i + 1][1]) i++;
    const a = DAY[ORDER[i][0]], b = DAY[ORDER[i + 1][0]], k = smooth(0.35, 1, (this.clock - ORDER[i][1]) / (ORDER[i + 1][1] - ORDER[i][1]));
    const mc = (o, key) => o.set(a[key]).lerp(_c.set(b[key]), k), mn = key => lerp(a[key], b[key], k);
    mc(this.u.cTop.value, 'top'); mc(this.u.cMid.value, 'mid'); mc(this.u.cLow.value, 'low'); mc(this.u.cSun.value, 'sun');
    mc(this.sun.color, 'sun'); this.sun.intensity = mn('sunI'); mc(this.hemi.color, 'sky'); mc(this.hemi.groundColor, 'ground'); this.hemi.intensity = mn('hemi');
    mc(this.scene.fog.color, 'fog'); this.w.fogColor.value.copy(this.scene.fog.color); mc(this.w.cSea.value, 'sea'); mc(this.w.cDeep.value, 'deep'); this.w.cSky.value.copy(this.u.cMid.value); U.skyTint.value.copy(this.u.cMid.value);
    U.night.value = mn('night'); this.night = U.night.value; mc(this.cloudMat.color, 'low'); this.cloudMat.color.lerp(_c.set('#fff'), 0.72 * (1 - this.night)); this.cloudMat.emissiveIntensity = lerp(0.2, 0.03, this.night);
    const az = lerp(-0.9, 0.9, this.clock * 1.2) + 0.55, el = this.night > 0.9 ? 0.52 : lerp(0.95, 0.5, smooth(0.3, 0.7, this.clock)); this.dir = this.dir || new THREE.Vector3(); this.dir.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).normalize(); this.u.uSun.value.copy(this.dir);
  }
  update(dt, focus, cam) {
    this.cloudSet.forEach(([o, v]) => { o.position.x += v * dt; if (o.position.x > 330) o.position.x = -330; });
    // keep the shadow box on the player, snapped to texels so edges do not crawl
    const texel = this.span * 2 / this.sun.shadow.mapSize.x, f = _v.copy(focus); this.sun.target.position.copy(f); this.sun.position.copy(f).addScaledVector(this.dir, 90);
    this.sun.updateMatrixWorld(); this.sun.target.updateMatrixWorld(); _m.lookAt(this.sun.position, this.sun.target.position, UP); _i.copy(_m).invert(); f.applyMatrix4(_i); f.x = Math.round(f.x / texel) * texel; f.y = Math.round(f.y / texel) * texel; f.applyMatrix4(_m);
    this.sun.target.position.copy(f); this.sun.position.copy(f).addScaledVector(this.dir, 90);
    if (cam) { this.dome.position.copy(cam.position); this.water.position.set(cam.position.x, 0, cam.position.z); }
  }
}
const _c = new THREE.Color(), _v = new THREE.Vector3(), _m = new THREE.Matrix4(), _i = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0);
