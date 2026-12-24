// The laws everything in the game moves by. Real numbers for the real world, written once, so that a ball, a pet, a leaf and a drop
// of water all obey the same ones. Nothing here knows about pictures or games, so tests/physics.mjs can hold it against the textbook.
//
// The scale: the pets are 57 cm tall and 1.45 units high in the game, so one unit is 0.3924 m. With that, real gravity, 9.81 m/s2, is
// 25 units/s2. Lengths are in units, masses in kg, times in seconds.
export const UNIT = 0.3924, GRAV = 9.81 / UNIT, UNIT3 = UNIT ** 3;
export const AIR = 1.2 * UNIT3, WATER = 1000 * UNIT3; // kg in one cubic unit of each

// What things are made of. density: kg/m3 (hollow things count as a whole). mu: grip. e: how much of its speed a thing keeps when it bounces.
// roll: how much a soft surface holds back what rolls over it, as a share of its weight
const m = (density, mu, e, roll = 0.004) => ({ density, mu, e, roll });
export const MAT = {
  wood: m(420, 0.55, 0.42, 0.006), stone: m(2400, 0.7, 0.32, 0.03), metal: m(2600, 0.45, 0.4), rubber: m(1100, 0.95, 0.82, 0.01), ball: m(26, 0.8, 0.78, 0.04), beach: m(5, 0.55, 0.74, 0.015), fur: m(430, 0.8, 0.12, 0.05), cloth: m(90, 0.65, 0.18, 0.05),
  straw: m(60, 0.75, 0.2, 0.05), fruit: m(720, 0.55, 0.3, 0.02), pumpkin: m(480, 0.55, 0.22, 0.03), nut: m(610, 0.5, 0.36, 0.02), snowball: m(350, 0.5, 0.05, 0.12), glass: m(700, 0.4, 0.35), plastic: m(120, 0.4, 0.5), paper: m(140, 0.5, 0.15, 0.03), ice: m(917, 0.05, 0.25), wool: m(45, 0.7, 0.28, 0.08),
  // the ground
  grass: m(1500, 0.75, 0.55, 0.045), sand: m(1600, 0.7, 0.12, 0.14), snow: m(300, 0.28, 0.14, 0.09), rock: m(2400, 0.8, 0.78, 0.012), floor: m(600, 0.6, 0.72, 0.008), cloud: m(1, 0.5, 0.86, 0.1), spring: m(100, 0.8, 0.92, 0.01),
};
// two things that touch: the grip and the bounce lie between those of each
export const grip = (a, b) => Math.sqrt(a.mu * b.mu), bouncy = (a, b) => Math.sqrt(a.e * b.e);

