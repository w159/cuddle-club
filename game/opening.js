// How the game opens and how it says good night. It knows the time of day and who plays here, and it greets them for it.
import { THREE, smooth, lerp } from './gfx/core.js';
import { A } from './app.js';
import { S, save, kids } from './save.js';
import { Actor } from './play/actor.js';
import { $, el, root, btn, esc, curtain } from './ui/kit.js';
import { PLACES } from './world/layout.js';
import { sfx, playSong, speak, quiet } from './audio.js';

// the island's clock for the time it really is: [hour, clock]
const HOURS = [[0, 0.90], [4.5, 0.985], [6.5, 1.03], [9, 1.14], [12, 1.28], [15.5, 1.50], [17.2, 1.63], [18.4, 1.72], [19.5, 1.79], [24, 1.90]];
export function realClock(d = new Date()) { const h = d.getHours() + d.getMinutes() / 60; let i = 0; while (i < HOURS.length - 2 && h >= HOURS[i + 1][0]) i++; const [a, x] = HOURS[i], [b, y] = HOURS[i + 1]; return (x + (y - x) * (h - a) / (b - a)) % 1; }
export const partOfDay = (d = new Date()) => { const h = d.getHours(); return h < 5 || h >= 20 ? 'night' : h < 12 ? 'morning' : h < 18 ? 'day' : 'evening'; };
const names = q => { const l = q.map(esc); return l.length < 2 ? l[0] || '' : `${l.slice(0, -1).join(', ')} and ${l.at(-1)}`; };
export const hello = (l = kids()) => `${{ morning: 'Good morning', day: 'Hello', evening: 'Good evening', night: 'Good evening' }[partOfDay()]}, ${names(l.length > 3 ? ['everyone'] : l)}!`;

// the name of the game, letter by letter, as felt sewn on with thread
export function logo() {
  const F = 210, c = document.createElement('canvas').getContext('2d'); c.font = `700 ${F}px Fredoka, sans-serif`; const COL = { Cuddle: ['#ffd45e', '#ffb84a', '#ff9f6b', '#ff8f7a', '#ff9f6b', '#ffc152'], Club: ['#ff8fb0', '#c3a0f7', '#7fc8f8', '#7fd8a8'] }; let i = 0;
  const line = (w, y) => { const ws = [...w].map(ch => c.measureText(ch).width + 7), all = ws.reduce((a, b) => a + b, 0); let x = 500 - all / 2; return [...w].map((ch, k) => { const cx = x + ws[k] / 2; x += ws[k]; const t = `x="${cx.toFixed(1)}" y="${y}" text-anchor="middle"`, rot = [-4, 3, -2, 4, -3, 3][k % 6]; return `<g class="lt" style="--i:${i++};transform-origin:${cx.toFixed(1)}px ${y - 70}px"><g transform="rotate(${rot} ${cx.toFixed(1)} ${y - 70}) translate(0 ${k % 2 ? 7 : -4})"><text ${t} dy="12" stroke="#4a2c4e" stroke-width="42" fill="#4a2c4e" opacity=".92">${ch}</text><text ${t} stroke="#fff6e4" stroke-width="32" fill="#fff6e4">${ch}</text><text ${t} fill="none" stroke="#b9783f" stroke-width="13" stroke-dasharray="12 9">${ch}</text><text ${t} paint-order="stroke" stroke="#fff6e4" stroke-width="8" fill="${COL[w][k]}">${ch}</text><text ${t} fill="url(#felt)">${ch}</text></g></g>`; }).join(''); };
  return `<svg class="logo2" viewBox="0 0 1000 430" role="img" aria-label="Cuddle Club"><defs><linearGradient id="felt" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".38"/><stop offset=".55" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#7a3418" stop-opacity=".22"/></linearGradient></defs><g font-family="Fredoka, sans-serif" font-weight="700" font-size="${F}" stroke-linejoin="round">${line('Cuddle', 190)}${line('Club', 388)}</g></svg>`;
}

