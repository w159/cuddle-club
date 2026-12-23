// added to the page by sim.mjs: opens the game at the island by itself, does what the driver asks, writes down every picture
(() => {
  const send = (k, d) => fetch('/say/' + k, { method: 'POST', body: JSON.stringify(d) }).catch(() => {});
  addEventListener('error', e => send('error', String(e.message))); addEventListener('unhandledrejection', e => send('error', String(e.reason)));
  localStorage.setItem('cuddle-club-v3', SAVEHERE); let calib = false, A, rows = null;
  const down = e => { const t = e.touches ? e.touches[0] : e; if (calib) { e.preventDefault(); e.stopImmediatePropagation(); if (e.type === 'touchstart') { calib = false; send('calib', [t.clientX, t.clientY]); setTimeout(() => (window.__eat = false), 600); window.__eat = true; } } else if (window.__eat) { e.stopImmediatePropagation(); } };
  ['touchstart', 'pointerdown', 'mousedown', 'click'].forEach(n => addEventListener(n, down, { capture: true, passive: false }));
  const box = s => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, r.width]; }, wait = f => new Promise(r => { const t = setInterval(() => { let v; try { v = f(); } catch (e) { v = 0; } if (v) { clearInterval(t); r(v); } }, 100); });
  const tick = t => { requestAnimationFrame(tick); if (!rows || !A.game.player) return; const g = A.game, b = g.player.body, c = g.cam.position; rows.push([t, b.p.x, b.p.y, b.p.z, b.yaw, g.input.x, g.input.y, c.x, c.y, c.z, scrollY, visualViewport.height].map(v => Math.round(v * 1000) / 1000)); };
  let evs = []; ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'touchstart', 'touchend', 'touchcancel'].forEach(n => addEventListener(n, e => { if (rows && (n !== 'pointermove' || evs.length < 4000)) evs.push([Math.round(performance.now()), n.replace('pointer', 'p').replace('touch', 't'), e.pointerId ?? e.touches.length, Math.round(e.clientX || 0), Math.round(e.clientY || 0), e.isPrimary ? 1 : 0, (e.target.id || e.target.tagName || '')]); }, { capture: true, passive: true }));
  const run = async c => {
    if (c.go) { const b = A.game.player.body; A.game.player.auto = null; b.teleport(c.go[0], c.go[1]); b.yaw = c.go[2]; b.v.set(0, 0, 0); A.game.rig.snap(b); }
    if (c.calib) calib = true; if (c.log) { rows = []; evs = []; } if (c.end) { const r = rows; rows = null; await send('log', { rows: r, evs }); }
  };
  addEventListener('load', async () => {
    A = (await import(new URL('game/app.js', location.href).href)).A; new EventSource('/cmd').onmessage = e => run(JSON.parse(e.data));
    send('gl', (() => { try { const g = document.createElement('canvas').getContext('webgl2'), x = g.getExtension('WEBGL_debug_renderer_info'); return g.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : g.RENDERER); } catch (e) { return 'none ' + e; } })());
    (await wait(() => A.ready && document.querySelector('.title .play'))).click(); await wait(() => A.game.mode === 'play' && A.game.player); await new Promise(r => setTimeout(r, 2500));
    A.game.input.touch = true; const g = A.game; if (g.hud.pad) g.hud.pad(true); g.palList.forEach((a, i) => { a.go = null; a.idle = 999; a.p.set(30 + i * 2, a.p.y, 20); }); requestAnimationFrame(tick); await new Promise(r => setTimeout(r, 300));
    send('ready', { stick: box('#h-stick'), jump: box('#h-jump'), w: innerWidth, h: innerHeight, tier: A.tier, dpr: devicePixelRatio, bar: document.querySelector('#ui').getBoundingClientRect().toJSON() });
  });
})();
