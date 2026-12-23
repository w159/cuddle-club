// Only for trying out: shows how evenly this device draws while the pet runs. Goes away before the game goes live.
import { A } from '../app.js';
export function meter() {
  const m = document.createElement('div'); m.style.cssText = 'position:absolute;left:50%;bottom:calc(6px + env(safe-area-inset-bottom));transform:translateX(-50%);max-width:44vw;padding:4px 10px;border-radius:10px;background:rgba(34,52,90,.72);color:#fff;font:600 12px Fredoka,sans-serif;text-align:center'; A.game.hud.h.appendChild(m); m.textContent = 'Run about for ten seconds';
  let last = 0, gaps = [], at = 0; const tick = t => {
    requestAnimationFrame(tick); const d = t - last; last = t; const b = A.game.body; if (document.hidden || d > 1000 || d <= 0 || b.speed < 1) return; gaps.push(d); if (gaps.length > 900) gaps.shift(); if (gaps.length < 90 || t - at < 1000) return; at = t;
    const s = [...gaps].sort((x, y) => x - y), usual = s[s.length >> 1], all = s.reduce((x, y) => x + y, 0), c = A.renderer.domElement; m.textContent = `${Math.round(s.length / all * 1000)} pictures a second${A.half ? ' (every other one)' : ''}, ${(s.filter(x => x > usual * 1.5).length / s.length * 100).toFixed(1)}% late, longest ${Math.round(s[s.length - 1])} ms, ${c.width} x ${c.height}, step ${A.tier}`;
  }; requestAnimationFrame(tick);
}
