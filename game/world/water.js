// The fountain in the middle of the green: rings that spread over two basins, a thin curtain that falls between them, and foam
// where it lands. One mesh and one draw call; the drops that fly up are ordinary sparks (play/toys.js).
import { THREE, U, G } from '../gfx/core.js';

export function fountainWater(x, y, z) {
  const flat = (r, h, kind) => { const g = new THREE.CircleGeometry(r, 48); g.rotateX(-Math.PI / 2); g.translate(0, h, 0); return tag(g, kind); };
  const tag = (g, kind) => { g.setAttribute('kind', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(kind), 1)); return g; };
  const curtain = tag(G.lathe([[1.0, 1.52], [1.12, 1.53], [1.2, 1.47], [1.27, 1.3], [1.33, 1.0], [1.37, 0.46]], 48), 2), jet = tag(G.lathe([[0.15, 1.9], [0.1, 2.2], [0.07, 2.6], [0.12, 2.78], [0.24, 2.72], [0.4, 2.42], [0.5, 2.0], [0.56, 1.48]], 28), 3);
  const g = THREE.mergeGeometries([flat(2.24, 0.45, 0), flat(1.0, 1.47, 1), curtain, jet].map(q => { const o = q.index ? q.toNonIndexed() : q; return o; }), false);
  const m = new THREE.ShaderMaterial({ transparent: true, side: THREE.DoubleSide, uniforms: { uTime: U.time, uNight: U.night, uLamp: U.lamp, tTile: U.tile, cSky: U.skyTint }, vertexShader: 'attribute float kind; varying float vK, vD; varying vec3 vP, vN; varying vec2 vT; void main(){ vK = kind; vP = position; vT = uv; vN = normalMatrix * normal; vec4 mv = modelViewMatrix * vec4( position, 1.0 ); vD = - mv.z; gl_Position = projectionMatrix * mv; }',
    fragmentShader: `varying float vK, vD; varying vec3 vP, vN; varying vec2 vT; uniform float uTime, uNight, uLamp; uniform sampler2D tTile; uniform vec3 cSky;
      void main(){ float r = length( vP.xz ), a = atan( vP.x, vP.z ); vec3 c; float al = 1.0;
        if ( vK < 1.5 ) { float low = step( vK, 0.5 ), R = mix( 1.0, 2.24, low ), at = mix( 0.52, 1.36, low ); // the ring where the water lands
          float n = texture2D( tTile, vP.xz * 0.21 + vec2( uTime * 0.02, -uTime * 0.013 ) ).a, d = abs( r - at ), w = sin( ( d + n * 0.12 ) * 17.0 - uTime * 6.5 ) * exp( - d * 2.2 );
          c = mix( vec3( 0.07, 0.42, 0.66 ), vec3( 0.22, 0.74, 0.90 ), smoothstep( 0.0, R, r + ( n - 0.5 ) * 0.9 ) ); c = mix( c, cSky, 0.24 ); c += vec3( 0.30, 0.36, 0.36 ) * smoothstep( 0.35, 0.55, w ); 
          c = mix( c, vec3( 0.95, 1.0, 1.0 ), smoothstep( 0.17, 0.05, d + ( n - 0.5 ) * 0.22 ) * 0.92 ); c += 0.35 * smoothstep( 0.60, 0.72, texture2D( tTile, vP.xz * 0.42 + uTime * vec2( 0.05, 0.03 ) ).a ); c = mix( c, vec3( 0.92, 1.0, 1.0 ), smoothstep( R - 0.12, R - 0.05, r ) * 0.6 ); }
        else { float s = texture2D( tTile, vec2( a * mix( 1.273, 0.637, step( vK, 2.5 ) ) , ( vP.y + uTime * 2.1 ) * 0.17 ) ).a, k = smoothstep( 0.44, 0.60, s ); c = mix( vec3( 0.45, 0.84, 0.97 ), vec3( 1.0 ), k ); al = mix( 0.34, 0.92, k ) * mix( 0.12, 1.0, smoothstep( 3.4, 6.0, vD ) ); } // close to the camera the falling water thins out, so it never hides a face
        c *= mix( 1.0, 0.44, uNight ); c = mix( c, c * vec3( 0.7, 0.95, 1.25 ), uNight ); c += ( vec3( 0.10, 0.62, 0.62 ) * smoothstep( 2.3, 0.2, r ) + vec3( 0.25, 0.2, 0.08 ) ) * uLamp * 0.75; // lit from under the water after dark
        gl_FragColor = vec4( c, al );
        #include <colorspace_fragment>
      }` });
  const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.renderOrder = 2; o.matrixAutoUpdate = false; o.updateMatrix(); return o;
}
