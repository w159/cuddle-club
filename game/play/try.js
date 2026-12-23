// Only for trying out: keeps the last ten seconds of pictures and shows the longest waits and what they were spent on, so one screenshot tells enough. Goes away before the game goes live.
import { A } from '../app.js';
export function meter() {
  const m = document.createElement('div'); m.style.cssText = 'position:absolute;left:50%;bottom:calc(4px + env(safe-area-inset-bottom));transform:translateX(-50%);width:max-content;max-width:46vw;padding:4px 10px;border-radius:10px;background:rgba(24,36,70,.86);color:#fff;font:600 12px/1.35 Fredoka,sans-serif;text-align:center;pointer-events:none;z-index:9'; A.game.hud.h.appendChild(m); m.textContent = 'Copy 4. Run about for ten seconds';
  let last = 0, l = [], at = 0, n = 0, top = null, was = null; const say = q => `${Math.round(q.d)} (game ${Math.round(q.think)}, drawing ${Math.round(q.draw)})`;
  const tick = t => {
    requestAnimationFrame(tick); const d = t - last; last = t; const run = A.game.body.speed > 1; if (document.hidden || d > 2000 || d <= 0) { was = null; return; }
    if (was) { const q = { d, think: was.think, draw: was.draw }; l.push(q); if (run && (!top || d > top.d)) top = q; } was = { think: A.stats.think || 0, draw: A.stats.draw || 0 }; let all = 0; for (let i = l.length; i--;) { all += l[i].d; if (all > 10000) { l = l.slice(i); break; } } n++; if (l.length < 90 || t - at < 1000) return; at = t;
    const s = l.map(q => q.d).sort((x, y) => x - y), beat = A.stats.beat.beat * 1000 || 17, sum = s.reduce((x, y) => x + y, 0), late = s.filter(x => x > beat * 1.5).length, c = A.renderer.domElement;
    m.innerHTML = `Copy 4: ${Math.round(s.length / sum * 1000)} pictures a second${A.half ? ' (every other one)' : ''}, screen ${Math.round(1000 / beat)}, ${late} late in ten seconds<br>Longest waits now: ${[...l].sort((x, y) => y.d - x.d).slice(0, 2).map(say).join(', ')} ms<br>Longest while running: ${top ? say(top) : 'none yet'} ms<br>${c.width} x ${c.height}, step ${A.tier}, changed ${A.stats.changes || 0} times`;
  }; requestAnimationFrame(tick);
}
