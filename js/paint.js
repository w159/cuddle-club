window.PP = window.PP || {};
PP.GAMES = PP.GAMES || [];
PP.addGame = PP.addGame || (g => PP.GAMES.push(g));

/* Paint Studio: brushes, fill bucket, shapes, stamps, mirror, undo and redo, coloring pages,
   and saved paintings that open again for more painting. Pixel work lives in paint-engine.js. */
(function () {
  'use strict';

  const E = PP.paintEngine;
  const SIDE = 800, THUMB = 480, THUMB_Q = 0.8, KEEP = 6, WHITE = '#ffffff';
  const { COLORS, SIZES, BRUSHES, SHAPES, STAMPS, TOOLS, FONT, btn: b, markup, segment: kit, step: kitStep, tail: kitTail, reach, preview, shapeIcon, hollowIcon, pourIcon } = PP.paintKit;
  const { get: kvGet, put: kvPut, del: kvDel, keys: kvKeys } = PP.paintStore;
  const { toPNG, loadImage, fromPNG, svgURL, petStampURL } = PP.paintImg;
  const srcKey = url => 'src:' + E.hash(url);
  const PAD_X = 24, PAD_Y = 42; // fallback for the clipboard around the paper (layout() reads the real padding of .p-board)
  const calm = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  function playPaint(el, ctx) {
    const st = {
      tool: 'brush', brush: 'marker', shape: 'heart', hollow: false, stamp: 'pet', size: 2,
      color: COLORS[0][1], mirror: false, editing: null, unsaved: false, hasArt: false
    };
    const alive = { on: true };
    const timersOut = [];
    const later = (fn, ms) => timersOut.push(setTimeout(() => alive.on && fn(), ms));

    el.innerHTML = markup(SIDE);

    const $ = s => PP.$(s, el);
    const canvas = $('.p-canvas'), over = $('.p-overlay'), studio = $('.p-studio'), stage = $('.p-stage'), box = $('.p-box'), board = $('.p-board'), fx = $('.p-fx');
    const g = canvas.getContext && canvas.getContext('2d', { willReadFrequently: true });
    const og = over.getContext && over.getContext('2d');
    if (!g || !og) { ctx.say('Painting does not work on this device.'); return; }
    const helper = $('.p-helper'), tray = $('.p-tray'), saveBtn = $('.p-save'), colorIn = $('.p-colorin');
    const hist = E.history(40);
    const petImg = new Image();
    petImg.src = petStampURL(ctx.pet);
    let base = null; // the committed pixels, so each step stores only its changed box

    const cheer = (mood = 'joy') => {
      helper.innerHTML = PP.petSVG(ctx.pet, mood);
      helper.classList.remove('bounce'); void helper.offsetWidth; helper.classList.add('bounce');
      later(() => { helper.innerHTML = PP.petSVG(ctx.pet, 'happy'); }, 900);
    };
    helper.innerHTML = PP.petSVG(ctx.pet, 'happy');
    // the pet sits beside the say line, which paint.css turns into its speech bubble
    const app = el.closest && el.closest('#app'), sayLine = app && PP.$('.g-hub-line', app);
    if (sayLine && sayLine.parentNode === app) app.insertBefore(helper, sayLine);

    /* ---------- animations: one at a time, and settle() finishes the running one at once ---------- */
    let pending = null;
    const settle = () => { if (pending) pending(); };
    function animate(ms, draw, done) {
      let id = 0, ended = false;
      const t0 = performance.now();
      const end = () => { if (ended) return; ended = true; cancelAnimationFrame(id); pending = null; done(); };
      const frame = () => {
        if (ended) return;
        const t = Math.min(1, (performance.now() - t0) / ms);
        draw(t);
        if (t >= 1 || !alive.on) end(); else id = requestAnimationFrame(frame);
      };
      pending = end;
      draw(0);
      id = requestAnimationFrame(frame);
    }
    /* a DOM bit (ripple, sparkle) over the paper at page point p; it removes itself */
    function bit(cls, p, vars = {}, ms = 700) {
      const n = document.createElement('i');
      n.className = cls;
      n.style.left = p[0] / SIDE * 100 + '%'; n.style.top = p[1] / SIDE * 100 + '%';
      Object.keys(vars).forEach(k => n.style.setProperty(k, vars[k]));
      fx.appendChild(n);
      later(() => n.remove(), ms);
    }
    function wobble() {
      if (calm()) return;
      board.classList.remove('p-wob'); void board.offsetWidth; board.classList.add('p-wob');
    }

    /* ---------- the page and its history ---------- */
    function snapshot() { base = g.getImageData(0, 0, SIDE, SIDE); }
    function commit(area) {
      const r = area && E.clip(area, SIDE, SIDE);
      if (!r) return;
      const after = g.getImageData(r.x, r.y, r.w, r.h);
      hist.push({ box: r, before: E.crop(base, r), after: { width: r.w, height: r.h, data: new Uint8ClampedArray(after.data) } });
      E.paste(base, after, r);
      st.unsaved = st.hasArt = true;
      buttons();
      saveDraftSoon();
    }
    const whole = { x: 0, y: 0, w: SIDE, h: SIDE };
    function apply(step, which) {
      if (!step) return;
      const part = step[which];
      g.putImageData(new ImageData(new Uint8ClampedArray(part.data), part.width, part.height), step.box.x, step.box.y);
      E.paste(base, part, step.box);
      st.unsaved = st.hasArt = true;
      buttons();
      saveDraftSoon();
      PP.sfx.pop();
      wobble();
    }
    const undo = () => { if (!drawing()) { settle(); apply(hist.undo(), 'before'); } };
    const redo = () => { if (!drawing()) { settle(); apply(hist.redo(), 'after'); } };
    function buttons() {
      $('.p-undo').disabled = !hist.canUndo();
      $('.p-redo').disabled = !hist.canRedo();
      PP.$('span', saveBtn).textContent = st.editing ? 'Save it' : 'Hang it up';
      saveBtn.classList.toggle('p-dirty', st.unsaved && st.hasArt); // the gold frame bounces once when there is something to save
    }
    /* Replace the whole page (new page, coloring page, saved painting) as one step that undo can bring back. */
    function replacePage(draw) {
      g.fillStyle = WHITE;
      g.fillRect(0, 0, SIDE, SIDE);
      if (draw) draw();
      if (base) commit(whole); else snapshot();
    }

    /* ---------- picking tools ---------- */
    function mark() {
      PP.$$('.p-tool', el).forEach(t => t.setAttribute('aria-pressed', String(t.dataset.tool === st.tool)));
      PP.$$('.p-color', el).forEach(c => c.setAttribute('aria-pressed', String(c.dataset.color === st.color && st.tool !== 'eraser')));
      $('.p-picker').setAttribute('aria-pressed', String(st.tool === 'picker'));
      $('.p-mirror').setAttribute('aria-pressed', String(st.mirror));
      PP.$$('[data-opt]', tray).forEach(o => {
        const [k, v] = o.dataset.opt.split(':');
        o.setAttribute('aria-pressed', String(k === 'hollow' ? st.hollow : String(st[k]) === v));
      });
      studio.dataset.tool = st.tool;
      tray.dataset.hollow = String(st.hollow); // the shape icons draw as outlines while outline mode is on
      studio.style.setProperty('--cur', st.color); // the supplies and drawer previews wear the picked color
    }
    const drawPreviews = () => PP.$$('canvas.p-prev', tray).forEach(c => preview(c, c.dataset.kind, st.color));
    function renderTray() {
      const opt = (k, v, label, inner, extra = '') => b('p-opt ' + extra, `data-opt="${k}:${v}"`, label, inner);
      // the dot is the real size of the mark on the paper (brush or eraser width times --k, the paper px per canvas px);
      // stamps are far bigger than a button, so they show the same ladder at a quarter of the scale
      const dot = i => { const px = st.tool === 'stamp' ? SIZES[i][2] / 4 : SIZES[i][1] * (st.tool === 'eraser' ? 1.6 : 1); return `<i style="--px:${px}"></i><b class="p-sl">${SIZES[i][0]}</b>`; };
      const sizes = SIZES.map((s, i) => opt('size', i, s[0] + ' size', dot(i), 'p-size')).join('');
      let html = '';
      if (st.tool === 'brush') html = BRUSHES.map(x => opt('brush', x[0], x[2], `<canvas class="p-prev" width="112" height="64" data-kind="${x[0]}"></canvas>`, 'p-brushopt')).join('') + '<span class="p-gap"></span>' + sizes;
      else if (st.tool === 'eraser') html = sizes;
      else if (st.tool === 'shape') html = SHAPES.map(x => opt('shape', x[0], x[2], shapeIcon(x[0]))).join('') + opt('hollow', 1, 'Outline only', hollowIcon);
      else if (st.tool === 'stamp') html = opt('stamp', 'pet', ctx.pet.name + ' stamp', PP.petSVG(ctx.pet, 'joy'), 'p-chip p-petstamp') +
        STAMPS.map(s => opt('stamp', s, s + ' stamp', s, 'p-chip')).join('') + '<span class="p-gap"></span>' + sizes;
      else if (st.tool === 'fill') html = `<span class="p-pour">${pourIcon}<span class="p-note">Tap inside a shape and the paint pours in. The lines stop it!</span></span>`;
      else html = '<span class="p-note">💧 Tap your painting to pick its color</span>';
      tray.innerHTML = html;
      tray.classList.remove('p-open'); void tray.offsetWidth; tray.classList.add('p-open'); // the drawer slides in
      drawPreviews();
      PP.$$('[data-opt]', tray).forEach(o => o.onclick = () => {
        const [k, v] = o.dataset.opt.split(':');
        if (k === 'hollow') st.hollow = !st.hollow;
        else st[k] = k === 'size' ? Number(v) : v;
        if (k === 'brush') PP.speak(o.getAttribute('aria-label'));
        if (k === 'brush' && v === 'crayon') PP.sfx.scratch(); else PP.sfx.pop();
        mark();
      });
      mark();
    }
    let lastDrawTool = 'brush';
    function pickTool(tool, quiet) {
      st.tool = tool;
      if (tool !== 'picker') lastDrawTool = tool;
      renderTray();
      if (tool === 'eraser') PP.sfx.squeak(); else PP.sfx.pop();
      const t = TOOLS.find(x => x[0] === tool);
      if (t && !quiet) ctx.say(t[3]);
    }
    PP.$$('.p-tool', el).forEach(t => t.onclick = () => pickTool(t.dataset.tool));
    PP.$$('.p-color', el).forEach(c => c.onclick = () => {
      if (c.dataset.custom) { colorIn.click(); return; }
      setColor(c.dataset.color, c.getAttribute('aria-label'));
    });
    function setColor(color, name) {
      st.color = color;
      if (st.tool === 'eraser' || st.tool === 'picker') pickTool(lastDrawTool === 'eraser' ? 'brush' : lastDrawTool, true);
      if (name) PP.speak(name);
      PP.sfx.pop(); mark(); drawPreviews();
    }
    colorIn.oninput = colorIn.onchange = () => {
      const custom = $('.p-custom');
      custom.dataset.color = colorIn.value;
      custom.style.setProperty('--c', colorIn.value);
      setColor(colorIn.value);
    };
    $('.p-picker').onclick = () => { pickTool('picker', true); ctx.say('Tap your painting to pick a color from it.'); };
    $('.p-mirror').onclick = () => {
      st.mirror = !st.mirror; mark(); PP.sfx.sparkle();
      ctx.say(st.mirror ? 'Mirror magic! Both sides paint the same.' : 'Mirror is off.');
    };
    $('.p-undo').onclick = undo;
    $('.p-redo').onclick = redo;

    /* ---------- painting ---------- */
    const strokes = new Map(); // pointerId -> stroke
    let action = null; // the box changed since the fingers went down
    const drawing = () => strokes.size > 0;
    const grow = (p, r) => { action = E.union(action, { x: p[0] - r, y: p[1] - r, w: r * 2, h: r * 2 }); };
    const twin = p => [SIDE - p[0], p[1]];
    const each = (p, fn) => { fn(p); if (st.mirror) fn(twin(p)); };

    // pointer events report CSS pixels on mouse, pen and touch at any devicePixelRatio; the canvas rect gives the scale
    function point(e) { return E.toCanvas(e.clientX, e.clientY, canvas.getBoundingClientRect(), SIDE) || [0, 0]; }

    /* One piece of a stroke (from, to and an optional curve control point), mirrored when mirror is on. */
    function segment(s, [from, to, ctrl]) {
      const w = SIZES[st.size][1] * (s.kind === 'eraser' ? 1.6 : 1) * s.pf, r = w * reach(s.kind) + 12;
      const draw = (a, b2, c, side) => { kit(g, s, w, a, b2, c, side); grow(a, r); grow(b2, r); if (c) grow(c, r); };
      draw(from, to, ctrl);
      if (st.mirror) draw(twin(from), twin(to), ctrl && twin(ctrl), 1);
    }
    function strokeTo(s, p, pf) {
      if (pf) s.pf = s.pf * 0.6 + pf * 0.4; // pen pressure eases in, so the line width does not jump
      segment(s, kitStep(s, p));
    }
    /* Apple Pencil pressure scales the width from half to a bit more than normal; fingers and mice draw at normal width. */
    const pressure = e => e.pointerType === 'pen' ? 0.5 + 0.8 * Math.min(1, Math.max(0, e.pressure || 0)) : 1;

    /* The fill bucket pours: the new color grows from the tap as a circle, then lands exactly as one step. */
    function fillAt(p) {
      const work = new ImageData(new Uint8ClampedArray(base.data), SIDE, SIDE); // base equals the canvas between strokes
      let area = null;
      const seeds = st.mirror ? [p, twin(p)] : [p];
      // lines with holes up to about 2 CSS px wide still hold the paint back (the paper may be fewer CSS px than canvas px)
      const gap = Math.min(6, Math.max(2, Math.ceil(2 * SIDE / (canvas.getBoundingClientRect().width || SIDE))));
      seeds.forEach(q => { area = E.union(area, E.fill(work, q[0], q[1], E.rgba(st.color), undefined, gap)); });
      if (!area) { PP.sfx.oops(); ctx.say('That spot is already that color! Pick another color to pour.'); return; }
      const land = () => {
        og.clearRect(0, 0, SIDE, SIDE);
        g.putImageData(work, 0, 0, area.x, area.y, area.w, area.h);
        action = E.union(action, area);
        finish();
      };
      PP.sfx.glug(); cheer();
      if (calm()) { land(); return; }
      const paint = document.createElement('canvas');
      paint.width = area.w; paint.height = area.h;
      paint.getContext('2d').putImageData(work, -area.x, -area.y, area.x, area.y, area.w, area.h);
      const far = Math.max.apply(null, seeds.map(q => Math.hypot(Math.max(q[0] - area.x, area.x + area.w - q[0]), Math.max(q[1] - area.y, area.y + area.h - q[1]))));
      animate(300, t => {
        og.clearRect(0, 0, SIDE, SIDE);
        og.save();
        og.beginPath();
        seeds.forEach(q => { const r = far * (1 - (1 - t) * (1 - t)) + 0.5; og.moveTo(q[0] + r, q[1]); og.arc(q[0], q[1], r, 0, Math.PI * 2); });
        og.clip();
        og.drawImage(paint, area.x, area.y);
        og.restore();
      }, land);
    }
    function shapeOn(c, s, to) {
      let x1 = to[0], y1 = to[1];
      if (Math.hypot(x1 - s.start[0], y1 - s.start[1]) < 14) { // a tap makes a ready-sized shape
        const half = SIZES[st.size][2] * 0.6;
        s.start = [to[0] - half, to[1] - half]; x1 = to[0] + half; y1 = to[1] + half;
      }
      const draw = (a, b2) => {
        const pts = E.shapePath(st.shape, a[0], a[1], b2[0], b2[1]);
        c.beginPath(); pts.forEach((q, i) => i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])); c.closePath();
        c.lineJoin = 'round';
        if (st.hollow) { c.strokeStyle = st.color; c.lineWidth = Math.max(8, SIZES[st.size][1] * 0.6); c.stroke(); }
        else { c.fillStyle = st.color; c.fill(); }
        return { x: Math.min(a[0], b2[0]) - 30, y: Math.min(a[1], b2[1]) - 30, w: Math.abs(b2[0] - a[0]) + 60, h: Math.abs(b2[1] - a[1]) + 60 };
      };
      let area = draw(s.start, [x1, y1]);
      if (st.mirror) area = E.union(area, draw(twin(s.start), twin([x1, y1])));
      return area;
    }
    /* Stamps pop in (small, a bit too big, then right), with a burst of sparkles, then land as one step. */
    function stampAt(p) {
      const size = SIZES[st.size][2];
      const centers = st.mirror ? [p, twin(p)] : [p];
      const ready = st.stamp !== 'pet' || (petImg.complete && petImg.naturalWidth);
      const put = (c, q, k) => { // the stamp drawn around q, scaled by k
        if (st.stamp === 'pet') c.drawImage(petImg, q[0] - size * 0.4375 * k, q[1] - size / 2 * k, size * 0.875 * k, size * k);
        else {
          c.font = size * 0.8 * k + 'px ' + FONT;
          c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#000';
          c.fillText(st.stamp, q[0], q[1]);
        }
      };
      const land = () => {
        og.clearRect(0, 0, SIDE, SIDE);
        centers.forEach(q => { put(g, q, 1); grow(q, size * 0.6); });
        finish();
      };
      PP.sfx.boing(); later(PP.sfx.sparkle, 120); cheer();
      if (!ready) return; // the pet picture is still loading: nothing to stamp yet
      if (calm()) { land(); return; }
      centers.forEach(q => {
        const n = 6 + Math.floor(Math.random() * 5);
        for (let i = 0; i < n; i++) {
          const a = Math.random() * Math.PI * 2, d = 36 + Math.random() * 30; // distance in px
          bit('p-spark', q, { '--dx': Math.round(Math.cos(a) * d) + 'px', '--dy': Math.round(Math.sin(a) * d) + 'px', '--hue': Math.round(Math.random() * 360) }, 800);
        }
      });
      animate(220, t => {
        const k = t < 0.6 ? 0.3 + 0.8 * (t / 0.6) : 1.1 - 0.1 * ((t - 0.6) / 0.4);
        og.clearRect(0, 0, SIDE, SIDE);
        centers.forEach(q => put(og, q, k));
      }, land);
    }
    function pickAt(p) {
      const c = E.colorAt(base, p[0], p[1]);
      if (!c) return;
      const hex = E.hex(c[0], c[1], c[2]), custom = $('.p-custom');
      custom.dataset.color = hex;
      custom.style.setProperty('--c', hex);
      colorIn.value = hex;
      setColor(hex);
      ctx.say('Got that color! Keep painting.');
    }

    function finish() {
      if (strokes.size) return;
      og.clearRect(0, 0, SIDE, SIDE);
      if (action) { commit(action); action = null; }
    }
    canvas.addEventListener('pointerdown', e => {
      e.preventDefault();
      settle(); // a pour or pop still running lands first
      const p = point(e);
      if (!calm()) bit('p-ripple', p); // a soft ring where the finger touched
      if (st.tool === 'picker') { pickAt(p); return; }
      if (st.tool === 'fill') { if (!drawing()) fillAt(p); return; }
      if (st.tool === 'stamp') { if (!drawing()) stampAt(p); return; }
      if (canvas.setPointerCapture) { try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* already gone */ } }
      const s = { kind: st.tool === 'eraser' ? 'eraser' : st.tool === 'shape' ? 'shape' : st.brush, color: st.color, hue: Math.random() * 360, last: p, start: p, pf: pressure(e) };
      strokes.set(e.pointerId, s);
      if (s.kind === 'shape') { og.clearRect(0, 0, SIDE, SIDE); shapeOn(og, Object.assign({}, s), p); return; }
      strokeTo(s, p);
    });
    canvas.addEventListener('pointermove', e => {
      const s = strokes.get(e.pointerId);
      if (!s) return;
      e.preventDefault();
      if (s.kind === 'shape') { og.clearRect(0, 0, SIDE, SIDE); shapeOn(og, Object.assign({}, s), point(e)); s.end = point(e); return; }
      // coalesced events keep fast strokes smooth on iPad
      const list = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
      (list.length ? list : [e]).forEach(ev => strokeTo(s, point(ev), pressure(ev)));
    });
    const lift = e => {
      const s = strokes.get(e.pointerId);
      if (!s) return;
      strokes.delete(e.pointerId);
      if (s.kind === 'shape') {
        action = E.union(action, shapeOn(g, s, e.type === 'pointercancel' && s.end ? s.end : point(e)));
        PP.sfx.sparkle(); cheer();
      } else {
        const rest = kitTail(s); // a curved stroke still owes its last stretch up to the lifting point
        if (rest) segment(s, rest);
      }
      finish();
    };
    canvas.addEventListener('pointerup', lift);
    canvas.addEventListener('pointercancel', lift);
    canvas.addEventListener('contextmenu', e => e.preventDefault());

    /* ---------- the unfinished painting survives leaving the game ---------- */
    let draftTimer = 0;
    function saveDraftNow() {
      clearTimeout(draftTimer);
      if (!st.unsaved || !st.hasArt) return Promise.resolve();
      const editing = st.editing && st.editing.url;
      return toPNG(canvas).then(png => png && kvPut('draft', { png, editing: editing ? E.hash(editing) : null, t: Date.now() }));
    }
    function saveDraftSoon() { clearTimeout(draftTimer); draftTimer = setTimeout(() => alive.on && saveDraftNow(), 1200); }
    const clearDraft = () => { clearTimeout(draftTimer); return kvDel('draft'); };

    /* ---------- open, new page, coloring pages ---------- */
    function openSaved(url) {
      settle();
      return kvGet(srcKey(url)).then(rec => rec && rec.png ? fromPNG(rec.png) : null)
        .then(img => img || loadImage(url))
        .then(img => {
          if (!img || !alive.on) { ctx.say('Oh, that painting would not open.'); return false; }
          replacePage(() => g.drawImage(img, 0, 0, SIDE, SIDE));
          st.editing = { url };
          st.unsaved = false;
          buttons();
          return true;
        });
    }
    function newPage() {
      if (drawing()) return;
      settle();
      replacePage();
      st.editing = null; st.unsaved = false; st.hasArt = false;
      buttons(); clearDraft(); PP.sfx.splash();
      ctx.say(hist.canUndo() ? 'A clean new page! Oops? Tap undo to bring it back.' : 'A clean new page!');
    }
    function openPage(page) {
      const svg = page.id === 'pet' ? PP.petPage(ctx.pet, E.lineArt) : page.svg();
      return loadImage(svgURL(svg)).then(img => {
        if (!img || !alive.on) return;
        settle();
        replacePage(() => g.drawImage(img, 0, 0, SIDE, SIDE));
        st.editing = null; st.unsaved = true;
        buttons();
        if (st.tool !== 'fill') pickTool('fill', true);
        ctx.say('Color it in! The fill bucket fills a space with one tap.');
      });
    }
    $('.p-new').onclick = newPage;
    /* The gallery wall: a full-screen overlay inside the studio. items is the HTML of the frames on the wall. */
    let wallEl = null;
    function closeWall() { if (wallEl) { wallEl.remove(); wallEl = null; } }
    function openWall(kind, title, items) {
      closeWall(); settle();
      wallEl = document.createElement('div');
      wallEl.className = 'p-wall p-wall-' + kind;
      wallEl.setAttribute('role', 'dialog');
      wallEl.setAttribute('aria-label', title);
      wallEl.innerHTML = `<div class="p-wallbar"><h2>${title}</h2>` +
        `<button type="button" class="p-wallclose" aria-label="Close"><svg viewBox="0 0 32 32" aria-hidden="true"><path d="M7 7l18 18M25 7L7 25" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"/></svg></button></div>` +
        `<div class="p-wallgrid" data-scroll-ok>${items}</div>`;
      studio.appendChild(wallEl);
      PP.$('.p-wallclose', wallEl).onclick = () => { PP.sfx.pop(); closeWall(); };
      PP.sfx.swoosh();
      return wallEl;
    }
    const TILT = [-1.8, 1.2, -0.8, 1.9, -1.3, 0.9, 1.6];
    $('.p-pages').onclick = () => {
      const pages = [{ id: 'pet', name: ctx.pet.name, emoji: '🐾' }].concat(PP.PAINT_PAGES);
      const wall = openWall('pages', '📖 Pick a page to color', pages.map((pg, i) =>
        `<button type="button" class="p-sheet" data-page="${i}" style="--tilt:${TILT[i % TILT.length]}deg"><img alt="" src="${PP.esc(svgURL(pg.id === 'pet' ? PP.petPage(ctx.pet, E.lineArt) : pg.svg()))}"><span>${pg.emoji} ${PP.esc(pg.name)}</span></button>`).join(''));
      PP.$$('[data-page]', wall).forEach(x => x.onclick = () => { closeWall(); PP.sfx.pop(); openPage(pages[x.dataset.page]); });
      PP.speak('Pick a page to color.');
    };
    $('.p-gallery').onclick = () => {
      const art = (PP.S.art || []).filter(u => /^data:image\//.test(u));
      const none = art.length ? '' : '<p class="p-wallnone">No paintings yet. Paint one and hang it up!</p>';
      const wall = openWall('art', '🖼️ My paintings', `<button type="button" class="p-pic p-pic-new p-pf0" data-new="1" aria-label="New painting" style="--tilt:${TILT[0]}deg"><span><b>+</b>New painting</span></button>` + none +
        art.map((u, i) => `<button type="button" class="p-pic p-pf${(i + 1) % 3}" data-art="${i}" aria-label="Painting ${i + 1}" style="--tilt:${TILT[(i + 1) % TILT.length]}deg"><img alt="" src="${PP.esc(u)}"></button>`).join(''));
      PP.$('[data-new]', wall).onclick = () => { closeWall(); newPage(); };
      PP.$$('[data-art]', wall).forEach(x => x.onclick = () => {
        closeWall(); PP.sfx.pop();
        openSaved(art[x.dataset.art]).then(ok => ok && ctx.say('Here it is! Paint more on it, then tap Save it.'));
      });
      if (art.length) PP.speak('Tap a painting to paint more on it.'); else PP.speak('No paintings yet. Paint one and hang it up!');
    };

    /* ---------- saving to the fridge ---------- */
    function thumb() {
      const small = document.createElement('canvas');
      small.width = small.height = THUMB;
      const s = small.getContext('2d');
      s.imageSmoothingQuality = 'high';
      s.drawImage(canvas, 0, 0, THUMB, THUMB);
      return small.toDataURL('image/jpeg', THUMB_Q);
    }
    /* The snapshot flies up and shrinks into a gold frame; then show() runs (at once when motion is turned down). */
    let flying = null, hang = null;
    function fly(url, show) {
      if (calm() || !canvas.animate) { show(); return; }
      const r = canvas.getBoundingClientRect();
      const node = document.createElement('div');
      node.className = 'p-fly';
      node.innerHTML = `<img alt="" src="${PP.esc(url)}">`;
      Object.assign(node.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' });
      document.body.appendChild(node);
      const k = Math.min(1, Math.max(120, Math.min(window.innerWidth, window.innerHeight) * 0.34) / r.width);
      const dx = window.innerWidth / 2 - (r.left + r.width / 2), dy = window.innerHeight * 0.34 - (r.top + r.height / 2);
      const gone = () => { if (node.parentNode) node.remove(); if (flying === node) flying = null; if (hang) { hang.remove(); hang = null; } };
      flying = node;
      /* the gold frame the snapshot settles into; it fades out once the modal opens */
      hang = document.createElement('div');
      hang.className = 'p-hang';
      const hs = Math.round(r.width * k) + 36;
      hang.innerHTML = '<div class="p-hangframe"></div>';
      Object.assign(hang.firstChild.style, { width: hs + 'px', height: hs + 'px', left: window.innerWidth / 2 - hs / 2 + 'px', top: window.innerHeight * 0.34 - hs / 2 + 'px' });
      document.body.appendChild(hang);
      PP.sfx.swoosh();
      let shown = false;
      const land = () => {
        if (shown) return;
        shown = true;
        if (alive.on) show();
        if (hang) hang.classList.add('p-hangout');
        setTimeout(gone, 450);
      };
      const a = node.animate([
        { transform: 'translate(0,0) scale(1) rotate(0deg)' },
        { transform: `translate(${dx}px,${dy - 16}px) scale(${k * 1.12}) rotate(-5deg)`, offset: 0.7 },
        { transform: `translate(${dx}px,${dy}px) scale(${k}) rotate(2deg)` }
      ], { duration: 850, easing: 'cubic-bezier(.3,.8,.35,1)', fill: 'forwards' });
      a.onfinish = land;
      setTimeout(land, 1100); // a safety net if the browser never reports the finish
    }
    function saved(url, old) {
      settle();
      st.editing = { url }; st.unsaved = false;
      buttons();
      clearDraft();
      toPNG(canvas).then(png => png && kvPut(srcKey(url), { png })).then(() => old && old !== url && kvDel(srcKey(old)));
      PP.track('paint');
      cheer();
      ctx.say(old ? 'Saved! What a beautiful painting!' : 'It is on the fridge! What a beautiful painting!');
      fly(url, () => {
        PP.confetti(); PP.sfx.yay();
        PP.modal({
          html: `<div class="p-done">${PP.petSVG(ctx.pet, 'joy')}</div><h2>${old ? 'Saved!' : 'It is on the fridge!'}</h2>`,
          dismissable: false,
          buttons: [{ label: '🎨 Keep painting' }, { label: '🏁 All done', cls: 'opt', onClick: () => { later(() => ctx.end(), 50); } }]
        });
      });
    }
    saveBtn.onclick = () => {
      if (drawing() || flying) return;
      settle();
      if (!st.hasArt) { ctx.say('Paint something first, then hang it up!'); cheer('happy'); return; }
      let url = '';
      try { url = thumb(); } catch (err) { ctx.say('Oh, this picture could not be saved. You can keep painting.'); return; }
      const before = (PP.S.art || []).slice();
      const old = st.editing && st.editing.url, at = old ? before.indexOf(old) : -1;
      const fits = () => {
        if (PP.save() !== false) return true;
        PP.S.art = before; PP.save();
        ctx.say('The fridge is too full to save this one. Take a picture down and try again.');
        return false;
      };
      if (at >= 0) { // a saved painting keeps its spot on the fridge
        PP.S.art = before.map((u, i) => i === at ? url : u);
        if (fits()) saved(url, old);
        return;
      }
      if (PP.hangArt) { PP.hangArt(url, ok => { if (ok && fits()) saved(url, null); }); return; }
      PP.S.art = before.concat(url).slice(-KEEP);
      if (fits()) saved(url, null);
    };

    /* ---------- layout: the canvas takes the biggest square that fits, nothing scrolls ---------- */
    function layout() {
      if (!alive.on) return;
      const top = studio.getBoundingClientRect().top;
      studio.style.height = Math.max(320, window.innerHeight - top - 8) + 'px';
      const cs = getComputedStyle(board), num = (v, d) => Number.isFinite(v) ? v : d;
      const padX = num(parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight), PAD_X);
      const padY = num(parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom), PAD_Y);
      const side = Math.max(160, Math.floor(Math.min(stage.clientWidth - padX, stage.clientHeight - padY)));
      box.style.width = box.style.height = side + 'px';
      studio.style.setProperty('--k', String(side / SIDE)); // paper px per canvas px: the size picker draws true-scale dots
    }
    const onKey = e => {
      if (e.key === 'Escape' && wallEl) { closeWall(); return; }
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
      const k = e.key.toLowerCase();
      if (k === 'z' && !e.shiftKey) { e.preventDefault(); undo(); }
      else if ((k === 'z' && e.shiftKey) || k === 'y') { e.preventDefault(); redo(); }
    };
    const noZoom = e => e.preventDefault();
    document.body.classList.add('p-on');
    window.addEventListener('resize', layout);
    window.addEventListener('keydown', onKey);
    document.addEventListener('gesturestart', noZoom); // iPad Safari pinch zoom
    PP.onLeave(() => {
      settle();
      saveDraftNow();
      alive.on = false;
      timersOut.forEach(clearTimeout);
      document.body.classList.remove('p-on');
      closeWall();
      if (flying) flying.remove();
      if (hang) { hang.remove(); hang = null; }
      window.removeEventListener('resize', layout);
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('gesturestart', noZoom);
    });

    /* ---------- start: a painting to edit, the unfinished one, or a clean page ---------- */
    replacePage();
    renderTray();
    buttons();
    layout();
    requestAnimationFrame(layout);
    const asked = PP.paintEdit;
    PP.paintEdit = null;
    const art = (PP.S.art || []).filter(u => /^data:image\//.test(u));
    // forget full-size copies of paintings that are no longer on the fridge
    kvKeys().then(keys => {
      const live = new Set(art.map(srcKey));
      keys.filter(k => String(k).startsWith('src:') && !live.has(k)).forEach(kvDel);
    });
    if (asked && art.indexOf(asked) >= 0) {
      openSaved(asked).then(ok => ok && ctx.say('Here is your painting! Paint more on it, then tap Save it.'));
      return;
    }
    kvGet('draft').then(d => d && d.png ? fromPNG(d.png).then(img => ({ d, img })) : null).then(r => {
      if (!alive.on) return;
      if (!r || !r.img) { ctx.say('Pick a color and paint with your finger. Try the fill bucket and the stamps!'); return; }
      replacePage(() => g.drawImage(r.img, 0, 0, SIDE, SIDE));
      hist.clear(); buttons();
      const was = r.d.editing && art.find(u => E.hash(u) === r.d.editing);
      st.editing = was ? { url: was } : null;
      st.unsaved = st.hasArt = true;
      buttons();
      ctx.say('Here is the painting you were making!');
    });
  }

  /* The fridge opens a painting straight into Paint Studio. */
  PP.paintOpen = url => { PP.paintEdit = url; PP.go('game', 'paint'); };

  PP.addGame({ id: 'paint', name: 'Paint Studio', emoji: '\u{1F3A8}', color: '#8fd8ff', skill: null, learn: 'Colors and creativity', play: playPaint });
})();

// END paint.js
