// The iPad check on the screen: one tap in the parent corner starts it, and it ends in one sheet to photograph. The measuring is in ../check.js.
// While it runs nothing is saved, and leaving it loads the game again from the save as it was, so it cannot change a child's game even when it is closed half way.
import { A } from '../app.js';
import { S, KEY, KID, kid, keyOf, gameKeys, save, freeze } from '../save.js';
import { wake, inside, quiet, hush } from '../audio.js';
import { clips, loadIndex } from '../voice.js';
import { ZONES } from '../world/layout.js';
import * as C from '../check.js';
import { $, el, root, icon, btn, esc, closeAll } from './kit.js';

const LINE = 'Great job! Wow, you are quick!', TOUCH = navigator.maxTouchPoints || 0, DEV = C.deviceName(navigator.userAgent, TOUCH), FACE = { good: 'check', slow: 'clock', fail: 'close', note: 'eye', skip: 'minus' };
const idb = () => { try { return window.indexedDB; } catch (e) { return null; } }, ls = () => { try { return window.localStorage; } catch (e) { return null; } };

// the part in the parent corner
export const checkHTML = () => `<h3>${DEV === 'device' ? 'Device' : DEV} check</h3><p class="soft">Runs through the whole island and tries touch, sound, saving and playing with no internet. It takes about a minute and ends in one screen to photograph. Nothing is sent, and the saved game stays as it is.</p>${btn(`Check this ${DEV}`, 'check', 'sky startcheck')}`;
export function wireCheck(p) { C.tidy(ls(), null); $('.startcheck', p.body).onclick = () => startCheck(); }

let live = false;
export async function startCheck() { // must run inside a tap, or the sound may stay asleep
  if (live) return; live = true; const tapped = performance.now(), d = { when: new Date().toLocaleString('sv').slice(0, 16), runs: [], lines: [], tiers: [], cap: 60, blank: { fps: 0 }, whole: false, quality: S.settings.quality, ua: navigator.userAgent, screen: { w: innerWidth, h: innerHeight, dpr: Math.round((devicePixelRatio || 1) * 100) / 100, touch: TOUCH } };
  wake(); closeAll(); save(true); freeze(true); const her = { v: S.v, hearts: S.hearts, pets: [...S.pets], stars: [...S.stars], art: [...S.art] }; // as it was: a run over the island can earn a heart, and that is thrown away
  const v = el('<div class="check" role="dialog" aria-modal="true" aria-label="Device check"></div>'), stop = () => location.reload(); root().appendChild(v);
  const say = (text, n = '') => { v.className = 'check look'; v.innerHTML = `<div class="now" role="status"><i></i><span>${esc(text)}</span>${n ? `<b>${n}</b>` : ''}${btn('Stop', 'close', 'plain stop')}</div>`; $('.stop', v).onclick = stop; };
  const part = async (id, name, f) => { try { const l = await f(); if (l) d.lines.push(...[].concat(l)); } catch (e) { console.warn('check', id, e); d.lines.push({ id, name, state: 'fail', say: 'This part of the check stopped by itself.', facts: String((e && e.name) || e).slice(0, 30) }); } };
  try { await borrow(); } catch (e) { d.error = String((e && e.name) || e).slice(0, 30); }
  await part('sound', 'Sound', () => sound(v, stop, tapped));
  await part('touch', 'Touch', () => touch(v, stop));
  await part('speed', 'Speed', () => speed(d, say));
  say('Checking saving and playing with no internet'); A.hold = true;
  await part('save', 'Saving', () => ls() ? C.saveLines(ls(), keyOf(kid().id), her, gameKeys().filter(k => k !== keyOf(kid().id) && (k === KEY || k.startsWith(KID)))) : [{ id: 'save', name: 'Saving', state: 'fail', say: 'This device refuses to save. The game would be lost on closing.', facts: 'blocked' }]);
  await part('big', 'Paintings and photos', () => C.paintingsLine(idb()));
  await part('files', 'Plays with no internet', () => offline(d));
  if (A.err) { d.error = String(A.err.name || 'Error').slice(0, 30); d.lines.unshift({ id: 'game', name: 'The game', state: 'fail', say: 'Something in the game broke while it ran.', facts: '' }); }
  A.checked = d; sheet(v, d, stop);
}

// takes the island over: an activity owns it, so no star, friend, present or stretch break can come up
async function borrow() {
  const g = A.game, p = g.player; A.away = null; /* also from the Drift the check goes to Star Island */ if (A.stage) await A.setStage(null); A.daily = () => {}; g.tweens.length = 0; g.leave = null; p.busy = null; p.auto = null; if (p.held) p.drop(); g.rig.free(); g.mode = 'play'; g.hud.show(false); g.input.release();
  g.act = { d: { name: 'check' }, live: true, press: () => true, pause() {}, update(dt, inp) { inp.x = inp.y = 0; inp.held = false; p.update(dt, inp, 0, true); } };
}
const card = (v, html, stop) => { v.className = 'check ask'; v.innerHTML = `<section class="panel"><div class="body mid">${html}</div></section>`; const b = $('.stop', v); if (b) b.onclick = stop; };

