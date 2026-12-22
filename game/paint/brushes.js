// How each brush lays paint down, one short piece at a time.
import { E } from './engine.js';
const TAU = Math.PI * 2, WHITE = '#ffffff', pick = a => a[Math.floor(Math.random() * a.length)];
export const BRUSHES = [['marker', 'Marker'], ['pencil', 'Pencil'], ['crayon', 'Crayon'], ['brush', 'Paint'], ['watercolor', 'Watercolor'], ['spray', 'Spray'], ['neon', 'Neon'], ['glitter', 'Glitter'], ['rainbow', 'Rainbow'], ['ribbon', 'Ribbon'], ['star', 'Stars'], ['heart', 'Hearts']];
const SMOOTH = { marker: 1, crayon: 1, eraser: 1, neon: 1, watercolor: 1, pencil: 1 };
// adds a point; returns [from, to, bend]. Smooth brushes curve through the midpoints of the finger's path.
export function step(s, p) { const last = s.last; s.last = p; if (!SMOOTH[s.kind]) return [last, p, null]; const mid = [(last[0] + p[0]) / 2, (last[1] + p[1]) / 2], from = s.mid || last; s.mid = mid; return [from, mid, last]; }
export function tail(s) { if (!SMOOTH[s.kind] || !s.mid || (s.mid[0] === s.last[0] && s.mid[1] === s.last[1])) return null; const o = [s.mid, s.last, null]; s.mid = s.last; return o; }
export const reach = k => ({ neon: 2.4, watercolor: 1.6, star: 1.9, heart: 1.9, spray: 1.2, glitter: 1.4 })[k] || 1;

