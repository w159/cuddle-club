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
  let was = null; try { was = localStorage.getItem('cc-try-feel'); } catch (e) { /* fine without */ } pick(FEELS[was] ? was : IDS[0]);
}
