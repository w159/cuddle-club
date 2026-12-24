// The sea. Real waves in deep water: a long one runs faster than a short one, w2 = g k. What floats and what is drawn both ask here,
// so a boat rides exactly on the water that is seen. x, z, depth and height are in the game's units, above and below y = 0; t is U.time.
import { GRAV } from './laws.js';
// [how high, how long, which way it runs (radians)]
const SEA = [[0.05, 26, 0.62], [0.032, 15, 1.35], [0.018, 8.5, -0.2], [0.009, 5.2, 2.3]];
export const SWELL = SEA.map(([a, l, d]) => { const k = 2 * Math.PI / l; return { a, l, kx: k * Math.cos(d), kz: k * Math.sin(d), w: Math.sqrt(GRAV * k) }; });
export const HIGH = SEA.reduce((s, w) => s + w[0], 0); // no wave is higher than this
export const waveAt = (x, z, t) => { let y = 0; for (const w of SWELL) y += w.a * Math.sin(w.kx * x + w.kz * z - w.w * t); return y; };
// near the shore the ground takes the strength out of a wave: a third is left at the waterline, all of it from one unit of depth on
export const shoal = depth => { const u = Math.max(0, Math.min(1, depth)); return 0.34 + 0.66 * u * u * (3 - 2 * u); };
// how high the water stands over a spot. depth: how far down the ground is there, below y = 0
export const height = (x, z, t, depth = 9) => waveAt(x, z, t) * shoal(depth);
// which way is up on the water, for what lies flat on it
export function waveUp(x, z, t, depth, out) { let a = 0, b = 0; const s = shoal(depth); for (const w of SWELL) { const c = s * w.a * Math.cos(w.kx * x + w.kz * z - w.w * t); a += c * w.kx; b += c * w.kz; } const l = Math.sqrt(a * a + b * b + 1); out.x = -a / l; out.y = 1 / l; out.z = -b / l; return out; }
const f = n => n.toFixed(6);
// the same for a shader. The drawn water is waveAt( xz, uTime ) * waveShoal( depth )
export const WAVES = `float waveAt( vec2 p, float t ) { return ${SWELL.map(w => `${f(w.a)} * sin( ${f(w.kx)} * p.x + ${f(w.kz)} * p.y - ${f(w.w)} * t )`).join(' + ')}; }
float waveShoal( float depth ) { return 0.34 + 0.66 * smoothstep( 0.0, 1.0, depth ); }`;
