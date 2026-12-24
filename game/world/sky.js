// The sky over the island, and the light of the day. The sun goes its way from east to west, the moon after it, and gfx/air.js says what
// that does to the air. Everything else (the land, the haze, the sea, the clouds) takes its light from there.
import { THREE, U, NOISE, Air, lerp, smooth, col } from '../gfx/core.js';
import { AIR, SOFT, airUniforms } from '../gfx/light.js';
import { Clouds, PANO } from './clouds.js';
import { sea } from './sea.js';

const RAD = Math.PI / 180;
// the time of day (0 morning, 0.25 noon, 0.62 sunset, 0.78 night), then: how high the sun stands and where (degrees, 0 is south, + is east), how much night it is, and how wide the eye opens
const DAY = [[0, 21, 62, 0, 1.0], [0.1, 38, 44, 0, 0.92], [0.26, 54, 12, 0, 0.88], [0.45, 38, -34, 0, 0.92], [0.55, 17, -56, 0.06, 1.02], [0.60, 7.5, -64, 0.22, 1.36], [0.645, 3.2, -68, 0.40, 1.72], [0.695, 0.6, -73, 0.60, 2.05], [0.735, -5, -78, 0.86, 2.2], [0.78, -12, -84, 1, 2.3], [0.93, -12, 88, 1, 2.3], [0.955, -5, 82, 0.8, 1.9], [0.975, 3, 76, 0.4, 1.3], [1, 21, 62, 0, 1.0]];
const MOON = [[0.72, -4, 70], [0.78, 24, 48], [0.86, 44, 18], [0.94, 30, -22], [0.965, -2, -40]];
const along = (l, t) => { let i = 0; while (i < l.length - 2 && t >= l[i + 1][0]) i++; const a = l[i], b = l[i + 1], k = Math.max(0, Math.min(1, (t - a[0]) / (b[0] - a[0]))); return a.map((v, n) => lerp(v, b[n], k)); };

