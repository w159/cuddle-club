// Shared handles. main.js fills this in; other modules read it, so nothing has to pass long argument lists around.
export const A = { time: 0, stage: null, paused: 0, quality: 2 };
const later = [];
// timers that follow game time: they wait while the game is paused and never fire after a screen has gone
export function wait(secs, fn, owner) { const t = { left: secs, fn, owner }; later.push(t); return t; }
export function dropWaits(owner) { for (let i = later.length - 1; i >= 0; i--) if (later[i].owner === owner) later.splice(i, 1); }
// one timer may drop others (a game that ends), so go through a copy and skip what is gone
export function tickWaits(dt) { for (const t of later.slice().reverse()) { if (!later.includes(t)) continue; t.left -= dt; if (t.left <= 0) { later.splice(later.indexOf(t), 1); t.fn(); } } }
export const child = s => s.settings.childName || 'Briar';
// The screen shows pictures at an even beat, but the browser tells the time of each one roughly: a few thousandths of a second early or late, Safari above all. Moved by those rough times the pet takes a long step, then a short one, and seems to skip.
// So the beat of the screen is worked out, and every picture counts as one whole beat, or two or three when some were missed. What is over or short is paid back too slowly to see.
const RATES = [24, 30, 40, 48, 50, 60, 72, 75, 80, 90, 100, 120, 144, 165, 240];
export class Beat {
  constructor() { this.beat = 0; this.owed = 0; this.n = 0; this.last = []; }
  learn() {
    const l = this.last, m = [...l].sort((a, b) => a - b)[l.length >> 1], k = [2, 3].find(k => l.filter(x => Math.abs(x - m / k) < m / k * 0.25).length > l.length * 0.12) || 1; let all = 0, beats = 0; for (const x of l) { all += x; beats += Math.max(1, Math.round(x * k / m)); }
    let b = all / beats; const r = RATES.find(h => Math.abs(1 / h - b) < b * 0.025); if (r) b = 1 / r; if (!this.beat || Math.abs(b - this.beat) > this.beat * 0.1) { this.beat = b; this.owed = 0; }
  }
  time(raw) { // seconds since the last picture, as the browser says: gives back how long it really was
    if (raw > 0.25) { this.owed = 0; return raw; } const l = this.last; l.push(raw); if (l.length > 90) l.shift(); if (l.length < 10) return raw; if (this.n++ % 30 === 0) this.learn();
    const b = this.beat, want = raw + this.owed, whole = Math.max(1, Math.floor(want / b + 0.25)) * b, over = Math.max(-2 * b, Math.min(2 * b, want - whole)), back = Math.max(-0.05 * b, Math.min(0.05 * b, over * (over > 0 ? 0.015 : 0.08))); this.owed = over - back; this.beat += back * 0.002; return whole + back;
  }
}
