// Paper planes, Jude's own game: which message comes, how it is cut into pieces, and how a paper plane flies. No screen in here.
import { LOVE_NOTES } from './words.js';
import { ONLY } from './mailbag.js';

// Daddy's own thirty letters, without the ones that are only Briar's. All of them are recorded in his voice in the game
export const NOTES = LOVE_NOTES.map((_, i) => i).filter(i => !ONLY['first.' + i]);
// a message is cut into at most eight pieces that stay in order, so that a long one is not a long wait
export function pieces(text, most = 8) { const w = String(text).trim().split(/\s+/), n = Math.min(most, w.length), out = []; for (let i = 0, at = 0; i < n; i++) { const to = Math.round((i + 1) * w.length / n); out.push(w.slice(at, to).join(' ')); at = to; } return out; }
// every message comes once before one comes twice. seen is kept in the save and changed here
export function nextNote(seen, roll = Math.random) { let left = NOTES.filter(i => !seen.includes(i)); if (!left.length) { const last = seen[seen.length - 1]; seen.length = 0; left = NOTES.filter(i => i !== last); } const i = left[Math.floor(roll() * left.length)]; seen.push(i); return i; }

// planes to fold: from how many messages on, colours (top, under, stripe), how well they glide and how much a puff helps
export const DESIGNS = [
  { n: 0, name: 'Dart', c: ['#ffffff', '#c9d6ea', '#38a9f5'], glide: 7.5, trim: 7.4, puff: 2.3 }, { n: 2, name: 'Floater', c: ['#d9f7e4', '#8fd9ae', '#1f9560'], glide: 9.6, trim: 6.2, puff: 1.9 }, { n: 5, name: 'Swallow', c: ['#ffd9d2', '#f0a093', '#d94a35'], glide: 8.4, trim: 7, puff: 2.7 },
  { n: 9, name: 'Tiger', c: ['#ffd98a', '#f0a63c', '#22345a'], glide: 8, trim: 8.2, puff: 3 }, { n: 14, name: 'Night flyer', c: ['#7f8fd6', '#3d5290', '#ffc53d'], glide: 10.2, trim: 6.8, puff: 2.4 }, { n: 20, name: 'Comet', c: ['#e2d3ff', '#8f6bf2', '#ff5c8a'], glide: 10.8, trim: 7.8, puff: 3.2 },
];
export const unlocked = n => DESIGNS.filter(d => n >= d.n).length;
const G = 9.8;
// x and y in metres, a: where the nose points, v: how fast. pull: 0 to 1, how far it was drawn back
export const launch = (pull, angle, d = DESIGNS[0]) => ({ x: 0, y: 1.6, a: Math.max(-0.35, Math.min(1.15, angle)), v: 5 + 9.5 * Math.max(0, Math.min(1, pull)), t: 0, puffs: 3, top: 1.6, down: false, d });
// a real glider in two lines: fast lifts the nose, slow lets it sink, and the air slows it down. Paper cannot lift more than a little over
// its own weight, so a hard throw goes far and does not loop into the ground
export function step(s, dt) {
  if (s.down) return s; const { glide, trim } = s.d, lift = G / (trim * trim), v = Math.max(1.6, s.v); s.a += (Math.min(v * lift, 1.12 * G / v) - G * Math.cos(s.a) / v) * dt; s.v = Math.max(1.6, Math.min(19, v + (-G * Math.sin(s.a) - lift / glide * v * v) * dt)); s.a = Math.atan2(Math.sin(s.a), Math.cos(s.a));
  s.x += Math.cos(s.a) * s.v * dt; s.y += Math.sin(s.a) * s.v * dt; s.t += dt; s.top = Math.max(s.top, s.y); if (s.y <= 0 || s.t > 60) { s.y = Math.max(0, s.y); s.down = true; } if (s.x < 0) s.x = 0; return s;
}
export function puff(s) { if (s.down || s.puffs < 1) return false; s.puffs--; s.v = Math.min(19, s.v + s.d.puff); s.a = Math.max(s.a, 0.12) + 0.1; return true; }
