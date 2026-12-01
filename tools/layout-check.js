// Cuddle Club real-browser layout checker. Open tools/layout-check.html on the app's origin.
// Plain JS, no dependencies. See tools/layout-check.html for the query parameters.
//
// What it does: for each target size it loads ../index.html in a same-origin iframe whose CSS size IS the size
// (so the app sees that viewport), visits every screen in ROUTES, and scans every rendered element.
// Finding kinds: page-hscroll, viewport-out, parent-out, clipped-content, unwanted-scroll, covered, scene-under-nav (all failures)
// and tiny-target (warning).
//
// Opt-out attributes (put them on the element in the app, the whole subtree is then ignored):
//   data-layout-ok   - skip this element and its descendants in every check (intentional bleed/decoration).
//   data-scroll-ok   - this element (or a descendant of it) is a real scroll list: no unwanted-scroll finding.
// Decorative nodes marked aria-hidden="true" are exempt from viewport-out / covered / tiny-target, and from
// parent-out when they are absolutely positioned (floating emoji, clouds).
//
// State safety: the app shares localStorage with this page. We back up the original 'cuddle-club-v2' value
// (and keep the backup under 'cuddle-club-layout-backup' until restore, so an aborted run is repaired by
// opening this page again), seed a rich test save, and restore everything when finished.
// CSS animations/transitions are switched off inside the iframe (add ?anim=1 to keep them) so looping
// bounce/float animations do not make positions random.
(() => {
  'use strict';

  const SAVE_KEY = 'cuddle-club-v2', BACKUP_KEY = 'cuddle-club-layout-backup';
  const DEFAULT_SIZES = ['1280x800', '1440x900', '1920x1080', '1024x768', '768x1024', '1180x820', '820x1180', '390x844'];
  const params = new URLSearchParams(location.search);
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const $id = id => document.getElementById(id);
  const parseSize = s => { const m = /^(\d+)x(\d+)$/.exec(s.trim()); return m ? { w: +m[1], h: +m[2], name: s.trim() } : null; };

  // ---------------------------------------------------------------- state backup / seed
  function backupStorage() {
    try {
      if (localStorage.getItem(BACKUP_KEY) === null) {
        // an existing backup is from an aborted run: it holds the real original, keep it
        localStorage.setItem(BACKUP_KEY, JSON.stringify({ had: localStorage.getItem(SAVE_KEY) !== null, value: localStorage.getItem(SAVE_KEY) }));
      }
    } catch (e) { console.warn('backup failed', e); }
  }
  function restoreStorage() {
    try {
      const raw = localStorage.getItem(BACKUP_KEY);
      if (raw === null) return;
      const b = JSON.parse(raw);
      if (b.had) localStorage.setItem(SAVE_KEY, b.value); else localStorage.removeItem(SAVE_KEY);
      localStorage.removeItem(BACKUP_KEY);
    } catch (e) { console.warn('restore failed', e); }
  }
  const todayStr = () => { const d = new Date(), p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
  function artURL(i) {
    const c = document.createElement('canvas');
    c.width = c.height = 240;
    const g = c.getContext('2d');
    const gr = g.createLinearGradient(0, 0, 240, 240);
    gr.addColorStop(0, ['#ff8fc8', '#8fd8ff', '#ffd966'][i % 3]); gr.addColorStop(1, '#ffffff');
    g.fillStyle = gr; g.fillRect(0, 0, 240, 240);
    g.fillStyle = '#9b5de5'; g.beginPath(); g.arc(120, 120, 60, 0, 7); g.fill();
    return c.toDataURL('image/png');
  }
  // A busy save: 3 pets (one with a 14 letter name, the longest allowed), hearts, art on the fridge, a plantings,
  // letter waiting (banner shows), the daily gift already taken (no modal on load), break reminders and sound off.
  function seedState() {
    const now = Date.now();
    return {
      v: 2, cur: 'lc-p1', hearts: 120, owned: [], room: { theme: 'pink', decor: {} }, pantry: { carrot: 2, apple: 1 },
      pets: [{ id: 'lc-p1', species: 'cat', name: 'Fluffernutter1' }, { id: 'lc-p2', species: 'dog', name: 'Biscuit' }, { id: 'lc-p3', species: 'bunny', name: 'Clover' }],
      garden: [{ crop: 'carrot', planted: now, water: 0 }, { crop: 'apple', planted: now - 90000, water: 1 }, { crop: 'sunflower', planted: now - 3600000, water: 2 }, null, null, null],
      stickers: ['gift', 'shopper'], counts: {},
      settings: { sound: false, music: false, voice: false, ageBand: '5-6', breakMins: 0, childName: 'Briar', dadName: 'Daddy', sillySounds: false },
      daily: { last: todayStr() }, love: { count: 3, last: '', hugAt: 0 }, art: [artURL(0), artURL(1), artURL(2)], t: now,
    };
  }

  // ---------------------------------------------------------------- frame handling
  let frame = null;
  const stage = $id('stage');
  async function loadFrame(size, visible = true) {
    if (frame) { frame.remove(); frame = null; await sleep(50); }
    localStorage.setItem(SAVE_KEY, JSON.stringify(seedState()));
    const scale = Math.min(1, Math.max(200, stage.clientWidth || 1000) / size.w);
    stage.style.height = Math.round(size.h * scale) + 'px';
    frame = document.createElement('iframe');
    frame.title = 'app ' + size.name;
    frame.style.cssText = `width:${size.w}px;height:${size.h}px;transform:scale(${scale});`;
    frame.setAttribute('scrolling', 'auto');
    const loaded = new Promise(res => frame.addEventListener('load', res, { once: true }));
    frame.src = '../index.html';
    stage.appendChild(frame);
    await loaded;
    const win = frame.contentWindow;
    for (let i = 0; i < 100 && !(win.PP && win.PP.S && win.PP.route); i++) await sleep(100);
    if (!(win.PP && win.PP.route)) throw new Error('app did not boot at ' + size.name);
    if (params.get('anim') !== '1') {
      const st = win.document.createElement('style');
      st.textContent = '*,*::before,*::after{animation:none!important;transition:none!important}';
      win.document.head.appendChild(st);
    }
    if (visible) frame.scrollIntoView({ block: 'nearest' });
    return win;
  }
  async function settle(win) {
    await sleep(400);
    const raf = () => new Promise(res => { let d = false; const f = () => { if (!d) { d = true; res(); } }; win.requestAnimationFrame(f); setTimeout(f, 250); });
    await raf(); await raf();
    try { await Promise.race([win.document.fonts.ready, sleep(1000)]); } catch (e) { /* ignore */ }
    const imgs = Array.from(win.document.images).filter(i => !i.complete);
    if (imgs.length) await Promise.race([Promise.all(imgs.map(i => new Promise(r => { i.onload = i.onerror = r; }))), sleep(1500)]);
  }

  // ---------------------------------------------------------------- routes
  // Each route: id, src (where the screen comes from), run(h). h = { win, doc, PP, go, click, clickText, wait, q, qa, reload }.
  // `fresh: true` reloads the app first (needed when a modal must not be blocked by an earlier modal).
  // `scope`: CSS selector limiting the covered-check to a subtree (default: the topmost modal/dialog, else everything).
  const GAME_IDS = ['chase', 'count', 'memory', 'letters', 'pattern', 'shapes', 'music', 'math', 'paint'];
  const PARK_IDS = ['swings', 'slide', 'seesaw', 'bubbles', 'picnic', 'hide', 'dance'];
  const ROUTES = [
    // ---- bottom nav rooms (core.js:10 TABS, core.js:563 nav buttons) ----
    { id: 'home', src: 'screens-pets.js:39 PP.SCREENS.home (nav home; includes letter banner via love.js:435 loveHome and jobs fun.js:456 jobsHome)', run: h => h.click('#tabs [data-t="home"]') },
    { id: 'home-art-modal', src: 'screens-pets.js:54 fridge painting modal (PP.modal)', run: h => { h.go('home'); h.click('[data-art="0"]'); } },
    { id: 'home-empty-fridge', src: 'screens-pets.js:48 home with no paintings', run: h => { h.PP.S.art = []; h.go('home'); } },
    { id: 'care', src: 'screens-pets.js:172 PP.SCREENS.care (nav care)', run: h => h.click('#tabs [data-t="care"]') },
    { id: 'care-feed', src: 'screens-pets.js:268 feedMenu (.s-act[data-a=feed], ACTS line 8)', run: h => { h.go('care'); h.click('.s-act[data-a="feed"]'); } },
    { id: 'care-bath', src: 'screens-pets.js:258 startRub bath', run: h => { h.go('care'); h.click('.s-act[data-a="bath"]'); } },
    { id: 'care-brush', src: 'screens-pets.js:258 startRub brush', run: h => { h.go('care'); h.click('.s-act[data-a="brush"]'); } },
    { id: 'care-nap', src: 'screens-pets.js:296 nap()', run: h => { h.go('care'); h.click('.s-act[data-a="nap"]'); } },
    { id: 'care-tricks', src: 'screens-pets.js:322 trickMenu', run: h => { h.go('care'); h.click('.s-act[data-a="tricks"]'); } },
    { id: 'care-fact', src: 'screens-pets.js:353 fact panel', run: h => { h.go('care'); h.click('.s-act[data-a="fact"]'); } },
    { id: 'care-silly', src: 'screens-pets.js:358 -> fun.js:147 PP.silly menu', run: h => { h.go('care'); h.click('.s-act[data-a="silly"]'); } },
    { id: 'care-joke', src: 'screens-pets.js:366 -> fun.js:116 PP.joke panel', run: h => { h.go('care'); h.click('.s-act[data-a="joke"]'); } },
    { id: 'dress-hat', src: 'screens-pets.js:124 PP.SCREENS.dress, tab hat (nav dress)', run: h => { h.click('#tabs [data-t="dress"]'); h.click('#app [data-tab="hat"]'); } },
    { id: 'dress-face', src: 'screens-pets.js:124 dress tab face', run: h => { h.go('dress'); h.click('#app [data-tab="face"]'); } },
    { id: 'dress-neck', src: 'screens-pets.js:124 dress tab neck', run: h => { h.go('dress'); h.click('#app [data-tab="neck"]'); } },
    { id: 'dress-body', src: 'screens-pets.js:124 dress tab body', run: h => { h.go('dress'); h.click('#app [data-tab="body"]'); } },
    { id: 'games', src: 'games-hub.js:39 PP.SCREENS.games hub (nav games)', run: h => h.click('#tabs [data-t="games"]') },
    // each game: games-hub.js:57 PP.SCREENS.game(app, id); ids from addGame in games-hub.js:117/180/245, games-learn.js:315-317, games-studio.js:252-253, paint.js:604
    ...GAME_IDS.map(id => ({ id: 'game-' + id, src: `games-hub.js:57 game '${id}' (addGame; reached from the hub card)`, run: h => { h.go('games'); h.click(`.g-hub-card:nth-child(${GAME_IDS.indexOf(id) + 1})`); if (h.PP.route !== 'game' || h.PP.routeArg !== id) h.go('game', id); } })),
    // ---- paint studio (paint.js:604 playPaint; tool tray paint-kit.js:18 TOOLS) ----
    { id: 'paint-fill-tool', src: 'paint.js:147 fill tray', run: h => { h.go('game', 'paint'); h.click('.p-tool[data-tool="fill"]'); } },
    { id: 'paint-shape-tool', src: 'paint.js:144 shape tray', run: h => { h.go('game', 'paint'); h.click('.p-tool[data-tool="shape"]'); } },
    { id: 'paint-stamp-tool', src: 'paint.js:145 stamp tray', run: h => { h.go('game', 'paint'); h.click('.p-tool[data-tool="stamp"]'); } },
    { id: 'paint-eraser-tool', src: 'paint.js:143 eraser tray', run: h => { h.go('game', 'paint'); h.click('.p-tool[data-tool="eraser"]'); } },
    { id: 'paint-picker-tool', src: 'paint.js:148 picker note (button paint.js:188)', run: h => { h.go('game', 'paint'); h.click('.p-picker'); } },
    { id: 'paint-pages', src: 'paint.js:424 coloring-page picker wall (role=dialog .p-wall-pages)', run: h => { h.go('game', 'paint'); h.click('.p-pages'); } },
    { id: 'paint-gallery', src: 'paint.js:431 My paintings wall (.p-wall-art) with 3 paintings', run: h => { h.go('game', 'paint'); h.click('.p-gallery'); } },
    { id: 'paint-gallery-empty', src: 'paint.js:433 My paintings wall, nothing painted yet', run: h => { h.PP.S.art = []; h.go('game', 'paint'); h.click('.p-gallery'); } },
    { id: 'garden', src: 'screens-world.js:30 PP.SCREENS.garden (nav garden)', run: h => h.click('#tabs [data-t="garden"]') },
    { id: 'park', src: 'park.js:417 PP.SCREENS.park hub (nav park)', run: h => { h.click('#tabs [data-t="park"]'); const n = h.qa('.p-menu .p-card').length; if (n !== PARK_IDS.length) throw new Error(`park hub has ${n} activities, ROUTES lists ${PARK_IDS.length}: update PARK_IDS`); } },
    // park.js:408 ACTIVITIES
    ...PARK_IDS.map(id => ({ id: 'park-' + id, src: `park.js:408 activity '${id}' (route 'park', arg id)`, run: h => { h.go('park'); h.click(`.p-menu .p-card:nth-child(${PARK_IDS.indexOf(id) + 1})`); } })),
    { id: 'park-picnic-15', src: 'park.js:499 picnic at count level 5 (15 snacks, 2 basket rows)', run: h => { h.PP.S.skill = Object.assign({}, h.PP.S.skill, { count: 5 }); h.go('park'); h.click(`.p-menu .p-card:nth-child(${PARK_IDS.indexOf('picnic') + 1})`); } },
    { id: 'shop-clothes', src: 'screens-world.js:148 PP.SCREENS.shop tab clothes (nav shop)', run: h => { h.click('#tabs [data-t="shop"]'); h.click('[data-tab="clothes"]'); } },
    { id: 'shop-decor', src: 'screens-world.js:208 shop tab decor', run: h => { h.go('shop'); h.click('[data-tab="decor"]'); } },
    { id: 'shop-rooms', src: 'screens-world.js:208 shop tab rooms', run: h => { h.go('shop'); h.click('[data-tab="rooms"]'); } },
    { id: 'shop-buy-short', src: 'screens-world.js:189 not-enough-hearts modal', run: h => { h.PP.S.hearts = 0; h.go('shop'); h.click('[data-tab="clothes"]'); h.click('.s-good:not(.s-owned)'); } },
    { id: 'shop-buy-ok', src: 'screens-world.js:189 can-buy modal', run: h => { h.PP.S.hearts = 100000; h.go('shop'); h.click('[data-tab="clothes"]'); h.click('.s-good:not(.s-owned)'); } },
    { id: 'stickers', src: 'screens-world.js:220 PP.SCREENS.stickers (nav stickers)', run: h => h.click('#tabs [data-t="stickers"]') },
    // ---- love (love.js:431 VIEWS) ----
    { id: 'love-header-btn', src: 'core.js:567 header mailbox button -> love main (love.js:215 mainView)', run: h => h.click('#love-btn') },
    { id: 'love-mail', src: 'love.js:431 mailView', run: h => h.go('love', 'mail') },
    { id: 'love-game', src: 'love.js:431 gameView', run: h => h.go('love', 'game') },
    { id: 'love-hug', src: 'love.js:431 hugView', run: h => h.go('love', 'hug') },
    // ---- pets ----
    { id: 'photo-booth', src: 'fun.js:321 PP.SCREENS.photo (care Silly menu / home jobs)', run: h => h.go('photo') },
    { id: 'photo-fridge-full', src: 'fun.js:266 PP.hangArt full-fridge modal', fresh: true, run: h => { h.PP.S.art = Array.from({ length: 12 }, (_, i) => h.PP.S.art[i % 3]); h.PP.hangArt(h.PP.S.art[0]); } },
    { id: 'adopt', src: 'screens-pets.js:66 PP.SCREENS.adopt = New pet flow (home "+ New pet")', run: h => { h.go('home'); h.click('#s-add'); } },
    { id: 'design', src: 'screens-pets.js:82 PP.SCREENS.design = Change how X looks (home pencil)', run: h => { h.go('home'); h.click('[data-edit]'); } },
    { id: 'design-goodbye', src: 'screens-pets.js:115 say-goodbye modal', run: h => { h.go('design', h.PP.S.pets[1].id); h.click('#s-del'); } },
    // ---- parent corner (core.js:486 parentGate, :500 parentPanel, :530 confirmReset) ----
    { id: 'parent-gate', src: 'core.js:486 parentGate modal (header gear)', run: h => h.click('#gear') },
    { id: 'parent-panel', src: 'core.js:500 parentPanel modal incl. love.js:482 parentExtras', run: async h => { await openParent(h); } },
    { id: 'parent-reset-confirm', src: 'core.js:531 confirmReset first dialog', run: async h => { await openParent(h); h.clickText('.modal button', 'Reset everything'); } },
    // ---- global modals / toasts ----
    { id: 'modal-daily-gift', src: 'core.js:440 dailyGift modal (fired through visibilitychange)', fresh: true, run: h => { h.PP.S.daily.last = ''; h.doc.dispatchEvent(new h.win.Event('visibilitychange')); } },
    { id: 'modal-sticker', src: 'core.js:355 new-sticker modal', fresh: true, run: async h => { h.PP.sticker('winner'); await h.wait(1100); } },
    { id: 'modal-stretch', src: 'core.js:462 stretchBreak (private function; markup copied, needs 20 min of play to appear for real)', fresh: true, run: h => { h.PP.modal({ html: `<h2>Stretch time!</h2><div class="stretch-pet">${h.PP.petSVG(h.PP.cur(), 'joy')}</div><p class="modal-lead">🙆 Reach up high!</p><div class="stretch-bar"><i></i></div>`, dismissable: false }); } },
    { id: 'toast', src: 'core.js:250 PP.toast', scope: '.toast', run: h => h.PP.toast('🎉 Something nice happened and this is a longer toast message!') },
  ];
  async function openParent(h) {
    h.click('#gear');
    const m = /(\d+)\s*x\s*(\d+)/.exec(h.q('.modal .modal-lead').textContent);
    const input = h.q('.modal input.gate');
    input.value = String(+m[1] * +m[2]);
    h.clickText('.modal button', 'Enter');
    await h.wait(50);
  }

  // ---------------------------------------------------------------- scanner
  function scan(win, ctx) {
    const doc = win.document, de = doc.documentElement, out = [];
    const getCS = e => win.getComputedStyle(e);
    const vw = de.clientWidth, vh = de.clientHeight;
    const pageScrollsV = de.scrollHeight > de.clientHeight + 1;
    const r1 = n => Math.round(n * 10) / 10;
    const seg = e => { let s = e.localName; if (e.id) s += '#' + e.id; const c = Array.from(e.classList).slice(0, 2); return s + (c.length ? '.' + c.join('.') : ''); };
    const pathOf = e => {
      const parts = []; let x = e;
      for (let i = 0; i < 4 && x && x.nodeType === 1 && x !== de; i++) { parts.unshift(seg(x)); x = x.parentElement; }
      const label = (e.getAttribute('aria-label') || e.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 24);
      return parts.join(' > ') + (label ? ` "${label}"` : '');
    };
    const add = (kind, sev, el, detail, box, limit) => out.push({ kind, sev, el, path: pathOf(el), detail, box: box && box.map(r1), limit: limit && limit.map(r1) });

    const SKIP = new Set(['script', 'style', 'link', 'meta', 'noscript', 'template', 'head', 'br', 'wbr', 'title']);
    const INTERACTIVE = 'button,a[href],input,select,textarea,summary,[role="button"],canvas';
    const info = new Map();
    const els = [];
    doc.body.querySelectorAll('*').forEach(e => {
      if (SKIP.has(e.localName)) return;
      const par = e.parentElement !== doc.body ? info.get(e.parentElement) : null;
      if (e.parentElement !== doc.body && !par) return; // inside a skipped branch
      if (par && par.skip) { info.set(e, { skip: true }); return; }
      if (e.hasAttribute('data-layout-ok') || (e.closest('svg') && e.localName !== 'svg')) { info.set(e, { skip: true }); return; }
      const cs = getCS(e), r = e.getBoundingClientRect();
      const op = (par ? par.op : 1) * (parseFloat(cs.opacity) || 0);
      const inf = {
        cs, r, op, skip: false,
        shown: r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && op > 0.01,
        fixed: (par && par.fixed) || cs.position === 'fixed' || cs.position === 'sticky',
        aria: (par && par.aria) || e.getAttribute('aria-hidden') === 'true',
        scrollOk: (par && par.scrollOk) || e.hasAttribute('data-scroll-ok'),
      };
      info.set(e, inf); els.push(e);
    });

    const clipsX = cs => cs.overflowX !== 'visible', clipsY = cs => cs.overflowY !== 'visible';
    const hardClip = cs => (cs.overflowX === 'hidden' || cs.overflowX === 'clip') ? 'x' : (cs.overflowY === 'hidden' || cs.overflowY === 'clip') ? 'y' : '';
    // Calls fn(p, pc, clipBox) for every ancestor that clips this element (respects abs/fixed containing blocks).
    function clipWalk(e, cs, fn) {
      if (cs.position === 'fixed') return;
      let skipStatic = cs.position === 'absolute';
      for (let p = e.parentElement; p && p !== de && p !== doc.body; p = p.parentElement) {
        const pc = getCS(p);
        if (skipStatic) { if (pc.position !== 'static' || pc.transform !== 'none') skipStatic = false; else continue; }
        if ((clipsX(pc) || clipsY(pc)) && pc.display !== 'inline' && pc.display !== 'contents') {
          const pr = p.getBoundingClientRect(), l = pr.left + p.clientLeft, t = pr.top + p.clientTop;
          if (fn(p, pc, { l, t, r: l + p.clientWidth, b: t + p.clientHeight }) === false) return;
        }
        if (pc.position === 'fixed') return;
        if (pc.position === 'absolute') skipStatic = true;
      }
    }
    function visibleBox(e, inf) {
      const r = inf.r, b = { l: r.left, t: r.top, r: r.right, b: r.bottom };
      clipWalk(e, inf.cs, (p, pc, c) => {
        if (clipsX(pc)) { b.l = Math.max(b.l, c.l); b.r = Math.min(b.r, c.r); }
        if (clipsY(pc)) { b.t = Math.max(b.t, c.t); b.b = Math.min(b.b, c.b); }
      });
      b.empty = b.r - b.l <= 0.5 || b.b - b.t <= 0.5;
      return b;
    }
    const hasBox = cs => {
      const bg = /rgba?\(([^)]*)\)/.exec(cs.backgroundColor);
      const alpha = bg ? (bg[1].split(',').length > 3 ? parseFloat(bg[1].split(',')[3]) : 1) : 0;
      return alpha > 0.05 || cs.backgroundImage !== 'none' || ['Top', 'Right', 'Bottom', 'Left'].some(s => parseFloat(cs['border' + s + 'Width']) > 0 && cs['border' + s + 'Style'] !== 'none');
    };
    const ownText = e => Array.from(e.childNodes).some(n => n.nodeType === 3 && n.textContent.trim());

    // page-level horizontal scroll
    if (de.scrollWidth > de.clientWidth + 1 || doc.body.scrollWidth > doc.body.clientWidth + 1) {
      add('page-hscroll', 'fail', doc.body, `scrollWidth html ${de.scrollWidth} body ${doc.body.scrollWidth} > client ${de.clientWidth}`, [0, 0, Math.max(de.scrollWidth, doc.body.scrollWidth), vh], [0, 0, de.clientWidth, vh]);
    }

    const vpOut = new Map(), pOut = new Map();
    els.forEach(e => {
      const inf = info.get(e);
      if (!inf.shown) return;
      const { cs, r } = inf;
      const isInter = e.matches(INTERACTIVE);
      const vb = visibleBox(e, inf);

      // unwanted-scroll
      if (!inf.scrollOk && (clipsX(cs) || clipsY(cs)) && !/^(input|textarea|select|canvas)$/.test(e.localName)) {
        const sy = (cs.overflowY === 'auto' || cs.overflowY === 'scroll') && e.scrollHeight > e.clientHeight + 1;
        const sx = (cs.overflowX === 'auto' || cs.overflowX === 'scroll') && e.scrollWidth > e.clientWidth + 1;
        if (sx || sy) add('unwanted-scroll', 'fail', e, `scroll ${e.scrollWidth}x${e.scrollHeight} vs client ${e.clientWidth}x${e.clientHeight}`, [r.left, r.top, r.right, r.bottom], [0, 0, e.clientWidth, e.clientHeight]);
      }
      // clipped-content (hidden/clip overflow that really cuts text or controls)
      if (hardClip(cs) && cs.display !== 'inline' && e.clientWidth > 0) {
        const cut = e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1;
        if (cut && (e.textContent.trim() || e.querySelector(INTERACTIVE))) {
          add('clipped-content', 'fail', e, `scroll ${e.scrollWidth}x${e.scrollHeight} > client ${e.clientWidth}x${e.clientHeight}${cs.textOverflow === 'ellipsis' ? ' (ellipsis)' : ''}`, [r.left, r.top, r.right, r.bottom], [0, 0, e.clientWidth, e.clientHeight]);
        }
      }
      // text spilling out of its own painted box (no clipping)
      if (!hardClip(cs) && !clipsX(cs) && !clipsY(cs) && cs.display !== 'inline' && hasBox(cs) && ownText(e) && e.clientWidth > 0 &&
          (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1) && !inf.aria) {
        add('parent-out', 'fail', e, `text spills out of its own box: scroll ${e.scrollWidth}x${e.scrollHeight} > client ${e.clientWidth}x${e.clientHeight}`, [r.left, r.top, r.right, r.bottom], [0, 0, e.clientWidth, e.clientHeight]);
      }

      const tol = cs.transform !== 'none' ? 8 : 1;
      // parent-out via a clipping ancestor (cut off) - only hidden/clip, scrollers are handled above
      if (cs.display !== 'inline' && !(inf.aria && cs.position === 'absolute')) {
        let hit = null;
        clipWalk(e, cs, (p, pc, c) => {
          const outX = r.left < c.l - tol || r.right > c.r + tol, outY = r.top < c.t - tol || r.bottom > c.b + tol;
          const sides = [];
          if ((pc.overflowX === 'hidden' || pc.overflowX === 'clip') && outX) sides.push('x');
          if ((pc.overflowY === 'hidden' || pc.overflowY === 'clip') && outY) sides.push('y');
          if (!sides.length) {
            // content scrolled out of view inside a scroller is reachable by scrolling; the scroller itself is checked against outer clips
            const scr = v => v === 'auto' || v === 'scroll';
            if ((scr(pc.overflowX) && outX) || (scr(pc.overflowY) && outY)) return false;
            return;
          }
          hit = { p, c };
          return false;
        });
        if (hit) {
          const fully = vb.empty;
          if (!fully || isInter || ownText(e)) { pOut.set(e, hit.p); add('parent-out', 'fail', e, `cut off by ${seg(hit.p)}${fully ? ' (fully hidden)' : ''}`, [r.left, r.top, r.right, r.bottom], [hit.c.l, hit.c.t, hit.c.r, hit.c.b]); out[out.length - 1].parentEl = hit.p; }
        } else if (!/^(absolute|fixed)$/.test(cs.position) && e.parentElement && e.parentElement !== doc.body) {
          const p = e.parentElement, pi = info.get(p);
          if (pi && !pi.skip && pi.shown && pi.cs.display !== 'inline' && pi.cs.display !== 'contents' && hasBox(pi.cs) && !clipsX(pi.cs) && !clipsY(pi.cs)) {
            const pr = pi.r, t2 = (cs.transform !== 'none' || pi.cs.transform !== 'none') ? 8 : 1;
            if (r.left < pr.left - t2 || r.right > pr.right + t2 || r.top < pr.top - t2 || r.bottom > pr.bottom + t2) {
              pOut.set(e, p); add('parent-out', 'fail', e, `spills out of container ${seg(p)}`, [r.left, r.top, r.right, r.bottom], [pr.left, pr.top, pr.right, pr.bottom]);
              out[out.length - 1].parentEl = p;
            }
          }
        }
      }
      // viewport-out (use the box after ancestor clipping so cut content is not counted twice)
      if (!inf.aria && !vb.empty) {
        const h = vb.l < -1 || vb.r > vw + 1;
        const v = (!pageScrollsV || inf.fixed) && (vb.t < -1 || vb.b > vh + 1);
        if (h || v) { vpOut.set(e, true); add('viewport-out', 'fail', e, `outside viewport ${vw}x${vh} (${h ? 'horizontal' : ''}${h && v ? '+' : ''}${v ? 'vertical' : ''})`, [vb.l, vb.t, vb.r, vb.b], [0, 0, vw, vh]); }
      }
      // tiny-target (warning)
      // judged on the element's own box (not the ancestor-clipped one: a swatch scrolled half out of a list is still a full-size target),
      // and only for real targets: an inner canvas/img-like child of a button is judged through the button itself
      if (isInter && !inf.aria && !vb.empty && e.getAttribute('tabindex') !== '-1' && cs.display !== 'inline' && !(e.localName === 'input' && /^(hidden|file)$/.test(e.type)) && !(e.parentElement && e.parentElement.closest('button,a[href],[role="button"],summary')) && (r.width < 40 || r.height < 40)) {
        add('tiny-target', 'warn', e, `target ${r1(r.width)}x${r1(r.height)} < 40px`, [r.left, r.top, r.right, r.bottom], [0, 0, 40, 40]);
      }
    });
    // report only the topmost offender of a nested chain
    let final = out.filter(f => {
      if (f.kind === 'viewport-out') return !vpOut.has(f.el.parentElement);
      if (f.kind === 'parent-out' && f.parentEl) return !(pOut.has(f.el.parentElement) && pOut.get(f.el.parentElement) === f.parentEl);
      return true;
    });

    // covered: interactive elements whose centre is hit by something else, at several page scroll positions
    const dialogs = Array.from(doc.querySelectorAll('.modal'));
    const scopeEl = ctx.scope ? doc.querySelector(ctx.scope) : (dialogs.length ? dialogs[dialogs.length - 1] : (doc.querySelector('.p-wall') || null));
    const cands = Array.from((scopeEl || doc.body).querySelectorAll(INTERACTIVE)).filter(e => info.get(e) && !info.get(e).skip);
    // an element is reported only when it is covered at EVERY tested scroll position where its centre is on screen
    // (so it can never be tapped); one clear position means the page can scroll it out from under the cover
    const maxY = Math.max(0, de.scrollHeight - vh), ys = [0];
    if (!scopeEl) for (let y = Math.round(vh * 0.8); y < maxY + vh * 0.8 && ys.length < 8; y += Math.round(vh * 0.8)) ys.push(Math.min(y, maxY));
    const coverState = new Map(); // element -> { clear: true when tappable somewhere, first: first cover info }
    ys.forEach(y => {
      win.scrollTo(0, y);
      cands.forEach(e => {
        const inf = info.get(e);
        if (!inf.shown || inf.aria || e.getAttribute('tabindex') === '-1') return;
        const cs = getCS(e);
        if (cs.pointerEvents === 'none') return;
        const vb = visibleBox(e, Object.assign({}, inf, { r: e.getBoundingClientRect(), cs }));
        if (vb.empty) return;
        const cx = (vb.l + vb.r) / 2, cy = (vb.t + vb.b) / 2;
        if (cx < 0 || cy < 0 || cx >= vw || cy >= vh) return;
        let st = coverState.get(e);
        if (!st) { st = { clear: false, first: null }; coverState.set(e, st); }
        const hit = doc.elementFromPoint(cx, cy);
        if (!hit || hit === e || e.contains(hit) || hit.contains(e) || (e.labels && Array.from(e.labels).some(l => l === hit || l.contains(hit)))) { st.clear = true; return; }
        if (!st.first) st.first = { vb, cx, cy, hit, y: Math.round(win.scrollY) };
      });
    });
    const seen = new Set();
    coverState.forEach((st, e) => {
      if (st.clear || !st.first) return;
      const key = pathOf(e);
      if (seen.has(key)) return;
      seen.add(key);
      const f = st.first, vb = f.vb;
      add('covered', 'fail', e, `centre (${Math.round(f.cx)},${Math.round(f.cy)}) at scrollY ${f.y} is covered by ${pathOf(f.hit)}`, [vb.l, vb.t, vb.r, vb.b], null);
      final.push(out[out.length - 1]);
    });
    win.scrollTo(0, 0);
    // scene-under-nav: an activity scene (not the hub preview) must end above the fixed bottom nav at scrollY 0
    const navEl = doc.querySelector('#tabs');
    if (navEl) {
      const navTop = navEl.getBoundingClientRect().top;
      doc.querySelectorAll('.p-scene').forEach(sc => {
        if (sc.closest('.p-hub')) return;
        const sr = sc.getBoundingClientRect();
        if (sr.bottom > navTop + 2) {
          add('scene-under-nav', 'fail', sc, `scene bottom ${r1(sr.bottom)} is below the nav top ${r1(navTop)}`, [sr.left, sr.top, sr.right, sr.bottom], null);
          final.push(out[out.length - 1]);
        }
      });
    }
    return final;
  }

  // ---------------------------------------------------------------- run
  const failures = [], warnings = [], screens = [], dedupe = new Map();
  function record(size, route, f) {
    const key = [size.name, f.kind, f.path].join('|');
    const prev = dedupe.get(key);
    if (prev) { prev.more = (prev.more || 0) + 1; if (prev.screens.length < 6) prev.screens.push(route.id); return; }
    const rec = { size: size.name, screen: route.id, kind: f.kind, sev: f.sev, path: f.path, detail: f.detail, box: f.box || null, limit: f.limit || null, more: 0, screens: [route.id] };
    dedupe.set(key, rec);
    (f.sev === 'warn' ? warnings : failures).push(rec);
  }
  function helpers(win, size) {
    const doc = win.document, PP = win.PP;
    const q = sel => { const e = doc.querySelector(sel); if (!e) throw new Error('missing element ' + sel); return e; };
    return {
      win, doc, PP, size, q,
      qa: sel => Array.from(doc.querySelectorAll(sel)),
      go: (n, a) => PP.go(n, a),
      click: sel => q(sel).click(),
      clickText: (sel, text) => { const e = Array.from(doc.querySelectorAll(sel)).find(x => x.textContent.trim().includes(text)); if (!e) throw new Error(`missing ${sel} with text "${text}"`); e.click(); },
      wait: sleep,
    };
  }
  function resetApp(win) {
    const PP = win.PP, doc = win.document, s = seedState();
    doc.querySelectorAll('.modal').forEach(m => { m.click(); });           // dismissable ones close properly
    doc.querySelectorAll('.modal, .toast, .confetti, .f-check, .heart-fly').forEach(m => m.remove());
    Object.assign(PP.S, { hearts: s.hearts, art: s.art, love: s.love, daily: s.daily, garden: s.garden, stickers: s.stickers, counts: {}, skill: {}, jobs: undefined });
    PP.S.cur = PP.S.pets[0].id;
    win.scrollTo(0, 0);
  }

  let groupLines = [];
  function render() {
    const tb = $id('report').tBodies[0];
    tb.innerHTML = '';
    failures.concat(warnings).forEach(f => {
      const tr = tb.insertRow(); tr.className = f.sev;
      const fmt = a => a ? a.join(', ') : '';
      [f.size, f.screen + (f.more ? ` (+${f.more} more: ${f.screens.slice(1).join(' ')})` : ''), f.kind, f.path, `${f.detail} | box [${fmt(f.box)}] limit [${fmt(f.limit)}]`, f.sev].forEach((t, i) => {
        const td = tr.insertCell(); td.textContent = t; if (i === 3) td.className = 'path';
      });
    });
    // grouped failures: one line per (kind, path) across all sizes
    const gm = new Map();
    failures.forEach(f => {
      const k = f.kind + '\u0000' + f.path;
      const g = gm.get(k) || { kind: f.kind, path: f.path, detail: f.detail, sizes: [], screens: [] };
      if (!g.sizes.includes(f.size)) g.sizes.push(f.size);
      (f.screens && f.screens.length ? f.screens : [f.screen]).forEach(sc => { if (!g.screens.includes(sc)) g.screens.push(sc); });
      gm.set(k, g);
    });
    groupLines = Array.from(gm.values()).map(g => `${g.kind} | ${g.path} | ${g.sizes.join(' ')} | ${g.screens.slice(0, 5).join(' ')}${g.screens.length > 5 ? ` +${g.screens.length - 5}` : ''} | ${g.detail}`);
    let pre = $id('groups');
    if (!pre) { pre = document.createElement('pre'); pre.id = 'groups'; $id('report').parentNode.insertBefore(pre, $id('report')); }
    pre.textContent = groupLines.join('\n');
    if (params.get('compact') === '1') $id('report').style.display = 'none';
    const s = $id('summary');
    s.dataset.groups = groupLines.length;
    s.dataset.failures = failures.length; s.dataset.warnings = warnings.length;
    s.textContent = failures.length ? `FAIL ${failures.length}` : 'PASS';
    s.className = failures.length ? 'fail' : 'pass';
    if (warnings.length) s.textContent += ` (${warnings.length} warnings)`;
  }

  async function runAll() {
    const sizes = (params.get('sizes') ? params.get('sizes').split(',') : DEFAULT_SIZES).map(parseSize).filter(Boolean);
    const filt = (params.get('screens') || '').split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
    const status = $id('status');
    for (const size of sizes) {
      let win = await loadFrame(size);
      // routes that the code can add later (new games) are picked up here so they cannot be forgotten
      const known = new Set(ROUTES.map(r => r.id));
      const extra = (win.PP.GAMES || []).filter(g => !known.has('game-' + g.id)).map(g => ({ id: 'game-' + g.id, src: 'discovered at runtime in PP.GAMES', run: h => h.go('game', g.id) }));
      const nav = Array.from(win.document.querySelectorAll('#tabs [data-t]')).map(b => b.dataset.t);
      const missingNav = nav.filter(t => !ROUTES.some(r => r.id.split('-')[0] === t || r.id === t));
      const routes = ROUTES.concat(extra).filter(r => !filt.length || filt.some(t => r.id.toLowerCase().includes(t)));
      const draw = (win.PP.GAMES || []).map(g => g.id).sort().join() !== GAME_IDS.slice().sort().join();
      if (draw || missingNav.length) record(size, { id: 'routes' }, { kind: 'route-error', sev: 'fail', path: 'ROUTES', detail: 'ROUTES out of date: ' + (missingNav.length ? 'nav tabs without a route: ' + missingNav.join() : 'games list differs from the app: ' + (win.PP.GAMES || []).map(g => g.id).join()) });
      for (const route of routes) {
        status.textContent = `${size.name}: ${route.id} (${screens.length} done)`;
        const entry = { size: size.name, screen: route.id, src: route.src, ok: true, findings: 0 };
        try {
          if (route.fresh) win = await loadFrame(size);
          resetApp(win);
          const h = helpers(win, size);
          await route.run(h);
          await settle(win);
          const found = scan(win, route);
          found.forEach(f => record(size, route, f));
          entry.findings = found.length;
        } catch (e) {
          entry.ok = false; entry.error = String(e && e.message || e);
          record(size, route, { kind: 'route-error', sev: 'fail', path: route.id, detail: entry.error });
        }
        screens.push(entry);
        render();
      }
    }
  }
  async function showOne() {
    const [id, sz] = params.get('show').split('@');
    const size = parseSize(sz || '1180x820'), route = ROUTES.find(r => r.id === id);
    if (!size || !route) { $id('status').textContent = 'unknown ?show= value. Routes: ' + ROUTES.map(r => r.id).join(' '); return; }
    let win = await loadFrame(size);
    if (route.fresh) win = await loadFrame(size);
    resetApp(win);
    await route.run(helpers(win, size));
    await settle(win);
    $id('status').textContent = `showing ${id} at ${size.name} (no scan)`;
    $id('summary').textContent = 'SHOW';
  }

  async function main() {
    backupStorage();
    window.addEventListener('pagehide', () => { if (frame) frame.remove(); restoreStorage(); });
    try {
      if (params.get('show')) await showOne();
      else await runAll();
    } catch (e) {
      failures.push({ size: '-', screen: '-', kind: 'harness-error', sev: 'fail', path: '-', detail: String(e && e.stack || e), box: null, limit: null, more: 0, screens: [] });
    } finally {
      if (!params.get('show')) { if (frame) { frame.remove(); frame = null; } restoreStorage(); }
      render();
      $id('status').textContent = params.get('show') ? $id('status').textContent : `done: ${screens.length} screen checks`;
      window.__layout = { done: true, failures, warnings, screens, groups: groupLines, routes: ROUTES.map(r => ({ id: r.id, src: r.src })) };
    }
  }
  window.__layoutRoutes = ROUTES;
  main();
})();