const CREW = [{ species: 'cat', fur: '#f4a259', fur2: '#fbf7f2', pattern: 'stripes', hat: 'party' }, { species: 'bear', fur: '#7a5235', fur2: '#d9a066', pattern: 'solid', neck: 'scarf' }, { species: 'bunny', fur: '#fbf7f2', fur2: '#c9b6f2', pattern: 'patches', body: 'cape' }, { species: 'fox', fur: '#f07a3c', fur2: '#fff1a8', pattern: 'tuxedo', hat: 'explorer' }], BARE = { hat: 'none', face: 'none', neck: 'none', body: 'none', outfit: '#3fa7f5', eyes: '#4caf50' };
// the title: the camera comes down out of the clouds and drifts round the green, where their own pets are waiting
export class Title {
  constructor(g, old) {
    this.g = g; this.t = 0; this.a = 0.46; g.clock = realClock(); g.W.sky.setClock(g.clock); g.focus = new THREE.Vector3(0, 4, 2); const late = partOfDay() === 'night', l = (old ? S.pets.slice(0, 5) : CREW).map(q => ({ ...BARE, ...q }));
    this.crew = l.map((q, i) => { const c = new Actor(q, g.scene), n = l.length, t = (i + 0.5) / n * 6.283, x = Math.sin(t) * 3.4, z = 3 + Math.cos(t) * 3.4; c.at(x, g.W.T.height(x, z), z, t); return c; }); this.poses = late ? ['sit', 'wave', 'sit', 'idle'] : ['dance1', 'dance2', 'cheer']; this.pos = new THREE.Vector3(); this.look = new THREE.Vector3(); g.titleCam = dt => this.update(dt); this.update(0);
  }
  update(dt) {
    const g = this.g, calm = matchMedia('(prefers-reduced-motion: reduce)').matches; this.t += Math.min(dt, 0.1); this.a += dt * (calm ? 0 : 0.03); const u = calm ? 1 : smooth(0, 5.2, this.t), k = 1 - u, tall = innerWidth < innerHeight ? 1.25 : 1, R = (25 + k * 24) * tall, a = this.a - k * 0.5;
    this.pos.set(Math.sin(a) * R, 11.6 + k * 24, 2 + Math.cos(a) * R); this.look.set(0, 6.4 + k * 3, -4); g.cam.position.copy(this.pos); g.cam.lookAt(this.look); if (g.cam.fov !== 48) g.cam.fov = 48; g.cam.aspect = innerWidth / innerHeight; g.cam.updateProjectionMatrix(); if (g.beams) g.beams.rotation.y += dt * 0.4;
    this.crew.forEach((c, i) => { c.anim.set(this.poses[i % this.poses.length]); c.update(dt * 0.62); });
  }
  gone() { this.crew.forEach(c => c.remove()); this.crew = []; this.g.titleCam = null; }
}
// from wherever the camera is, in one long sweep, to its place behind the pet
export function flyIn(g, from, look) {
  const r = g.rig, to = r.pos.clone(), at = r.look.clone(), fov = r.fovBase; if (matchMedia('(prefers-reduced-motion: reduce)').matches) return Promise.resolve(); g.hold(true); const p = new THREE.Vector3(), q = new THREE.Vector3();
  const go = u => { const e = u * u * u * (u * (u * 6 - 15) + 10), b = Math.sin(e * Math.PI) * 1.5; p.lerpVectors(from, to, e); p.y += b; q.lerpVectors(look, at, smooth(0, 0.9, u)); r.shot = { from: p, at: q, speed: 90, fov: lerp(48, fov, e) / (g.cam.aspect < 1 ? 1.35 : 1) }; }; go(0); r.pos.copy(from); r.look.copy(look);
  return g.tween(2, go).then(() => { r.shot = null; r.snap(g.body); });
}

