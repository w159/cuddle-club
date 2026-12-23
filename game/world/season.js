// The time of year. From the middle of December to New Year's Day the green and the woods lie under snow, and a tree stands by
// the clubhouse. Nothing is stored: the calendar of the device decides. For a look on another day open the game with ?day=12-25.
import { U, G, Builder, mesh, rng, col } from '../gfx/core.js';
import { star3d } from './models.js';

const PI = Math.PI, GLASS = ['#e8364f', '#ffc53d', '#38a9f5', '#35c081', '#ffffff', '#ff8fb0'];
export function today() { const m = /[?&]day=(\d{1,2})-(\d{1,2})/.exec(typeof location === 'undefined' ? '' : location.search), d = new Date(); return m ? [+m[1], +m[2]] : [d.getMonth() + 1, d.getDate()]; }
export const isChristmas = ([m, d] = today()) => (m === 12 && d >= 12) || (m === 1 && d === 1);
export const TREE = [8.9, 0.2]; // clear of the mailbox, the lamp and the path to the canyon

export function dressSeason(W, strings, mats) {
  if (!isChristmas()) { U.snow.value = 0; return null; } U.snow.value = 1;
  const { T, solids } = W, [x, z] = TREE, y = T.height(x, z) - 0.05, b = new Builder(), glow = new Builder(), r = rng(1225);
  // the tree: seven full skirts of felt, each with a hem of snow
  b.add(G.lathe([[0.75, 0], [0.8, 0.5], [0.7, 0.62], [0, 0.62]], 20), ['#b03248', '#e8506a']); b.add(G.tor(0.77, 0.07, 8, 26), '#ffc53d', { p: [0, 0.42, 0], r: [PI / 2, 0, 0] }); b.add(G.cyl(0.2, 0.26, 1.1, 12), ['#6f4a3a', '#a0704e'], { p: [0, 0.9, 0] });
  const N = 7, R = i => 2.05 - i * 0.262, Y = i => 1.15 + i * 0.66; for (let i = 0; i < N; i++) { const q = R(i), n = 34; b.add(G.lathe([[0.02, 1.15], [q * 0.35, 0.72], [q * 0.72, 0.26], [q * 0.97, 0.02], [q, -0.08], [q * 0.9, -0.1], [q * 0.5, 0.06], [0.1, 0.1]], n), ['#14694f', '#49b56e'], { p: [0, Y(i), 0] }); for (let k = 0; k < 11 - i; k++) { const a = k / (11 - i) * PI * 2 + i * 0.5; b.add(G.sph(0.2 - i * 0.012, 10, 6), '#f3f8ff', { p: [Math.sin(a) * q * 0.86, Y(i) + 0.08, Math.cos(a) * q * 0.86], s: [1.35, 0.42, 1], r: [0, a, 0] }); } }
  // baubles, and a garland of lights that winds up to the star
  for (let i = 0; i < N; i++) for (let k = 0; k < 8 - i; k++) { const a = k / (8 - i) * PI * 2 + i * 0.9 + 0.3, q = R(i) * 0.98, s = 0.155 - i * 0.008, c = GLASS[Math.floor(r() * 6)]; b.add(G.sph(s, 14, 10), [col(c).multiplyScalar(0.72), c], { p: [Math.sin(a) * q, Y(i) - 0.2, Math.cos(a) * q] }); b.add(G.cyl(0.035, 0.045, 0.06, 8), '#ffc53d', { p: [Math.sin(a) * q, Y(i) - 0.2 + s, Math.cos(a) * q] }); }
  for (let i = 0; i < 118; i++) { const t = i / 117, a = t * PI * 2 * 6.5, h = 1.05 + t * 4.55, lay = (h - 1.15) / 0.66, q = Math.max(0.12, (2.05 - lay * 0.262) * (0.98 - 0.34 * (lay - Math.floor(lay)))); strings.bead(x + Math.sin(a) * q, y + h, z + Math.cos(a) * q, ['#ffd27a', '#ff8a6b', '#ffe6a3', '#8fe3ff', '#ffd27a', '#ff9ec4'][i % 6], 0.062); }
  glow.put(star3d(0.52), { p: [0, 6.1, 0] });
  // presents under it: [angle, distance, size, height, paper, ribbon]
  [[0.35, 2.0, 0.72, 0.55, '#e8364f', '#fff4dd'], [-0.35, 2.15, 0.52, 0.62, '#38a9f5', '#ffe08a'], [1.05, 2.1, 0.6, 0.38, '#35c081', '#ff8fb0'], [-1.15, 2.05, 0.66, 0.5, '#ffc53d', '#e8364f'], [0.02, 2.75, 0.4, 0.34, '#8f6bf2', '#ffe08a'], [2.0, 2.1, 0.55, 0.6, '#ff8fb0', '#ffffff'], [-2.1, 2.1, 0.6, 0.42, '#8f6bf2', '#bff0ff'], [3.0, 2.05, 0.7, 0.5, '#e8364f', '#ffe08a']].forEach(([a, d, s, h, c, k], i) => { const g = new Builder(); g.add(G.rbox(s, h, s, 0.05, 2), [col(c).multiplyScalar(0.8), c], { p: [0, h / 2, 0] }); g.add(G.rbox(s + 0.025, h + 0.02, s * 0.2, 0.02, 2), k, { p: [0, h / 2, 0] }); g.add(G.rbox(s * 0.2, h + 0.02, s + 0.025, 0.02, 2), k, { p: [0, h / 2, 0] }); [-1, 1].forEach(e => g.add(G.tor(s * 0.15, s * 0.05, 7, 14), k, { p: [e * s * 0.14, h + s * 0.1, 0], r: [0, 0, e * 0.7], s: [1.25, 0.8, 1] })); g.add(G.sph(s * 0.08, 8, 6), k, { p: [0, h + 0.03, 0] }); b.put(g.build(), { p: [Math.sin(a) * d, 0, Math.cos(a) * d], r: [0, a + (i % 3 - 1) * 0.3, 0] }); });
  const tree = mesh(b.build(), mats.still), star = mesh(glow.build(), mats.glow, false); [tree, star].forEach(o => { o.position.set(x, y, z); W.scene.add(o); o.updateMatrixWorld(true); }); solids.cyl(x, z, 1.5, y - 1, y + 5.2);
  // a wreath on the clubhouse door
  const c = W.nodes.clubhouse, w = new Builder(); for (let i = 0; i < 22; i++) { const a = i / 22 * PI * 2; w.add(G.sph(0.125, 8, 6), i % 2 ? '#1f7a5c' : '#49b56e', { p: [Math.cos(a) * 0.43, Math.sin(a) * 0.43, (i % 3) * 0.03] }); } for (let i = 0; i < 7; i++) { const a = i / 7 * PI * 2 + 0.3; w.add(G.sph(0.062, 8, 6), '#e8364f', { p: [Math.cos(a) * 0.43, Math.sin(a) * 0.43, 0.13] }); } [-1, 1].forEach(e => { w.add(G.sph(0.17, 12, 8), ['#c42a42', '#ff5c6f'], { p: [e * 0.18, -0.42, 0.14], s: [1.15, 0.72, 0.5], r: [0, 0, e * 0.35] }); w.add(G.rbox(0.1, 0.34, 0.05, 0.02, 2), '#d93a50', { p: [e * 0.1, -0.68, 0.12], r: [0, 0, e * 0.3] }); }); w.add(G.sph(0.09, 10, 8), '#ff7a8a', { p: [0, -0.42, 0.2] });
  const wr = mesh(w.build(), mats.still, false); wr.position.set(c.position.x, c.position.y + 1.74, c.position.z + 4.12); W.scene.add(wr);
  return { tree, star, at: [x, z], lights: [[x, z, 6.4, 0.95, 0]], glows: [[x, y + 6.1, z, 1.15]] };
}
