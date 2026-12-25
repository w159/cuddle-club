// Start-up: load the save, build the island behind the title, then hand over to the game. Also the frame loop and the quality control.
import { THREE, U, BARE, bare, NO_ISLE, ROOM, wear, expose, smooth, solid } from './gfx/core.js';
import { A, Beat } from './app.js';
import { load, S, KEY, save, bus, cur, track, badge, kids, halfDone } from './save.js';
import { keepOld } from './data/before.js';
import { Game, FRIENDS } from './game.js';
import { Actor } from './play/actor.js';
import { Title, flyIn, logo, hello } from './opening.js';
import { FX } from './play/fx.js';
import { warm } from './gfx/thumbs.js';
import { loadMatter } from './gfx/matter.js';
import { handDrawn } from './gfx/chip.js';
import { $, el, root, btn, icon, curtain } from './ui/kit.js';
import { wake, suspend, resume, sfx, playSong, speak, refreshMusic, quiet } from './audio.js';
import { loadIndex, loadPack } from './voice.js';
import { steady } from './play/input.js';
import { watchSky } from './data/weather.js';
import { ahead } from './ui/daily.js';
import { fillName } from './ui/love.js';
import { screens } from './ui/screens.js';
import { talk } from './ui/hud.js';
import { PLACES, SIZE } from './world/layout.js';
import { plainTrees } from './world/props.js';

A.lib = { Actor, FX };
steady(document);
const boot = $('#boot'), bar = $('#boot .bar i'), step = (v) => new Promise(r => { bar.style.width = v + '%'; setTimeout(r, 30); });
window.addEventListener('error', e => { if (!A.ready && boot) { const m = $('#boot .msg'); if (m) m.textContent = 'Something went wrong starting the game. Close it and open it again.'; } });