// ---------- through the air ----------
// Falling and flying for one step, exactly: with a steady pull the way travelled does not depend on how long the steps are.
export function fly(p, v, dt, g = GRAV) { p.x += v.x * dt; p.z += v.z * dt; p.y += (v.y - g * dt / 2) * dt; v.y -= g * dt; }
// Air holds back with the square of the speed: F = 1/2 rho Cd A v2. This gives k in a = -k v|v| for something of that mass and that width
export const airDrag = (mass, area, cd = 0.47, rho = AIR) => rho * cd * area / 2 / mass;
// one step of that drag, worked out exactly, against air that may itself be moving
export function resist(v, k, dt, wx = 0, wy = 0, wz = 0) { const x = v.x - wx, y = v.y - wy, z = v.z - wz, f = 1 / (1 + k * Math.sqrt(x * x + y * y + z * z) * dt); v.x = wx + x * f; v.y = wy + y * f; v.z = wz + z * f; }
// the speed at which weight and drag are even, and the k that belongs to it. A petal has a small one, a stone a large one
export const topFall = k => Math.sqrt(GRAV / k), dragFor = fall => GRAV / (fall * fall);
// How a thrown thing gets from one place to another: the speed it needs at the start to rise h above the higher end, and the time it takes
export function throwTo(a, b, h = 1) { const top = Math.max(a.y, b.y) + Math.max(0.02, h), up = Math.sqrt(2 * GRAV * (top - a.y)), t = up / GRAV + Math.sqrt(2 * (top - b.y) / GRAV); return { x: (b.x - a.x) / t, y: up, z: (b.z - a.z) / t, t }; }
export const riseFor = v => v * v / (2 * GRAV), jumpFor = h => Math.sqrt(2 * GRAV * h);
// Hopping on the spot to a height h, for ever: how high it is after t seconds. A bounce lasts as long as gravity says
export const hopTime = h => 2 * Math.sqrt(2 * h / GRAV);
export function hopAt(t, h) { const T = hopTime(h), u = ((t % T) + T) % T; return GRAV * u * (T - u) / 2; }
// hopping in time with music or steps: b goes up by pi for every hop, and air is the share of it that is spent off the ground (hopTime / the time of a hop)
export const beatHop = (b, air = 0.75) => { const u = ((((b / Math.PI) % 1) + 1) % 1 - 0.5) / air + 0.5; return u > 0 && u < 1 ? 4 * u * (1 - u) : 0; };
// a jump from one spot to another as part of a move that something else times: u from 0 to 1, a true parabola
export const arc = u => 4 * u * (1 - u);

// ---------- wings ----------
// A wing in moving air: lift stands across the wind, drag lies along it, both with the square of the speed. lift and drag are per kg.
// It gives the push for one second as [x, y, z]
export function wing(v, wind, lift, drag, out) {
  const x = v.x - wind.x, y = v.y - wind.y, z = v.z - wind.z, s = Math.sqrt(x * x + y * y + z * z) || 1e-6, h = Math.sqrt(x * x + z * z) || 1e-6;
  out.x = -drag * s * x - lift * s * y * x / h; out.y = -drag * s * y + lift * s * h; out.z = -drag * s * z - lift * s * y * z / h; return out;
}
// the lift and the drag of a wing that glides level at `speed` while it sinks at `sink`: in balance its force carries the weight
export function wingFor(speed, sink) { const s2 = speed * speed + sink * sink; return { lift: GRAV * speed / s2 / Math.sqrt(s2), drag: GRAV * sink / s2 / Math.sqrt(s2) }; }

// ---------- in the water ----------
// how much of a ball of radius r is under water when its middle is d below the surface, from 0 to 1
export function sunkBall(r, d) { const h = Math.max(0, Math.min(2 * r, r + d)); return h * h * (3 * r - h) / (4 * r * r * r); }
// the same for an upright capsule: r wide, h tall, its foot at y
export function sunkPet(r, h, foot, surface) { const c = Math.max(0, h - 2 * r), V = r * r * (c + 4 / 3 * r), d = surface - foot; if (d <= 0) return 0; const low = Math.min(r, d), a = low * low * (r - low / 3), mid = Math.max(0, Math.min(c, d - r)) * r * r, t = Math.max(0, Math.min(r, d - r - c)), b = t * (r * r - t * t / 3); return Math.min(1, (a + mid + b) / V); }

// ---------- swinging and rolling ----------
export const swingPull = (angle, length) => -GRAV / length * Math.sin(angle); // a pendulum: only its length counts, not its weight
// Down a slide or a track: pulled by the part of gravity that lies along it, held back by rubbing and by air. slope: the angle down
export const slideStep = (v, slope, mu, k, dt) => { const a = GRAV * (Math.sin(slope) - mu * Math.cos(slope) * Math.sign(v || Math.sin(slope))); return (v + a * dt) / (1 + k * Math.abs(v) * dt); };
// A spring that has been wound up (a mushroom's cap, a trampoline, a cloud): it gives back the push stored in it, and more to whoever drops on it from higher
export const springUp = (stored, into, e = 0.6) => Math.sqrt(stored * stored + e * e * Math.max(0, into * into - stored * stored));
