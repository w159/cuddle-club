import { clamp, smooth } from '../gfx/core.js';
// The ways the island can be moved about in. F is the one in use.
// wheel: left and right turn the pet and the camera stays behind it. Without it a push is a direction on the screen.
// drift: how fast (radians a second) the view comes round after a pet that runs sideways. follow: may the view come behind a pet that walks by itself to a tapped spot.
export const FEELS = {
  behind: { name: 'Behind you', keys: 'Left and right turn. Up runs ahead. Down backs up.', thumb: 'Push up to run, sideways to turn, down to back up.', wheel: true, dist: 8.6, pitch: 0.36, drift: 0, follow: true, far: 14 },
  steady: { name: 'Steady', keys: 'Run any way you press. The view never turns by itself: drag, or hold Z or X.', thumb: 'Run any way you push. The view never turns by itself: drag to turn it.', dist: 12.5, pitch: 0.74, drift: 0, far: 18 },
  gentle: { name: 'Gentle', keys: 'Run any way you press. The view drifts round slowly while you run.', thumb: 'Run any way you push. The view drifts round slowly while you run.', dist: 9.5, pitch: 0.42, drift: 0.6, follow: true, far: 14 },
};
export const F = { ...FEELS.behind, id: 'behind' };
export function setFeel(id) { for (const k in F) delete F[k]; Object.assign(F, FEELS[id] || FEELS.behind, { id: FEELS[id] ? id : 'behind' }); }
// A push as a wheel: sideways turns, up goes ahead, down backs up. A thumb pushed out sideways keeps walking, since a thumb is never quite still; a key turns the pet on the spot.
export function wheel(inp) { const m = Math.min(1, Math.hypot(inp.x, inp.y)), s = inp.x / m, c = -inp.y / m; return { go: c < -0.5 ? -m : m * clamp(c * 1.5, inp.thumb ? 0.45 : 0, 1), turn: Math.sign(s) * smooth(0.06, 0.75, Math.abs(s)) * m }; }