// ---------- picture quality: starts from a guess, then follows the measured frame time ----------
// px: how fine the picture is, at most dots million dots in all. shadow: how fine the shadows are, reach: how far round the pet they fall. grass: how far it is seen, many: blades on a square metre. fur: how many layers of hair the pets have. The plainest picture also leaves out what things are made of
const TIERS = [{ px: 0.8, dots: 0.6, shadow: 0, reach: 24, grass: 0, many: 0, fur: 0 }, { px: 1.2, dots: 1, shadow: 1024, reach: 24, grass: 18, many: 16, fur: 7 }, { px: 1.5, dots: 1.6, shadow: 1024, reach: 26, grass: 26, many: 36, fur: 10 }, { px: 1.6, dots: 2.8, shadow: 2048, reach: 34, grass: 38, many: 64, fur: 15 }, { px: 2, dots: 5, shadow: 2048, reach: 34, grass: 46, many: 84, fur: 18 }];
const fine = t => Math.min(window.devicePixelRatio || 1, t.px, Math.sqrt(t.dots * (BARE.on ? 0.65 : 1) * 1e6 / (innerWidth * innerHeight)));
function applyTier(n) { stats.changes = (stats.changes || 0) + 1; A.tier = Math.max(0, Math.min(TIERS.length - 1, n)); const t = TIERS[A.tier], r = A.renderer; r.setPixelRatio(fine(t)); if (BARE.on) r.shadowMap.enabled = false; r.shadowMap.autoUpdate = t.shadow > 0; U.shade.value = t.shadow ? 1 : 0; /* the shaders stay the same without shadows, or a slow device would stand still for seconds while it puts new ones together */ U.fur.value = t.fur; U.fine.value = A.tier ? 1 : 0; const g = A.game; if (g) { const sun = g.W.sky.sun; sun.castShadow = !BARE.on; if (t.shadow) g.W.sky.farSun.shadow.needsUpdate = true; if (g.W.sky.span !== t.reach) { g.W.sky.reach(t.reach); } if (t.shadow && sun.shadow.mapSize.x !== t.shadow) { sun.shadow.mapSize.set(t.shadow, t.shadow); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } } g.W.grass.set(t.many, t.grass); } A.blades = [t.many, t.grass]; resize(); }
let acc = 0, frames = 0, calm = 0, drop = null, held = 0, skip = 2, low = 0, before = 0; const beat = new Beat(), stats = A.stats = { fps: 0, work: 0, beat };
let late = 0, mid = 0, again = 0; // pictures that came a beat late: sixty a second with every tenth one late is not smooth, so each counts against the speed
function watch(dt) { acc += dt; frames++; if (dt > beat.beat * 1.5) late++; if (acc < 2) return; const all = frames / acc, f = (frames - late) / acc; mid = all > 32 && all < 50 ? mid + 1 : 0; stats.fps = Math.round(all * 10) / 10; acc = frames = late = 0; if (S.settings.quality !== 'auto' || document.hidden || A.half) return; if (skip) { skip--; return; } if (drop && f > 18 && f < 56 && f < drop[1] * 1.15) { const back = drop[0]; drop = null; held = f; applyTier(back); return; } if (held && f > held * 0.7) { if (mid > 2) A.half = true; return; } // when simpler pictures do not make it faster, the device is holding the speed down (saving power, often at 30): keep the nice picture
  held = 0; drop = null; if (A.tier === 0 && mid > 2) { A.half = true; return; } low = f < 52 && A.tier > 0 ? low + 1 : 0; const slow = low > 1 || (low && f < 18); if (slow) { drop = [A.tier, low > 1 ? Math.max(f, before) : f]; low = 0; skip = 1; } before = f; // one slow moment, or the first seconds after loading, is not a slow device
  if (slow) { applyTier(Math.max(A.tier - (f < 25 ? 2 : 1), Math.min(1, A.tier - 1))); /* never past the simple picture to the plainest in one go: a few bad seconds would take the shadows and the grass for the rest of the day */ calm = 0; A.capped = A.tier; } else if (f > 57) { calm++; const top = matchMedia('(pointer: coarse)').matches ? 2 : TIERS.length - 1, still = !(A.game && A.game.body && A.game.body.speed > 0.3); if (still && calm > 5 && A.tier < (A.capped ?? top)) { applyTier(A.tier + 1); calm = 0; } else if (still && calm > 14 && A.tier < top && again < 3) { again++; A.capped = A.tier + 1; applyTier(A.capped); calm = 0; } } } // a few slow seconds can come from outside the game, so after half a minute at full speed the finer picture gets another chance, three times at most
export function setQuality(q) { S.settings.quality = q; save(); A.capped = undefined; applyTier({ low: 1, high: 4 }[q] ?? guess()); }
const guess = () => { if (handDrawn(A.renderer)) return 0; // no graphics chip
  const w = innerWidth * innerHeight * Math.min(2, devicePixelRatio || 1) ** 2; return w > 5e6 || matchMedia('(pointer: coarse)').matches ? 2 : 3; }; // a phone or a tablet stays simple: every change of fineness is a skip, and it needs its strength for an even picture
let drawn = 0;
function resize() { const w = window.innerWidth, h = window.innerHeight; if (!A.renderer) return; if (A.tier !== undefined && A.renderer.getPixelRatio() !== fine(TIERS[A.tier])) A.renderer.setPixelRatio(fine(TIERS[A.tier])); A.renderer.setSize(w, h, false); A.redraw = true; /* a new size wipes the picture, so the next frame is always drawn */ if (A.game) { if (A.game.rig) A.game.rig.aspect(w / h); A.game.fx.px.value = A.game.W.glow.px.value = h * A.renderer.getPixelRatio() * 1.05; } if (A.stage && A.stage.resize) A.stage.resize(w, h); }

