// Start-up: load the save, build the island behind the title, then hand over to the game. Also the frame loop and the quality control.
import { THREE, U } from './gfx/core.js';
import { A, pace } from './app.js';
import { load, S, save, bus, cur, track, badge, kids } from './save.js';
import { Game } from './game.js';
import { Actor } from './play/actor.js';
import { FX } from './play/fx.js';
import { $, el, root, btn, icon, toast, panel, closeAll, panelOpen } from './ui/kit.js';
import { wake, suspend, resume, sfx, playSong, speak, refreshMusic, quiet } from './audio.js';
import { loadIndex, loadPack } from './voice.js';
import { screens } from './ui/screens.js';
import { talk } from './ui/hud.js';
import { PLACES } from './world/layout.js';

A.lib = { Actor, FX };
const boot = $('#boot'), bar = $('#boot .bar i'), step = (v) => new Promise(r => { bar.style.width = v + '%'; setTimeout(r, 30); });
window.addEventListener('error', e => { if (!A.ready && boot) { const m = $('#boot .msg'); if (m) m.textContent = 'Something went wrong starting the game. Close it and open it again.'; } });

// ---------- picture quality: starts from a guess, then follows the measured frame time ----------
// px: how fine the picture is, at most dots million dots in all. shadow: how fine the shadows are, reach: how far round the pet they fall
const TIERS = [{ px: 0.8, dots: 0.6, shadow: 0, reach: 24, grass: 0 }, { px: 1.2, dots: 1, shadow: 1024, reach: 24, grass: 20 }, { px: 1.5, dots: 1.6, shadow: 1024, reach: 26, grass: 24 }, { px: 1.6, dots: 2.8, shadow: 2048, reach: 34, grass: 36 }, { px: 2, dots: 5, shadow: 2048, reach: 34, grass: 40 }];
const fine = t => Math.min(window.devicePixelRatio || 1, t.px, Math.sqrt(t.dots * 1e6 / (innerWidth * innerHeight)));
function applyTier(n) { A.tier = Math.max(0, Math.min(TIERS.length - 1, n)); const t = TIERS[A.tier], r = A.renderer; r.setPixelRatio(fine(t)); r.shadowMap.enabled = t.shadow > 0; const g = A.game; if (g) { const sun = g.W.sky.sun; sun.castShadow = t.shadow > 0; if (g.W.sky.span !== t.reach) { g.W.sky.reach(t.reach); } if (t.shadow && sun.shadow.mapSize.x !== t.shadow) { sun.shadow.mapSize.set(t.shadow, t.shadow); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } } g.W.far = t.grass; if (!t.grass) g.W.tiles.forEach(o => { o.visible = false; }); } resize(); }
let acc = 0, frames = 0, calm = 0, drop = null, held = 0, skip = 2, low = 0, before = 0; const stats = A.stats = { fps: 0, work: 0 };
function watch(dt) { acc += dt; frames++; if (acc < 2) return; const f = frames / acc; stats.fps = Math.round(f * 10) / 10; acc = frames = 0; if (S.settings.quality !== 'auto' || document.hidden || A.half) return; if (skip) { skip--; return; } if (drop && f > 18 && f < drop[1] * 1.15) { const back = drop[0]; drop = null; held = f; applyTier(back); return; } if (held && f > held * 0.85) { if (f > 32 && f < 50) A.half = true; return; } // when simpler pictures do not make it faster, the device is holding the speed down (saving power, often at 30): keep the nice picture
  held = 0; drop = null; if (A.tier === 0 && f > 32 && f < 50) { A.half = true; return; } low = f < 52 && A.tier > 0 ? low + 1 : 0; const slow = low > 1 || (low && f < 18); if (slow) { drop = [A.tier, low > 1 ? Math.max(f, before) : f]; low = 0; skip = 1; } before = f; // one slow moment, or the first seconds after loading, is not a slow device
  if (slow) { applyTier(A.tier - (f < 25 ? 2 : 1)); calm = 0; A.capped = A.tier; } else if (f > 57) { calm++; if (calm > 5 && !(A.game && A.game.body && A.game.body.speed > 0.3) && A.tier < (A.capped !== undefined ? A.capped : TIERS.length - 1)) { applyTier(A.tier + 1); calm = 0; } } }