async function sound(v, stop, tapped) {
  const r = { state: 'none', start: 0, peak: 0, moved: false }; let done; const heard = new Promise(q => { done = q; });
  card(v, `${icon('speaker', 'huge')}<h2>Can you hear a voice?</h2><p class="soft">It says "${LINE}"</p><div class="row center">${btn('Yes', 'check', '', 'data-h="1"')}${btn('No', 'close', 'coral', 'data-h="0"')}</div>${btn('Stop', '', 'plain stop')}`, stop); v.querySelectorAll('[data-h]').forEach(b => b.onclick = () => done(b.dataset.h === '1'));
  const play = async () => {
    const s = inside(); if (!s) return; const { ac, voices } = s; for (let i = 0; i < 60 && ac.state !== 'running'; i++) await C.wait(50); r.state = ac.state; r.rate = ac.sampleRate; const t = ac.currentTime; await C.wait(150); r.moved = ac.currentTime > t; if (r.state !== 'running') return;
    hush(); const l = await C.within(clips(ac, 'narrator', LINE), 8000); if (!l) { r.error = 'no recording'; return; } const ear = ac.createAnalyser(); ear.fftSize = 2048; voices.connect(ear); quiet(0.25, 0.1); const buf = new Float32Array(ear.fftSize), from = performance.now(); let at = ac.currentTime + 0.02; for (const b of l) { const n = ac.createBufferSource(); n.buffer = b; n.connect(voices); n.start(at); at += b.duration + 0.1; }
    while (ac.currentTime < at && performance.now() - from < 8000) { ear.getFloatTimeDomainData(buf); let k = 0; for (const x of buf) k = Math.max(k, Math.abs(x)); if (k > 0.02 && !r.start) r.start = performance.now() - tapped; r.peak = Math.max(r.peak, k); await C.wait(30); } voices.disconnect(ear); quiet(1, 0.4);
  };
  const [, h] = await Promise.all([play().catch(e => { r.error = String((e && e.name) || e).slice(0, 30); }), C.within(heard, 20000)]); r.heard = h; return C.soundLine(r);
}

async function touch(v, stop) {
  const t = { delays: [], gaps: [], kind: 'touch' }, FULL = 2600; let held = 0, last = 0, done; const full = new Promise(r => { done = r; });
  card(v, `<h2>Rub the star with one finger</h2><p class="soft">Until the ring is full. The rest runs by itself.</p><div class="pad"><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="45"/><circle class="in" cx="50" cy="50" r="45" pathLength="100" stroke-dasharray="0 100"/></svg>${icon('star')}</div><div class="row center">${btn('Skip', 'next', 'plain', 'data-skip')}${btn('Stop', '', 'plain stop')}</div>`, stop);
  const pad = $('.pad', v), ring = $('.in', v); $('[data-skip]', v).onclick = () => done();
  const feel = e => { e.preventDefault(); if (e.type === 'pointermove' && !e.buttons && e.pointerType === 'mouse') return; const n = performance.now(), at = e.timeStamp > 1e12 ? e.timeStamp - performance.timeOrigin : e.timeStamp, late = n - at; t.kind = e.pointerType || 'touch'; if (late >= 0 && late < 20000) t.delays.push(late); if (last && n - last < 200) { held += n - last; t.gaps.push(n - last); } last = n; ring.setAttribute('stroke-dasharray', `${Math.min(100, held / FULL * 100)} 100`); if (held > FULL) done(); };
  pad.addEventListener('pointerdown', e => { last = 0; try { pad.setPointerCapture(e.pointerId); } catch (x) { /* fine without */ } feel(e); }); pad.addEventListener('pointermove', feel); await C.within(full, 20000); return C.touchLine(t);
}

