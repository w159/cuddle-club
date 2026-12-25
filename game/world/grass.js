// The meadow. Real blades of grass, grown on the graphics chip: every blade finds its own place on the ground, its height and its
// colour from a picture of the land, bows to gusts that run over the hills and steps aside for the pet. The land is cut into tiles that
// all use the same bundle of blades, so a field of a hundred thousand costs little memory. Far away fewer and broader blades do.
import { THREE, U, told, rng, clamp } from '../gfx/core.js';
import { SIZE, GRID, PLACES } from './layout.js';
import { MEADOW, noise } from './terrain.js';

const TILE = 8, PI = Math.PI;
// asks a picture of the land how much grows on the tile round x, z
export const fullness = (d, N, S) => (x, z) => { let s = 0; for (let j = 0; j <= 4; j++) for (let i = 0; i <= 4; i++) { const a = Math.round((x + (i / 4 - 0.5) * TILE + S / 2) / S * (N - 1)), b = Math.round((z + (j / 4 - 0.5) * TILE + S / 2) / S * (N - 1)); if (a >= 0 && b >= 0 && a < N && b < N) s += THREE.DataUtils.fromHalfFloat(d[(b * N + a) * 4 + 3]); } return s; };
// height of the ground, how it leans, and how well grass grows there
export function landPicture(T) {
  const N = GRID + 1, d = new Uint16Array(N * N * 4), h = v => THREE.DataUtils.toHalfFloat(v), [cx, cz] = PLACES.clubhouse;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = j * N + i, x = i * SIZE / GRID - SIZE / 2, z = j * SIZE / GRID - SIZE / 2, y = T.h[k], m = c => T.mask[k * 4 + c] / 255; let g = clamp((y - 0.95) * 3) * clamp((T.n[k * 3 + 1] - 0.80) * 14) * clamp(1.5 - m(0) * 3.4) * clamp(1.5 - m(1) * 3.2) * clamp(1.4 - m(2) * 3) * clamp(1.6 - m(3) * 3); g *= clamp((Math.hypot(x - cx, z - cz) - 4.3) * 2) * (1 - T.wood[k] * clamp((noise(x * 0.16, z * 0.16) - 0.28) * 2.4) * 0.8); d.set([h(y), h(T.n[k * 3]), h(T.n[k * 3 + 2]), h(g)], k * 4); }
  const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat, THREE.HalfFloatType); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; t.userData = { full: fullness(d, N, SIZE) };
  return t;
}
// a bundle of blades for one tile. The first ones are seen from afar, the rest only close by
function bundle(n, seg) {
  const R = rng(77), v = seg * 2 + 1, p = new Float32Array(n * v * 3), a = new Float32Array(n * v * 4), ix = []; const q = Math.ceil(Math.sqrt(n));
  for (let i = 0; i < n; i++) { const x = (R() - 0.5) * TILE, z = (R() - 0.5) * TILE, r = R(), o = i * v; for (let k = 0; k < v; k++) { const t = Math.floor(k / 2) / seg, s = k === v - 1 ? 0 : k % 2 ? 1 : -1; p.set([x, 0, z], (o + k) * 3); a.set([t, s, r, i], (o + k) * 4); } for (let k = 0; k < seg - 1; k++) { const b = o + k * 2; ix.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); } ix.push(o + v - 3, o + v - 2, o + v - 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * v * 3).fill(1), 3)); g.setAttribute('aB', new THREE.BufferAttribute(a, 4)); g.setIndex(ix); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 8.5); return g;
}
export class Grass {
  // land: another place may bring its own { picture, tint (the colour of the ground, as a texture), size in metres, dots along a side }
  constructor(scene, T, land = null) {
    this.scene = scene; const S = land ? land.size : SIZE, M = land ? land.dots - 1 : GRID; this.land = land ? land.picture : landPicture(T); this.tiles = []; this.far = 0; this.many = 0;
    this.u = { tLand: { value: this.land }, uMany: { value: new THREE.Vector4(1, 1, 1, 1) } };
    const m = this.mat = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }); m.defines = { CC_THIN: '', ROUGH: '0.62' }; if (land) { m.defines.CC_TINT = ''; this.u.tTint = { value: land.tint }; }
    m.onBeforeCompile = s => { told(s); Object.assign(s.uniforms, this.u, { uWind: U.wind, uPlayer: U.player });
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
        attribute vec4 aB; varying vec3 vC; varying float vT; uniform sampler2D tLand, tTile; uniform vec4 uMany; uniform float uTime, uWind, uSnow; uniform vec3 uPlayer; ${MEADOW}
        #ifdef CC_TINT
        uniform sampler2D tTint;
        #endif`)
        .replace('#include <beginnormal_vertex>', `vec3 org = ( modelMatrix * vec4( position, 1.0 ) ).xyz; vec2 w = org.xz, luv = ( w / ${S}.0 + 0.5 ) * ( ${M}.0 / ${M + 1}.0 ) + 0.5 / ${M + 1}.0; vec4 ld = texture2D( tLand, luv );
        float dist = distance( w, cameraPosition.xz ), rnd = aB.z, r2 = fract( rnd * 57.31 ), r3 = fract( rnd * 191.7 ), t = aB.x; vec3 gN = normalize( vec3( ld.g, sqrt( max( 0.05, 1.0 - ld.g * ld.g - ld.b * ld.b ) ), ld.b ) );
        float n1 = texture2D( tTile, w / 13.0 + 0.31 ).a, n3 = texture2D( tTile, w / 61.0 + 0.13 ).a, n2 = texture2D( tTile, w / 5.0 + 0.7 ).a;
        // how many stand here: thinner with distance, and each one shrinks away softly
        float keep = mix( 1.0, uMany.y, smoothstep( uMany.z * 0.35, uMany.z, dist ) ), grow = smoothstep( 0.0, 0.12, keep * ( 1.0 + 0.12 ) - aB.w * uMany.x ) * smoothstep( r3 * 0.55, r3 * 0.55 + 0.4, ld.a ) * ( 1.0 - smoothstep( uMany.w * ( 0.70 + 0.2 * r2 ), uMany.w * ( 0.80 + 0.2 * r2 ), dist ) );
        #ifdef CC_TINT
        float cold = 0.0;
        #else
        float cold = uSnow * ( 1.0 - smoothstep( 30.0, 44.0, w.x ) ) * ( 1.0 - smoothstep( 40.0, 56.0, w.y ) );
        #endif
        float tall = ( 0.13 + 0.17 * r2 * r2 + 0.16 * smoothstep( 0.42, 0.72, n2 ) ) * ( 0.55 + 0.45 * ld.a ) * ( 1.0 - 0.5 * cold ) * grow, wide = ( 0.0085 + 0.004 * r3 ) * ( 1.0 + dist * 0.075 );
        float yaw = rnd * 6.2832; vec2 dir = vec2( cos( yaw ), sin( yaw ) ), side = vec2( - dir.y, dir.x );
        // gusts run over the land from the west
        float gust = texture2D( tTile, w / 47.0 - vec2( uTime * 0.045, uTime * 0.012 ) ).a; gust = smoothstep( 0.38, 0.72, gust ); vec2 wind = vec2( 0.94, 0.34 ) * ( gust * 0.95 + 0.12 * sin( uTime * ( 3.2 + r3 * 2.0 ) + rnd * 40.0 ) * ( 0.4 + gust ) ) * uWind;
        vec2 away = w - uPlayer.xz; float d = length( away ), near = ( 1.0 - smoothstep( 0.22, 0.85, d ) ) * ( 1.0 - smoothstep( 0.5, 1.5, abs( ld.r - uPlayer.y ) ) ); vec2 lean = dir * ( 0.35 + 0.75 * r3 ) + wind * 0.75 + away / max( d, 0.05 ) * near * 2.4; float len = length( lean ), bow = min( len, 1.75 ); lean /= max( len, 1e-3 );
        float an = bow * t, c0 = cos( an ), s0 = sin( an ); // the blade is part of a circle
        float up = bow > 0.01 ? s0 / bow : t, out1 = bow > 0.01 ? ( 1.0 - c0 ) / bow : 0.0; vec3 along = vec3( lean.x * s0, c0, lean.y * s0 ), face = normalize( cross( vec3( side.x, 0.0, side.y ), along ) );
        vec3 blade = vec3( lean.x * out1, up, lean.y * out1 ) * tall + vec3( side.x, 0.0, side.y ) * aB.y * wide * ( 1.0 - t * t * 0.75 );
        vec3 objectNormal = normalize( mix( face * sign( face.y + 0.001 ) + vec3( side.x, 0.0, side.y ) * aB.y * 0.7, gN * 1.5, 0.62 + 0.25 * smoothstep( 6.0, 26.0, dist ) ) ); objectNormal = transpose( mat3( modelMatrix ) ) * objectNormal;
        vC = meadow( n1, n3, 1.0 - smoothstep( 0.0, 1.0, ld.a ) * 0.8 ) * ( 0.75 + 0.6 * r2 ); vC = mix( vC, vec3( 0.36, 0.30, 0.10 ) * ( 0.6 + 0.5 * r2 ), step( 0.90, r3 ) * 0.75 ); vC = mix( vC, vec3( 0.66, 0.70, 0.75 ), cold * smoothstep( 0.25, 0.9, t ) * 0.8 ); vT = t;
        #ifdef CC_TINT
          vC = texture2D( tTint, luv ).rgb * ( 0.62 + 0.55 * r2 );
        #endif`)
        .replace('#include <begin_vertex>', `vec3 transformed = ( inverse( modelMatrix ) * vec4( vec3( w.x, ld.r - 0.02, w.y ) + blade, 1.0 ) ).xyz; if ( grow <= 0.001 ) transformed = vec3( 0.0, - 1e3, 0.0 );`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vC; varying float vT;').replace('#include <color_fragment>', `diffuseColor.rgb = vC * mix( 0.75, 1.45, vT ); through = diffuseColor.rgb${land ? '' : ' * vec3( 1.25, 1.35, 0.55 )'}; occ = mix( 0.42, 1.0, smoothstep( 0.0, 0.7, vT ) );`).replace('#include <normal_fragment_maps>', 'normal = normalize( vNormal );');
    };
    m.customProgramCacheKey = () => land ? 'grass2' : 'grass'; this.group = new THREE.Group(); scene.add(this.group);
    for (let x = -S / 2 + TILE / 2; x < S / 2; x += TILE) for (let z = -S / 2 + TILE / 2; z < S / 2; z += TILE) if (this.land.userData.full(x, z) > 0.3) this.tiles.push({ x, z, y: Math.max(...[[0, 0], [-3, -3], [3, -3], [-3, 3], [3, 3]].map(([a, b]) => T.height(x + a, z + b))), turn: Math.floor(noise(x * 3.7, z * 3.1) * 16) % 4, o: null });
  }
  // many: blades on a square metre close by. far: how far they reach, 0 for none
  set(many, far) {
    if (many === this.many && far === this.far) return; this.many = many; this.far = far; this.tiles.forEach(t => { if (t.o) this.group.remove(t.o); t.o = null; }); [this.a, this.b].forEach(g => g && g.dispose()); this.a = this.b = null; if (!far || !many) return;
    const n = Math.round(many * TILE * TILE), few = Math.round(n * 0.2); this.near = Math.min(17, far * 0.5); this.a = bundle(n, 3); this.b = bundle(few, 2); this.u.uMany.value.set(1 / n, few / n, this.near, far);
  }
  // only the tiles round the eye are drawn
  update(x, z) {
    if (!this.a) return; this.tiles.forEach(t => { const d = Math.hypot(Math.max(0, Math.abs(t.x - x) - TILE / 2), Math.max(0, Math.abs(t.z - z) - TILE / 2)); if (d > this.far) { if (t.o) t.o.visible = false; return; }
      if (!t.o) { const o = t.o = new THREE.Mesh(this.a, this.mat); o.position.set(t.x, t.y, t.z); o.rotation.y = t.turn * PI / 2; o.receiveShadow = true; o.updateMatrixWorld(); o.matrixAutoUpdate = false; o.name = 'grass'; this.group.add(o); } t.o.visible = true; t.o.geometry = d < this.near + 0.5 ? this.a : this.b; });
  }
}
