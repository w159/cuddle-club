// The fountain in the middle of the green: rings that spread over two basins, a thin curtain that falls between them, and foam
// where it lands. One mesh and one draw call; the drops that fly up are ordinary sparks (play/toys.js).
import { THREE, U, G } from '../gfx/core.js';
import { AIR, SOFT, airUniforms } from '../gfx/light.js';
import { ripples } from './sea.js';

export function fountainWater(x, y, z) {
  const flat = (r, h, kind) => { const g = new THREE.CircleGeometry(r, 48); g.rotateX(-Math.PI / 2); g.translate(0, h, 0); return tag(g, kind); };
  const tag = (g, kind) => { g.setAttribute('kind', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(kind), 1)); return g; };
  const curtain = tag(G.lathe([[1.0, 1.52], [1.12, 1.53], [1.2, 1.47], [1.27, 1.3], [1.33, 1.0], [1.37, 0.46]], 48), 2), jet = tag(G.lathe([[0.15, 1.9], [0.1, 2.2], [0.07, 2.6], [0.12, 2.78], [0.24, 2.72], [0.4, 2.42], [0.5, 2.0], [0.56, 1.48]], 28), 3);
  const g = THREE.mergeGeometries([flat(2.24, 0.45, 0), flat(1.0, 1.47, 1), curtain, jet].map(q => { const o = q.index ? q.toNonIndexed() : q; return o; }), false);
  const m = new THREE.ShaderMaterial({ transparent: true, side: THREE.DoubleSide, uniforms: { ...airUniforms(), uTime: U.time, uLamp: U.lamp, tTile: U.tile, tRip: { value: ripples() } }, vertexShader: 'attribute float kind; varying float vK, vD; varying vec3 vP, vW, vN; void main(){ vK = kind; vP = position; vN = mat3( modelMatrix ) * normal; vec4 w = modelMatrix * vec4( position, 1.0 ); vW = w.xyz; vec4 mv = viewMatrix * w; vD = - mv.z; gl_Position = projectionMatrix * mv; }',
    fragmentShader: `varying float vK, vD; varying vec3 vP, vW, vN; uniform float uTime, uLamp; uniform sampler2D tTile, tRip; ${AIR} ${SOFT}
      void main(){ float r = length( vP.xz ), a = atan( vP.x, vP.z ); vec3 V = normalize( cameraPosition - vW ), c; float al = 1.0; vec3 day = ( softLight( vec3( 0.0, 1.0, 0.0 ) ) + uSunTint * max( uSunDir.y, 0.0 ) * 3.0 * clamp( uBack.g * 4.0, 0.0, 1.0 ) ) / 3.14159; // as bright as a white thing lying here
        if ( vK < 1.5 ) { float low = step( vK, 0.5 ), R = mix( 1.0, 2.24, low ), at = mix( 0.52, 1.36, low ); // rings run out from where the water lands
          float d = r - at, w = cos( abs( d ) * 21.0 - uTime * 8.0 ) * exp( - abs( d ) * 2.6 ); vec2 n = vP.xz / max( r, 0.01 ) * sign( d ) * w * 0.42 + ( texture2D( tRip, vP.xz * 0.31 + uTime * vec2( 0.05, -0.03 ) ).rg - 0.5 ) * 0.55 + ( texture2D( tRip, vP.zx * 0.83 - uTime * vec2( 0.07, 0.05 ) ).rg - 0.5 ) * 0.45; vec3 N = normalize( vec3( n.x, 1.0, n.y ) );
          float nv = max( dot( N, V ), 0.02 ), F = 0.02 + 0.98 * pow( 1.0 - nv, 5.0 ); vec3 q = reflect( - V, N ); q.y = abs( q.y ); vec2 in1 = vP.xz - V.xz / max( V.y, 0.3 ) * 0.32 + n * 0.22; float ir = length( in1 ); // the floor of the basin, bent by the waves
          float tile = max( smoothstep( 0.46, 0.5, abs( fract( ir * 5.0 ) - 0.5 ) ), smoothstep( 0.46, 0.5, abs( fract( atan( in1.x, in1.y ) * 4.4563 * floor( ir * 5.0 + 1.0 ) * 0.5 ) - 0.5 ) ) ), net = pow( 1.0 - clamp( abs( texture2D( tTile, in1 * 0.42 + uTime * 0.02 ).a - texture2D( tTile, in1 * 0.47 - uTime * 0.018 + 0.4 ).a ) * 6.0, 0.0, 1.0 ), 3.0 );
          vec3 bed = mix( vec3( 0.10, 0.36, 0.44 ), vec3( 0.42, 0.50, 0.48 ), tile * 0.7 ) * ( 0.75 + 0.9 * net ); c = bed * day * exp( - vec3( 0.55, 0.12, 0.08 ) ) * mix( 1.0, 0.55, smoothstep( R - 0.3, R, r ) ); c = mix( c, airSky( normalize( q ) ), F );
          vec3 H = normalize( uSunDir + V ); c += uSunTint * day * pow( max( dot( N, H ), 0.0 ), 260.0 ) * 9.0; float foam = smoothstep( 0.20, 0.03, abs( d ) + ( texture2D( tTile, vP.xz * 0.9 + uTime * vec2( 0.09, 0.07 ) ).a - 0.5 ) * 0.42 ); c = mix( c, day * 0.88, foam * 0.85 ); }
        else { float s = texture2D( tTile, vec2( a * mix( 1.273, 0.637, step( vK, 2.5 ) ), ( vP.y + uTime * 2.6 ) * 0.10 ) ).a * 0.6 + texture2D( tTile, vec2( a * 3.8197, ( vP.y + uTime * 3.4 ) * 0.16 ) ).a * 0.4, k = smoothstep( 0.46, 0.60, s ); vec3 N = normalize( vN ) * sign( dot( vN, V ) + 1e-4 ); N = normalize( N + vec3( ( s - 0.5 ) * 1.5, 0.0, ( 0.5 - s ) * 1.2 ) ); float F = 0.03 + 0.97 * pow( 1.0 - abs( dot( N, V ) ), 5.0 ); vec3 q = reflect( - V, N ); q.y = abs( q.y );
          c = mix( day * 0.55, day * 0.95, k ) + airSky( normalize( q ) ) * F + uSunTint * day * pow( clamp( dot( V, - uSunDir ), 0.0, 1.0 ), 4.0 ) * 0.8; al = clamp( mix( 0.10, 0.62, k ) + F * 0.5, 0.0, 1.0 ) * mix( 0.12, 1.0, smoothstep( 3.4, 6.0, vD ) ); } // close to the camera the falling water thins out, so it never hides a face
        c += ( vec3( 0.05, 0.42, 0.46 ) * smoothstep( 2.3, 0.2, r ) + vec3( 0.14, 0.09, 0.03 ) ) * uLamp * 0.5; // lit from under the water after dark
        gl_FragColor = vec4( inAir( c, vW, cameraPosition ), al );
        #include <colorspace_fragment>
      }` });
  const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.renderOrder = 2; o.matrixAutoUpdate = false; o.updateMatrix(); return o;
}