export function setQuality(q) { S.settings.quality = q; save(); A.capped = undefined; applyTier({ low: 1, high: 4 }[q] ?? guess()); }
const guess = () => { const g = A.renderer.getContext(), e = g.getExtension('WEBGL_debug_renderer_info'); if (e && /swiftshader|llvmpipe|software|basic render/i.test(String(g.getParameter(e.UNMASKED_RENDERER_WEBGL)))) return 0; // no graphics chip
  const w = innerWidth * innerHeight * Math.min(2, devicePixelRatio || 1) ** 2; return w > 5e6 || matchMedia('(pointer: coarse)').matches ? 2 : 3; }; // a phone or a tablet starts simple and smooth, and gets finer if there is time to spare
function resize() { const w = window.innerWidth, h = window.innerHeight; if (!A.renderer) return; if (A.tier !== undefined && A.renderer.getPixelRatio() !== fine(TIERS[A.tier])) A.renderer.setPixelRatio(fine(TIERS[A.tier])); A.renderer.setSize(w, h, false); if (A.game) { if (A.game.rig) A.game.rig.aspect(w / h); A.game.fx.px.value = h * A.renderer.getPixelRatio() * 1.05; } if (A.stage && A.stage.resize) A.stage.resize(w, h); }

// The first time a thing comes into view the graphics chip has to take it in, and the picture stands still for a moment. So everything is shown to it once beforehand, out of sight.
export function warm() {
  const g = A.game, r = A.renderer; if (!g || !r) return; const back = []; if (g.friends) [...g.friends.list.map(f => f.a), ...g.palList].forEach(({ g: q }) => { const v = q.visible; q.visible = true; back.push(() => { q.visible = v; }); }); g.scene.traverse(o => { if (o.frustumCulled === false && o.visible) return; const v = o.visible, f = o.frustumCulled; back.push(() => { o.visible = v; o.frustumCulled = f; }); if (g.W.tiles.includes(o) || g.W.batch.near.includes(o)) o.visible = true; o.frustumCulled = false; });
  const p = g.player ? g.player.p : g.cam.position; [true, false].forEach(all => { g.W.melting(g.cam.position, p, all); r.render(g.scene, g.cam); }); g.W.melting(g.cam.position, p); back.forEach(f => f());
}
let last = 0, drawn = 0, other = false;
function frame(t) {
  requestAnimationFrame(frame); if (A.half && (other = !other)) return; /* a device that cannot keep up draws every other picture: an even 30 a second looks far smoother than an uneven 45 */ const most = A.catchUp || 0.1, raw = pace(Math.min(Math.max(0.25, most), (t - last) / 1000)); // tests on slow machines let the game catch up
  last = t; if (document.hidden || raw <= 0) return; watch(raw); const g = A.game, st = A.stage, now = performance.now(); if (A.hold) return; const draw = !A.rest || t - drawn > A.rest; if (draw) drawn = t;
  try { if (st) { let left = Math.min(raw, Math.max(0.05, A.catchUp || 0)); while (left > 0.0001 && A.stage === st) { const d = Math.min(left, 0.05); A.time += d; U.time.value += d; st.update(d); left -= d; } if (st.fx) st.fx.px.value = innerHeight * A.renderer.getPixelRatio() * 1.05; if (draw) A.renderer.render(st.scene, st.cam); } else { let left = Math.min(raw, most); while (left > 0.0001) { const d = Math.min(left, 0.034); g.update(d); left -= d; } if (draw) A.renderer.render(g.scene, g.cam); } } catch (e) { if (!A.err) { A.err = e; console.error(e); } }
  stats.work += (performance.now() - now - stats.work) * 0.05; // milliseconds of work in a frame, smoothed
}
// swap the whole view for another scene (home, dressing room), with a quick fade
export function setStage(st) { const f = el('<div class="fade thru"></div>'); root().appendChild(f); return new Promise(r => setTimeout(() => { const old = A.stage; if (old && old.close) old.close(); A.stage = st; if (A.game && A.game.hud) { A.game.hud.show(!st && A.game.mode === 'play'); A.game.syncInput(); A.game.input.release(); } resize(); if (!st) A.game.song(); r(); requestAnimationFrame(() => { f.classList.add('out'); setTimeout(() => f.remove(), 320); }); }, 200)); }
A.setStage = setStage;

