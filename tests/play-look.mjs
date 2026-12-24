// Part look of play.mjs: the same places at the same hour in the game before (in OLD_GAME, if it is there) and in this one, whole pictures in the
// size of an iPad, and what a picture costs on each of the five steps of fineness: how many a second while the pet runs, and how long the graphics
// chip needs for one when nothing else waits. The pictures go into the log as lines that start with PIC.
import fs from 'node:fs';

const PLACES = [ // name, hour, then where the pet stands and looks: x, z, yaw. Or where the eye is and what it looks at
  ['plaza', 0.3, 0, 9.6, Math.PI], ['green', 0.16, 6, 20, 2.5], ['fountain', 0.3, 3.5, 17.5, 3.64], ['woods', 0.3, -52, 3, -1.57], ['beach', 0.3, 2, 74, 0.15], ['canyon', 0.3, 50, 4, 1.57], ['bridge', 0.16, 22, 5, 1.57], ['peak', 0.16, 12, -92, 3.6],
  ['evening', 0.62, 2, 74, 0.6], ['sunset', 0.60, 5, 21, 2.9], ['night', 0.85, 0, 10.5, Math.PI], ['mushrooms', 0.85, -66, 14, -1.57], ['island', 0.3, [26, 17, 34], [-2, 3, 0]], ['coast', 0.14, [40, 14, 108], [0, 2, 60]]];
const TIERS = [0, 1, 2, 3, 4], RUN = [['green', 0, 20, 3.1], ['woods', -40, 5, -1.57], ['beach', 0, 52, 0]];