const grain = {};
function crayon(g, color) { if (grain[color]) return grain[color]; const t = document.createElement('canvas'); t.width = t.height = 96; const c = t.getContext('2d'); c.fillStyle = color; c.fillRect(0, 0, 96, 96); const px = c.getImageData(0, 0, 96, 96); for (let i = 3; i < px.data.length; i += 4) px.data[i] = Math.random() < 0.27 ? 0 : 150 + Math.random() * 105; c.putImageData(px, 0, 0); return grain[color] = g.createPattern(t, 'repeat'); }
function dab(g, x, y, r, c) { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(${c[0]},${c[1]},${c[2]},.11)`); q.addColorStop(0.6, `rgba(${c[0]},${c[1]},${c[2]},.075)`); q.addColorStop(1, `rgba(${c[0]},${c[1]},${c[2]},0)`); g.fillStyle = q; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
const quad = (a, c, b, t) => [(1 - t) * (1 - t) * a[0] + 2 * (1 - t) * t * c[0] + t * t * b[0], (1 - t) * (1 - t) * a[1] + 2 * (1 - t) * t * c[1] + t * t * b[1]];
const shade = (c, k) => { const q = E.rgba(c); return `rgb(${q.slice(0, 3).map(v => Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k))).join(',')})`; };
export const tint = shade;

export function segment(g, s, w, from, to, bend) {
  const len = Math.hypot(to[0] - from[0], to[1] - from[1]); g.save(); g.lineCap = g.lineJoin = 'round'; g.lineWidth = w;
  const trace = () => { g.beginPath(); g.moveTo(from[0], from[1]); if (bend) g.quadraticCurveTo(bend[0], bend[1], to[0] + 0.01, to[1]); else g.lineTo(to[0] + 0.01, to[1]); }, k = s.kind;
  if (k === 'watercolor') { const rgb = E.rgba(s.color), n = Math.max(1, Math.ceil(len / Math.max(2, w * 0.16))); for (let i = s.wet ? 1 : 0; i <= n; i++) { const q = bend ? quad(from, bend, to, i / n) : [from[0] + (to[0] - from[0]) * i / n, from[1] + (to[1] - from[1]) * i / n]; for (let j = 0; j < (!s.wet && len < 0.5 ? 4 : 1); j++) dab(g, q[0], q[1], w * 0.7 * (0.9 + Math.random() * 0.2), rgb); } s.wet = true; }
  else if (k === 'neon') { // the bright middle is drawn again over the last bit, or each new glow would cover it
    s.path = s.path || []; s.path.push([from, to, bend, len]); let far = 0, i = s.path.length - 1; while (i > 0 && far < w * 2.2) far += s.path[i--][3]; s.path.splice(0, i); g.strokeStyle = s.color; g.shadowColor = s.color; g.shadowBlur = Math.max(8, w * 1.1); trace(); g.stroke(); g.shadowBlur = 0; g.shadowColor = 'transparent'; g.lineWidth = Math.max(2, w * 0.4); g.strokeStyle = shade(s.color, 0.8); g.beginPath(); s.path.forEach((q, j) => { if (!j) g.moveTo(q[0][0], q[0][1]); if (q[2]) g.quadraticCurveTo(q[2][0], q[2][1], q[1][0] + 0.01, q[1][1]); else g.lineTo(q[1][0] + 0.01, q[1][1]); }); g.stroke(); }
  else if (k === 'spray') { g.fillStyle = s.color; const n = Math.ceil(w * 1.1), m = Math.max(1, Math.ceil(len / (w * 0.5))); for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = Math.random() * TAU, d = Math.sqrt(Math.random()) * w, t = (j + 1) / m; g.fillRect(from[0] + (to[0] - from[0]) * t + Math.cos(a) * d, from[1] + (to[1] - from[1]) * t + Math.sin(a) * d, 2.4, 2.4); } }
  else if (k === 'brush') { // many fine hairs, each a slightly different shade
    if (!s.hairs) s.hairs = Array.from({ length: 22 }, () => { const a = Math.random() * TAU, r = Math.sqrt(Math.random()); return [Math.cos(a) * r / 2, Math.sin(a) * r / 2, shade(s.color, Math.random() * 0.36 - 0.16), 0.1 + Math.random() * 0.13]; }); for (const h of s.hairs) { g.strokeStyle = h[2]; g.lineWidth = Math.max(1.2, w * h[3]); g.beginPath(); g.moveTo(from[0] + h[0] * w, from[1] + h[1] * w); g.lineTo(to[0] + h[0] * w + 0.01, to[1] + h[1] * w); g.stroke(); } }
  else if (k === 'ribbon') { const a = -0.8, dx = Math.cos(a) * w * 0.55, dy = Math.sin(a) * w * 0.55; g.fillStyle = g.strokeStyle = s.color; g.lineWidth = 1.5; g.beginPath(); g.moveTo(from[0] - dx, from[1] - dy); g.lineTo(from[0] + dx, from[1] + dy); g.lineTo(to[0] + dx + 0.5, to[1] + dy); g.lineTo(to[0] - dx + 0.5, to[1] - dy); g.closePath(); g.fill(); g.stroke(); }
  else if (k === 'star' || k === 'heart') { s.go = (s.go ?? 1e9) + len; const gap = w * 1.7; if (s.go >= gap) { s.go = 0; const r = w * (0.62 + Math.random() * 0.55), a = (Math.random() - 0.5) * 0.9; g.translate(to[0], to[1]); g.rotate(a); g.fillStyle = shade(s.color, Math.random() * 0.5 - 0.12); g.beginPath(); E.shapePath(k, -r, -r, r, r).forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.closePath(); g.fill(); } }
  else {
    if (k === 'eraser') g.strokeStyle = WHITE; else if (k === 'crayon') g.strokeStyle = crayon(g, s.color); else if (k === 'rainbow') { s.hue = (s.hue + len * 0.5) % 360; g.strokeStyle = `hsl(${s.hue},92%,58%)`; } else g.strokeStyle = s.color; if (k === 'pencil') { g.lineWidth = Math.max(1.6, w * 0.28); g.globalAlpha = 0.82; } trace(); g.stroke();
    if (k === 'glitter') { const n = 1 + Math.floor(len / 6); for (let i = 0; i < n; i++) { if (Math.random() < 0.35) continue; const a = Math.random() * TAU, d = w * Math.random() * 0.72, r = 3 + Math.random() * w * 0.16, u = Math.random(), x = from[0] + (to[0] - from[0]) * u + Math.cos(a) * d, y = from[1] + (to[1] - from[1]) * u + Math.sin(a) * d; g.fillStyle = pick(['#ffffff', '#fff4a8', '#ffd1f0', '#d6f3ff']); g.beginPath(); g.moveTo(x, y - r); g.lineTo(x + r / 3, y - r / 3); g.lineTo(x + r, y); g.lineTo(x + r / 3, y + r / 3); g.lineTo(x, y + r); g.lineTo(x - r / 3, y + r / 3); g.lineTo(x - r, y); g.lineTo(x - r / 3, y - r / 3); g.fill(); } }
  }
  g.restore();
}
// a small wavy sample of a brush for its button
export function sample(c, kind, color) { const g = c.getContext('2d'), W = c.width, H = c.height; g.clearRect(0, 0, W, H); const s = { kind, color, hue: 0, last: [14, H / 2] }, w = { spray: 20, watercolor: 27, glitter: 17, brush: 20, star: 13, heart: 13, pencil: 14, ribbon: 20 }[kind] || 14; for (let x = 14; x <= W - 14; x += 3) { if (kind === 'rainbow') s.hue += 6; segment(g, s, w, ...step(s, [x, H / 2 + Math.sin((x - 14) / (W - 28) * TAU) * H * 0.2])); } const t = tail(s); if (t) segment(g, s, w, ...t); }
