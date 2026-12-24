// The wind: one breeze over a whole place, a little different everywhere, that comes and goes in gusts. Petals, smoke, bubbles, balloons,
// tumbleweeds and beach balls all feel the same one. In units a second: about walking pace at its strongest.
export function windAt(x, z, t, out) {
  const s = 1.3 + 0.8 * Math.sin(0.31 * t + 0.05 * x) + 0.45 * Math.sin(0.73 * t - 0.08 * z + 2) + 0.2 * Math.sin(1.9 * t + 0.21 * (x + z)), a = 0.45 + 0.5 * Math.sin(0.11 * t + 0.01 * z);
  out.x = s * Math.cos(a); out.y = 0.12 * Math.sin(1.3 * t + 0.4 * x); out.z = s * Math.sin(a); return out;
}
