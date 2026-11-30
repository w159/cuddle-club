window.PP = window.PP || {};
PP.GAMES = PP.GAMES || [];
PP.addGame = PP.addGame || (g => PP.GAMES.push(g));

/* Paint Studio: brushes, fill bucket, shapes, stamps, mirror, undo and redo, coloring pages,
   and saved paintings that open again for more painting. Pixel work lives in paint-engine.js. */
(function () {
  'use strict';

  const E = PP.paintEngine;
  const SIDE = 800, THUMB = 480, THUMB_Q = 0.8, KEEP = 6, WHITE = '#ffffff';
  const COLORS = [
    ['Red', '#f0445a'], ['Orange', '#ff8c2e'], ['Yellow', '#ffd62e'], ['Lime', '#9bd93a'], ['Green', '#35b86b'],
    ['Sky blue', '#5cc8f5'], ['Blue', '#3b6cf0'], ['Purple', '#9b5de5'], ['Pink', '#ff7eb6'], ['Light pink', '#ffc4de'],
    ['Peach', '#ffd2b0'], ['Tan', '#d9a06b'], ['Brown', '#8d5a3b'], ['Gray', '#9a94a6'], ['Black', '#2d2636'], ['White', '#ffffff']
  ];
  const SIZES = [['Tiny', 6, 60], ['Small', 14, 100], ['Medium', 28, 150], ['Big', 54, 230]]; // name, brush px, stamp px
  const BRUSHES = [['marker', '🖊️', 'Marker'], ['crayon', '🖍️', 'Crayon'], ['rainbow', '🌈', 'Rainbow'], ['glitter', '✨', 'Glitter'], ['spray', '💨', 'Spray paint']];
  const SHAPES = [['circle', '⚫', 'Circle'], ['square', '⬛', 'Square'], ['heart', '❤️', 'Heart'], ['star', '⭐', 'Star'], ['triangle', '🔺', 'Triangle']];
  const STAMPS = ['⭐', '💖', '🌸', '🌈', '🦋', '☀️', '🎈', '🍓', '🦄', '🐶', '🐱', '🌙', '🍦', '👑', '🎀', '🌻', '🐞', '☁️'];
  const TOOLS = [
    ['brush', '🖌️', 'Paint brush', 'Paint with your finger. Try the crayon, rainbow and glitter brushes!'],
    ['fill', '🪣', 'Fill bucket', 'Fill bucket! Tap a space to fill it with color.'],
    ['shape', '🔷', 'Shapes', 'Shapes! Slide your finger to make a shape. Tap for a quick one.'],
    ['stamp', '⭐', 'Stamps', 'Stamps! Pick a stamp, then tap to stamp it.'],
    ['eraser', '🧽', 'Eraser', 'Eraser! Rub out what you do not want.']
  ];
  const FONT = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';

  /* ---------- device storage: full-size paintings and the unfinished one (IndexedDB, fails soft) ---------- */
  let dbOpen = null;
  function database() {
    if (dbOpen) return dbOpen;
    dbOpen = new Promise(resolve => {
      if (!window.indexedDB) return resolve(null);
      const timer = setTimeout(() => resolve(null), 4000); // iPad Safari can hang on open
      try {
        const req = window.indexedDB.open('cuddle-club-paint', 1);
        req.onupgradeneeded = () => req.result.createObjectStore('kv');
        req.onsuccess = () => { clearTimeout(timer); req.result.onclose = () => { dbOpen = null; }; resolve(req.result); };
        req.onerror = () => { clearTimeout(timer); resolve(null); };
      } catch (e) { clearTimeout(timer); resolve(null); }
    }).then(db => { if (!db) dbOpen = null; return db; });
    return dbOpen;
  }
  const kv = (mode, op) => database().then(db => !db ? null : new Promise(resolve => {
    try {
      const tx = db.transaction('kv', mode), req = op(tx.objectStore('kv'));
      tx.oncomplete = () => resolve(req.result === undefined ? null : req.result);
      tx.onerror = tx.onabort = () => resolve(null);
    } catch (e) { dbOpen = null; resolve(null); }
  }));
  const kvGet = key => kv('readonly', s => s.get(key));
  const kvPut = (key, val) => kv('readwrite', s => s.put(val, key));
  const kvDel = key => kv('readwrite', s => s.delete(key));
  const kvKeys = () => kv('readonly', s => s.getAllKeys()).then(k => k || []);
  PP.paintStore = { get: kvGet, put: kvPut, del: kvDel, keys: kvKeys }; // for tests and the parent corner

  const srcKey = url => 'src:' + E.hash(url);
  const toPNG = canvas => new Promise(resolve => {
    try { canvas.toBlob(b => b ? b.arrayBuffer().then(resolve, () => resolve(null)) : resolve(null), 'image/png'); }
    catch (e) { resolve(null); }
  });
  const loadImage = src => new Promise(resolve => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
  const fromPNG = buf => {
    const url = URL.createObjectURL(new Blob([buf], { type: 'image/png' }));
    return loadImage(url).then(img => { URL.revokeObjectURL(url); return img; });
  };
  const svgURL = svg => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);

  /* Standalone SVG image of the pet for the pet stamp. */
  const petStampURL = pet => svgURL(PP.petSVG(Object.assign({}, pet, { name: 'pet' }), 'joy')
    .replace(/<svg\b[^>]*>/, '<svg xmlns="http://www.w3.org/2000/svg" width="420" height="480" viewBox="0 -30 210 240">'));

  /* Crayon texture: the color with grainy holes, tiled across the page so strokes keep the same grain. */
  const crayons = {};
  function crayonPattern(g, color) {
    if (crayons[color]) return crayons[color];
    const t = document.createElement('canvas');
    t.width = t.height = 64;
    const c = t.getContext('2d');
    c.fillStyle = color;
    c.fillRect(0, 0, 64, 64);
    const px = c.getImageData(0, 0, 64, 64);
    for (let i = 3; i < px.data.length; i += 4) px.data[i] = Math.random() < 0.28 ? 0 : 150 + Math.random() * 105;
    c.putImageData(px, 0, 0);
    crayons[color] = g.createPattern(t, 'repeat');
    return crayons[color];
  }

  function playPaint(el, ctx) {
    const st = {
      tool: 'brush', brush: 'marker', shape: 'heart', hollow: false, stamp: 'pet', size: 2,
      color: COLORS[0][1], mirror: false, editing: null, unsaved: false, hasArt: false
    };
    const alive = { on: true };
    const timersOut = [];
    const later = (fn, ms) => timersOut.push(setTimeout(() => alive.on && fn(), ms));
    const b = (cls, attrs, label, inner) =>
      `<button type="button" class="p-btn ${cls}" ${attrs} aria-label="${label}" title="${label}">${inner}</button>`;

    el.innerHTML = `<div class="p-studio">
      <div class="p-top">
        ${b('p-undo', 'disabled', 'Undo', '↩️')}${b('p-redo', 'disabled', 'Redo', '↪️')}
        ${b('p-gallery', '', 'My paintings', '🖼️')}${b('p-pages', '', 'Coloring pages', '📖')}${b('p-new', '', 'New page', '📄')}
        <span class="p-helper" aria-hidden="true"></span>
        <button type="button" class="p-save">🧲 <span>Hang it up</span></button>
      </div>
      <div class="p-tools" role="toolbar" aria-label="Tools">${TOOLS.map(t => b('p-tool', `data-tool="${t[0]}"`, t[2], t[1])).join('')}
        ${b('p-mirror', 'aria-pressed="false"', 'Mirror painting', '🪞')}</div>
      <div class="p-stage"><div class="p-box">
        <canvas class="p-canvas" width="${SIDE}" height="${SIDE}" aria-label="Your painting"></canvas>
        <canvas class="p-overlay" width="${SIDE}" height="${SIDE}" aria-hidden="true"></canvas>
      </div></div>
      <div class="p-tray" role="toolbar" aria-label="Tool choices"></div>
      <div class="p-colors" role="toolbar" aria-label="Colors">${COLORS.map(c => b('p-color', `data-color="${c[1]}" style="--c:${c[1]}"`, c[0], '')).join('')}
        ${b('p-color p-custom', 'data-custom="1" style="--c:#ffffff"', 'Make my own color', '➕')}
        ${b('p-picker', '', 'Pick a color from the painting', '💧')}
        <input type="color" class="p-colorin" value="#ff7eb6" tabindex="-1" aria-hidden="true"></div>
    </div>`;

    const $ = s => PP.$(s, el);
    const canvas = $('.p-canvas'), over = $('.p-overlay'), studio = $('.p-studio'), stage = $('.p-stage'), box = $('.p-box');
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
    }
    const undo = () => { if (!drawing()) apply(hist.undo(), 'before'); };
    const redo = () => { if (!drawing()) apply(hist.redo(), 'after'); };
    function buttons() {
      $('.p-undo').disabled = !hist.canUndo();
      $('.p-redo').disabled = !hist.canRedo();
      PP.$('span', saveBtn).textContent = st.editing ? 'Save it' : 'Hang it up';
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
    }
    function renderTray() {
      const opt = (k, v, label, inner, extra = '') => b('p-opt ' + extra, `data-opt="${k}:${v}"`, label, inner);
      const sizes = SIZES.map((s, i) => opt('size', i, s[0] + ' size', `<i style="width:${8 + i * 9}px;height:${8 + i * 9}px"></i>`, 'p-size')).join('');
      let html = '';
      if (st.tool === 'brush') html = BRUSHES.map(x => opt('brush', x[0], x[2], x[1])).join('') + '<span class="p-gap"></span>' + sizes;
      else if (st.tool === 'eraser') html = sizes;
      else if (st.tool === 'shape') html = SHAPES.map(x => opt('shape', x[0], x[2], x[1])).join('') + opt('hollow', 1, 'Outline only', '⭕');
      else if (st.tool === 'stamp') html = opt('stamp', 'pet', ctx.pet.name + ' stamp', PP.petSVG(ctx.pet, 'joy'), 'p-petstamp') +
        STAMPS.map(s => opt('stamp', s, s + ' stamp', s)).join('') + '<span class="p-gap"></span>' + sizes;
      else if (st.tool === 'fill') html = '<span class="p-note">🪣 Tap inside a shape to fill it</span>';
      else html = '<span class="p-note">💧 Tap your painting to pick its color</span>';
      tray.innerHTML = html;
      PP.$$('[data-opt]', tray).forEach(o => o.onclick = () => {
        const [k, v] = o.dataset.opt.split(':');
        if (k === 'hollow') st.hollow = !st.hollow;
        else st[k] = k === 'size' ? Number(v) : v;
        if (k === 'brush') PP.speak(o.getAttribute('aria-label'));
        PP.sfx.pop(); mark();
      });
      mark();
    }
    let lastDrawTool = 'brush';
    function pickTool(tool, quiet) {
      st.tool = tool;
      if (tool !== 'picker') lastDrawTool = tool;
      renderTray();
      PP.sfx.pop();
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
      PP.sfx.pop(); mark();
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

    function point(e) {
      const r = canvas.getBoundingClientRect();
      return [(e.clientX - r.left) * SIDE / r.width, (e.clientY - r.top) * SIDE / r.height];
    }

    function segment(s, from, to) {
      const w = SIZES[st.size][1] * (s.kind === 'eraser' ? 1.6 : 1);
      g.save();
      g.lineCap = g.lineJoin = 'round';
      g.lineWidth = w;
      if (s.kind === 'eraser') g.strokeStyle = WHITE;
      else if (s.kind === 'crayon') g.strokeStyle = crayonPattern(g, s.color);
      else if (s.kind === 'rainbow') { s.hue = (s.hue + Math.hypot(to[0] - from[0], to[1] - from[1]) * 0.6) % 360; g.strokeStyle = `hsl(${s.hue},90%,58%)`; }
      else g.strokeStyle = s.color;
      if (s.kind === 'spray') {
        g.fillStyle = s.color;
        const n = Math.ceil(w * 0.9);
        for (let i = 0; i < n; i++) {
          const a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()) * w;
          g.fillRect(to[0] + Math.cos(a) * d, to[1] + Math.sin(a) * d, 2, 2);
        }
      } else {
        g.beginPath();
        g.moveTo(from[0], from[1]);
        g.lineTo(to[0] + 0.01, to[1]); // the nudge makes a single tap leave a dot
        g.stroke();
      }
      if (s.kind === 'glitter' && Math.random() < 0.7) {
        const a = Math.random() * Math.PI * 2, d = w * (0.3 + Math.random() * 0.6), k = 3 + Math.random() * 5;
        const x = to[0] + Math.cos(a) * d, y = to[1] + Math.sin(a) * d;
        g.fillStyle = PP.pick(['#ffffff', '#fff4a8', '#ffd1f0']);
        g.beginPath();
        g.moveTo(x, y - k); g.lineTo(x + k / 3, y - k / 3); g.lineTo(x + k, y); g.lineTo(x + k / 3, y + k / 3);
        g.lineTo(x, y + k); g.lineTo(x - k / 3, y + k / 3); g.lineTo(x - k, y); g.lineTo(x - k / 3, y - k / 3);
        g.fill();
      }
      g.restore();
      grow(from, w + 12); grow(to, w + 12);
    }
    function strokeTo(s, p) {
      segment(s, s.last, p);
      if (st.mirror) segment(s, twin(s.last), twin(p));
      s.last = p;
    }

    function fillAt(p) {
      const work = g.getImageData(0, 0, SIDE, SIDE);
      let area = null;
      each(p, q => { area = E.union(area, E.fill(work, q[0], q[1], E.rgba(st.color))); });
      if (!area) { PP.sfx.oops(); return; }
      g.putImageData(work, 0, 0, area.x, area.y, area.w, area.h);
      action = E.union(action, area);
      PP.sfx.splash(); cheer();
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
    function stampAt(p) {
      const size = SIZES[st.size][2];
      each(p, q => {
        if (st.stamp === 'pet') {
          if (!petImg.complete || !petImg.naturalWidth) return;
          g.drawImage(petImg, q[0] - size * 0.4375, q[1] - size / 2, size * 0.875, size);
        } else {
          g.font = size * 0.8 + 'px ' + FONT;
          g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#000';
          g.fillText(st.stamp, q[0], q[1]);
        }
        grow(q, size * 0.6);
      });
      PP.sfx.sparkle(); cheer();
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
      const p = point(e);
      if (st.tool === 'picker') { pickAt(p); return; }
      if (st.tool === 'fill') { if (!drawing()) { fillAt(p); finish(); } return; }
      if (st.tool === 'stamp') { if (!drawing()) { stampAt(p); finish(); } return; }
      if (canvas.setPointerCapture) { try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* already gone */ } }
      const s = { kind: st.tool === 'eraser' ? 'eraser' : st.tool === 'shape' ? 'shape' : st.brush, color: st.color, hue: Math.random() * 360, last: p, start: p };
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
      (list.length ? list : [e]).forEach(ev => strokeTo(s, point(ev)));
    });
    const lift = e => {
      const s = strokes.get(e.pointerId);
      if (!s) return;
      strokes.delete(e.pointerId);
      if (s.kind === 'shape') {
        action = E.union(action, shapeOn(g, s, e.type === 'pointercancel' && s.end ? s.end : point(e)));
        PP.sfx.sparkle(); cheer();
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
      replacePage();
      st.editing = null; st.unsaved = false; st.hasArt = false;
      buttons(); clearDraft(); PP.sfx.splash();
      ctx.say(hist.canUndo() ? 'A clean new page! Oops? Tap undo to bring it back.' : 'A clean new page!');
    }
    function openPage(page) {
      const svg = page.id === 'pet' ? PP.petPage(ctx.pet, E.lineArt) : page.svg();
      return loadImage(svgURL(svg)).then(img => {
        if (!img || !alive.on) return;
        replacePage(() => page.id === 'pet' ? g.drawImage(img, 50, 0, 700, 800) : g.drawImage(img, 0, 0, SIDE, SIDE));
        st.editing = null; st.unsaved = true;
        buttons();
        if (st.tool !== 'fill') pickTool('fill', true);
        ctx.say('Color it in! The fill bucket fills a space with one tap.');
      });
    }
    $('.p-new').onclick = newPage;
    $('.p-pages').onclick = () => {
      const pages = [{ id: 'pet', name: ctx.pet.name, emoji: '🐾' }].concat(PP.PAINT_PAGES);
      const close = PP.modal({
        html: `<h2>📖 Pick a page to color</h2><div class="p-pick">${pages.map((pg, i) =>
          `<button type="button" class="p-pickpage" data-page="${i}"><img alt="" src="${PP.esc(svgURL(pg.id === 'pet' ? PP.petPage(ctx.pet, E.lineArt) : pg.svg()))}"><span>${pg.emoji} ${PP.esc(pg.name)}</span></button>`).join('')}</div>`,
        dismissable: true, buttons: [{ label: 'Not now' }]
      });
      PP.$$('[data-page]', close.el).forEach(x => x.onclick = () => { close(); PP.sfx.pop(); openPage(pages[x.dataset.page]); });
      PP.speak('Pick a page to color.');
    };
    $('.p-gallery').onclick = () => {
      const art = (PP.S.art || []).filter(u => /^data:image\//.test(u));
      if (!art.length) { ctx.say('No paintings yet. Paint one and hang it up!'); return; }
      const close = PP.modal({
        html: `<h2>🖼️ My paintings</h2><p class="modal-lead">Tap one to paint more on it.</p><div class="p-pick">${art.map((u, i) =>
          `<button type="button" class="p-pickpage" data-art="${i}" aria-label="Painting ${i + 1}"><img alt="" src="${PP.esc(u)}"></button>`).join('')}</div>`,
        dismissable: true, buttons: [{ label: 'Not now' }]
      });
      PP.$$('[data-art]', close.el).forEach(x => x.onclick = () => {
        close(); PP.sfx.pop();
        openSaved(art[x.dataset.art]).then(ok => ok && ctx.say('Here it is! Paint more on it, then tap Save it.'));
      });
      PP.speak('Tap a painting to paint more on it.');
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
    function saved(url, old) {
      st.editing = { url }; st.unsaved = false;
      buttons();
      clearDraft();
      toPNG(canvas).then(png => png && kvPut(srcKey(url), { png })).then(() => old && old !== url && kvDel(srcKey(old)));
      PP.track('paint');
      PP.confetti(); PP.sfx.yay(); cheer();
      const close = PP.modal({
        html: `<div class="p-done">${PP.petSVG(ctx.pet, 'joy')}</div><h2>${old ? 'Saved!' : 'It is on the fridge!'}</h2>`,
        dismissable: false,
        buttons: [{ label: '🎨 Keep painting' }, { label: '🏁 All done', cls: 'opt', onClick: () => { later(() => ctx.end(), 50); } }]
      });
      ctx.say(old ? 'Saved! What a beautiful painting!' : 'It is on the fridge! What a beautiful painting!');
      return close;
    }
    saveBtn.onclick = () => {
      if (drawing()) return;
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
      const side = Math.max(160, Math.floor(Math.min(stage.clientWidth, stage.clientHeight)));
      box.style.width = box.style.height = side + 'px';
    }
    const onKey = e => {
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
      saveDraftNow();
      alive.on = false;
      timersOut.forEach(clearTimeout);
      document.body.classList.remove('p-on');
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