export class Sky {
  constructor(scene, terrain, { shadowSize = 2048, clouds = U.fine.value ? 1536 : 512 } = {}) {
    this.scene = scene; this.clock = 0.16; this.air = new Air(); this.air.sea = 0; const lamp = () => { const l = new THREE.DirectionalLight('#fff', 1); l.castShadow = true; scene.add(l, l.target); return l; };
    // two shadow maps for one sun: a fine one round the pet, drawn for every picture, and a wide one of the whole island, drawn afresh only when the sun has moved on
    const sun = this.sun = lamp(); sun.shadow.mapSize.set(shadowSize, shadowSize); this.reach(34); sun.shadow.bias = -0.00025; sun.shadow.normalBias = 0.035; sun.shadow.radius = 1.6;
    const far = this.farSun = lamp(); far.color.set(0); far.shadow.mapSize.set(2048, 2048); Object.assign(far.shadow.camera, { left: -125, right: 125, top: 125, bottom: -125, near: 40, far: 420 }); far.shadow.bias = -0.0011; far.shadow.normalBias = 0.22; far.shadow.radius = 1.1; far.shadow.autoUpdate = false; far.shadow.needsUpdate = true; this.farDir = new THREE.Vector3(0, -1, 0);
    scene.fog = null; scene.background = null; this.clouds = new Clouds(clouds); this.dir = new THREE.Vector3(0, 1, 0); this.disc = { value: new THREE.Vector3(0, 1, 0) }; this.moon = { value: new THREE.Vector3(0, -1, 0) };
    this.u = { cTop: { value: col('#fff') }, cMid: { value: col('#fff') }, cLow: { value: col('#fff') }, cSun: { value: col('#fff') } }; // the colours of the sky for the windows of the clubhouse
    this.cu = { tCloud: { value: this.clouds.tex }, cCloudSun: { value: new THREE.Vector3() }, cCloudSky: { value: new THREE.Vector3() } };
    const dome = this.dome = new THREE.Mesh(new THREE.SphereGeometry(420, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { ...airUniforms(), ...this.cu, uDisc: this.disc, uMoon: this.moon, uNight: U.night, uTime: U.time },
      vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * mat4( mat3( modelViewMatrix ) ) * vec4( position, 1.0 ); gl_Position = p.xyww; }',
      fragmentShader: `varying vec3 vD; uniform vec3 uDisc, uMoon; uniform float uNight, uTime; ${AIR} ${NOISE} ${CLOUDY}
        void main(){ vec3 d = normalize( vD ); float h = d.y; vec3 c = airSky( vec3( d.x, max( h, 0.0 ), d.z ) );
          if ( uNight > 0.3 && h > 0.0 ) { // stars: many faint ones, a few bright, and the milky way
            float n = smoothstep( 0.3, 0.95, uNight ), band = exp( - pow( ( d.x * 0.62 + d.y * 0.42 - d.z * 0.30 ) * 2.6, 2.0 ) ); c += vec3( 0.0085, 0.0080, 0.0105 ) * n * band * ( 0.25 + 1.5 * pow( fbm( d.xz * 7.0 + d.y * 4.0 ), 2.0 ) ) * smoothstep( 0.02, 0.35, h );
            for ( int k = 0; k < 2; k ++ ) { vec2 q = d.xz / ( h + 0.42 ) * ( k == 0 ? 44.0 : 105.0 ), i = floor( q ); float r = h21( i + float( k ) * 31.0 ); vec2 o = vec2( h21( i + 3.1 ), h21( i + 8.7 ) ) * 0.7 + 0.15; float m = pow( h21( i + 5.5 ), k == 0 ? 7.0 : 3.0 ) * ( k == 0 ? 1.0 : 0.10 ), tw = 0.78 + 0.22 * sin( uTime * ( 2.0 + r * 3.0 ) + r * 60.0 ); float l = length( fract( q ) - o ); c += mix( vec3( 1.0, 0.86, 0.70 ), vec3( 0.74, 0.86, 1.0 ), h21( i + 1.7 ) ) * ( m * 0.9 + 0.012 ) * smoothstep( 0.085, 0.0, l ) * step( 0.45, r + band * 0.3 * float( k ) ) * n * tw * smoothstep( 0.0, 0.25, h ); } }
          float s = dot( d, uDisc ); if ( s > 0.9994 ) c += uSunTint * 42.0 * smoothstep( 0.99982, 0.99989, s ) * ( 1.0 - uNight );
          float mr = 0.036, md = acos( min( dot( d, uMoon ), 1.0 ) ); if ( uNight > 0.3 && md < mr * 1.02 ) { // the moon, nearly full, with its seas and craters
            vec3 x = normalize( cross( vec3( 0.0, 1.0, 0.0 ), uMoon ) ), y = cross( uMoon, x ); vec2 p = vec2( dot( d, x ), dot( d, y ) ) / mr; float l = min( dot( p, p ), 1.0 ), z = sqrt( 1.0 - l ); vec3 n = vec3( p, z ); float seas = smoothstep( 0.42, 0.60, fbm( p * 1.6 + 5.2 ) ), rough = fbm( p * 9.0 + 2.0 ); float lit = smoothstep( -0.05, 0.35, dot( n, normalize( vec3( 0.62, 0.25, 0.74 ) ) ) );
            c = mix( c, vec3( 0.95, 0.93, 0.86 ) * ( 0.62 + 0.30 * rough - 0.27 * seas ) * lit * 0.72 + c * 0.4, smoothstep( 1.0, 0.95, length( p ) ) * smoothstep( 0.3, 0.6, uNight ) ); }
          c = cloudy( c, d ); gl_FragColor = vec4( c, 1.0 );
          #include <colorspace_fragment>
          gl_FragColor.rgb += ( h21( gl_FragCoord.xy + fract( uTime ) ) - 0.5 ) / 200.0;
        }` })); dome.renderOrder = -10; dome.frustumCulled = false; scene.add(dome);
    this.water = sea(terrain, this); scene.add(this.water); this.setClock(this.clock);
  }
  reach(n) { this.span = n; const c = this.sun.shadow.camera; Object.assign(c, { left: -n, right: n, top: n, bottom: -n, near: 10, far: 190 }); c.updateProjectionMatrix(); }
  setClock(t) {
    this.clock = ((t % 1) + 1) % 1; const [, el, az, night, eye] = along(DAY, this.clock), [, mel, maz] = along(MOON, this.clock), byMoon = el <= -9; U.night.value = this.night = night; this.eye = eye;
    const e = (byMoon ? mel : el) * RAD, a = (byMoon ? maz : az) * RAD, n = smooth(0.35, 1, night), up = byMoon ? smooth(-1, 14, mel) : 1, warm = smooth(19, 3, el); /* the film is made for noon, so the evening comes out as golden as it feels */ // at night the air has a faint light of its own, so nothing is ever black
    this.air.real(Math.max(e, -0.16), a, { power: byMoon ? 0.62 * up : 4.7, tint: byMoon ? [0.70, 0.84, 1.12] : [lerp(1.03, 1.42, warm), lerp(0.985, 1.02, warm), lerp(0.93, 0.66, warm)], haze: byMoon ? 0.8 : lerp(1.15, 1.9, smooth(30, 6, el)), glow: [0.010 * n, 0.0175 * n, 0.041 * n], ground: U.snow.value ? [0.42, 0.44, 0.48] : [0.17, 0.19, 0.11] });
    const k = byMoon ? 1 : smooth(-0.6, 3, el), s = this.air.sun; this.sun.color.setRGB(s[0] * k, s[1] * k, s[2] * k); this.sun.intensity = 1; this.air.cover = byMoon ? 0.25 : 0.62; const hz = lerp(0.00082, 0.0015, smooth(24, 4, el)); this.air.haze.set(hz * 0.55, hz * 0.85, hz * 1.45, 75);
    const low = Math.max(e, 7 * RAD); this.dir.set(Math.sin(a) * Math.cos(low), Math.sin(low), Math.cos(a) * Math.cos(low)); this.disc.value.copy(this.air.dir); this.moon.value.set(Math.sin(maz * RAD) * Math.cos(mel * RAD), Math.sin(mel * RAD), Math.cos(maz * RAD) * Math.cos(mel * RAD));
    const d = this.air.data, at = (i, j) => { const q = (j * 48 + i) * 4; return [d[q], d[q + 1], d[q + 2]]; }, ex = 1.15 * eye, put = (c, v, f = 1) => c.setRGB(...v.map(x => Math.min(1, x * ex * f))); put(this.u.cTop.value, at(30, 26), 1.5); put(this.u.cMid.value, at(30, 13)); put(this.u.cLow.value, at(20, 3)); put(this.u.cSun.value, s, 0.3); U.skyTint.value.copy(this.u.cMid.value);
    const sh = this.air.sh; this.cu.cCloudSun.value.set(...s).multiplyScalar(k * 0.30); this.cu.cCloudSky.value.copy(sh[0]).multiplyScalar(0.62).addScaledVector(sh[1], 0.12);
  }
  // the near map follows the pet, snapped to its own dots so edges do not crawl. The wide one waits until the sun has moved a little
  update(dt, focus, cam) {
    const aim = (l, f, back, texel) => { l.target.position.copy(f); l.position.copy(f).addScaledVector(this.dir, back); l.updateMatrixWorld(); l.target.updateMatrixWorld(); if (!texel) return; _m.lookAt(l.position, l.target.position, UP); _i.copy(_m).invert(); f.applyMatrix4(_i); f.x = Math.round(f.x / texel) * texel; f.y = Math.round(f.y / texel) * texel; f.applyMatrix4(_m); l.target.position.copy(f); l.position.copy(f).addScaledVector(this.dir, back); };
    aim(this.sun, _v.copy(focus), 95, this.span * 2 / this.sun.shadow.mapSize.x); if (this.farDir.dot(this.dir) < 0.99985) { this.farDir.copy(this.dir); aim(this.farSun, _v.set(0, 6, 0), 230); this.farSun.shadow.needsUpdate = true; }
    if (cam) { this.dome.position.copy(cam.position); this.water.position.set(cam.position.x, 0, cam.position.z); }
  }
}
// the panorama of clouds over any sky colour
export const CLOUDY = /* glsl */`uniform sampler2D tCloud; uniform vec3 cCloudSun, cCloudSky; ${PANO}
vec3 cloudy( vec3 c, vec3 d ) { if ( d.y <= 0.0 ) return c; vec4 k = texture2D( tCloud, panoAt( d ) ); float nu = dot( d, uSunDir ), edge = 1.0 + 2.6 * pow( max( nu, 0.0 ), 9.0 ) * k.a; vec3 l = k.r * cCloudSun * edge + k.g * cCloudSky; float far = exp( - 0.018 / max( d.y, 0.004 ) ); return c * k.a + mix( c * ( 1.0 - k.a ), l, far ); }`;
const _v = new THREE.Vector3(), _m = new THREE.Matrix4(), _i = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0);
