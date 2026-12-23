// One set of controls from touch, keys, mouse and game pads.
import { smooth } from '../gfx/core.js';
export class Input {
  constructor(el, ui) {
    this.el = el; this.x = 0; this.y = 0; this.camX = 0; this.camY = 0; this.zoom = 0; this.jumpHeld = false; this.keys = new Set(); this.enabled = true; this.stick = null; this.drag = null; this.on = {}; this.touch = matchMediaCoarse(); this.ui = ui; this.pads = {}; this.named = {}; this.two = { x: 0, y: 0, t: 1 };
    const o = { passive: false };
    el.addEventListener('pointerdown', e => this.down(e), o); window.addEventListener('pointermove', e => this.move(e), o); window.addEventListener('pointerup', e => this.up(e)); window.addEventListener('pointercancel', e => this.up(e));
    ['touchend', 'touchcancel'].forEach(n => window.addEventListener(n, e => { if (!e.touches.length) this.lift(); })); // with no finger left on the glass nothing is held, even if the browser never said that one was lifted
    el.addEventListener('touchstart', e => e.preventDefault(), o); // see steady() below
    el.addEventListener('contextmenu', e => e.preventDefault()); el.addEventListener('wheel', e => this.wheel(e), o);
    window.addEventListener('keydown', e => this.key(e, true)); window.addEventListener('keyup', e => this.key(e, false)); window.addEventListener('blur', () => this.release());
  }
  // where the stick is held: it comes to the thumb, so putting a thumb down pushes nowhere. Only a thumb put down out on the rim of the pad means that way at once.
  grip(e) { const r = this.ui ? this.ui.rest() : { x: e.clientX, y: e.clientY, r: 66 }, dx = e.clientX - r.x, dy = e.clientY - r.y, d = Math.hypot(dx, dy), on = d < r.r * 1.25, R = r.r * 0.86, k = on && d > 1 ? smooth(0.5, 0.95, d / r.r) * R / d : 0; return { id: e.pointerId, x: e.clientX - dx * k, y: e.clientY - dy * k, R, on, t: performance.now(), sx: e.clientX, sy: e.clientY, far: 0 }; }
  push(e) {
    const s = this.stick, R = s.R; let dx = e.clientX - s.x, dy = e.clientY - s.y; const d = Math.hypot(dx, dy);
    if (d > R * 1.2) { s.x += dx * (1 - R * 1.2 / d); s.y += dy * (1 - R * 1.2 / d); dx = e.clientX - s.x; dy = e.clientY - s.y; } // the stick follows a thumb that wanders, so the way back is always short
    const m = Math.min(1, Math.hypot(dx, dy) / R), a = Math.atan2(dy, dx), k = m < 0.16 ? 0 : Math.min(1, (m - 0.16) / 0.64); this.x = Math.cos(a) * k; this.y = Math.sin(a) * k; if (this.ui) this.ui.stick(s, Math.cos(a) * m * R * 0.7, Math.sin(a) * m * R * 0.7); // the knob stays inside its ring
  }
  // a mouse wheel comes in big clicks, two fingers on a trackpad in a stream of tiny ones: both count for what they are. Sideways turns the view, a pinch zooms.
  wheel(e) {
    e.preventDefault(); const u = e.deltaMode === 1 ? 24 : 1, x = e.deltaX * u, y = e.deltaY * u * (e.ctrlKey ? 6 : 1); if (Math.abs(x) > Math.abs(y)) this.camX -= Math.max(-60, Math.min(60, x)); else this.zoom += Math.max(-60, Math.min(60, y)) * 0.008;
  }
  lift() { this.drag = null; if (this.stick) { this.stick = null; this.x = this.y = 0; if (this.ui) this.ui.stick(null); } }
  release() { this.keys.clear(); this.two.t = 1; this.jumpHeld = false; this.stick = null; this.drag = null; this.x = this.y = 0; if (this.ui) this.ui.stick(null); }
  key(e, d) {
    if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return; let k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (d && e.code) this.named[e.code] = e.repeat ? this.named[e.code] || k : k; else if (e.code) k = this.named[e.code] || k; // a key let go is the key that went down, whatever Shift or Option call it by then
    if (d && (e.metaKey || e.ctrlKey || k === 'Meta')) { this.keys.clear(); return; } // a shortcut of the computer. A Mac never says when a key held with Cmd comes up
    if (!this.enabled) { if (d && this.on.menuKey) this.on.menuKey(k, e); if (!d) { this.keys.delete(k); if (k === ' ') this.jumpHeld = false; } return; }
    if ([' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(k)) e.preventDefault();
    if (d && !e.repeat) { if (k === ' ') { this.jumpHeld = true; this.fire('jump'); } else if (k === 'e' || k === 'Enter') { e.preventDefault(); this.fire('act'); } else if (k === 'm') this.fire('map'); else if (k === 'Escape') this.fire('menu'); else if (k === 'q') this.fire('emote'); else if (k === 'f') this.fire('find'); this.touch = false; }
    if (d) this.keys.add(k); else { this.keys.delete(k); if (k === ' ') { this.jumpHeld = false; this.fire('jumpUp'); } }
  }
  fire(n, d) { if (this.on[n]) this.on[n](d); }
  down(e) {
    e.preventDefault(); this.fire('wake'); if (!this.enabled) { this.fire('sceneDown', e); return; } this.touch = e.pointerType !== 'mouse';
    if (e.isPrimary && this.touch) this.lift(); // the first finger on the glass: whatever was held before is gone
    const left = e.clientX < window.innerWidth * 0.5;
    if (e.pointerType !== 'mouse' && left && !this.stick) { this.stick = this.grip(e); this.push(e); }
    else if (!this.drag) this.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now(), far: 0 };
  }
  move(e) {
    if (!this.enabled) { this.fire('sceneMove', e); return; }
    if (this.stick && e.pointerId === this.stick.id) {
      e.preventDefault(); const s = this.stick; s.far = Math.max(s.far, Math.hypot(e.clientX - s.sx, e.clientY - s.sy)); this.push(e);
    } else if (this.drag && e.pointerId === this.drag.id) { const g = this.drag; this.camX += e.clientX - g.x; this.camY += e.clientY - g.y; g.x = e.clientX; g.y = e.clientY; g.far = Math.max(g.far, Math.hypot(e.clientX - g.sx, e.clientY - g.sy)); }
  }
  up(e) {
    if (!this.enabled) this.fire('sceneUp', e);
    if (this.stick && e.pointerId === this.stick.id) { const s = this.stick; this.stick = null; this.x = this.y = 0; if (this.ui) this.ui.stick(null); if (!s.on && s.far < 12 && performance.now() - s.t < 350) this.fire('tap', { x: e.clientX, y: e.clientY }); }
    if (this.drag && e.pointerId === this.drag.id) { const g = this.drag; this.drag = null; if (g.far < 12 && performance.now() - g.t < 350) this.fire('tap', { x: e.clientX, y: e.clientY }); }
  }
  read(dt = 1 / 60) { // direction on screen: x right, y down
    let kx = 0, ky = 0, vx = 0; for (const k of this.keys) { const w = WAY[k]; if (w) { if (w[0]) kx = w[0]; else ky = w[1]; } if (k === 'z') vx = 1; if (k === 'x') vx = -1; } // of two opposite keys the newer one counts
    // two fingers never leave two keys at the same moment: for a blink the slanting way still holds, so a stop does not twist the pet round
    const two = this.two; two.t += dt; if (kx && ky) { two.x = kx; two.y = ky; two.t = 0; } else if ((kx || ky) && two.t < 0.075 && (kx === two.x || ky === two.y)) { kx = two.x; ky = two.y; }
    let x = this.x + kx, y = this.y + ky; this.camX += vx * 320 * dt;
    const gp = navigator.getGamepads ? [...navigator.getGamepads()].find(p => p && p.connected) : null;
    if (gp) { const dz = v => Math.abs(v) > 0.18 ? v : 0; x += dz(gp.axes[0] || 0); y += dz(gp.axes[1] || 0); this.camX += dz(gp.axes[2] || 0) * 540 * dt; this.camY += dz(gp.axes[3] || 0) * 360 * dt; const b = i => gp.buttons[i] && gp.buttons[i].pressed; [['jump', 0], ['act', 2], ['emote', 3], ['menu', 9], ['map', 8]].forEach(([n, i]) => { const p = b(i); if (p && !this.pads[n]) { if (n === 'jump') this.jumpHeld = true; this.fire(n); } if (!p && this.pads[n] && n === 'jump') this.jumpHeld = false; this.pads[n] = p; }); }
    const l = Math.hypot(x, y); return { x: l > 1 ? x / l : x, y: l > 1 ? y / l : y };
  }
}
const WAY = { a: [-1, 0], ArrowLeft: [-1, 0], d: [1, 0], ArrowRight: [1, 0], w: [0, -1], ArrowUp: [0, -1], s: [0, 1], ArrowDown: [0, 1] };
// Safari makes the page bigger when it is tapped twice quickly or pinched, and then the stick is off the screen. It does so even where touch-action says no (WebKit bug 218015), so
// the second of two quick taps is taken from it. A button under that tap still gets its click, which would be lost with it.
export function steady(doc) {
  let was = null, from = null; const at = e => { const t = e.changedTouches[0]; return { x: t.clientX, y: t.clientY, t: e.timeStamp }; }, near = (a, b, ms) => a && b.t - a.t < ms && Math.hypot(a.x - b.x, a.y - b.y) < 40;
  doc.addEventListener('gesturestart', e => e.preventDefault(), { passive: false });
  doc.addEventListener('touchstart', e => { from = at(e); }, { passive: true, capture: true });
  doc.addEventListener('touchend', e => {
    const now = at(e), twice = near(was, now, 500); was = now; if (!twice || !e.cancelable || e.defaultPrevented || !near(from, now, 500) || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    e.preventDefault(); e.target.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: doc.defaultView, detail: 1, clientX: now.x, clientY: now.y }));
  }, { passive: false });
}
export const matchMediaCoarse = () => !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
