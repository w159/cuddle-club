// How light falls on things. Every solid thing in the game is drawn with the one shader below. It follows what light really does:
// - the sun is a small, strong light with shadows; rough things scatter it and smooth things mirror it (the GGX model, as in films and big games)
// - the sky lights everything else, by direction, from the same air that is seen above (gfx/air.js)
// - whatever is far away fades into that air, and whatever lies under water loses its red
// - the picture is exposed like a photograph, so bright things glow and do not burn out
// Lambert materials all over the game get this shader without knowing it. Matter (wood, stone, cloth) comes from gfx/matter.js.
import * as THREE from '../vendor/three.js';
import { AW, AH, sky, soft } from './air.js';

// ---------- what the shaders know about the world: one set, shared by all of them ----------
const V3 = (x = 0, y = 0, z = 0) => ({ value: new THREE.Vector3(x, y, z) }), num = v => ({ value: v });
export const U = {
  time: num(0), wind: num(1), eye: V3(), player: V3(0, -100, 0), skyTint: { value: new THREE.Color('#cfeaff') },
  night: num(0),
  lamp: num(0), // how strongly the lamps shine: 0 by day and inside
  bulb: num(1), // the light of things that glow, against how wide the eye is open
  isle: num(null), // the light map of the island being drawn, see world/glow.js
  isleS: num(264), // how many metres that map is wide
  tile: num(null), // soft noise that repeats
  snow: num(0), // how much snow lies on the green and the woods: 0 none, 1 deep (world/season.js)
  air: num(null), sh: { value: Array.from({ length: 9 }, () => new THREE.Vector3()) }, // the sky as a picture, and its soft light
  sunDir: V3(0.4, 0.7, 0.4), sunAz: { value: new THREE.Vector2(0, 1) }, sunTint: V3(1, 1, 1), back: V3(0.1, 0.1, 0.1), // where the sun is, its colour, and what the ground throws back
  haze: { value: new THREE.Vector4(0, 0, 0, 0) }, // how much red, green and blue the air takes away in each metre, and how high it lies
  cover: num(0), // how dark the shade of the clouds is that drifts over the land
  sea: num(-1000), // how high the water stands here
  mat: num(null), matN: num(null), leaf: num(null), fine: num(1), shade: num(1), fur: num(14), // the pictures of matter (gfx/matter.js), and whether there is strength for the small things
};

// ---------- one sky with its light: the island's, the Drift's, a room's ----------
const half = v => THREE.DataUtils.toHalfFloat(Math.min(65000, v));
export class Air {
  constructor() { this.data = new Float32Array(AW * AH * 4); this.bits = new Uint16Array(AW * AH * 4); const t = this.tex = new THREE.DataTexture(this.bits, AW, AH, THREE.RGBAFormat, THREE.HalfFloatType); t.magFilter = t.minFilter = THREE.LinearFilter; this.sh = Array.from({ length: 9 }, () => new THREE.Vector3()); this.dir = new THREE.Vector3(0, 1, 0); this.az = new THREE.Vector2(0, 1); this.tint = new THREE.Vector3(1, 1, 1); this.back = new THREE.Vector3(); this.haze = new THREE.Vector4(); this.sun = [0, 0, 0]; this.cover = 0; this.sea = -1000; }
  // from the real air: el, az: where the sun or the moon stands
  real(el, az, o) { const r = sky(el, { ...o, data: this.data }); return this.take(r.sun, r.sh, el, az); }
  // from a sky that is made up: at(height 0..1, away from the sun 0..1) gives [r, g, b]
  dream(at, sun, el, az, ground) { const d = this.data; for (let j = 0; j < AH; j++) for (let i = 0; i < AW; i++) { const v = j / (AH - 1), c = at(Math.sin(v * v * Math.PI / 2), i / (AW - 1)); d.set([c[0], c[1], c[2], 0], (j * AW + i) * 4); } return this.take(sun, soft(d, sun, el, ground), el, az); }
  take(sun, s, el, az) { this.sun = sun; const k = Math.max(...sun) || 1; this.tint.set(...sun.map(v => v / k)); this.back.set(...s.back); for (let n = 0; n < 9; n++) this.sh[n].fromArray(s.sh, n * 3); this.az.set(Math.sin(az), Math.cos(az)); this.dir.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)); const b = this.bits, d = this.data; for (let i = 0; i < d.length; i++) b[i] = half(d[i]); this.tex.needsUpdate = true; return this; }
}
export const ROOM = new Air(); ROOM.dream(h => { const k = 0.35 + 0.5 * h; return [k, k * 0.97, k * 0.92]; }, [0, 0, 0], 0.8, 0.4, [0.3, 0.26, 0.22]); // indoors: soft light from above
// every picture is drawn in the air of the scene it belongs to
export function wear(a = ROOM) { U.air.value = a.tex; U.sh.value = a.sh; U.sunDir.value = a.dir; U.sunAz.value = a.az; U.sunTint.value = a.tint; U.back.value = a.back; U.haze.value = a.haze; U.cover.value = a.cover; U.sea.value = a.sea; }

