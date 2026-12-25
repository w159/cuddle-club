// Small DOM helpers and the shared panels.
import { icon } from './icons.js';
import { sfx, speak, hush } from '../audio.js';

export const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export function el(html) { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; }
export const root = () => document.getElementById('ui');
export const btn = (label, ic, cls = '', attrs = '') => `<button type="button" class="btn ${cls}" ${attrs}>${ic ? icon(ic) : ''}${label ? `<span>${label}</span>` : ''}</button>`;
export { icon };
// every child has a sign of their own, so that nobody has to read a name
export const kidMark = i => { const [ic, c] = [['star', '#8f6bf2'], ['rocket', '#38a9f5'], ['flower', '#35c081'], ['moon', '#33497d'], ['cake', '#ff8a5c'], ['bolt', '#ff5c8a']][i] || ['star', '#8f6bf2']; return `<i class="kidmark" style="--c:${c}">${icon(ic)}</i>`; };

// ---------- panels: a stack, the top one owns Escape ----------
const stack = [], watchers = new Set();
export const panelOpen = () => stack.length > 0;
export const onPanels = f => { watchers.add(f); return () => watchers.delete(f); };
const tell = () => watchers.forEach(f => f(stack.length));
export function closeAll() { while (stack.length) stack[stack.length - 1].close(); }
// opts: title, icon, html, cls, buttons [{label, icon, cls, act}], x (false hides the close button), onClose, wide, say (words read aloud), voice (options for speak)
// the way from one place to another: felt curtains close, change() happens behind them, and they part again
const calm = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
export function curtain(to, change) { const f = el(`<div class="curtain thru" data-to="${to}"><i></i><i></i>${icon('star')}</div>`); root().appendChild(f); f.offsetWidth; f.classList.add('shut'); return new Promise(r => setTimeout(async () => { await change(); r(); requestAnimationFrame(() => requestAnimationFrame(() => { f.classList.remove('shut'); f.classList.add('open'); setTimeout(() => f.remove(), 620); })); }, calm.matches ? 210 : 400)); }
export function panel(o) {
  const v = el(`<div class="veil" role="dialog" aria-modal="true" aria-label="${esc(o.title || 'Panel')}"><section class="panel ${o.cls || ''}" ${o.width ? `style="width:${o.width}"` : ''}>
    ${o.title ? `<header>${o.icon ? icon(o.icon) : ''}<h2>${o.title}</h2>${o.x === false ? '' : `<button type="button" class="x" aria-label="Close">${icon('close')}</button>`}</header>` : ''}
    <div class="body">${o.html || ''}</div>${o.buttons ? `<footer>${o.buttons.map((b, i) => btn(b.label, b.icon, b.cls || '', `data-b="${i}"`)).join('')}</footer>` : ''}</section></div>`);
  const p = { el: v, body: $('.body', v), open: true, close(silent) { if (!p.open) return; p.open = false; const i = stack.indexOf(p); if (i >= 0) stack.splice(i, 1); v.remove(); if (!silent) sfx.close(); if (o.onClose) o.onClose(); tell(); }, canClose: o.x !== false };
  const x = $('.x', v); if (x) x.onclick = () => { hush(); p.close(); }; v.onclick = e => { if (e.target === v && p.canClose && !o.keep) { hush(); p.close(); } };
  $$('footer [data-b]', v).forEach(b => b.onclick = () => { const q = o.buttons[b.dataset.b]; sfx.tap(); if (!q.act || q.act(p) !== false) p.close(true); });
  root().appendChild(v); stack.push(p); sfx.open(); tell(); if (o.say) speak(o.say, o.voice); const f = $('.btn, .x', v); if (f && matchMedia('(pointer: fine)').matches) f.focus({ preventScroll: true }); return p;
}
export function escape() { const p = stack[stack.length - 1]; if (p && p.canClose) { p.close(); return true; } return stack.length > 0; }
export const ask = (title, text, yes, no, act, o = {}) => panel({ title, html: `<p class="mid" style="font-size:1.15em;max-width:26em">${text}</p>`, buttons: [{ label: no, cls: 'plain' }, { label: yes, cls: o.cls || '', act: () => { act(); } }], say: o.say === false ? '' : `${title} ${text}`, x: false });

// ---------- toasts ----------
let tq = [], tNow = null;
export function toast(text, ic = 'star', ms = 2600) { tq.push([text, ic, ms]); if (!tNow) nextToast(); }
function nextToast() { const t = tq.shift(); if (!t) { tNow = null; return; } const n = el(`<div class="toast thru" role="status">${icon(t[1])}<span>${esc(t[0])}</span></div>`); tNow = n; root().appendChild(n); setTimeout(() => { n.classList.add('out'); setTimeout(() => { n.remove(); nextToast(); }, 260); }, tq.length ? Math.min(t[2], 1500) : t[2]); }

// confetti drawn on one canvas so it costs nothing when idle
export function confetti(n = 120, colors = ['#ff6f59', '#ffc53d', '#35c081', '#38a9f5', '#8f6bf2', '#ff5c8a']) {
  const c = el('<canvas class="thru" style="position:absolute;inset:0;width:100%;height:100%"></canvas>'), W = innerWidth, H = innerHeight; c.width = W; c.height = H; root().appendChild(c); const g = c.getContext('2d'); if (!g) { c.remove(); return; }
  const b = Array.from({ length: n }, (_, i) => ({ x: W * (0.5 + (Math.random() - 0.5) * 0.5), y: H * 0.42, vx: (Math.random() - 0.5) * H * 8, vy: -H * (2 + Math.random() * 4.5), r: Math.random() * 6, s: 6 + Math.random() * 9, c: colors[i % colors.length], w: Math.random() * 9 })); let t0 = performance.now(), last = t0;
  const f = t => { const dt = Math.min(0.04, (t - last) / 1000); last = t; g.clearRect(0, 0, W, H); const age = (t - t0) / 1000; b.forEach(p => { const k = 1 / (1 + 9 / H * Math.hypot(p.vx, p.vy) * dt); p.vx *= k; p.vy = (p.vy + H * 5 * dt) * k; /* the screen is about five units high: real gravity, and paper that the air soon stops */ p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.w * dt; g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.globalAlpha = Math.max(0, Math.min(1, 3.2 - age)); g.fillStyle = p.c; g.fillRect(-p.s / 2, -p.s / 2 * Math.cos(p.r * 2), p.s, p.s * Math.cos(p.r * 2) * 0.8 + 1); g.restore(); }); if (age < 3.2) requestAnimationFrame(f); else c.remove(); }; requestAnimationFrame(f);
}
