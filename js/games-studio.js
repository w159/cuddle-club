window.PP = window.PP || {};
PP.GAMES = PP.GAMES || [];
PP.addGame = PP.addGame || (g => PP.GAMES.push(g));

(function () {
  'use strict';

  const ROUNDS = 5;

  /* Timers that die with the screen. */
  function timers() {
    const ids = [];
    const later = (fn, ms) => { ids.push(setTimeout(fn, ms)); };
    later.clear = () => ids.splice(0).forEach(clearTimeout);
    PP.onLeave(later.clear);
    return later;
  }

  function bounce(node) {
    if (!node) return;
    node.classList.remove('bounce');
    void node.offsetWidth; // restart the animation
    node.classList.add('bounce');
  }

  /* Centre of node, relative to the game area, for ctx.correct. */
  function centre(el, node) {
    const a = el.getBoundingClientRect(), b = node.getBoundingClientRect();
    return [b.left - a.left + b.width / 2, b.top - a.top + b.height / 2];
  }

  function show(box, pet, mood) {
    box.innerHTML = PP.petSVG(pet, mood);
    bounce(box);
  }

  /* ---------- Sing Along ---------- */

  const PADS = [
    { note: 0, color: '#ff6f91' },
    { note: 2, color: '#ffb02e' },
    { note: 4, color: '#3cc47c' },
    { note: 5, color: '#4aa8ff' },
    { note: 7, color: '#a678f0' }
  ];

  function playMusic(el, ctx) {
    const later = timers();
    const level = ctx.level;
    const count = level <= 1 ? 3 : level <= 4 ? 4 : 5;
    const gap = [850, 780, 680, 600, 520][level - 1] || 700;
    const friends = PP.shuffle(PP.SPECIES.filter(s => s.id !== ctx.pet.species)).slice(0, count - 1);
    const singers = [ctx.pet].concat(friends.map(s => PP.newPet(s.id)));
    let round = 0, song = [], at = 0, misses = 0, busy = true;

    el.innerHTML =
      '<div class="g-music-wrap">' +
      '<div class="g-music-dots" aria-live="polite"></div>' +
      '<div class="g-music-stage">' + singers.map((p, i) =>
        '<button type="button" class="g-music-singer" data-i="' + i + '" style="--note:' + PADS[i].color + '"' +
        ' aria-label="Singer ' + (i + 1) + ', ' + PP.esc(p.name) + '">' +
        '<span class="g-music-note" aria-hidden="true">&#9834;</span>' +
        '<span class="g-music-pet">' + PP.petSVG(p, 'happy') + '</span>' +
        '</button>').join('') + '</div>' +
      '<button type="button" class="g-music-again">&#128266; Hear the song</button>' +
      '</div>';

    const pads = PP.$$('.g-music-singer', el);
    const dots = PP.$('.g-music-dots', el);
    const again = PP.$('.g-music-again', el);

    function drawDots() {
      dots.innerHTML = song.map((n, i) =>
        '<span class="g-music-dot' + (i < at ? ' g-music-dot-on' : '') + '"' +
        (i < at ? ' style="background:' + PADS[n].color + '"' : '') + '></span>').join('');
    }

    function sing(i) {
      const pad = pads[i], box = PP.$('.g-music-pet', pad);
      PP.sfx.note(PADS[i].note);
      pad.classList.add('g-music-lit');
      show(box, singers[i], 'joy');
      PP.fx(el, ...centre(el, pad), '\u{1F3B5}');
      later(() => { pad.classList.remove('g-music-lit'); box.innerHTML = PP.petSVG(singers[i], 'happy'); }, Math.min(450, gap - 100));
    }

    function hint() {
      pads.forEach((p, i) => p.classList.toggle('g-music-hint', misses >= (level === 1 ? 1 : 2) && i === song[at]));
    }

    function demo(delay) {
      busy = true;
      again.disabled = true;
      at = 0;
      drawDots();
      hint();
      song.forEach((n, k) => later(() => sing(n), delay + k * gap));
      later(() => {
        busy = false;
        again.disabled = false;
        ctx.say('Your turn! Tap the singers in the same order.');
        hint();
      }, delay + song.length * gap);
    }

    function next() {
      const length = [2, 2, 2, 3, 3][level - 1] + (level >= 3 ? Math.floor(round / 2) : round >= 3 ? 1 : 0);
      song = [];
      for (let k = 0; k < length; k++) song.push(PP.rand(0, count - 1));
      misses = 0;
      ctx.say(round ? 'Here is a new song. Listen!' : 'Listen to the song, then sing it back!');
      demo(2200);
    }

    pads.forEach((pad, i) => {
      pad.onclick = () => {
        if (busy) return;
        sing(i);
        if (i !== song[at]) {
          busy = true;
          again.disabled = true;
          misses++;
          ctx.wrong(pad);
          later(() => { ctx.say('Listen one more time.'); demo(1500); }, 1200);
          return;
        }
        at++;
        drawDots();
        hint();
        if (at < song.length) return;
        busy = true;
        again.disabled = true;
        round++;
        later(() => {
          ctx.correct(...centre(el, dots));
          pads.forEach((p, k) => show(PP.$('.g-music-pet', p), singers[k], 'joy'));
          ctx.say(PP.pick(['Beautiful singing!', 'What a lovely song!', 'You got every note!']));
        }, 350);
        later(() => {
          pads.forEach((p, k) => { PP.$('.g-music-pet', p).innerHTML = PP.petSVG(singers[k], 'happy'); });
          if (round >= ROUNDS) ctx.end(); else next();
        }, 2600);
      };
    });
    again.onclick = () => { if (!busy) demo(300); };
    next();
  }

  /* ---------- Bakery Math ---------- */

  /* One question per round. Pure, so it can be checked without a DOM. */
  function makeSum(level, round) {
    const take = level >= 4 && round % 2 === 1;
    const max = [5, 7, 10, 12, 20][level - 1] || 10;
    const low = level >= 5 ? 11 : level >= 3 ? 5 : 2;
    const total = PP.rand(low, max);
    const b = PP.rand(1, level >= 5 ? Math.min(9, total - 1) : total - 1);
    const a = take ? total : total - b;
    const answer = take ? total - b : total;
    const wrong = PP.shuffle([answer - 2, answer - 1, answer + 1, answer + 2].filter(n => n >= 0)).slice(0, 2);
    return { take, a, b, answer, choices: PP.shuffle([answer].concat(wrong)) };
  }
  PP.makeSum = makeSum;

  function playMath(el, ctx) {
    const later = timers();
    let round = 0;

    el.innerHTML =
      '<div class="g-math-wrap">' +
      '<div class="g-math-baker"><span class="g-math-pet"></span><span class="g-math-sum"></span></div>' +
      '<div class="g-math-trays"></div>' +
      '<div class="g-math-answers"></div>' +
      '</div>';

    const petBox = PP.$('.g-math-pet', el);
    const sumBox = PP.$('.g-math-sum', el);
    const trays = PP.$('.g-math-trays', el);
    const answers = PP.$('.g-math-answers', el);

    function tray(n) {
      let html = '<div class="g-math-tray">';
      for (let k = 0; k < n; k++) html += '<button type="button" class="g-math-cookie" aria-label="Cookie">\u{1F36A}</button>';
      return html + '</div>';
    }

    function next() {
      const q = makeSum(ctx.level, round);
      let counted = 0, solved = false;
      petBox.innerHTML = PP.petSVG(ctx.pet, 'happy');
      sumBox.textContent = q.a + (q.take ? ' - ' : ' + ') + q.b + ' = ?';
      trays.innerHTML = q.take ? tray(q.a) : tray(q.a) + '<div class="g-math-plus">+</div>' + tray(q.b);
      answers.innerHTML = q.choices.map(n =>
        '<button type="button" class="g-math-answer" data-n="' + n + '">' + n + '</button>').join('');
      const cookies = PP.$$('.g-math-cookie', trays);

      cookies.forEach(c => {
        c.onclick = () => {
          if (c.disabled || c.classList.contains('g-math-counted')) return;
          c.classList.add('g-math-counted');
          c.setAttribute('data-count', ++counted);
          bounce(c);
          PP.sfx.pop();
          PP.speak(String(counted));
        };
      });

      if (q.take) {
        ctx.say('We baked ' + q.a + ' cookies. ' + ctx.pet.name + ' eats ' + q.b + '. How many are left?');
        cookies.slice(q.a - q.b).forEach((c, k) => {
          c.disabled = true;
          later(() => {
            c.classList.add('g-math-eaten');
            show(petBox, ctx.pet, 'eat');
            PP.sfx.munch();
          }, 1800 + k * 450);
        });
        later(() => show(petBox, ctx.pet, 'happy'), 2300 + q.b * 450);
      } else {
        ctx.say(q.a + (q.a === 1 ? ' cookie' : ' cookies') + ' and ' + q.b + ' more. How many cookies in all?');
      }

      PP.$$('.g-math-answer', answers).forEach(btn => {
        btn.onclick = () => {
          if (solved) return;
          if (Number(btn.getAttribute('data-n')) !== q.answer) {
            ctx.wrong(btn);
            btn.classList.add('g-math-tried');
            trays.classList.add('g-math-help');
            return;
          }
          solved = true;
          later.clear(); // unfinished munching must not touch the next round
          btn.classList.add('g-math-right');
          bounce(btn);
          ctx.correct(...centre(el, btn));
          show(petBox, ctx.pet, 'joy');
          cookies.forEach(bounce);
          sumBox.textContent = q.a + (q.take ? ' - ' : ' + ') + q.b + ' = ' + q.answer;
          ctx.say('Yes! ' + q.a + (q.take ? ' take away ' : ' plus ') + q.b + ' is ' + q.answer + '!');
          round++;
          later(() => {
            trays.classList.remove('g-math-help');
            if (round >= ROUNDS) ctx.end(); else next();
          }, 2800);
        };
      });
    }
    next();
  }

  /* ---------- Paint Studio ---------- */

  const COLORS = [
    ['Red', '#f0445a'], ['Orange', '#ff8c2e'], ['Yellow', '#ffd62e'], ['Green', '#35b86b'],
    ['Blue', '#3b8cf0'], ['Purple', '#9b5de5'], ['Pink', '#ff7eb6'], ['Brown', '#8d5a3b'],
    ['Black', '#2d2636']
  ];
  const SIZES = [['Small', 8, 80], ['Medium', 20, 130], ['Big', 44, 210]]; // name, brush px, stamp px
  const STAMPS = ['⭐', '\u{1F496}', '\u{1F338}', '\u{1F308}', '\u{1F98B}', '☀️', '\u{1F388}', '\u{1F353}'];
  const SIDE = 600, SAVED = 360, KEEP = 6;

  /* Standalone SVG image of the pet, usable on a canvas. */
  function petURL(pet) {
    const svg = PP.petSVG(Object.assign({}, pet, { name: 'pet' }), 'joy').replace(/<svg\b[^>]*>/, tag =>
      tag.replace(/\s(width|height|xmlns)="[^"]*"/g, '')
        .replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg" width="420" height="480"'));
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }

  function playPaint(el, ctx) {
    const later = timers();
    let color = COLORS[0][1], size = 1, tool = 'brush', dirty = false, hung = false, wipeArmed = false;
    const down = new Map();

    const btn = (cls, attrs, label, inner) =>
      '<button type="button" class="g-paint-btn ' + cls + '" ' + attrs + ' aria-label="' + label + '" aria-pressed="false">' + inner + '</button>';

    el.innerHTML =
      '<div class="g-paint-wrap">' +
      '<canvas class="g-paint-canvas" width="' + SIDE + '" height="' + SIDE + '" aria-label="Your painting"></canvas>' +
      '<div class="g-paint-row">' +
      COLORS.map(c => btn('g-paint-color', 'data-color="' + c[1] + '" style="background:' + c[1] + '"', c[0], '')).join('') +
      btn('g-paint-eraser', '', 'Eraser', '\u{1F9FD}') +
      '</div><div class="g-paint-row">' +
      SIZES.map((s, i) => btn('g-paint-size', 'data-size="' + i + '"', s[0] + ' size',
        '<span style="width:' + (10 + i * 12) + 'px;height:' + (10 + i * 12) + 'px"></span>')).join('') +
      '</div><div class="g-paint-row">' +
      btn('g-paint-stamp', 'data-stamp="pet"', 'Pet stamp', PP.petSVG(ctx.pet, 'joy')) +
      STAMPS.map(s => btn('g-paint-stamp', 'data-stamp="' + s + '"', s + ' stamp', s)).join('') +
      '</div><div class="g-paint-row g-paint-foot">' +
      '<span class="g-paint-helper">' + PP.petSVG(ctx.pet, 'happy') + '</span>' +
      '<button type="button" class="g-paint-wipe">\u{1F5D1}️ New page</button>' +
      '<button type="button" class="g-paint-hang">\u{1F5BC}️ Hang it on the fridge</button>' +
      '</div></div>';

    const canvas = PP.$('.g-paint-canvas', el);
    const g = canvas.getContext && canvas.getContext('2d');
    if (!g) { ctx.say('Painting does not work on this device.'); return; }
    const helper = PP.$('.g-paint-helper', el);
    const wipe = PP.$('.g-paint-wipe', el);
    const hang = PP.$('.g-paint-hang', el);
    const petImg = new Image();
    petImg.src = petURL(ctx.pet);

    function blank() {
      g.fillStyle = '#ffffff';
      g.fillRect(0, 0, SIDE, SIDE);
      dirty = false;
    }

    function mark() {
      const chosen = {
        '.g-paint-color': b => tool === 'brush' && b.getAttribute('data-color') === color,
        '.g-paint-eraser': () => tool === 'eraser',
        '.g-paint-size': b => Number(b.getAttribute('data-size')) === size,
        '.g-paint-stamp': b => b.getAttribute('data-stamp') === tool
      };
      Object.keys(chosen).forEach(sel => PP.$$(sel, el).forEach(b =>
        b.setAttribute('aria-pressed', String(chosen[sel](b)))));
    }

    function choose(sel, fn) {
      PP.$$(sel, el).forEach(b => { b.onclick = () => { fn(b); mark(); bounce(b); PP.sfx.pop(); }; });
    }
    choose('.g-paint-color', b => { color = b.getAttribute('data-color'); tool = 'brush'; });
    choose('.g-paint-eraser', () => { tool = 'eraser'; });
    choose('.g-paint-size', b => { size = Number(b.getAttribute('data-size')); });
    choose('.g-paint-stamp', b => { tool = b.getAttribute('data-stamp'); });

    function point(e) {
      const r = canvas.getBoundingClientRect();
      // content box: the rect includes the CSS border, the drawing surface does not
      return [(e.clientX - r.left - canvas.clientLeft) * SIDE / canvas.clientWidth,
        (e.clientY - r.top - canvas.clientTop) * SIDE / canvas.clientHeight];
    }

    function line(from, to) {
      g.strokeStyle = tool === 'eraser' ? '#ffffff' : color;
      g.lineWidth = SIZES[size][1] * (tool === 'eraser' ? 1.8 : 1);
      g.lineCap = g.lineJoin = 'round';
      g.beginPath();
      g.moveTo(from[0], from[1]);
      g.lineTo(to[0] + 0.1, to[1]); // the nudge makes a single tap leave a dot
      g.stroke();
      dirty = true;
    }

    function stamp(p) {
      const s = SIZES[size][2];
      if (tool === 'pet') {
        if (!petImg.complete || !petImg.naturalWidth) return;
        g.drawImage(petImg, p[0] - s * 0.4375, p[1] - s / 2, s * 0.875, s);
      } else {
        g.font = s * 0.8 + 'px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillStyle = color;
        g.fillText(tool, p[0], p[1]);
      }
      dirty = true;
      PP.sfx.sparkle();
      show(helper, ctx.pet, 'joy');
      later(() => { helper.innerHTML = PP.petSVG(ctx.pet, 'happy'); }, 700);
    }

    function disarm() {
      wipeArmed = false;
      wipe.textContent = '\u{1F5D1}️ New page';
    }

    canvas.addEventListener('pointerdown', e => {
      if (hung) return;
      e.preventDefault();
      if (wipeArmed) disarm();
      const p = point(e);
      if (tool !== 'brush' && tool !== 'eraser') { stamp(p); return; }
      if (canvas.setPointerCapture) canvas.setPointerCapture(e.pointerId);
      down.set(e.pointerId, p);
      line(p, p);
    });
    canvas.addEventListener('pointermove', e => {
      const from = down.get(e.pointerId);
      if (!from || hung) return;
      const p = point(e);
      line(from, p);
      down.set(e.pointerId, p);
    });
    const lift = e => {
      if (down.delete(e.pointerId)) bounce(helper);
    };
    canvas.addEventListener('pointerup', lift);
    canvas.addEventListener('pointercancel', lift);

    wipe.onclick = () => {
      if (hung) return;
      if (dirty && !wipeArmed) { // two taps, so a painting is not lost by accident
        wipeArmed = true;
        wipe.textContent = 'Tap again to clear';
        ctx.say('Tap again if you want a clean new page.');
        return;
      }
      disarm();
      blank();
      PP.sfx.splash();
    };

    hang.onclick = () => {
      if (hung) return;
      if (!dirty) { ctx.say('Paint something first, then hang it up!'); bounce(helper); return; }
      let url = '';
      try {
        const small = document.createElement('canvas');
        small.width = small.height = SAVED;
        small.getContext('2d').drawImage(canvas, 0, 0, SAVED, SAVED);
        url = small.toDataURL('image/jpeg', 0.72);
      } catch (err) {
        ctx.say('Oh, this picture could not be saved. You can keep painting.');
        return;
      }
      hung = true;
      const celebrate = saved => {
        if (!saved) { hung = false; return; }
        PP.track('paint');
        show(helper, ctx.pet, 'joy');
        PP.confetti();
        ctx.say('It is on the fridge! What a beautiful painting!');
        later(() => ctx.end(), 2200);
      };
      if (PP.hangArt) { PP.hangArt(url, celebrate); return; }
      PP.S.art = (PP.S.art || []).concat(url).slice(-KEEP);
      PP.save();
      celebrate(true);
    };

    blank();
    mark();
    ctx.say('Pick a color and paint with your finger. Try the stamps too!');
  }

  PP.addGame({ id: 'music', name: 'Sing Along', emoji: '\u{1F3B6}', color: '#b9a4ff', skill: 'music', learn: 'Listening and memory', play: playMusic });
  PP.addGame({ id: 'math', name: 'Bakery Math', emoji: '\u{1F36A}', color: '#ffc978', skill: 'math', learn: 'Adding and taking away', play: playMath });
  PP.addGame({ id: 'paint', name: 'Paint Studio', emoji: '\u{1F3A8}', color: '#8fd8ff', skill: null, learn: 'Colors and creativity', play: playPaint });
})();

// END games-studio.js
