// Shared handles. main.js fills this in; other modules read it, so nothing has to pass long argument lists around.
export const A = { time: 0, stage: null, paused: 0, quality: 2 };
const later = [];
// timers that follow game time: they wait while the game is paused and never fire after a screen has gone
export function wait(secs, fn, owner) { const t = { left: secs, fn, owner }; later.push(t); return t; }
export function dropWaits(owner) { for (let i = later.length - 1; i >= 0; i--) if (later[i].owner === owner) later.splice(i, 1); }
// one timer may drop others (a game that ends), so go through a copy and skip what is gone
export function tickWaits(dt) { for (const t of later.slice().reverse()) { if (!later.includes(t)) continue; t.left -= dt; if (t.left <= 0) { later.splice(later.indexOf(t), 1); t.fn(); } } }
export const child = s => s.settings.childName || 'Briar';
// Browsers round the time of a frame, and it wobbles by a millisecond or two though the pictures come evenly. Small wobbles are taken out and paid back bit by bit; a really slow frame counts in full.
let beat = 0, owed = 0, odd = 0; export function pace(raw) { if (!beat || Math.abs(raw - beat) > 0.0035) { if (!beat || ++odd > 6) { beat = raw; odd = 0; } return raw; } odd = 0; beat += (raw - beat) * 0.03; owed += raw - beat; const back = Math.max(-0.0004, Math.min(0.0004, owed)); owed -= back; return beat + back; }