// The first time a thing comes into view the graphics chip has to take it in, and the picture stands still for a moment. So everything is shown to it once beforehand, out of sight.
export function takeIn(g = A.game) {
  const r = A.renderer; if (!g || !r) return; const back = []; g.scene.traverse(o => { if (o.frustumCulled === false && o.visible) return; const v = o.visible, f = o.frustumCulled; back.push(() => { o.visible = v; o.frustumCulled = f; }); o.visible = true; o.frustumCulled = false; });
  const p = g.player ? g.player.p : g.cam.position; [true, false].forEach(all => { g.W.melting(g.cam.position, p, all); r.render(g.scene, g.cam); }); g.W.melting(g.cam.position, p); back.forEach(f => f()); if (g.W.sky.farSun) g.W.sky.farSun.shadow.needsUpdate = true; /* that one also held what is hidden */
}
// a browser can put many shaders together side by side while the game goes on. So a place that opens in the middle of the game asks for all of them first and waits
const ready = () => !A.renderer.extensions.has('KHR_parallel_shader_compile') || A.renderer.info.programs.every(p => p.isReady());
async function shaders(g) { const end = performance.now() + 6000; A.renderer.compile(g.scene, g.cam); while (!ready() && performance.now() < end) await new Promise(f => setTimeout(f, 30)); }
takeIn.slowly = async g => { await shaders(g); takeIn(g); };
// at the start the title shows at once, and the chip takes in the rest a few things at a time: each time they are drawn first and the real picture over them
let piece = null;
function inPieces(g) {
  const r = A.renderer, L = 5, all = [], lamps = [], end = performance.now() + 6000, far = g.W.sky.farSun.shadow; g.scene.traverse(o => { if (o.isLight) { o.layers.enable(L); lamps.push(o); } else if (o.geometry && o.material) all.push(o); });
  piece = hurry => {
    if (!hurry && !ready() && performance.now() < end) return; const back = [], due = far.needsUpdate, cam = g.cam, p = g.player ? g.player.p : cam.position; far.needsUpdate = false;
    for (const o of all.splice(0, hurry ? all.length : 12)) { const c = o.frustumCulled; o.frustumCulled = false; o.layers.enable(L); back.push(() => { o.frustumCulled = c; o.layers.disable(L); }); for (let q = o; q; q = q.parent) if (!q.visible) { q.visible = true; back.push(() => { q.visible = false; }); } }
    cam.layers.set(L); [true, false].forEach(soft => { g.W.melting(cam.position, p, soft); r.render(g.scene, cam); }); cam.layers.set(0); g.W.melting(cam.position, p); back.forEach(f => f()); far.needsUpdate = due; if (!all.length) { piece = null; lamps.forEach(l => l.layers.disable(L)); skip = 1; }
  };
}
A.takeIn = takeIn; // for the Drift
let last = 0, other = false;
function frame(t) {
  requestAnimationFrame(frame); if (A.half && (other = !other)) return; /* a device that cannot keep up draws every other picture: an even 30 a second looks far smoother than an uneven 45 */ const most = A.catchUp || 0.1, raw = beat.time(Math.min(Math.max(0.25, most), (t - last) / 1000)); // tests on slow machines let the game catch up
  last = t; if (document.hidden || raw <= 0) return; watch(raw); const g = A.game, st = A.stage, now = performance.now(); if (A.hold) return; const draw = !A.rest || A.redraw || t - drawn > A.rest; if (draw) { drawn = t; A.redraw = false; }
  U.isle.value = st ? st.isle || NO_ISLE : g.W.isle; U.isleS.value = st && st.isle ? st.isleSize : SIZE; U.lamp.value = st ? st.lamp || 0 : smooth(0.12, 0.7, U.night.value); wear(st ? st.skyAir || ROOM : g.W.sky.air); expose(A.renderer, st ? st.wide || 1 : g.W.sky.eye); if (draw && !st) g.W.sky.clouds.draw(A.renderer, U.time.value);
  let mid = now; try { if (st) { let left = Math.min(raw, Math.max(0.05, A.catchUp || 0)); while (left > 0.0001 && A.stage === st) { const d = Math.min(left, 0.05); A.time += d; U.time.value += d; st.update(d); left -= d; } mid = performance.now(); if (st.fx) st.fx.px.value = innerHeight * A.renderer.getPixelRatio() * 1.05; if (draw) A.renderer.render(st.scene, st.cam); } else { let left = Math.min(raw, most); while (left > 0.0001) { const d = Math.min(left, 0.034); g.update(d); left -= d; } mid = performance.now(); if (draw) { if (piece) piece(A.hurry); A.renderer.render(g.scene, g.cam); } } } catch (e) { if (!A.err) { A.err = e; console.error(e); } }
  const end = performance.now(); stats.think = mid - now; stats.draw = end - mid; stats.work += (end - now - stats.work) * 0.05; // milliseconds of work in a frame: moving things, drawing them, and both together, smoothed
}
// swap the whole view for another scene (home, dressing room): the curtains close, the view changes behind them, and they part
export const setStage = (st, to = st ? st.kind || 'home' : 'out') => curtain(to, async () => { if (st && !BARE.on) await shaders(st); const old = A.stage; if (old && old.close) old.close(); A.stage = st; if (A.game && A.game.hud) { A.game.hud.show(!st && A.game.mode === 'play'); A.game.syncInput(); A.game.input.release(); } resize(); if (!st) A.game.song(); });
A.setStage = setStage;

