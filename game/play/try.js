// Only for trying out: three ways of moving, side by side. Goes away once one is chosen.
import { A } from '../app.js';
import { F, FEELS, setFeel } from './feel.js';
import { el } from '../ui/kit.js';

const IDS = Object.keys(FEELS); let bar = null, timer = 0;
function pick(id) {
  setFeel(id); try { localStorage.setItem('cc-try-feel', id); } catch (e) { /* fine without */ } const g = A.game; if (g && g.rig) g.rig.feel();
  bar.querySelectorAll('button').forEach(b => { const on = b.dataset.id === id; b.style.background = on ? '#22345a' : '#fff'; b.style.color = on ? '#fff' : '#22345a'; b.setAttribute('aria-pressed', on); }); const p = bar.querySelector('p'); p.textContent = A.game.input && A.game.input.touch ? F.thumb : F.keys; p.hidden = false; clearTimeout(timer); timer = setTimeout(() => { p.hidden = true; }, 9000);
}
export function tryFeels() {
  bar = el(`<div class="thru" style="position:absolute;left:50%;bottom:calc(10px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:5;text-align:center;font:600 15px Fredoka,sans-serif;color:#22345a;max-width:46vw"><p style="margin:0 0 6px;padding:6px 12px;border-radius:14px;background:rgba(255,255,255,.92)"></p><div style="display:inline-flex;gap:6px;pointer-events:auto">${IDS.map((id, i) => `<button type="button" data-id="${id}" tabindex="-1" style="border:0;border-radius:14px;padding:9px 13px;font:inherit;cursor:pointer;touch-action:manipulation">${i + 1} ${FEELS[id].name}</button>`).join('')}</div></div>`);
  A.game.hud.h.appendChild(bar); bar.addEventListener('pointerdown', e => { const b = e.target.closest('button'); if (b) { e.preventDefault(); pick(b.dataset.id); } });
  window.addEventListener('keydown', e => { if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName) || e.metaKey || e.ctrlKey) return; const id = IDS[+e.key - 1]; if (id) pick(id); });
  // how evenly this device draws while the pet runs: pictures a second, and how many of them came late (a gap of more than one and a half usual ones)
  const m = document.createElement('div'); m.style.cssText = 'margin-top:4px;font-size:12px;color:#fff;text-shadow:0 1px 3px #22345a'; bar.appendChild(m); let last = 0, gaps = [], at = 0;
  const tick = t => { requestAnimationFrame(tick); const d = t - last; last = t; const b = A.game && A.game.body; if (document.hidden || d > 1000 || !b || b.speed < 1) return; gaps.push(d); if (gaps.length > 600) gaps.shift(); if (gaps.length > 60 && t - at > 1000) { at = t; const s = [...gaps].sort((x, y) => x - y), usual = s[s.length >> 1], sum = s.reduce((x, y) => x + y, 0); m.textContent = `${Math.round(gaps.length / sum * 1000)} pictures a second, ${s.filter(x => x > usual * 1.5).length} of ${gaps.length} late, longest ${Math.round(s[s.length - 1])} ms, quality ${A.tier}`; } }; requestAnimationFrame(tick);
  let was = null; try { was = localStorage.getItem('cc-try-feel'); } catch (e) { /* fine without */ } pick(FEELS[was] ? was : IDS[0]);
}
