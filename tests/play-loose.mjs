// The loose things of the game, played with in a real browser on a stopped clock and filmed: node tests/play.mjs chromium loose. What has to happen in each scene is measured as well.
// A scene: where the pet starts and looks (found out in the page, from where the things lie), then what the player's fingers do, [keys, frames of a 20th of a second], then a look at what came of it.
const FIND = `const g = A.game, L = g.loose || { list: [], pins: [] }, of = k => L.list.filter(t => t.kind === k), hyp = Math.hypot, by = (k, x, z) => of(k).sort((a, b) => hyp(a.home.x - x, a.home.z - z) - hyp(b.home.x - x, b.home.z - z))[0], from = (t, dx, dz, d) => { const n = hyp(dx, dz); return [t.b.p.x - dx / n * d, t.b.p.z - dz / n * d, Math.atan2(dx, dz)]; }, went = t => hyp(t.b.p.x - t.home.x, t.b.p.z - t.home.z);`;
export const SCENES = [
  ['football', `const b = g.toys.ball; b.reset(-11.5, 24); window.__ball = [b.p.x, b.p.z]; const a = Math.atan2(-20 + 11.5, 24 - 24); return [-11.5 - Math.sin(a) * 3, 24 - Math.cos(a) * 3, a];`, [['w', 24], ['', 40]], `const b = g.toys.ball.p, d = hyp(b.x - window.__ball[0], b.z - window.__ball[1]); return [d > 4, 'the football went ' + d.toFixed(1)];`],
  ['skittles', `const p = L.pins, m = [p[4].home.x, p[4].home.z], t = by('bowl', m[0], m[1] - 6); return from(t, m[0] - t.b.p.x, m[1] - t.b.p.z, 3.2);`, [['w', 20], ['', 62]], `const n = L.pins.filter(p => p.b.R[4] < 0.75).length; return [n >= 1, n + ' of 10 skittles down'];`],
  ['dominoes', `const a = L.line[0], b = L.line[1]; return from(a, b.home.x - a.home.x, b.home.z - a.home.z, 2.6);`, [['w', 12], ['', 70]], `const n = L.line.filter(p => p.b.R[4] < 0.6).length; return [n >= 13, n + ' of 15 dominoes down'];`],
  ['crates', `const t = by('crate', 9.6, 3.4); return from(t, 1, 0.1, 4);`, [['w', 34], ['', 30]], `const n = of('crate').filter(t => hyp(t.home.x - 9.6, t.home.z - 3.4) < 5 && went(t) > 0.4).length; return [n >= 3, n + ' crates of the heap knocked away'];`],
  ['throw', `const t = by('pumpkin', -9.2, 14.6); return from(t, 1, 0.4, 1.1);`, [['', 6], ['!act', 14], ['w', 10], ['!act', 30]], `const t = by('pumpkin', -9.2, 14.6); return [went(t) > 2.5, 'the pumpkin flew ' + went(t).toFixed(1)];`],
  ['beach ball', `const t = by('beach', 5.2, 9.4); return from(t, -0.3, 1, 3);`, [['w', 40], ['', 40]], `const t = by('beach', 5.2, 9.4); return [went(t) > 6, 'the beach ball went ' + went(t).toFixed(1)];`],
  ['seesaw', `const s = L.seesaw, c = Math.cos(s.yaw), q = Math.sin(s.yaw); g.player.body.teleport(s.x + c * 1.5, s.z - q * 1.5, s.y + 3); return [s.x + c * 1.5, s.z - q * 1.5, Math.atan2(-c, q), s.y + 3];`, [['', 24], ['w', 11], ['', 24]], `const s = L.seesaw, t = s.t; return [Math.abs(t.b.R[1]) > 0.05, 'the plank leans ' + (Math.asin(t.b.R[1]) * 57.3).toFixed(0) + ' degrees'];`],
  ['raft', `const t = of('raft').sort((a, b) => a.home.x - b.home.x)[0]; window.__raft = t.b.R[4]; return [t.b.p.x, t.b.p.z, 0.6, 1.6];`, [['', 40], ['w', 5], ['', 40]], `const t = of('raft').sort((a, b) => a.home.x - b.home.x)[0], b = g.body; return [!b.swim && b.p.y > -0.1 && t.b.R[4] > 0.8, 'the pet stands at ' + b.p.y.toFixed(2) + ' on the raft'];`],
  ['tyre swing', `const t = of('tyre')[0]; const w = from(t, -1, -0.2, 3.4); return [...w, g.W.T.height(w[0], w[1])];`, [['w', 17], ['', 56]], `const t = of('tyre')[0]; return [hyp(t.b.v.x, t.b.v.z) > 0.15 || hyp(t.b.p.x + 74.4, t.b.p.z + 14) > 0.15, 'the tyre still swings, ' + hyp(t.b.v.x, t.b.v.z).toFixed(1) + ' fast'];`],
  ['snowball', `const t = by('snowball', -19, -44); window.__r = t.b.r; return from(t, -0.5, 1, 1.6);`, [['w', 60], ['', 30]], `const t = by('snowball', -19, -44); return [t.b.r > window.__r * 1.1, 'the snowball grew from ' + window.__r.toFixed(2) + ' to ' + t.b.r.toFixed(2)];`],
  ['hay', `const t = by('hay', 47.5, -4.5); return from(t, 1, 0.2, 4);`, [['w', 30], ['', 30]], `const n = of('hay').filter(t => went(t) > 0.4).length; return [n >= 2, n + ' bales knocked away'];`]
];
// With OLD_GAME, or a copy of an older game in the folder old, the same steps are taken in the same places there too, for a film of both side by side.
export default ({ openGame, A, bad, log, notes, SAVE, out, fs, swap, ROOT, OLD, only = (process.env.SCENES || '').split(',').filter(Boolean) }) => ({
  async loose() {
    const starts = {}; for (const old of [false, ...(fs.existsSync(`${OLD}/game/game.js`) ? [true] : [])]) {
      swap(old ? OLD : ROOT); const p = await openGame('film', { still: true, save: SAVE({ stars: Array.from({ length: 30 }, (_, i) => 'e-x' + i), settings: { quality: process.env.QUALITY || 'low' }, daily: { last: '2026-06-01' } }) }), dir = `${out}/frames${old ? '-old' : ''}`; fs.mkdirSync(dir, { recursive: true }); let n = 0;
      const wait = async k => { for (let i = 0; i < k; i++) await p.clock.runFor(48); }, roll = async k => { for (let i = 0; i < k; i++) { await p.clock.runFor(48); await p.screenshot({ path: `${dir}/${String(n++).padStart(5, '0')}.jpg`, type: 'jpeg', quality: 90, timeout: 180000 }); } }, ask = f => p.evaluate(`import('./game/app.js').then(M => { const A = M.A; ${FIND} ${f} })`);
      for (let i = 0; i < 400 && !(await p.locator('.title .play').count()); i++) { await p.clock.runFor(48); await new Promise(r => setTimeout(r, 100)); } await A(p, A => { A.rest = 40; }); await wait(14); await p.evaluate(() => { const l = [...document.querySelectorAll('.title .play')]; l[l.length - 1].click(); }); await wait(30);
      for (const [name, at, keys, check] of SCENES) {
        if (only.length && !only.includes(name)) continue; if (!old || name === 'football') starts[name] = await ask(at); const [x, z, yaw, y] = starts[name], n0 = n;
        await A(p, (A, S, [x, z, yaw, y]) => { const g = A.game, b = g.player.body; g.player.auto = null; b.teleport(x, z, y === null ? undefined : y); b.yaw = yaw; b.v.set(0, 0, 0); g.rig.snap(b); }, [x, z, yaw, y ?? null]); await wait(3); await roll(8);
        for (const [k, f] of keys) { if (k === '!act') { await A(p, A => { A.game.press('act'); }); await roll(f); continue; } for (const q of k) await p.keyboard.down(q); await roll(f); for (const q of k) await p.keyboard.up(q); }
        if (old) continue; const [ok, said] = await ask(check); log(name, said, `pictures ${n0} to ${n - 1}`); (notes.loose = notes.loose || {})[name] = said; if (!ok) bad('loose ' + name, said);
      }
      notes[old ? 'filmOld' : 'film'] = n; await p.ctx.close();
    } swap(ROOT);
  }
});
