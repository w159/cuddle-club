// The heads-up display: counters, the goal pointer, the live map, touch buttons, talk boxes.
import { $, el, icon, root, btn, esc } from './kit.js';
import { A } from '../app.js';
import { S, bus, cur } from '../save.js';
import { sfx, speak, hush } from '../audio.js';
import { SIZE } from '../world/layout.js';

export class Hud {
  constructor(on) {
    this.on = on; const h = this.h = el(`<div id="hud">
      <div class="tl"><button type="button" class="face" id="h-face" aria-label="My pet"></button><div class="pills"><div class="pill" id="h-stars" aria-label="Star Lights">${icon('star')}<span></span></div><div class="pill" id="h-hearts" aria-label="Hearts">${icon('heart')}<span></span></div></div></div>
      <button type="button" class="goal" id="h-goal" hidden><span class="dir">${icon('arrow')}</span><span class="t"></span></button>
      <div class="tr"><button type="button" class="hb menu" id="h-menu" aria-label="Menu">${icon('menu')}</button><button type="button" class="mini" id="h-map" aria-label="Map"><canvas width="180" height="180"></canvas></button></div>
      <div class="br"><button type="button" class="act" id="h-act" hidden></button><div class="jr"><button type="button" class="dash" id="h-dash" aria-label="Zoom" hidden>${icon('bolt')}</button><button type="button" class="jump" id="h-jump" aria-label="Jump">${icon('jump')}</button></div></div>
      <div class="stick" id="h-stick" hidden><svg viewBox="0 0 100 100" aria-hidden="true"><path d="M50 6l8 10H42z" transform="rotate(0 50 50)"/><path d="M50 6l8 10H42z" transform="rotate(90 50 50)"/><path d="M50 6l8 10H42z" transform="rotate(180 50 50)"/><path d="M50 6l8 10H42z" transform="rotate(270 50 50)"/></svg><i></i></div></div>`); root().appendChild(h);
    const q = s => $(s, h); this.stars = q('#h-stars'); this.hearts = q('#h-hearts'); this.goal = q('#h-goal'); this.act = q('#h-act'); this.stickEl = q('#h-stick'); this.knob = q('#h-stick i'); this.map = q('#h-map canvas'); this.g = this.map.getContext('2d'); this.dashEl = q('#h-dash'); this.face = q('#h-face');
    this.face.onclick = () => on('pet'); q('#h-menu').onclick = () => on('menu'); q('#h-map').onclick = () => on('map'); this.goal.onclick = () => on('goal');
    const hold = (b, d, u) => { b.addEventListener('touchstart', e => e.preventDefault(), { passive: false }); /* two quick taps are two jumps, not a bigger page */ b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); try { b.setPointerCapture(e.pointerId); } catch (x) { /* fine without */ } b.classList.add('down'); d(); }); ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(n => b.addEventListener(n, () => { if (b.classList.contains('down')) { b.classList.remove('down'); u && u(); } })); };
    hold(q('#h-jump'), () => on('jump'), () => on('jumpUp')); hold(this.act, () => on('act')); hold(this.dashEl, () => on('dash'));
    this.act.onkeydown = e => { if (e.key === 'Enter') on('act'); }; [this.act, q('#h-jump'), this.dashEl].forEach(b => { b.tabIndex = -1; });
    bus.on('hearts', () => this.count(this.hearts, S.hearts)); bus.on('star', () => this.count(this.stars, null)); this.refresh();
  }
  count(p, v) { $('span', p).innerHTML = v === null ? `${S.stars.length}<small> / 50</small>` : v; p.classList.remove('hit'); void p.offsetWidth; p.classList.add('hit'); }
  refresh() { $('span', this.hearts).textContent = S.hearts; $('span', this.stars).innerHTML = `${S.stars.length}<small> / 50</small>`; }
  portrait(url, sign = '') { this.face.innerHTML = `<img alt="" src="${url}">`; const f = this.face.parentElement, was = $('.kidmark', f); if (was) was.remove(); if (sign) f.prepend(el(sign)); }
  show(v) { this.h.classList.toggle('off', !v); }
  // the touch stick: always in its corner while there is somewhere to walk, and back there when the thumb lifts
  pad(v) { if (v === !this.stickEl.hidden) return; this.stickEl.hidden = !v; this.h.classList.toggle('pad', v); }
  rest() { const e = this.stickEl, r = (e.offsetWidth || 132) / 2; return { x: e.offsetLeft + r, y: e.offsetTop + r, r }; }
  stick(s, dx, dy) { const e = this.stickEl; e.classList.toggle('down', !!s); if (!s) { e.style.transform = this.knob.style.transform = ''; return; } this.pad(true); const r = this.rest(); e.style.transform = `translate(${s.x - r.x}px,${s.y - r.y}px)`; this.knob.style.transform = `translate(${dx}px,${dy}px)`; }
  setAct(s) { const k = s ? s.icon + '|' + (typeof s.label === 'function' ? s.label() : s.label) : ''; if (k === this.actK) return; this.actK = k; if (!s) { this.act.hidden = true; return; } this.act.innerHTML = icon(s.icon) + `<span>${k.split('|')[1]}</span>`; this.act.hidden = true; void this.act.offsetWidth; this.act.hidden = false; }
  setGoal(text, ang, dist) { const g = this.goal; if (!text) { if (!g.hidden) g.hidden = true; this.goalK = ''; return; } g.hidden = false; const near = dist < 6, k = text + near + (near ? '' : Math.round(dist / 5) * 5); if (k !== this.goalK) { this.goalK = k; $('.t', g).innerHTML = `${text} ${near ? '<b>Right here!</b>' : `<b>${Math.max(5, Math.round(dist / 5) * 5)} steps</b>`}`; $('.dir', g).classList.toggle('there', near); } $('.dir svg', g).style.transform = near ? 'rotate(180deg)' : `rotate(${ang}rad)`; }
  zone(name) { this.h.querySelectorAll('.zone').forEach(z => z.remove()); const z = el(`<div class="zone">${name}</div>`); this.h.appendChild(z); setTimeout(() => z.remove(), 3100); }
  big(text) { const b = el(`<div class="shout thru">${text}</div>`); root().appendChild(b); setTimeout(() => b.remove(), 950); }
  // hint box, bottom left; stays until cleared
  hint(html, ic) { this.clearHint(); this.hintEl = el(`<div class="hint">${ic ? icon(ic) : ''}<span>${html}</span></div>`); this.h.appendChild(this.hintEl); return this.hintEl; }
  clearHint() { if (this.hintEl) { this.hintEl.remove(); this.hintEl = null; } }

  // ---------- the live map ----------
  drawMap(px, pz, camYaw, marks) {
    if (!A.mapImg) return; const g = this.g, W = 180, R = 38, k = W / 2 / R; g.save(); g.fillStyle = '#2fb0d6'; g.fillRect(0, 0, W, W); g.translate(W / 2, W / 2); g.rotate(camYaw); const s = SIZE * k; g.imageSmoothingEnabled = true; g.drawImage(A.mapImg, (-SIZE / 2 - px) * k, (-SIZE / 2 - pz) * k, s, s); g.restore();
    const c = Math.cos(camYaw), n = Math.sin(camYaw); for (const m of marks) { let dx = m.x - px, dz = m.z - pz; const d = Math.hypot(dx, dz); if (d > R * 0.86) { if (!m.edge) continue; dx *= R * 0.86 / d; dz *= R * 0.86 / d; } const x = W / 2 + (dx * c - dz * n) * k, y = W / 2 + (dx * n + dz * c) * k, r = m.big ? 15 : 10.5; const im = markPic(m.icon); if (im) g.drawImage(im, x - r, y - r, r * 2, r * 2); }
    g.save(); g.translate(W / 2, W / 2); g.rotate(camYaw - this.heading + Math.PI); g.fillStyle = '#fff'; g.strokeStyle = '#22345a'; g.lineWidth = 4; g.lineJoin = 'round'; g.beginPath(); g.moveTo(0, -13); g.lineTo(9.5, 10); g.lineTo(0, 4); g.lineTo(-9.5, 10); g.closePath(); g.stroke(); g.fill(); g.restore();
  }
}
import { iconSVG } from './icons.js';
const marks = {};
export const markImg = n => marks[n] || (marks[n] = Object.assign(new Image(), { src: 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(iconSVG(n, 64)) }));