// good night: the pets lie down by the fire, the lamps go down one after the other, and outside the lighthouse keeps watch
export function goodnight(h) {
  const { scene, fx, cam } = h, all = [h.me, ...h.pals]; let t = 0, z = 0, shut = false, out = false; h.body.teleport(0, 0.4, 0); quiet(0.5, 2); playSong('home'); const seat = [[1.15, 0.2], [-1.15, 0.25], [2.3, 0.95], [-2.3, 1.0], [3.3, 1.9], [-3.3, 1.9]];
  all.forEach((a, i) => { a.sleepy = 1.2 + i * 0.8; a.go = null; a.anim.stop && a.anim.stop(); }); const ui = el('<div class="thru night"></div>'); root().appendChild(ui);
  return { hides: false, close() { if (shut) return; shut = true; h.sleep = 0; all.forEach(a => a.anim.face()); ui.remove(); }, update(dt) {
    t += dt; h.sleep = smooth(1.5, 7.5, t) * 0.92; all.forEach((a, i) => { const [x, y] = seat[i % seat.length], k = 1 - Math.exp(-3 * dt); a.p.x += (x - a.p.x) * k; a.p.z += (y - a.p.z) * k; a.p.y = 0; a.yaw += (-x * 0.2 - a.yaw) * k; a.speed = 0; if (t > a.sleepy) { a.anim.set('sleep'); if (!a.nod) { a.nod = 1; sfx.note(4 - Math.min(4, i), 'kalimba'); } } else a.anim.set('sit'); a.update(dt); });
    z -= dt; if (t > 2.4 && z < 0 && !out) { z = 0.75; const a = all[Math.floor(Math.random() * all.length)], q = a.head(new THREE.Vector3()); if (a.nod) fx.add(q.x + 0.3, q.y + 0.4, q.z + 0.2, 0.2, 0.5, 0, { shape: 'zed', color: '#dfe6ff', size: 0.3, life: 2, up: true, grow: 0.6, drag: 0.2 }); }
    if (t > 3 && !this.said) { this.said = 1; speak('Shh. Sweet dreams.'); } const u = smooth(0, 9, t), land = cam.aspect > 1; cam.position.set(0, lerp(2.5, 1.8, u), lerp(land ? 8.8 : 11, land ? 7.0 : 9, u)); cam.lookAt(0, lerp(1.0, 1.25, u), -1.2); if (t > 9.5 && !out) { out = true; outside(h.g, () => this.close()); } } };
}
// the last picture: the island asleep under the stars. Nothing moves but the light of the lighthouse and the sea
function outside(g, over) {
  const [lx, lz] = PLACES.lighthouse, ly = g.W.T.height(lx, lz), who = S.settings.childName, tall = innerWidth < innerHeight, from = tall ? [17, 11, 27] : [5.5, 7.6, 24], at = [lx + (tall ? 8 : 10), ly + (tall ? 4 : 3), lz]; save(true);
  curtain('night', () => { const s = A.stage; over(); if (s && s.close) s.close(); A.stage = null; g.clock = 0.9; g.W.sky.setClock(0.9); g.hold(true); g.sleep(true); g.rig.cut(from, at, { snap: true, fov: 46, speed: 0.4 }); g.player.p.set(0, g.W.T.height(0, -1.4), -1.4);
    const ui = el(`<div class="sleeping thru"><h1>Good night${who ? `,<br>${esc(who)}` : ''}</h1><div style="pointer-events:auto">${btn('Wake up', 'sun', 'sun')}</div></div>`); root().appendChild(ui); quiet(0.22, 4); A.rest = 0; const slow = setTimeout(() => { A.rest = 60; }, 9000); // a sleeping island needs few pictures a second, which spares the battery
    $('.btn', ui).onclick = () => { clearTimeout(slow); A.rest = 0; sfx.yay(); quiet(1, 1); curtain('out', () => { ui.remove(); g.sleep(false); g.clock = realClock(); if (g.clock > 0.74) g.clock = 0.03; g.body.teleport(...PLACES.spawn); g.body.yaw = Math.PI; g.rig.free(); g.rig.snap(g.body); g.hold(false); g.song(); g.player.actor.anim.play('cheer', 1.4); }); };
  });
}