export function expose(r, eye) { r.toneMappingExposure = eye; U.bulb.value = 1 / eye; }

// ---------- pieces for any shader ----------
export const AIR = /* glsl */`
#define LIGHT_OF_DAY
uniform sampler2D tAir; uniform vec3 uSunDir, uSunTint, uBack; uniform vec2 uSunAz; uniform vec4 uHaze;
float hazeGlow( float nu ) { const float g = 0.76; float k = 1.0 + g * g - 2.0 * g * nu; return ( 1.0 - g * g ) / ( 12.566 * k * sqrt( k ) ); }
vec3 airSky( vec3 d ) { // the light that comes from a direction of the sky, clouds and the sun's own disc left out
  float y = clamp( d.y, 0.0, 1.0 ), l = length( d.xz ); float c = l > 1e-4 ? dot( d.xz / l, uSunAz ) : 0.0;
  vec4 s = texture2D( tAir, vec2( ( acos( clamp( c, -1.0, 1.0 ) ) / 3.14159265 * ${AW - 1}.0 + 0.5 ) / ${AW}.0, ( sqrt( asin( y ) / 1.5707963 ) * ${AH - 1}.0 + 0.5 ) / ${AH}.0 ) );
  return s.rgb + s.a * uSunTint * hazeGlow( dot( d, uSunDir ) ) * 0.8;
}
// far things fade into the air between: blue goes first, and what comes in is the light of the sky low down in that direction
vec3 inAir( vec3 c, vec3 w, vec3 eye ) {
  vec3 v = w - eye; float d = length( v ); if ( uHaze.w <= 0.0 ) return c; vec3 r = v / max( d, 1e-3 );
  float low = clamp( ( exp( - max( eye.y, 0.0 ) / uHaze.w ) + exp( - max( w.y, 0.0 ) / uHaze.w ) ) * 0.5, 0.0, 1.0 ); vec3 t = exp( - uHaze.rgb * d * low );
  return c * t + airSky( normalize( vec3( r.x, max( r.y, 0.0 ) * 0.6 + 0.035, r.z ) ) ) * ( 1.0 - t );
}`;
export const SOFT = /* glsl */`
uniform vec3 uSH[ 9 ];
vec3 softLight( vec3 n ) { return max( uSH[0] + uSH[1] * n.y + uSH[2] * n.z + uSH[3] * n.x + uSH[4] * n.x * n.y + uSH[5] * n.y * n.z + uSH[6] * ( 3.0 * n.z * n.z - 1.0 ) + uSH[7] * n.x * n.z + uSH[8] * ( n.x * n.x - n.y * n.y ), vec3( 0.0 ) ); }`;
export const airUniforms = () => ({ tAir: U.air, uSunDir: U.sunDir, uSunTint: U.sunTint, uBack: U.back, uSunAz: U.sunAz, uHaze: U.haze, uSH: U.sh });

