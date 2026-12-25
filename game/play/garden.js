// The garden by the clubhouse: six patches that keep growing while you explore, or while the game is closed.
import { THREE, G, Builder, mat, mesh, clamp, lerp, damp } from '../gfx/core.js';
import { leaf } from '../world/models.js';
import { matStill } from '../world/props.js';
import { PLACES } from '../world/layout.js';
import { CROPS } from '../data/catalog.js';
import { S, save, track, reward } from '../save.js';
import { sfx } from '../audio.js';
import { A } from '../app.js';
import { toast, panel, icon, $$ } from '../ui/kit.js';

const leaves = (b, n, w, h, tilt, c = ['#2f9a4d', '#9be25c'], y = 0) => { for (let i = 0; i < n; i++) b.add(leaf(w, h), c, { p: [0, y, 0], r: [tilt, i * 6.283 / n, 0] }); return b; };
const RIPE = {
  carrot: b => { leaves(b, 7, 0.16, 0.75, 0.35); b.add(G.cone(0.2, 0.3, 12), ['#ffb13c', '#f07a1c'], { r: [Math.PI, 0, 0], p: [0, 0.02, 0] }); b.add(G.sph(0.19, 12, 8), '#ff9a3d', { p: [0, 0.12, 0], s: [1, 0.6, 1] }); },
  strawberry: b => { leaves(b, 8, 0.4, 0.55, 0.95); [[0.35, 0.1], [-0.3, 0.25], [0.05, -0.38], [-0.2, -0.2]].forEach(([x, z]) => { b.add(G.sph(0.14, 12, 10), ['#d92644', '#ff5c6f'], { p: [x, 0.2, z], s: [1, 1.2, 1] }); b.add(G.cone(0.1, 0.08, 6), '#35c081', { p: [x, 0.37, z] }); }); },
  apple: b => { b.add(G.cyl(0.07, 0.1, 0.9, 8), ['#8f5b3d', '#c98a55'], { p: [0, 0.45, 0] }); b.add(G.sph(0.55, 16, 12), ['#2f9a4d', '#8fdc62'], { p: [0, 1.15, 0], s: [1, 0.85, 1] }); [[0.45, 1.0, 0.25], [-0.4, 1.15, 0.32], [0.05, 0.95, 0.52], [-0.1, 1.4, 0.42], [0.35, 1.3, -0.35], [-0.35, 0.95, -0.35]].forEach(p => b.add(G.sph(0.13, 12, 10), ['#c9243a', '#ff5c5c'], { p })); },
  corn: b => { b.add(G.cyl(0.05, 0.07, 1.5, 8), ['#4fae4a', '#9be25c'], { p: [0, 0.75, 0] }); leaves(b, 4, 0.18, 1.0, 0.6, undefined, 0.35); [[0.16, 0.85, 0.3], [-0.16, 1.1, -0.3]].forEach(([x, y, r]) => { b.add(G.cap(0.12, 0.32), ['#ffb01f', '#ffe36b'], { p: [x, y, 0.05], r: [0, 0, -r] }); b.add(leaf(0.24, 0.45), '#7fd75c', { p: [x, y - 0.25, 0.15], r: [0.2, 0, -r] }); }); },
  sunflower: b => { b.add(G.cyl(0.05, 0.06, 1.5, 8), ['#3f9a4d', '#7fd75c'], { p: [0, 0.75, 0] }); leaves(b, 3, 0.34, 0.6, 1.0, undefined, 0.5); for (let i = 0; i < 12; i++) b.add(G.sph(0.17, 10, 6), ['#ffb01f', '#ffe36b'], { p: [Math.sin(i * 0.5236) * 0.33, 1.6 + Math.cos(i * 0.5236) * 0.33, 0.08], s: [0.6, 1.25, 0.3], r: [0, 0, -i * 0.5236] }); b.add(G.sph(0.24, 16, 10), ['#7a4a2f', '#a86a3f'], { p: [0, 1.6, 0.1], s: [1, 1, 0.45] }); },
  watermelon: b => { leaves(b, 5, 0.36, 0.6, 1.2); b.add(G.sph(0.42, 24, 16), (x, y, z) => new THREE.Color(Math.sin(Math.atan2(x, z) * 8 + Math.sin(y * 14) * 0.4) > 0.2 ? '#1f8a52' : '#7fd75c'), { p: [0.1, 0.36, 0.1], s: [1.15, 0.95, 1] }); },
};
const SPROUT = b => { b.add(G.cyl(0.03, 0.04, 0.22, 6), '#7fd75c', { p: [0, 0.11, 0] }); [-1, 1].forEach(s => b.add(leaf(0.2, 0.32), ['#4fae4a', '#b5e65f'], { p: [0, 0.2, 0], r: [0.9, s * Math.PI / 2, 0] })); };
const crop = id => CROPS.find(c => c.id === id);
// how grown a patch is, 0 to 1. Water makes it twice as fast; without water it waits half way
export const grown = p => clamp((Date.now() - p.planted) / (crop(p.crop).mins * 60000 * (p.water >= 2 ? 0.5 : 1)), 0, p.water >= 2 ? 1 : 0.5);
export class Garden {
  constructor(game) {
    this.g = game; const W = game.W, [gx, gz] = PLACES.garden; this.soil = mat(); this.plots = Array.from({ length: 6 }, (_, i) => { const x = gx + (i % 2 ? 1.75 : -1.75), z = gz - 3 + Math.floor(i / 2) * 3, y = W.T.height(x, z), b = new Builder('dirt'); b.add(G.rbox(2.3, 0.3, 1.9, 0.12), ['#4a3428', '#6e4f3b'], { p: [0, 0.03, 0] }); [-0.6, 0, 0.6].forEach(q => b.add(G.cap(0.16, 1.4), ['#543b2d', '#7c5a44'], { p: [q, 0.16, 0], r: [Math.PI / 2, 0, 0], s: [1, 1, 0.7] })); const o = mesh(b.build(), matStill); o.position.set(x, y, z); W.scene.add(o); const p = { i, x, y: y + 0.18, z, o, kind: '' }; p.spot = W.spot({ x, z, r: 1.95, first: 0.3, icon: 'sprout', label: () => this.word(p), act: () => this.use(p), when: () => this.can(p) }); return p; }); this.t = 0;
    const b = new Builder(); b.add(G.lathe([[0, 0], [0.3, 0], [0.34, 0.42], [0.3, 0.46]], 18), ['#1c7fc9', '#6cc5ff']); b.add(G.tube([[0.3, 0.12, 0], [0.55, 0.3, 0], [0.72, 0.52, 0]], 0.05, 8, 8), '#6cc5ff'); b.add(G.cyl(0.12, 0.07, 0.1, 12), '#ffc53d', { p: [0.76, 0.56, 0], r: [0, 0, -0.8] }); b.add(G.tor(0.22, 0.04, 8, 16, Math.PI), '#ffc53d', { p: [-0.02, 0.45, 0] }); this.can3 = mesh(b.build(), matStill); this.can3.visible = false; W.scene.add(this.can3);
  }
  at(p) { return S.garden[p.i]; }
  can(p) { const c = this.at(p); return !c || c.water < 2 || grown(c) >= 1; }
  word(p) { const c = this.at(p); p.spot.icon = !c ? 'seeds' : grown(c) >= 1 ? 'basket' : 'drop'; return !c ? 'Plant' : grown(c) >= 1 ? 'Pick!' : 'Water'; }
  use(p) {
    const c = this.at(p), pl = this.g.player; pl.body.yaw = Math.atan2(p.x - pl.p.x, p.z - pl.p.z); if (!c) { this.seeds(p); return; }
    if (grown(c) >= 1) { const k = crop(c.crop); S.garden[p.i] = null; S.pantry[c.crop] = (S.pantry[c.crop] || 0) + 2; track('harvest'); reward(k.pay); sfx.yay(); pl.actor.anim.play('cheer', 0.9); this.g.fx.hearts(p.x, p.y + 0.8, p.z, k.pay + 3); this.g.fx.leaves(p.x, p.y + 0.5, p.z, 9); toast(`You picked ${k.id === 'corn' ? 'corn' : k.id === 'apple' ? 'apples' : 'a ' + k.name.toLowerCase()}! Feed it to a pet.`, k.id, 2200); save(); this.look(p); return; }
    const g = grown(c); c.water++; c.planted = Date.now() - g * crop(c.crop).mins * 60000 * (c.water >= 2 ? 0.5 : 1); track('water'); save(); sfx.water(); pl.actor.anim.play('push', 1); const o = this.can3; o.visible = true; this.g.tween(1, (u, dt) => { o.position.set(p.x - 0.7, p.y + 1.25 + Math.sin(u * 9) * 0.04, p.z); o.rotation.z = -0.75 * Math.min(1, u * 4); for (let i = 0; i < 2; i++) this.g.fx.add(p.x + 0.05 + Math.random() * 0.5, p.y + 1.3, p.z + (Math.random() - 0.5) * 0.4, 0.4, -0.6, 0, { shape: 'drop', color: ['#bff0ff', '#6cc5ff'], size: 0.15, grav: 9, life: 0.45, up: true }); }, () => { o.visible = false; });
  }
  seeds(p) { const g = this; const q = panel({ title: 'Pick a seed', icon: 'seeds', html: `<div class="grid seeds">${CROPS.map(c => `<button type="button" class="card" data-c="${c.id}">${icon(c.id)}<span>${c.name}</span><small class="soft">${c.mins} min</small></button>`).join('')}</div><p class="mid soft" style="margin-top:.7em">Water it twice and it grows while you play.</p>`, width: '30em', say: 'Pick a seed to plant.' }); $$('[data-c]', q.body).forEach(b => b.onclick = () => { q.close(true); S.garden[p.i] = { crop: b.dataset.c, planted: Date.now(), water: 0 }; track('plant'); save(); sfx.dig(); g.g.player.actor.anim.play('dig', 0.7); g.g.fx.burst(p.x, p.y, p.z, 8, { shape: 'crumb', color: '#8f5b3d', size: 0.2, speed: 2, lift: 2, grav: 10 }); g.look(p); sfx.grow(); g.g.friends.planted(); }); }
  look(p) { const c = this.at(p), k = c ? (grown(c) >= 0.35 ? c.crop : 'sprout') : ''; if (k !== p.kind) { p.kind = k; if (p.m) { this.g.scene.remove(p.m); p.m.geometry.dispose(); p.m = null; } if (k) { const b = new Builder(); (RIPE[k] || SPROUT)(b); p.m = mesh(b.build(), PLANT); p.m.position.set(p.x, p.y, p.z); p.m.scale.setScalar(0.01); this.g.scene.add(p.m); } } p.want = !c ? 0 : k === 'sprout' ? 0.9 + grown(c) * 1.4 : grown(c) >= 1 ? 1.18 : 0.35 + grown(c) * 0.6; }
  update(dt) { this.t -= dt; if (this.t < 0) { this.t = 0.5; this.plots.forEach(p => { this.look(p); const c = this.at(p); if (c && grown(c) >= 1 && Math.random() < 0.5) this.g.fx.sparkle(p.x, p.y + 0.9, p.z, 2); }); } this.plots.forEach(p => { if (p.m) { const s = damp(p.m.scale.x, p.want, 6, dt); p.m.scale.setScalar(s); p.m.rotation.z = Math.sin(A.time * 1.7 + p.i) * 0.035; } }); }
}
const PLANT = mat({ side: THREE.DoubleSide });
export { RIPE };