async function speed(d, say) {
  const g = A.game, p = g.player, r = A.renderer, zones = Object.keys(C.COURSE); say('Checking the screen'); A.hold = true; await C.sample(300); const b = await C.sample(1200); A.hold = false; d.blank = C.paces(b.gaps); d.whole = b.whole; d.cap = C.capOf(d.blank); d.tiers.push(A.tier); try { const c = r.getContext(), e = c.getExtension('WEBGL_debug_renderer_info'); d.gpu = String(e ? c.getParameter(e.UNMASKED_RENDERER_WEBGL) : '').replace(/ANGLE|[()]|Metal Renderer:?/g, '').split(',').map(q => q.trim()).filter(Boolean).slice(0, 2).join(' ').slice(0, 24); } catch (e) { d.gpu = ''; }
  for (const [i, id] of zones.entries()) {
    const run = { id, name: ZONES[id].name, pace: null }, way = C.COURSE[id]; d.runs.push(run); say(`Checking speed: ${ZONES[id].name}`, `${i + 1} of ${zones.length}`);
    p.body.teleport(...way[0]); p.body.yaw = Math.atan2(way[1][0] - way[0][0], way[1][1] - way[0][1]); let k = 0; const next = () => { k++; const [x, z] = way[k % way.length]; p.auto = { x, z, r: 1.5, t: 0, done: next }; }; next(); g.rig.snap(p.body);
    const tick = () => A.time, first = await C.sample(1200, tick), main = await C.sample(5000, tick), n = r.info.render; run.arrive = Math.max(0, ...first.gaps); run.pace = C.paces(main.gaps, d.cap); run.work = A.stats.work; run.calls = n.calls; run.tris = n.triangles; run.tier = A.tier; run.half = !!A.half; if (d.tiers[d.tiers.length - 1] !== A.tier) d.tiers.push(A.tier); if (g.zone !== id) run.pace = null; p.auto = null;
  }
  return C.speedLines(d.runs, d.cap, d.blank);
}

async function offline(d) {
  const sw = navigator.serviceWorker, base = new URL('./', document.baseURI).href, reg = sw ? await C.within(sw.getRegistration(base).catch(() => null), 4000) : null, copy = !reg && (location.protocol !== 'https:' || /githack|vercel/.test(location.host)), icons = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
  const index = await C.within(loadIndex(), 8000) || {}, ends = {}, first = {}; for (const [pack, from, len] of Object.values(index)) { const f = `game/voice/${pack}.bin`; ends[f] = Math.max(ends[f] || 0, from + len); if (!first[f] || from < first[f][0]) first[f] = [from, len]; }
  const s = inside(), opens = s ? async (p, b) => { const q = first[p]; if (!q) return true; try { return (await C.within(new Promise((ok, no) => { const r = s.ac.decodeAudioData(b.slice(q[0], q[0] + q[1]), ok, no); if (r && r.catch) r.catch(no); }), 6000)).duration > 0.1; } catch (e) { return false; } } : null; // one line of each speaker is really opened
  const loaded = performance.getEntriesByType('resource').map(r => r.name).filter(u => u.startsWith(base) && /\.(js|css|woff2|json)$/.test(u)), out = await C.offlineLines({ caches: window.caches, sw, fetch: (...a) => fetch(...a), base, copy, born: performance.timeOrigin, ends, opens, loaded });
  let kept = false, space = ''; try { const m = navigator.storage; kept = !!(m && m.persisted && await m.persisted()); const e = m && m.estimate && await m.estimate(); if (e && e.quota) space = `${Math.round(e.usage / 1048576)} MB used of ${Math.round(e.quota / 1048576)}`; } catch (e) { /* not told */ }
  if (space) out.push({ id: 'space', facts: space, state: 'quiet' }); out.push(C.openedLine({ icon: icons, touch: DEV !== 'device', kept, copy })); return out;
}

function sheet(v, d, stop) {
  const lines = d.lines.filter(l => l.state !== 'quiet'), all = C.verdict(lines, DEV), row = l => `<li class="s-${l.state}"><span class="st">${icon(FACE[l.state])}${C.NAMES[l.state]}</span><p><b>${esc(l.name)}</b> ${esc(l.say)}</p></li>`, fast = lines.filter(l => ['speed', 'cap', 'half', 'game'].includes(l.id)), rest = lines.filter(l => !fast.includes(l));
  v.className = 'check sheet'; v.innerHTML = `<div class="page"><header class="s-${all.state}">${icon(FACE[all.state])}<div><h2>${esc(all.say)}</h2><p>${DEV === 'device' ? 'Device' : DEV} check, ${esc(d.when)}. Take a picture of this whole screen and send it to Claude.</p></div>${btn('Done', 'check', '', 'data-done')}</header><div class="cols"><div><h3>Speed</h3><ul>${fast.map(row).join('')}</ul></div><div><h3>Everything else</h3><ul>${rest.map(row).join('')}</ul></div></div><div class="fine"><h3>Exact figures, for Claude</h3><pre>${C.figures(d).map(esc).join('\n')}</pre></div></div>`;
  $('[data-done]', v).onclick = stop; const page = $('.page', v), fit = () => { for (const k of [1, 0.94, 0.88, 0.82, 0.76, 0.7]) { page.style.fontSize = k + 'em'; if (page.scrollHeight <= v.clientHeight + 1) break; } }; fit(); window.addEventListener('resize', fit); // one screen, so one picture holds it all
}