// ---------- the film: turns light into colours a screen can show, like a good camera ----------
const CH = THREE.ShaderChunk;
CH.tonemapping_pars_fragment = /* glsl */`
#ifndef saturate
#define saturate( a ) clamp( a, 0.0, 1.0 )
#endif
uniform float toneMappingExposure;
vec3 film( vec3 c ) { // a curve with a soft foot and shoulder on each colour, and part of the way on the brightness alone, so red stays red
  c = max( c * toneMappingExposure, 0.0 ); float l = dot( c, vec3( 0.2126, 0.7152, 0.0722 ) );
  vec3 a = c * ( 2.51 * c + 0.03 ) / ( c * ( 2.43 * c + 0.59 ) + 0.14 ); float m = l * ( 2.51 * l + 0.03 ) / ( l * ( 2.43 * l + 0.59 ) + 0.14 ); vec3 b = c * ( m / max( l, 1e-4 ) );
  float w = max( b.r, max( b.g, b.b ) ); b = mix( b, vec3( m ), smoothstep( 0.8, 2.2, w ) ); return saturate( mix( a, b, 0.42 ) );
}
vec3 LinearToneMapping( vec3 c ) { return film( c ); } vec3 ReinhardToneMapping( vec3 c ) { return film( c ); } vec3 CineonToneMapping( vec3 c ) { return film( c ); } vec3 ACESFilmicToneMapping( vec3 c ) { return film( c ); } vec3 AgXToneMapping( vec3 c ) { return film( c ); } vec3 NeutralToneMapping( vec3 c ) { return film( c ); } vec3 CustomToneMapping( vec3 c ) { return film( c ); }`;
// small shaders of our own only name the second of these two steps, so it does both. Those that work with real light (they use AIR) go
// through the film; sparks, halos and signs are colours already
const enc = CH.colorspace_fragment, tone = CH.tonemapping_fragment; CH.tonemapping_fragment = ''; CH.colorspace_fragment = `#if defined( LAMBERT ) || defined( LIGHT_OF_DAY )\n${tone}\n#endif\n${enc}`; CH.fog_fragment = '';

