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

  PP.addGame({ id: 'music', name: 'Sing Along', emoji: '\u{1F3B6}', color: '#b9a4ff', skill: 'music', learn: 'Listening and memory', play: playMusic });
  PP.addGame({ id: 'math', name: 'Bakery Math', emoji: '\u{1F36A}', color: '#ffc978', skill: 'math', learn: 'Adding and taking away', play: playMath });
})();

// END games-studio.js
