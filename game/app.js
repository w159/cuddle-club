// Shared handles. main.js fills this in; other modules read it, so nothing has to pass long argument lists around.
export const A = { time: 0, stage: null, paused: 0, quality: 2 };
const later = [];
// timers that follow game time: they wait while the game is paused and never fire after a screen has gone
export function wait(secs, fn, owner) { const t = { left: secs, fn, owner }; later.push(t); return t; }
export function dropWaits(owner) { for (let i = later.length - 1; i >= 0; i--) if (later[i].owner === owner) later.splice(i, 1); }
export function tickWaits(dt) { for (let i = later.length - 1; i >= 0; i--) { const t = later[i]; t.left -= dt; if (t.left <= 0) { later.splice(later.indexOf(t), 1); t.fn(); } } }
export const child = s => s.settings.childName || 'Briar';