async function start() {
  if (halfDone()) await import('./data/backup.js').then(m => m.recover()).catch(e => console.warn('Cuddle Club: a restore that broke off could not be taken back yet', e));
  keepOld(KEY); load(); document.documentElement.lang = 'en'; A.canvas = $('#gl'); await step(8); let r; try { r = new THREE.WebGLRenderer({ canvas: A.canvas, antialias: true, powerPreference: 'high-performance' }); } catch (e) { $('#boot .msg').textContent = 'This device cannot draw the 3D island. Try the newest Safari or Chrome.'; return; }
  A.renderer = r; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.toneMapping = THREE.ACESFilmicToneMapping; r.debug.checkShaderErrors = !!A.debug; if (document.fonts && document.fonts.load) { try { await Promise.race([document.fonts.load('700 40px Fredoka'), new Promise(q => setTimeout(q, 1500))]); } catch (e) { /* falls back to a system font */ } }
  if (!guess()) { bare(); plainTrees(); } BARE.soft = null; { const draw = r.render.bind(r); r.render = (s, c) => { draw(s, c); solid(r); }; } A.chip = handDrawn.ms; await step(22); const tex = loadMatter(k => { bar.style.width = 22 + k * 30 + '%'; }); await step(24); await tex; U.fine.value = guess() ? 1 : 0; const g = A.game = new Game(2); await step(80); applyTier(S.settings.quality === 'auto' ? guess() : { low: 1, high: 4 }[S.settings.quality]); window.addEventListener('resize', resize); window.addEventListener('orientationchange', () => setTimeout(resize, 250)); screens(g);
  const old = !S.isNew && S.pets.length, open = new Title(g, old);
  wear(g.W.sky.air); expose(r, g.W.sky.eye); g.W.sky.clouds.draw(r, 0, true); r.compile(g.scene, g.cam); if (BARE.on) takeIn(); else inPieces(g); await step(96); A.ready = true; last = performance.now(); requestAnimationFrame(frame); await step(100); boot.classList.add('gone'); setTimeout(() => boot.remove(), 600); setTimeout(() => { if (A.tier > 0) warm(FRIENDS.map(f => f.pet)); }, 1500); /* not without a graphics chip: there it would hold up the music */
  let chosen = false; try { chosen = !!sessionStorage.getItem('cuddle-club-chosen'); sessionStorage.removeItem('cuddle-club-chosen'); } catch (e) { /* asks */ } const many = kids().length > 1, again = old || many, me = () => hello([S.settings.childName || kids()[0]]);
  const title = el(`<div class="title">${logo()}<div></div><div class="mid">${btn(again ? 'Play' : 'Start', 'play', 'play')}<div class="tagline">${many && !chosen ? hello() : old ? me() : many ? `${me()} Let's make your first pet.` : 'Star Island adventure'}</div>${again ? '' : btn('I have a saved copy', 'open', 'plain bringback')}</div></div>`); root().appendChild(title); if (!again) $('.bringback', title).onclick = () => { sfx.tap(); Promise.all([import('./ui/parent.js'), import('./ui/backup.js')]).then(([a, b]) => a.gate(b.bring)); }; const go = $('.play', title); if (matchMedia('(pointer: fine)').matches) go.focus({ preventScroll: true });
  loadIndex(); loadPack('narrator'); go.onclick = async () => { go.onclick = null; A.hurry = true; wake(); setTimeout(saveVoices, 60000); setTimeout(() => ahead(fillName), 9000); watchSky(); sfx.go ? sfx.go() : sfx.yay(); title.classList.add('out'); setTimeout(() => title.remove(), 320); playSong('green'); const enter = () => { open.gone(); g.start(); resize(); takeIn(); g.hud.show(false); };
    if (many && !chosen) await A.open('who');
    if (!S.pets.length) { const made = await A.make(); enter(); await A.setStage(null); await intro(g, made); } else if (!S.seen.island) { enter(); await intro(g); } else { const at = open.pos.clone(), look = open.look.clone(); enter(); await flyIn(g, at, look); g.play(); g.hud.zone(me()); arrive(g); } };
}
// the story, told in three shots
async function intro(g) {
  g.hold(true); const skip = el(`<button type="button" class="btn plain skip">${icon('next')}<span>Skip</span></button>`), bars = el('<div class="bars thru"></div>'); root().append(bars, skip); let done = false; const cap = (text, alt) => { bars.querySelectorAll('.caption').forEach(c => c.remove()); if (text) { bars.appendChild(el(`<div class="caption">${text}</div>`)); speak(text, { alt }); } }; skip.onclick = () => { done = true; g.tweens.forEach(t => { t.t = t.secs; }); sfx.tap(); };
  const [lx, lz] = PLACES.lighthouse, ly = g.W.T.height(lx, lz), shot = (from, at, secs, f, o = {}) => done ? Promise.resolve() : (g.rig.cut(from, at, { snap: true, ...o }), g.tween(secs, f)); const y = g.W.T.height(0, 3); A.introT = 0;
  cap('This is Star Island. Its lighthouse glows with 50 Star Lights.'); g.clock = 0.78; g.lights(50); await shot([lx + 21, ly + 10, lz + 25], [lx, ly + 9, lz], 5.2, u => { g.rig.shot.from.x = lx + 21 - u * 7; if (Math.random() < 0.3) g.fx.sparkle(lx + (Math.random() - 0.5) * 5, ly + 10 + Math.random() * 4, lz + (Math.random() - 0.5) * 5, 2); });
  g.lights(); if (!done) { cap('Then came a big, big wind. Whoosh!'); sfx.whoosh(); setTimeout(() => !done && sfx.whoosh(), 900); } await shot([lx + 14, ly + 12, lz + 18], [lx, ly + 11, lz], 4.2, (u, dt) => { g.rig.shake = 0.18; U.wind.value = 3.5; for (let i = 0; i < 2; i++) g.fx.add(lx, ly + 11 + Math.random() * 2, lz, 7 + Math.random() * 9, 3 + Math.random() * 5, (Math.random() - 0.3) * 14, { shape: 'star', color: ['#ffd84d', '#fff2b0'], size: 0.9, life: 2.4, drag: 0.2, spin: 5, grav: 1.5 }); g.fx.leaves(lx + 6, ly + 6 + Math.random() * 6, lz + 8, 1); }); U.wind.value = 1;
  g.clock = 0.08; if (!done) cap(...(S.from ? [`The whole club moved here to help. ${cur().name} is ready!`, 'The whole club moved here to help. Everyone is ready!'] : [`Star Lights are hiding all over the island. ${cur().name}, can you bring them home?`, 'Star Lights are hiding all over the island. Can you bring them home?'])); g.player.actor.anim.play('wave', 4); g.body.yaw = 0; await shot([3, y + 2.6, 11], [0, y + 1.1, 3.5], 4.4, u => { g.body.yaw = 0; }); cap(''); bars.remove(); skip.remove(); S.seen.island = 1; S.isNew = false; save(true); g.clock = 0.1; U.wind.value = 1; g.rig.free(); g.body.yaw = Math.PI; g.rig.snap(g.body); g.clock = 0.1; g.play(); arrive(g, true);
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