// ---------- the one shader for solid things ----------
CH.fog_pars_vertex += '\n#ifdef LAMBERT\nvarying vec3 vWorld;\n#endif\n';
CH.fog_vertex += `
#ifdef LAMBERT
	{ vec4 iw = vec4( transformed, 1.0 );
	#ifdef USE_INSTANCING
		iw = instanceMatrix * iw;
	#endif
	vWorld = ( modelMatrix * iw ).xyz; }
#endif
`;
const LIT = /* glsl */`
#define LAMBERT
uniform vec3 diffuse, emissive; uniform float opacity;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphatest_pars_fragment>
#include <emissivemap_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <shadowmap_pars_fragment>
#include <clipping_planes_pars_fragment>
varying vec3 vWorld, vViewPosition; uniform sampler2D tIsle, tTile; uniform float uLamp, uBulb, uSnow, uIsleS, uCover, uSea, uTime, uFine, uShade;
#ifdef CC_BARE
#define FINE false
#define SHINY ( rough < 0.45 )
#else
#define SHINY true
#define FINE ( uFine > 0.5 )
#endif
${AIR} ${SOFT}
#include <matter_pars>
#ifndef ROUGH
#define ROUGH 0.78
#endif
#ifndef METAL
#define METAL 0.0
#endif
#ifdef USE_SHADOWMAP
// nine soft looks at the shadow map, close together: smooth edges without grain
float shadeAt( sampler2DShadow m, vec2 size, float bias, float wide, vec4 q ) {
  vec3 c = q.xyz / q.w; c.z += bias; if ( c.x < 0.0 || c.x > 1.0 || c.y < 0.0 || c.y > 1.0 || c.z > 1.0 ) return 1.0; vec2 t = wide / size;
  return ( texture( m, c ) * 4.0 + ( texture( m, c + vec3( t.x, 0.0, 0.0 ) ) + texture( m, c - vec3( t.x, 0.0, 0.0 ) ) + texture( m, c + vec3( 0.0, t.y, 0.0 ) ) + texture( m, c - vec3( 0.0, t.y, 0.0 ) ) ) * 2.0
    + texture( m, c + vec3( t, 0.0 ) ) + texture( m, c + vec3( - t, 0.0 ) ) + texture( m, c + vec3( t.x, - t.y, 0.0 ) ) + texture( m, c + vec3( - t.x, t.y, 0.0 ) ) ) / 16.0;
}
#endif
float sunSeen() { // how much of the sun this spot sees: the fine map round the pet, the wide one for the rest of the land, and the clouds
  float s = 1.0;
  #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
    if ( receiveShadow && uShade > 0.5 ) {
      DirectionalLightShadow a = directionalLightShadows[ 0 ]; vec3 c = vDirectionalShadowCoord[ 0 ].xyz / vDirectionalShadowCoord[ 0 ].w; vec2 e = abs( c.xy - 0.5 ) * 2.0; float out0 = smoothstep( 0.86, 0.98, max( e.x, e.y ) );
      if ( out0 < 1.0 ) s = shadeAt( directionalShadowMap[ 0 ], a.shadowMapSize, a.shadowBias, a.shadowRadius, vDirectionalShadowCoord[ 0 ] );
      #if NUM_DIR_LIGHT_SHADOWS > 1
        if ( out0 > 0.0 ) { DirectionalLightShadow b = directionalLightShadows[ 1 ]; s = mix( s, shadeAt( directionalShadowMap[ 1 ], b.shadowMapSize, b.shadowBias, b.shadowRadius, vDirectionalShadowCoord[ 1 ] ), out0 ); }
      #else
        s = mix( s, 1.0, out0 );
      #endif
    }
  #endif
  if ( uCover > 0.0 ) s *= 1.0 - uCover * smoothstep( 0.50, 0.68, texture2D( tTile, ( vWorld.xz + uSunAz * vWorld.y ) / 190.0 + vec2( uTime * 0.0042, uTime * 0.0016 ) ).a );
  return s;
}
// what a smooth or rough surface mirrors of all that is around it, in one go (after Karis)
vec2 gleam( float r, float nv ) { vec4 q = r * vec4( -1.0, -0.0275, -0.572, 0.022 ) + vec4( 1.0, 0.0425, 1.04, -0.04 ); float a = min( q.x * q.x, exp2( -9.28 * nv ) ) * q.x + q.y; return vec2( -1.04, 1.04 ) * a + q.zw; }
void main() {
  vec4 diffuseColor = vec4( diffuse, opacity ); vec3 totalEmissiveRadiance = emissive; float rough = ROUGH, metal = METAL, occ = 1.0, thin = 0.0, spark = 0.0; vec3 through = vec3( 0.0 );
  #include <clipping_planes_fragment>
  #include <map_fragment>
  #include <color_fragment>
  #include <alphatest_fragment>
  #include <normal_fragment_begin>
  #include <normal_fragment_maps>
  #include <matter_fragment>
  #include <emissivemap_fragment>
  vec3 V = normalize( vViewPosition ), wN = inverseTransformDirection( normal, viewMatrix ), wV = inverseTransformDirection( V, viewMatrix );
  vec4 isl = texture2D( tIsle, vWorld.xz / uIsleS + 0.5 ); float up = vWorld.y - ( isl.b * 64.0 - 8.0 );
  #include <weather_fragment>
  occ *= 1.0 - isl.g * 0.62 * ( 1.0 - smoothstep( 0.0, 2.2, up ) );
  #ifdef CC_BARE
    metal = 0.0;
  #endif
  vec3 dif = diffuseColor.rgb * ( 1.0 - metal ), F0 = mix( vec3( 0.04 ), diffuseColor.rgb, metal ), sum = vec3( 0.0 ); float nv = clamp( dot( normal, V ), 0.0, 1.0 ) + 1e-4, a2 = max( rough * rough, 0.012 ); a2 *= a2; // rough: as an eye would say it
  // the sun, or whatever lamp the room has
  #if NUM_DIR_LIGHTS > 0
    float seen = sunSeen();
    #pragma unroll_loop_start
    for ( int i = 0; i < NUM_DIR_LIGHTS; i ++ ) {
      { vec3 L = directionalLights[ i ].direction, E = directionalLights[ i ].color; float ndl = dot( normal, L ), d = clamp( ndl, 0.0, 1.0 ), s = UNROLLED_LOOP_INDEX == 0 ? seen : 1.0;
      #ifdef CC_BARE
        sum += E * s * d * dif * RECIPROCAL_PI; if ( thin + ndl < 0.0 ) sum += E * s * through * ( - ndl ) * 0.45 * RECIPROCAL_PI;
      #else
      vec3 H = normalize( L + V ); float nh = clamp( dot( normal, H ), 0.0, 1.0 ), vh = clamp( dot( V, H ), 0.0, 1.0 ), k = nh * nh * ( a2 - 1.0 ) + 1.0, D = a2 / ( 3.14159 * k * k ), G = 0.5 / ( d * sqrt( nv * nv * ( 1.0 - a2 ) + a2 ) + nv * sqrt( d * d * ( 1.0 - a2 ) + a2 ) + 1e-5 ); vec3 F = F0 + ( 1.0 - F0 ) * pow( 1.0 - vh, 5.0 );
      sum += E * s * d * ( dif * RECIPROCAL_PI * ( 1.0 - F ) + min( D * G, 60.0 ) * F );
      #ifdef CC_THIN // leaves and petals: the sun shines through from behind
        sum += E * s * through * ( clamp( - ndl * 0.8 + 0.25, 0.0, 1.0 ) * 0.55 + pow( clamp( dot( V, - L ), 0.0, 1.0 ), 5.0 ) * 0.9 ) * RECIPROCAL_PI;
      #endif
      #endif
      }
    }
    #pragma unroll_loop_end
  #endif
  #ifdef CC_BARE // drawn by hand: no mirrors, only soft light
    #if NUM_HEMI_LIGHTS > 0
      sum += dif * RECIPROCAL_PI * getHemisphereLightIrradiance( hemisphereLights[ 0 ], normal ) * occ;
    #else
      sum += dif * RECIPROCAL_PI * softLight( wN ) * occ * 1.08;
    #endif
  #else
  sum *= 1.0 + spark; // crystals of snow that throw the sun at the eye
  // the sky, and the light that comes back from the ground
  vec3 R = reflect( - wV, wN ), soft, mir; vec2 gm = gleam( rough, nv );
  #if NUM_HEMI_LIGHTS > 0
    soft = getHemisphereLightIrradiance( hemisphereLights[ 0 ], normal ); mir = getHemisphereLightRadiance( hemisphereLights[ 0 ], reflect( - V, normal ), rough ) * ( 1.0 + 2.2 * smoothstep( 0.55, 0.85, R.y ) * ( 1.0 - rough ) );
  #else
    soft = softLight( wN ); vec3 dull = softLight( R ) * RECIPROCAL_PI; mir = ! SHINY || rough > 0.82 ? dull : mix( mix( uBack, airSky( vec3( R.x, max( R.y, 0.0 ), R.z ) ), smoothstep( - 0.12 - rough * 0.4, 0.05 + rough * 0.4, R.y ) ), dull, smoothstep( 0.25, 0.82, rough ) );
  #endif
  float hide = clamp( pow( nv + occ, 1.0 + 3.0 * ( 1.0 - rough ) ) - 1.0 + occ, 0.0, 1.0 );
  sum += dif * RECIPROCAL_PI * soft * occ * ( 1.0 + occ * 0.0 ) + mir * ( F0 * gm.x + gm.y ) * hide;
  #ifdef CC_THIN
    sum += through * RECIPROCAL_PI * softLight( - wN ) * 0.45 * occ;
  #endif
  #endif
  // lamps: painted into the light map, so a hundred of them cost the same as one
  #ifdef CC_RIM
    vec3 teal = vec3( 0.66, 0.72, 0.80 ); // on pets and things the magic light is pale: teal turns an orange cat green
  #else
    vec3 teal = vec3( 0.12, 0.86, 0.76 );
  #endif
  sum += dif * ( vec3( 1.0, 0.50, 0.17 ) * isl.r * 0.62 + teal * isl.a * 0.30 ) * uLamp * ( 1.0 - smoothstep( 1.8, 6.0, up ) ) * ( 0.72 + 0.28 * dot( normal, normalize( vec3( 0.0, 0.55, 0.85 ) ) ) ) * occ;
  sum += totalEmissiveRadiance * uBulb; // a lamp looks as bright to a wide open eye as to a narrow one, so it is told in what the picture shows
  #include <water_fragment>
  #ifdef CC_BARE
    if ( uHaze.w > 0.0 ) { vec3 v = vWorld - cameraPosition; float d = length( v ); vec3 h = uHaze.rgb * d * 0.9, t = 1.0 / ( 1.0 + h + h * h * 0.5 ); v /= max( d, 1e-3 ); sum = sum * t + softLight( vec3( v.x, 0.25, v.z ) ) * RECIPROCAL_PI * ( 1.0 - t ); }
  #else
    sum = inAir( sum, vWorld, cameraPosition );
  #endif
  gl_FragColor = vec4( sum, diffuseColor.a );
  #ifdef OPAQUE
    gl_FragColor.a = 1.0;
  #endif
  #include <colorspace_fragment>
  #include <premultiplied_alpha_fragment>
  #include <dithering_fragment>
}`;
// Snow settles on whatever looks up at the sky, but never on the beach or in the canyon.
CH.weather_fragment = /* glsl */`
#ifdef CC_SNOW
{ float sk = uSnow * ( 1.0 - smoothstep( 30.0, 44.0, vWorld.x ) ) * ( 1.0 - smoothstep( 40.0, 56.0, vWorld.z ) );
  #ifdef CC_TIPS
    diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.62, 0.66, 0.70 ), sk * 0.75 * CC_TIPS ); through *= 1.0 - sk * 0.7;
  #else
    float on = sk * smoothstep( 0.46, 0.62, wN.y + ( texture2D( tTile, vWorld.xz * 0.31 + vWorld.y * 0.2 ).a - 0.5 ) * 0.5 ); diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.80, 0.84, 0.89 ), on ); rough = mix( rough, 0.62, on ); metal *= 1.0 - on; occ = mix( occ, 1.0, on * 0.6 ); through *= 1.0 - on;
  #endif
}
#endif`;
// under water the red goes first, the light dances, and the depths turn blue
CH.water_fragment = /* glsl */`
if ( vWorld.y < uSea ) { float deep = uSea - vWorld.y, way = deep * ( 1.0 + 0.75 / max( 0.25, wV.y ) ); vec3 t = exp( - vec3( 0.42, 0.105, 0.075 ) * way );
  float c1 = texture2D( tTile, vWorld.xz * 0.16 + vec2( uTime * 0.013, uTime * 0.009 ) ).a, c2 = texture2D( tTile, vWorld.xz * 0.19 + vec2( - uTime * 0.011, uTime * 0.012 ) + 0.37 ).a, net = pow( 1.0 - clamp( abs( c1 - c2 ) * 7.0, 0.0, 1.0 ), 3.0 );
  sum *= t * ( 0.82 + 1.5 * net * smoothstep( 0.02, 0.5, deep ) * exp( - deep * 0.35 ) * clamp( uSunDir.y, 0.0, 1.0 ) ); }`;