export default async function look({ OLD, ROOT, swap, openGame, play, go, A, bad, log, notes, SAVE, browser, engine, out }) {
  const whole = [['before', OLD], ['after', ROOT]].filter(([, d]) => fs.existsSync(d)), light = process.env.LOOK ? process.env.LOOK.split(',') : null, send = async (name, f) => { const p = await browser.newPage(), b = await p.evaluate(async u => { const i = new Image(); await new Promise(r => { i.onload = r; i.src = u; }); const c = document.createElement('canvas'); c.width = Math.min(1640, i.width); c.height = Math.round(i.height * c.width / i.width); const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(i, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', 0.86).split(',')[1]; }, 'data:image/png;base64,' + fs.readFileSync(f).toString('base64')); await p.close(); for (let k = 0, j = 0; k < b.length; k += 6000, j++) console.log('PIC', name, j, b.slice(k, k + 6000)); };
  const visit = async (p, when, places, pre = '') => { for (const [name, hour, ...at] of places) {
      if (light && !light.includes(name)) continue; if (Array.isArray(at[0])) await A(p, (A, S, [from, to]) => { A.game.player.body.teleport(to[0], to[2]); A.game.rig.cut(from, to, { snap: true, fov: 45 }); }, at); else { await A(p, A => A.game.rig.free()); await go(p, ...at); }
      await A(p, async (A, S, hour) => { for (const e of [document.querySelector('#hud'), ...document.querySelectorAll('.caller, .toast, .hint')]) if (e) e.style.visibility = 'hidden'; const end = performance.now() + 2600; await new Promise(r => { const f = () => { A.game.clock = hour; performance.now() < end ? requestAnimationFrame(f) : r(); }; requestAnimationFrame(f); }); }, hour);
      const f = `${out}/${engine}-look-${pre}${name}-${when}.png`; await p.screenshot({ path: f }); await send(`${pre}${name}-${when}`, f);
    } };
  for (const [when, dir] of whole) {
    swap(dir); const starts = []; for (let i = 0; i < 3; i++) { const t = Date.now(), q = await openGame('ipad-land', { save: SAVE() }); await q.waitForSelector('.title .play', { timeout: 60000 }); starts.push(Date.now() - t); await q.ctx.close(); } log(when, 'milliseconds until the Play button shows, three times:', starts.join(' '));
    const p = await openGame('ipad-land', { save: SAVE({ settings: { quality: 'high', music: false } }) }); await play(p); await p.waitForTimeout(1500);
    await visit(p, when, PLACES);
    const res = notes[`look ${when}`] = {}; await A(p, A => { A.game.rig.free(); A.game.clock = 0.2; });
    for (const n of TIERS) { const had = await p.evaluate(n => import('./game/main.js').then(m => { const f = m.fineness; if (f) f(n); return !!f; }), n); if (!had) { bad(`look ${when}`, 'the steps of fineness cannot be set'); break; } res[n] = {};
      for (const [name, ...at] of RUN) { await go(p, ...at); await p.waitForTimeout(900); res[n][name] = await A(p, async A => { const k = t => dispatchEvent(new KeyboardEvent(t, { key: 'w', code: 'KeyW', bubbles: true })), l = []; k('keydown'); let a = performance.now(); const end = a + 3500; await new Promise(r => { const f = () => { const n = performance.now(); l.push(n - a); a = n; n < end ? requestAnimationFrame(f) : r(); }; requestAnimationFrame(f); }); k('keyup'); l.sort((x, y) => x - y);
        // the same view again and again, each time waiting until the chip has finished: the true price of a picture
        A.hold = true; const r = A.renderer, g = r.getContext(), px = new Uint8Array(4), one = () => { r.render(A.game.scene, A.game.cam); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px); }; one(); const t = performance.now(); let m = 0; while (performance.now() - t < 900) { one(); m++; } const ms = (performance.now() - t) / m; A.hold = false; const i = r.info.render;
        return { fps: Math.round(1000 / (l.reduce((x, y) => x + y) / l.length)), slowest1pc: Math.round(l[Math.floor(l.length * 0.99)]), price: Math.round(ms * 10) / 10, tier: A.tier, size: `${r.domElement.width}x${r.domElement.height}`, calls: i.calls, triangles: i.triangles }; }); } log(when, n, JSON.stringify(res[n])); }
    // indoors, the dressing room with its little pictures, and the second island
    if (!light || light.includes('rooms')) { await A(p, A => { if (A.game.act && A.game.act.stopNow) A.game.act.stopNow(); }); for (const name of ['home', 'dress']) { const T = Date.now(); await A(p, (A, S, name) => { A.open(name); }, name); await p.waitForFunction(() => !document.querySelector('.curtain') && import('./game/app.js').then(m => !!m.A.stage), null, { timeout: 40000 }); log(when, name, 'opens after', Date.now() - T, 'ms'); await p.waitForTimeout(3500); const f = `${out}/${engine}-look-${name}-${when}.png`; await p.screenshot({ path: f }); await send(`${name}-${when}`, f); await A(p, A => A.setStage(null)); await p.waitForTimeout(1800); }
      const T = Date.now(); await A(p, async (A, S) => { const D = (await import('./game/drift/state.js')).D(); D.seen.intro = 1; S.stars = Array.from({ length: 50 }, (_, i) => 'e-x' + i); const m = await import('./game/drift/drift.js'); await m.sail(A.game); }).catch(e => bad(`look ${when}`, e)); log(when, 'the Drift opens after', Date.now() - T, 'ms');
      if (!await A(p, A => { const D = A.stage; if (!D || !D.rig) return false; D.mode = 'play'; D.body.teleport(0, 76); D.body.yaw = Math.PI; if (D.rig.free) D.rig.free(); D.rig.snap(D.body); return true; })) bad(`look ${when}`, 'the Drift did not open'); await p.waitForTimeout(2500); const f = `${out}/${engine}-look-drift-${when}.png`; await p.screenshot({ path: f }); await send(`drift-${when}`, f); }
    await p.ctx.close();
    // the same on a computer
    if (!light || light.includes('desktop')) { const q = await openGame('desktop', { save: SAVE({ settings: { quality: 'high', music: false } }) }); await play(q); await q.waitForTimeout(1500); await visit(q, when, PLACES.filter(l => ['plaza', 'woods', 'evening', 'coast'].includes(l[0])), 'computer-'); await q.ctx.close(); }
  }
  swap(ROOT);
}
