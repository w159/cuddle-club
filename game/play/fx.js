// Particles: one draw call for dust, sparkles, hearts, bubbles and the rest. Shapes come from a small drawn atlas.
import { THREE, U, col, starShape } from '../gfx/core.js';
import { GRAV, dragFor } from '../physics/laws.js';
import { windAt } from '../physics/wind.js';

export const SHAPE = { puff: 0, star: 1, heart: 2, bubble: 3, petal: 4, note: 5, drop: 6, leaf: 7, snow: 8, spark: 9, square: 10, crumb: 11, zed: 12, flame: 13, ring: 14, foam: 15 };
// how fast each falls once the air holds it up: a drop of water drops, a petal floats down. In units a second
const FALL = { drop: 22, crumb: 17, star: 13, square: 4.6, leaf: 3.4, petal: 2.6, snow: 2.9, puff: 2.6 };
function atlas() {
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'), at = (i, f) => { g.save(); g.translate((i % 4) * 128 + 64, Math.floor(i / 4) * 128 + 64); g.fillStyle = g.strokeStyle = '#fff'; f(); g.restore(); };
  const circle = r => { g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); };
  at(0, () => { const q = g.createRadialGradient(0, 0, 8, 0, 0, 56); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(0.55, 'rgba(255,255,255,.85)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; circle(56); });
  at(1, () => { g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 26 : 52; g[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.lineJoin = 'round'; g.lineWidth = 12; g.stroke(); g.fill(); });
  at(2, () => { g.beginPath(); g.moveTo(0, 46); g.bezierCurveTo(-72, -4, -40, -56, 0, -22); g.bezierCurveTo(40, -56, 72, -4, 0, 46); g.fill(); });
  at(3, () => { g.globalAlpha = 0.22; circle(52); g.globalAlpha = 1; g.lineWidth = 6; g.beginPath(); g.arc(0, 0, 50, 0, 7); g.stroke(); g.beginPath(); g.ellipse(-20, -22, 14, 8, -0.7, 0, 7); g.fill(); });
  at(4, () => { g.beginPath(); g.moveTo(0, 50); g.bezierCurveTo(-52, 10, -30, -50, 0, -34); g.bezierCurveTo(30, -50, 52, 10, 0, 50); g.fill(); });
  at(5, () => { g.beginPath(); g.ellipse(-14, 34, 20, 15, -0.4, 0, 7); g.fill(); g.fillRect(0, -46, 9, 80); g.beginPath(); g.moveTo(4, -46); g.quadraticCurveTo(44, -30, 30, 6); g.quadraticCurveTo(26, -16, 4, -18); g.fill(); });
  at(6, () => { g.beginPath(); g.moveTo(0, -52); g.bezierCurveTo(24, -14, 36, 4, 36, 18); g.arc(0, 18, 36, 0, Math.PI); g.bezierCurveTo(-36, 4, -24, -14, 0, -52); g.fill(); });
  at(7, () => { g.beginPath(); g.moveTo(-46, 34); g.quadraticCurveTo(-40, -44, 48, -40); g.quadraticCurveTo(44, 40, -46, 34); g.fill(); });
  at(8, () => { g.lineWidth = 9; g.lineCap = 'round'; for (let i = 0; i < 3; i++) { g.save(); g.rotate(i * Math.PI / 3); g.beginPath(); g.moveTo(0, -46); g.lineTo(0, 46); g.moveTo(-13, -40); g.lineTo(0, -26); g.lineTo(13, -40); g.moveTo(-13, 40); g.lineTo(0, 26); g.lineTo(13, 40); g.stroke(); g.restore(); } });
  at(9, () => { g.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, r = i % 2 ? 9 : 58; g[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } g.fill(); });
  at(10, () => g.fillRect(-34, -34, 68, 68)); at(11, () => { circle(26); g.beginPath(); g.arc(22, 14, 18, 0, 7); g.fill(); });
  at(12, () => { g.font = '700 104px Fredoka, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('z', 0, -6); });
  at(13, () => { g.beginPath(); g.moveTo(4, -56); g.bezierCurveTo(44, -10, 48, 48, 0, 52); g.bezierCurveTo(-48, 48, -34, 2, -14, -10); g.bezierCurveTo(-8, 4, 6, -14, 4, -56); g.fill(); });
  at(14, () => { g.lineWidth = 9; g.beginPath(); g.arc(0, 0, 48, 0, 7); g.stroke(); }); at(15, () => { circle(48); });
  const t = new THREE.CanvasTexture(c); t.flipY = false; return t;
}
const NONE = { x: 0, y: 0, z: 0 }, _w = { x: 0, y: 0, z: 0 };
let tex = null;
export class FX {
  constructor(scene, cap = 900) {
    this.n = cap; this.i = 0; this.list = Array.from({ length: cap }, () => ({ life: 0 })); this.on = 0;
    const g = this.geo = new THREE.BufferGeometry(), f = (n, s) => { const a = new THREE.BufferAttribute(new Float32Array(cap * s), s); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a.array; };
    this.pos = f('position', 3); this.colr = f('aCol', 4); this.dat = f('aDat', 3); g.setDrawRange(0, 0); tex = tex || atlas();
    this.px = { value: 600 }; const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { tA: { value: tex }, uPx: this.px }, vertexShader: 'attribute vec4 aCol; attribute vec3 aDat; varying vec4 vC; varying vec2 vS; varying float vR; uniform float uPx; void main(){ vC = aCol; vS = vec2( mod( aDat.y, 4.0 ), floor( aDat.y / 4.0 ) ); vR = aDat.z; vec4 mv = modelViewMatrix * vec4( position, 1.0 ); gl_Position = projectionMatrix * mv; gl_PointSize = clamp( aDat.x * uPx / max( 0.3, - mv.z ), 0.0, 240.0 ); }',
      fragmentShader: 'uniform sampler2D tA; varying vec4 vC; varying vec2 vS; varying float vR; void main(){ vec2 p = gl_PointCoord - 0.5; float c = cos( vR ), s = sin( vR ); p = vec2( p.x * c - p.y * s, p.x * s + p.y * c ); if ( abs( p.x ) > 0.5 || abs( p.y ) > 0.5 ) discard; float a = texture2D( tA, ( vS + p + 0.5 ) / 4.0 ).a * vC.a; if ( a < 0.02 ) discard; gl_FragColor = vec4( vC.rgb, a );\n#include <colorspace_fragment>\n}' });
    this.o = new THREE.Points(g, m); this.o.frustumCulled = false; this.o.renderOrder = 8; scene.add(this.o);
  }
  // one particle: p position, v velocity, o {shape, color, size, life, grav, drag, spin, grow, fade}. What has weight (grav above 0) falls by the
  // same gravity as everything else, and is held back by the air as its shape says; grav only tells for which pull its speeds were chosen, so that
  // it still draws the same curve. What is as light as air (no grav) or lighter (below 0) is slowed as fine dust is, evenly
  add(x, y, z, vx, vy, vz, o) {
    const q = this.list[this.i], g = o.grav || 0, up = g > 0 ? Math.sqrt(GRAV / g) : 1, fall = o.fall || FALL[o.shape] || 12; this.i = (this.i + 1) % this.n; q.x = x; q.y = y; q.z = z; q.vx = vx * up; q.vy = vy * up; q.vz = vz * up; q.t = 0; q.life = (o.life || 0.7) * (fall > 10 ? Math.max(0.7, 1 / up) : 1); q.s = o.size || 0.3; q.sh = SHAPE[o.shape] || 0; q.g = g > 0 ? GRAV : g; q.k = g > 0 ? dragFor(fall) : 0; q.d = g > 0 ? 0 : o.drag ?? 1.5; q.light = fall < 6 && (g > 0 || q.life > 1.4); q.lain = false;
    q.sp = (o.spin || 0) * (Math.random() < 0.5 ? -1 : 1); q.r = o.rot ?? Math.random() * 6.28; if (!o.spin && o.up) q.r = 0; q.gr = o.grow || 0; q.a = o.alpha ?? 1; const c = q.c = q.c || new THREE.Color(); c.set(Array.isArray(o.color) ? o.color[Math.floor(Math.random() * o.color.length)] : o.color || '#fff'); q.floor = o.floor; q.home = o.home; return q;
  }
  burst(x, y, z, n, o = {}) { const s = o.speed || 3; for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, e = o.flat ? (Math.random() - 0.3) * 0.5 : Math.random() * 1.5 - (o.ball ? 0.75 : 0.1), k = s * (0.45 + Math.random() * 0.55); this.add(x, y, z, Math.cos(a) * Math.cos(e) * k, Math.sin(e) * k + (o.lift || 0), Math.sin(a) * Math.cos(e) * k, { ...o, size: (o.size || 0.3) * (0.7 + Math.random() * 0.6), life: (o.life || 0.7) * (0.7 + Math.random() * 0.6) }); } }
  update(dt) {
    let n = 0; const P = this.pos, C = this.colr, D = this.dat;
    for (const q of this.list) { if (q.life <= 0) continue; q.t += dt; if (q.t >= q.life) { q.life = 0; continue; }
      const w = q.light && this.windy ? windAt(q.x, q.z, U.time.value, _w) : NONE; let rx = q.vx - w.x, ry = q.vy - w.y, rz = q.vz - w.z; const k = q.k ? 1 / (1 + q.k * Math.sqrt(rx * rx + ry * ry + rz * rz) * dt) : Math.exp(-q.d * dt); q.vx = w.x + rx * k; q.vz = w.z + rz * k; q.vy = w.y + ry * k - q.g * dt * (q.k ? k : 1);
      if (!q.lain) { q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.r += q.sp * dt; if (q.k && q.light) q.x += Math.sin(q.t * 5 + q.sp * 9 + q.s * 40) * 0.6 * dt; } // light flat things sway from side to side as they come down
      const low = q.floor ?? (q.k && this.ground ? this.ground(q.x, q.z) + 0.04 : -1e9); if (q.y < low) { q.y = low; if (q.sh === SHAPE.drop) q.t = Math.max(q.t, q.life * 0.85); if (q.light || q.vy > -2) q.lain = true; else { q.vy *= -0.3; q.vx *= 0.6; q.vz *= 0.6; } }
      if (q.home) { const h = q.home, u = Math.min(1, dt * 7 * (q.t / q.life + 0.2)); q.x += (h.x - q.x) * u; q.y += (h.y + 0.8 - q.y) * u; q.z += (h.z - q.z) * u; }
      const u = q.t / q.life; P[n * 3] = q.x; P[n * 3 + 1] = q.y; P[n * 3 + 2] = q.z; C[n * 4] = q.c.r; C[n * 4 + 1] = q.c.g; C[n * 4 + 2] = q.c.b; C[n * 4 + 3] = q.a * Math.min(1, (1 - u) * 3); D[n * 3] = q.s * (1 + q.gr * u) * Math.min(1, u * 12 + 0.3); D[n * 3 + 1] = q.sh; D[n * 3 + 2] = q.r; n++; }
    const g = this.geo; g.setDrawRange(0, n); if (n || this.on) { ['position', 'aCol', 'aDat'].forEach(a => { const b = g.attributes[a]; b.clearUpdateRanges(); b.addUpdateRange(0, n * b.itemSize); b.needsUpdate = true; }); } this.on = n; this.o.visible = n > 0;
  }
  // named effects
  dust(x, y, z, c = '#fff4dd', n = 3) { this.burst(x, y + 0.1, z, n, { shape: 'puff', color: c, size: 0.34, speed: 0.9, life: 0.45, grow: 0.9, flat: true, alpha: 0.75 }); }
  splash(x, z, k = 1) { this.burst(x, 0.1, z, 10 + 14 * k, { shape: 'drop', color: ['#ffffff', '#bff0ff', '#7fd8f5'], size: 0.2, speed: 2.4 + 2.5 * k, lift: 2.4 + 2.4 * k, grav: 12, life: 0.8, up: true }); this.add(x, 0.08, z, 0, 0, 0, { shape: 'ring', color: '#fff', size: 1.1, life: 0.6, grow: 2 }); }
  sparkle(x, y, z, n = 8, c = ['#fff6c4', '#ffd84d', '#ffffff']) { this.burst(x, y, z, n, { shape: 'spark', color: c, size: 0.28, speed: 1.8, life: 0.7, ball: true, spin: 2 }); }
  hearts(x, y, z, n = 5) { this.burst(x, y, z, n, { shape: 'heart', color: ['#ff5c8a', '#ff8fb0', '#ff3f6e'], size: 0.32, speed: 1.1, lift: 1.2, life: 1.1, up: true, drag: 1.2 }); }
  stars(x, y, z, n = 16) { this.burst(x, y, z, n, { shape: 'star', color: ['#ffd84d', '#ffc53d', '#fff2b0', '#ff9a3d'], size: 0.34, speed: 4.6, lift: 1.5, grav: 6, life: 1, spin: 5, ball: true }); }
  confetti(x, y, z, n = 40) { this.burst(x, y, z, n, { shape: 'square', color: ['#ff6f59', '#ffc53d', '#35c081', '#38a9f5', '#8f6bf2', '#ff5c8a'], size: 0.17, speed: 9, lift: 11, grav: 25, life: 2.6, spin: 8 }); }
  leaves(x, y, z, n = 8, c = ['#7fd75c', '#4fb356', '#b5e65f']) { this.burst(x, y, z, n, { shape: 'leaf', color: c, size: 0.24, speed: 4, grav: 25, life: 2.2, spin: 4, ball: true }); }
}