CH.matter_pars = ''; CH.matter_fragment = '';
THREE.ShaderLib.lambert.fragmentShader = LIT;
// a device with no graphics chip works every dot out by hand: what things are made of is then left out of the shaders altogether, and trees have fewer leaves. Said once, before the first material is used
export const BARE = { on: false, soft: [] }; // soft: materials with see-through edges, made before anybody knew. Null once that is settled
export const bare = () => { BARE.on = true; BARE.soft.forEach(m => { m.alphaToCoverage = false; }); THREE.ShaderLib.lambert.fragmentShader = '#define CC_BARE\n' + LIT; };

// what every such material has to be told. Materials with a shader patch of their own call this first
export function told(s) { Object.assign(s.uniforms, airUniforms(), { tIsle: U.isle, uIsleS: U.isleS, uLamp: U.lamp, uBulb: U.bulb, uSnow: U.snow, uCover: U.cover, uSea: U.sea, tTile: U.tile, uTime: U.time, tMat: U.mat, tMatN: U.matN, tLeaf: U.leaf, uFine: U.fine, uShade: U.shade }); }
THREE.MeshLambertMaterial.prototype.onBeforeCompile = told;
// a blank light map, for rooms and pictures that are not on the island
export const NO_ISLE = new THREE.DataTexture(new Uint8Array(4), 1, 1, THREE.RGBAFormat); NO_ISLE.needsUpdate = true; U.isle.value = NO_ISLE; U.tile.value = NO_ISLE; wear(ROOM);