// the same mark as plain pixels. Drawn from the drawing itself it would be worked out anew every time, thirty marks a go, and the picture would skip
const pics = {}; function markPic(n) { if (pics[n]) return pics[n]; const im = markImg(n); if (!im.complete || !im.naturalWidth) return null; const c = document.createElement('canvas'); c.width = c.height = 64; c.getContext('2d').drawImage(im, 0, 0, 64, 64); return (pics[n] = c); }

// ---------- talk boxes ----------
const COLORS = { bird: '#1c7fc9', bunny: '#d93567', bear: '#8f5b3d', fox: '#dd7415', cat: '#6b47cc', dog: '#1f9560' };
let live = null;
// lines: strings, or { t, alt } with other recorded words to say, or { t, ai: true } for new words that have no recording. who: {name, species, actor}. Resolves with the picked option index, or -1.
export function talk(who, lines, options) {
  return new Promise(done => {
    if (live) live.end(-1); const box = el(`<div class="talk" role="dialog" aria-live="polite" style="--c:${COLORS[who.species] || '#6b47cc'}"><div class="who">${icon(who.icon || who.species || 'paw')}<span>${esc(who.name)}</span></div><p></p><div class="row"></div></div>`), p = $('p', box), row = $('.row', box); root().appendChild(box); let i = -1, timer = 0, full = true, spans = [];
    let quietAt = 0, spoken = 0; const act = who.actor, t = { end: v => { spoken++; clearInterval(timer); clearTimeout(quietAt); if (live !== t) return; live = null; box.remove(); hush(); if (act) act.anim.talking = 0; A.talking = false; done(v); }, next: () => step() }; live = t; A.talking = true;
    const finish = () => { clearInterval(timer); spans.forEach(s => s.classList.add('s')); full = true; if (act && !quietAt) act.anim.talking = 0; const last = i === lines.length - 1; row.innerHTML = ''; if (last && options) { options.forEach((o, k) => { const b = el(btn(o.label, o.icon, o.cls || (k ? 'plain' : ''))); b.onclick = e => { e.stopPropagation(); sfx.tap(); t.end(k); }; row.appendChild(b); }); const f = row.firstElementChild; if (f && matchMedia('(pointer: fine)').matches) f.focus({ preventScroll: true }); } else if (!$('.more', box)) box.appendChild(el(`<span class="more">${icon(last ? 'check' : 'next')}</span>`)); };
    const step = () => { if (!full) { finish(); return; } if (i === lines.length - 1) { if (!options) t.end(-1); return; } i++; full = false; const m = $('.more', box); if (m) m.remove(); const l = typeof lines[i] === 'string' ? { t: lines[i] } : lines[i], text = l.t; p.innerHTML = text.split(' ').map(w => `<span>${esc(w)}</span>`).join(' '); spans = [...p.children]; if (act) { act.anim.talking = 99; act.anim.play('talk', 2.4); } clearTimeout(quietAt); quietAt = 0; const mine = ++spoken; let k = 0, voice = false; const show = ms => { clearInterval(timer); timer = setInterval(() => { if (k >= spans.length) { finish(); return; } spans[k++].classList.add('s'); if (!voice) sfx.babble(who.species, k); }, ms); }; const begin = secs => { if (mine !== spoken || live !== t) return; voice = secs > 0; if (voice && act) { act.anim.talking = 99; quietAt = setTimeout(() => { quietAt = 0; if (mine === spoken) act.anim.talking = 0; }, secs * 1000); } if (!full) show(voice ? Math.max(60, Math.min(330, secs * 850 / spans.length)) : 70); };
      let waited = false; const late = setTimeout(() => { waited = true; begin(0); }, 700); (l.ai ? Promise.resolve(0) : speak(text, { who: who.id, alt: l.alt })).then(secs => { clearTimeout(late); if (secs || !waited) begin(secs); }); };
    box.onclick = () => { if (full && i === lines.length - 1 && options) return; sfx.tap(); step(); }; step();
  });
}
export const talking = () => !!live;
export const talkNext = () => { if (live) live.next(); };
export const talkEnd = () => { if (live) live.end(-1); };