async function start() {
  load(); document.documentElement.lang = 'en'; A.canvas = $('#gl'); await step(8); let r; try { r = new THREE.WebGLRenderer({ canvas: A.canvas, antialias: true, powerPreference: 'high-performance' }); } catch (e) { $('#boot .msg').textContent = 'This device cannot draw the 3D island. Try the newest Safari or Chrome.'; return; }
  A.renderer = r; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.debug.checkShaderErrors = !!A.debug; if (document.fonts && document.fonts.load) { try { await Promise.race([document.fonts.load('700 40px Fredoka'), new Promise(q => setTimeout(q, 1500))]); } catch (e) { /* falls back to a system font */ } }
  await step(22); const g = A.game = new Game(2); await step(80); applyTier(S.settings.quality === 'auto' ? guess() : { low: 1, high: 4 }[S.settings.quality]); window.addEventListener('resize', resize); window.addEventListener('orientationchange', () => setTimeout(resize, 250)); screens(g);
  g.focus = new THREE.Vector3(0, 4, 2); let a = 0.5; g.titleCam = dt => { a += dt * 0.045; const p = innerWidth < innerHeight ? 1.25 : 1; g.cam.position.set(Math.sin(a) * 27 * p, 12.5, 2 + Math.cos(a) * 27 * p); g.cam.lookAt(0, 6.6, -4); if (g.cam.fov !== 48) { g.cam.fov = 48; } g.cam.aspect = innerWidth / innerHeight; g.cam.updateProjectionMatrix(); };
  const old = !S.isNew && S.pets.length; let crew = []; const show = (old ? S.pets.slice(0, 5) : [{ species: 'cat', fur: '#f4a259', fur2: '#fbf7f2', pattern: 'stripes', hat: 'party' }, { species: 'bear', fur: '#7a5235', fur2: '#d9a066', pattern: 'solid', neck: 'scarf' }, { species: 'bunny', fur: '#fbf7f2', fur2: '#c9b6f2', pattern: 'patches', body: 'cape' }, { species: 'fox', fur: '#f07a3c', fur2: '#fff1a8', pattern: 'tuxedo', hat: 'explorer' }]).map(q => ({ hat: 'none', face: 'none', neck: 'none', body: 'none', outfit: '#3fa7f5', eyes: '#4caf50', ...q }));
  show.forEach((q, i) => { const n = show.length, c = new Actor(q, g.scene), t = (i + 0.5) / n * 6.283; c.at(Math.sin(t) * 3.4, g.W.T.height(Math.sin(t) * 3.4, 3 + Math.cos(t) * 3.4), 3 + Math.cos(t) * 3.4, t); crew.push(c); }); const tick = g.titleCam; g.titleCam = dt => { tick(dt); crew.forEach((c, i) => { c.anim.set(['dance1', 'dance2', 'cheer'][i % 3]); c.update(dt * 0.62); }); };
  r.compile(g.scene, g.cam); warm(); await step(96); A.ready = true; last = performance.now(); requestAnimationFrame(frame); await step(100); boot.classList.add('gone'); setTimeout(() => boot.remove(), 600);
  const title = el(`<div class="title"><div class="logo"><i class="a">Cuddle</i><br><i class="b">Club</i></div><div></div><div class="mid">${btn(old ? 'Play' : 'Start', 'play', 'play')}<div class="tagline">${old ? `Welcome back! ${cur().name} is ready.` : 'Star Island adventure'}</div></div></div>`); root().appendChild(title); const go = $('.play', title); if (matchMedia('(pointer: fine)').matches) go.focus({ preventScroll: true });
  loadIndex(); loadPack('narrator'); go.onclick = async () => { go.onclick = null; wake(); setTimeout(saveVoices, 60000); sfx.go ? sfx.go() : sfx.yay(); title.remove(); playSong('green'); const enter = () => { crew.forEach(c => c.remove()); crew = []; g.titleCam = null; g.start(); resize(); warm(); g.hud.show(false); };
    if (!S.pets.length) { const made = await A.make(); enter(); await A.setStage(null); await intro(g, made); } else if (!S.seen.island) { enter(); await intro(g); } else { enter(); g.play(); if (kids().length > 1) await A.open('who'); arrive(g); } };
}
// the story, told in three shots
async function intro(g) {
  g.hold(true); const skip = el(`<button type="button" class="btn plain skip">${icon('next')}<span>Skip</span></button>`), bars = el('<div class="bars thru"></div>'); root().append(bars, skip); let done = false; const cap = (text, alt) => { bars.querySelectorAll('.caption').forEach(c => c.remove()); if (text) { bars.appendChild(el(`<div class="caption">${text}</div>`)); speak(text, { alt }); } }; skip.onclick = () => { done = true; g.tweens.forEach(t => { t.t = t.secs; }); sfx.tap(); };
  const [lx, lz] = PLACES.lighthouse, ly = g.W.T.height(lx, lz), shot = (from, at, secs, f, o = {}) => done ? Promise.resolve() : (g.rig.cut(from, at, { snap: true, ...o }), g.tween(secs, f)); const y = g.W.T.height(0, 3); A.introT = 0;
  cap('This is Star Island. Its lighthouse glows with 50 Star Lights.'); g.clock = 0.78; g.lights(50); await shot([lx + 21, ly + 10, lz + 25], [lx, ly + 9, lz], 5.2, u => { g.rig.shot.from.x = lx + 21 - u * 7; if (Math.random() < 0.3) g.fx.sparkle(lx + (Math.random() - 0.5) * 5, ly + 10 + Math.random() * 4, lz + (Math.random() - 0.5) * 5, 2); });
  g.lights(); if (!done) { cap('Then came a big, big wind. Whoosh!'); sfx.whoosh(); setTimeout(() => !done && sfx.whoosh(), 900); } await shot([lx + 14, ly + 12, lz + 18], [lx, ly + 11, lz], 4.2, (u, dt) => { g.rig.shake = 0.18; U.wind.value = 3.5; for (let i = 0; i < 2; i++) g.fx.add(lx, ly + 11 + Math.random() * 2, lz, 7 + Math.random() * 9, 3 + Math.random() * 5, (Math.random() - 0.3) * 14, { shape: 'star', color: ['#ffd84d', '#fff2b0'], size: 0.9, life: 2.4, drag: 0.2, spin: 5, grav: 1.5 }); g.fx.leaves(lx + 6, ly + 6 + Math.random() * 6, lz + 8, 1); }); U.wind.value = 1;
  g.clock = 0.08; if (!done) cap(...(S.from ? [`The whole club moved here to help. ${cur().name} is ready!`, 'The whole club moved here to help. Everyone is ready!'] : [`Star Lights are hiding all over the island. ${cur().name}, can you bring them home?`, 'Star Lights are hiding all over the island. Can you bring them home?'])); g.player.actor.anim.play('wave', 4); g.body.yaw = 0; await shot([3, y + 2.6, 11], [0, y + 1.1, 3.5], 4.4, u => { g.body.yaw = 0; }); cap(''); bars.remove(); skip.remove(); S.seen.island = 1; S.isNew = false; save(true); g.clock = 0.1; U.wind.value = 1; g.rig.free(); g.body.yaw = Math.PI; g.rig.snap(g.body); g.play(); arrive(g, true);
}
function arrive(g, first) {
  const h = g.hud, touch = g.input.touch; if (first || !S.seen.moved) { const n = h.hint(touch ? 'Push the stick to run' : '<span class="keys"><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd></span> or arrow keys to run, <span class="keys"><kbd>Space</kbd></span> to jump', 'hand'); h.stickEl.classList.toggle('show', touch); const p0 = g.player.p.clone(); const t = setInterval(() => { if (!n.isConnected) { clearInterval(t); return; } if (g.player.p.distanceTo(p0) > 4) { clearInterval(t); S.seen.moved = 1; h.clearHint(); h.stickEl.classList.remove('show'); } }, 400); }
  setTimeout(() => { if (A.daily) A.daily(); }, first ? 45000 : 1500);
}
document.addEventListener('visibilitychange', () => { if (document.hidden) { save(true); suspend(); if (A.game && A.game.input) A.game.input.release(); } else { last = performance.now(); resume(); } }); window.addEventListener('pagehide', () => save(true));
// once play has begun, the offline copy collects the rest of the voices
const saveVoices = () => { if ('serviceWorker' in navigator) navigator.serviceWorker.ready.then(r => r.active && r.active.postMessage('voices')).catch(() => {}); };
if ('serviceWorker' in navigator && /^https:/.test(location.protocol) && !/githack|vercel/.test(location.host)) window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(e => console.warn('Offline copy not ready', e)));
A.begin = start; if (!window.CC_TEST) start().catch(e => { console.error(e); $('#boot .msg').textContent = 'Something went wrong starting the game. Close it and open it again.'; });
