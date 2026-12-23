// Strings of small lights: glass beads by day, warm and gently alive after dark. Every bead on the island is in one mesh.
import { THREE, U, G, Builder, col, mesh } from '../gfx/core.js';

const WARM = ['#ffd27a', '#ffb259', '#ffe6a3'];
export class Strings {
  constructor() { this.beads = []; this.wire = new Builder(); this.any = false; }
  // a wire that hangs between two points, with a bead every step metres
  hang(a, b, { sag = 0.9, step = 0.62, size = 0.085, colors = WARM } = {}) {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.max(2, Math.round(L / step)), at = t => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t];
    const pts = []; for (let i = 0; i <= 12; i++) pts.push(at(i / 12)); this.wire.add(G.tube(pts, 0.016, 24, 4), '#33476b'); this.any = true; for (let i = 1; i < n; i++) { const p = at(i / n); this.bead(p[0], p[1] - 0.07, p[2], colors[i % colors.length], size); }
  }
  bead(x, y, z, color, size = 0.085) { this.beads.push([x, y, z, color, size]); }
  // [x, y, z, size] of a few of them, for the round glows in the air
  halos(every = 2) { return this.beads.filter((_, i) => i % every === 0).map(b => [b[0], b[1], b[2], b[4] * 3.3]); }
  build(scene, wireMat) {
    if (this.any) scene.add(mesh(this.wire.build(), wireMat, false)); if (!this.beads.length) return null;
    const m = new THREE.ShaderMaterial({ uniforms: { uTime: U.time, uLamp: U.lamp, uNight: U.night }, vertexShader: 'varying vec3 vC, vN; varying float vP; void main(){ vC = instanceColor; vec4 w = instanceMatrix * vec4( position, 1.0 ); vP = instanceMatrix[3].x * 3.1 + instanceMatrix[3].y * 5.3 + instanceMatrix[3].z * 2.3; vN = normalMatrix * normal; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: 'varying vec3 vC, vN; varying float vP; uniform float uTime, uLamp, uNight; void main(){ float f = normalize( vN ).z, up = normalize( vN ).y; vec3 day = vC * ( 0.62 + 0.38 * up ) + pow( max( f * 0.7 + up * 0.7, 0.0 ), 9.0 ) * 0.25; float tw = 0.82 + 0.18 * sin( uTime * 1.6 + vP ); vec3 on = mix( vC * 1.25, vec3( 1.0, 0.98, 0.9 ), f * f * 0.62 ) * tw; gl_FragColor = vec4( mix( day, on, max( uLamp, 0.18 ) ), 1.0 );\n#include <colorspace_fragment>\n}' });
    const o = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), m, this.beads.length), M = new THREE.Matrix4(); this.beads.forEach(([x, y, z, c, s], i) => { o.setMatrixAt(i, M.makeScale(s, s * 1.25, s).setPosition(x, y, z)); o.setColorAt(i, col(c)); }); o.computeBoundingSphere(); scene.add(o); return o;
  }
}
