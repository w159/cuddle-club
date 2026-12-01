window.PP = window.PP || {};
PP.GAMES = PP.GAMES || [];
PP.addGame = PP.addGame || (g => PP.GAMES.push(g));
PP.SCREENS = PP.SCREENS || {};

(() => {
  const curPet = () => PP.cur() || PP.newPet('cat');
  const restart = (node, cls) => { node.classList.remove(cls); void node.offsetWidth; node.classList.add(cls); };
  const node = (tag, cls, text) => {
    const n = document.createElement(tag);
    n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  };
  // Center of a node, in px relative to the game area.
  const spot = (n, area) => {
    const a = area.getBoundingClientRect(), r = n.getBoundingClientRect();
    return [r.left - a.left + r.width / 2, r.top - a.top + r.height / 2];
  };
  // Timers that die when the player leaves the screen.
  const timers = () => {
    const ids = [];
    PP.onLeave(() => ids.forEach(clearTimeout));
    return (fn, ms) => ids.push(setTimeout(fn, ms));
  };
  // The current pet, watching from inside a game.
  const buddy = (host, pet, later) => {
    host.innerHTML = PP.petSVG(pet, 'happy');
    return {
      cheer(mood = 'joy') {
        host.innerHTML = PP.petSVG(pet, mood);
        restart(host, 'bounce');
        PP.sfx.voice(pet.species);
        later(() => { host.innerHTML = PP.petSVG(pet, 'happy'); }, 1200);
      }
    };
  };

  PP.SCREENS.games = app => {
    const pet = curPet();
    app.innerHTML = `<div class="g-hub-top"><button type="button" class="g-hub-pet" aria-label="Tap ${PP.esc(pet.name)}">
      <span class="g-hub-shadow" aria-hidden="true"></span><span class="g-hub-petart">${PP.petSVG(pet, 'joy')}</span></button>
      <div class="bubble" id="say" aria-live="polite"></div></div><div class="g-hub-grid"></div>`;
    const grid = PP.$('.g-hub-grid', app), pBtn = PP.$('.g-hub-pet', app), pArt = PP.$('.g-hub-petart', app);
    const LINES = ['Hee hee! That tickles!', 'Yay! Let us play!', 'I love games with you!', 'Pick one! Pick one!'];
    pBtn.onclick = () => {
      restart(pArt, 'g-hub-hop');
      PP.sfx.voice(pet.species);
      pArt.innerHTML = PP.petSVG(pet, 'joy');
      PP.say(PP.pick(LINES));
    };
    PP.GAMES.forEach(g => {
      const card = node('button', 'g-hub-card');
      card.type = 'button';
      card.style.setProperty('--c', g.color);
      const lv = g.skill ? PP.difficulty(g.skill) : 0;
      let stars = '';
      for (let i = 1; i <= 5; i++) stars += `<svg class="g-hub-star${i <= lv ? ' on' : ''}" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.6l2.9 6 6.5.8-4.8 4.5 1.2 6.5L12 17.2 6.2 20.4l1.2-6.5L2.6 9.4l6.5-.8z"/></svg>`;
      card.innerHTML = `${lv ? '' : '<span class="g-hub-ribbon" aria-hidden="true">Play!</span>'}` +
        `<span class="g-hub-badge" aria-hidden="true"><span class="g-hub-emoji">${g.emoji}</span></span><b>${PP.esc(g.name)}</b>` +
        `<small>${PP.esc(g.learn)}</small><span class="g-hub-stars"${lv ? ` role="img" aria-label="Level ${lv} of 5"` : ' aria-hidden="true"'}>${stars}</span>`;
      card.onclick = () => { PP.sfx.pop(); PP.go('game', g.id); };
      grid.appendChild(card);
    });
    PP.say(`Let's play! Pick a game.`);
  };

  PP.SCREENS.game = (app, id) => {
    const g = PP.GAMES.find(x => x.id === id);
    if (!g) return PP.SCREENS.games(app);
    const pet = curPet();
    app.innerHTML = `<div class="g-hub-bar"><button type="button" class="g-hub-btn g-hub-back" aria-label="Back to games">&#11013;&#65039;</button>
      <h2>${g.emoji} ${PP.esc(g.name)}</h2><button type="button" class="g-hub-btn g-hub-voice" aria-label="Hear it again">&#128266;</button></div>
      <div class="g-hub-line" aria-live="polite"></div><div class="g-hub-area"></div><div class="g-hub-party"></div>`;
    const area = PP.$('.g-hub-area', app), line = PP.$('.g-hub-line', app), party = PP.$('.g-hub-party', app);
    let last = '', correct = 0, over = false, alive = true;
    PP.onLeave(() => { alive = false; });
    PP.$('.g-hub-back', app).onclick = () => { PP.sfx.pop(); PP.go('games'); };
    PP.$('.g-hub-voice', app).onclick = () => PP.speak(last);

    const ctx = {
      pet,
      level: g.skill ? PP.difficulty(g.skill) : 1,
      say(text) {
        if (!alive || over) return;
        last = text; line.textContent = text; PP.speak(text);
      },
      correct(x, y) {
        if (!alive || over) return;
        correct++;
        if (x === undefined) x = area.clientWidth / 2;
        if (y === undefined) y = area.clientHeight / 2;
        PP.sfx.yay();
        [[0, 0, '✨'], [-34, -18, '⭐'], [34, -26, '💖']].forEach(([dx, dy, t]) => PP.fx(area, x + dx, y + dy, t));
        if (g.skill) PP.result(g.skill, true);
      },
      wrong(el) {
        if (!alive || over) return;
        PP.sfx.oops();
        if (el) restart(el, 'wobble');
        if (g.skill) PP.result(g.skill, false);
        PP.speak('Try again!');
      },
      end() {
        if (!alive || over) return;
        over = true;
        area.hidden = true; line.textContent = '';
        last = `Hooray! You did it! ${pet.name} is so proud of you!`;
        party.innerHTML = `<div class="g-hub-win"><div class="g-hub-bigstars"><span>⭐</span><span>⭐</span><span>⭐</span></div>
          <div class="g-hub-winpet bounce">${PP.petSVG(pet, 'joy')}</div><h3>Hooray! You did it!</h3>
          <button type="button" class="big g-hub-again">🔁 Play again</button>
          <button type="button" class="big g-hub-more">🎲 More games</button></div>`;
        PP.$('.g-hub-again', party).onclick = () => PP.go('game', g.id);
        PP.$('.g-hub-more', party).onclick = () => PP.go('games');
        PP.confetti();
        PP.sfx.yay();
        PP.speak(last);
        PP.reward(Math.min(15, 3 + correct));
        PP.love(pet, 5);
        PP.track('win');
        PP.track('game:' + g.id);
      }
    };
    g.play(area, ctx);
  };

  /* Chase: drag the toy, the pet runs after it and pounces. */
  PP.addGame({
    id: 'chase', name: 'Toy Chase', emoji: '🧶', color: '#ffd1e8', skill: null, learn: 'Moving and playing',
    play(el, ctx) {
      const GOAL = 6, TOYS = ['🧶', '🪶', '🐭', '🦋', '🐟'], pet = ctx.pet, later = timers();
      el.innerHTML = `<div class="g-chase-tools"></div><div class="g-chase-field"><span class="g-chase-score"></span>
        <div class="g-chase-toy">${TOYS[0]}</div><div class="g-chase-pet"><div></div></div></div>`;
      const tools = PP.$('.g-chase-tools', el), F = PP.$('.g-chase-field', el), T = PP.$('.g-chase-toy', el),
        P = PP.$('.g-chase-pet', el), I = PP.$('.g-chase-pet > div', el), score = PP.$('.g-chase-score', el);
      TOYS.forEach(t => {
        const b = node('button', 'g-chase-pick', t);
        b.type = 'button';
        b.onclick = () => { T.textContent = t; PP.sfx.pop(); };
        tools.appendChild(b);
      });
      I.innerHTML = PP.petSVG(pet, 'happy');
      let w = F.clientWidth || 320, h = F.clientHeight || 400, tx = w * 0.7, ty = h * 0.35, cx = w * 0.3, cy = h * 0.7;
      let face = 1, cool = 0, caught = 0, armed = false, hx = tx, hy = ty, then = performance.now(), raf = 0;
      score.textContent = '⭐ 0 / ' + GOAL;
      // A catch only counts after the child has moved the toy again.
      F.onpointerdown = F.onpointermove = e => {
        const r = F.getBoundingClientRect();
        tx = e.clientX - r.left; ty = e.clientY - r.top;
        if (e.type === 'pointerdown' || Math.hypot(tx - hx, ty - hy) > 50) armed = true;
      };
      const step = now => {
        const dt = Math.max(0, Math.min(3, (now - then) / 16.7)); then = now;
        w = F.clientWidth || w; h = F.clientHeight || h;
        tx = PP.clamp(tx, 28, w - 28); ty = PP.clamp(ty, 28, h - 28);
        const wx = tx + Math.sin(now / 180) * 6, wy = ty + Math.cos(now / 140) * 5;
        T.style.transform = `translate(${wx - 28}px,${wy - 28}px) rotate(${Math.sin(now / 130) * 18}deg)`;
        const dx = wx - cx, dy = wy - cy, d = Math.hypot(dx, dy);
        let moving = false;
        if (cool > 0) cool -= dt;
        if (d > 48) {
          const sp = Math.min(d, (pet.stats.sleep < 15 ? 1.8 : 2.2 + pet.stats.fun / 50) * dt);
          cx += dx / d * sp; cy += dy / d * sp; moving = true;
          if (Math.abs(dx) > 4) face = dx > 0 ? 1 : -1;
        }
        cx = PP.clamp(cx, 45, w - 45); cy = PP.clamp(cy, 55, h - 55);
        // Reach is wide so a toy held at the field edge is still catchable.
        if (armed && cool <= 0 && Math.hypot(wx - cx, wy - cy) < 64) {
          caught++; cool = 45; armed = false; hx = tx; hy = ty;
          PP.bump(pet, 'fun', 4); PP.bump(pet, 'sleep', -2); PP.bump(pet, 'food', -1);
          score.textContent = `⭐ ${caught} / ${GOAL}`;
          ctx.correct(...spot(T, el));
          PP.sfx.voice(pet.species);
          I.innerHTML = PP.petSVG(pet, 'joy');
          restart(I, 'g-chase-pounce');
          later(() => { I.innerHTML = PP.petSVG(pet, 'happy'); }, 700);
          if (caught >= GOAL) { PP.save(); later(ctx.end, 1100); return; }
          ctx.say(PP.pick(['Got it! Wiggle it again!', 'Again! Again!', 'So fun! Move the toy!', 'I am a tiger! Once more!']));
        }
        const bob = moving ? -Math.abs(Math.sin(now / 90)) * 6 : 0;
        P.style.transform = `translate(${cx - 65}px,${cy - 75 + bob}px) scaleX(${face}) rotate(${moving ? face * 6 : 0}deg)`;
        raf = requestAnimationFrame(step);
      };
      PP.onLeave(() => cancelAnimationFrame(raf));
      ctx.say(`Wiggle the toy for ${pet.name}!`);
      raf = requestAnimationFrame(step);
    }
  });

  /* Snack Count: put the asked number of snacks in the bowl. */
  PP.addGame({
    id: 'count', name: 'Snack Count', emoji: '🍪', color: '#ffe9a8', skill: 'count', learn: 'Counting and adding on',
    play(el, ctx) {
      const ROUNDS = 5, pet = ctx.pet, lv = ctx.level, later = timers();
      const sp = PP.SPECIES.find(s => s.id === pet.species);
      const icon = sp && sp.food && !/[a-z]/i.test(sp.food) ? sp.food : '🍪';
      el.innerHTML = `<div class="g-count-top"><div class="g-count-pet"></div><b class="g-count-num"></b></div>
        <div class="g-count-bowl" aria-label="Bowl"></div>
        <button type="button" class="big g-count-done">✅ Feed me!</button><div class="g-count-shelf"></div>`;
      const pal = buddy(PP.$('.g-count-pet', el), pet, later), num = PP.$('.g-count-num', el),
        bowl = PP.$('.g-count-bowl', el), done = PP.$('.g-count-done', el), shelf = PP.$('.g-count-shelf', el);
      const snacks = n => n === 1 ? '1 snack' : n + ' snacks';
      let round = 0, want = 0, total = 0, locked = false;
      done.hidden = lv < 3;

      const win = () => {
        locked = true;
        ctx.correct(...spot(bowl, el));
        PP.sfx.munch();
        pal.cheer('eat');
        ctx.say(`${snacks(want)}! Yummy, thank you!`);
        later(() => (++round >= ROUNDS ? ctx.end() : next()), 2200);
      };
      const next = () => {
        const [lo, hi] = [[1, 3], [3, 5], [5, 9], [5, 10], [9, 15]][lv - 1];
        const prev = want;
        do { want = PP.rand(lo, hi); } while (want === prev);
        const have = lv < 4 ? 0 : PP.rand(lv === 4 ? 1 : 3, want - (lv === 4 ? 2 : 3));
        total = have; locked = false;
        bowl.innerHTML = ''; shelf.innerHTML = '';
        num.textContent = total;
        for (let i = 0; i < have; i++) bowl.appendChild(node('span', 'g-count-had', icon));
        for (let i = 0; i < want - have + 3; i++) {
          const s = node('button', 'g-count-snack', icon);
          s.type = 'button';
          s.setAttribute('aria-label', 'Snack');
          let inBowl = false;
          s.onclick = () => {
            // Easy levels finish by themselves, so extra taps are ignored there.
            if (locked) return;
            inBowl = !inBowl;
            total += inBowl ? 1 : -1;
            (inBowl ? bowl : shelf).appendChild(s);
            num.textContent = total;
            PP.sfx.pop();
            PP.speak(String(total));
            if (lv < 3 && total === want) { locked = true; later(win, 900); }
          };
          shelf.appendChild(s);
        }
        ctx.say(have ? `I have ${have}. I want ${want} in all! Add more, then press the green check.`
          : `Please give me ${snacks(want)}!` + (lv < 3 ? '' : ' Then press the green check.'));
      };
      done.onclick = () => {
        if (locked) return;
        if (total === want) return win();
        ctx.wrong(bowl);
        ctx.say(`Try again! I see ${total}. I want ${want}. ` +
          (total < want ? 'Add some more.' : 'Tap a snack in the bowl to take it out.'));
      };
      next();
    }
  });

  /* Memory Match: find the two cards that are the same. */
  PP.addGame({
    id: 'memory', name: 'Memory Match', emoji: '🃏', color: '#cfe4ff', skill: 'memory', learn: 'Memory and focus',
    play(el, ctx) {
      const ANIMALS = [['🐱', 'cat'], ['🐶', 'puppy'], ['🐰', 'bunny'], ['🐤', 'chick'], ['🐻', 'bear'], ['🦊', 'fox'],
        ['🐸', 'frog'], ['🐼', 'panda'], ['🦁', 'lion'], ['🐷', 'pig'], ['🐨', 'koala'], ['🐵', 'monkey']];
      // [pairs, columns, boards] per level: 2x2 up to 4x4.
      const [pairs, cols, boards] = [[2, 2, 3], [3, 3, 2], [4, 4, 1], [6, 3, 1], [8, 4, 1]][ctx.level - 1];
      const pet = ctx.pet, later = timers();
      el.innerHTML = '<div class="g-memory-pet"></div><div class="g-memory-grid"></div>';
      const pal = buddy(PP.$('.g-memory-pet', el), pet, later), grid = PP.$('.g-memory-grid', el);
      grid.style.gridTemplateColumns = `repeat(${cols},1fr)`;
      grid.style.maxWidth = cols * 110 + 'px';
      let board = 0;

      const deal = () => {
        const set = PP.shuffle(ANIMALS).slice(0, pairs);
        const seen = new Set();
        let first = null, found = 0, locked = true;
        const show = (c, up) => {
          c.btn.textContent = up ? c.face : '🐾';
          c.btn.classList.toggle('g-memory-up', up);
          c.btn.setAttribute('aria-label', up ? c.name : 'Hidden card');
        };
        grid.innerHTML = '';
        const cards = PP.shuffle(set.concat(set)).map(([face, name]) => {
          const c = { face, name, btn: node('button', 'g-memory-card'), up: false };
          c.btn.type = 'button';
          c.btn.onclick = () => {
            if (locked || c.up) return;
            c.up = true; show(c, true); restart(c.btn, 'bounce');
            PP.sfx.pop();
            if (!first) { first = c; PP.speak(c.name); return; }
            const a = first; first = null;
            if (a.face === c.face) {
              found++;
              a.btn.classList.add('g-memory-done'); c.btn.classList.add('g-memory-done');
              ctx.correct(...spot(c.btn, el));
              pal.cheer();
              PP.speak(`A match! You found the ${c.name} pair!`);
              if (found === pairs) {
                locked = true;
                later(() => (++board >= boards ? ctx.end() : deal()), 1800);
              }
            } else {
              locked = true;
              PP.speak(c.name);
              // Only a real miss counts: the partner had already been shown.
              const knew = cards.some(o => o !== a && o.face === a.face && seen.has(o));
              later(() => {
                if (knew) ctx.wrong(c.btn); else PP.sfx.oops();
                a.up = c.up = false; show(a, false); show(c, false);
                locked = false;
              }, 1300);
            }
            seen.add(a); seen.add(c);
          };
          grid.appendChild(c.btn);
          return c;
        });
        // Little ones get a peek before the cards turn over.
        const peek = ctx.level <= 2;
        cards.forEach(c => show(c, peek));
        later(() => { cards.forEach(c => show(c, false)); locked = false; }, peek ? 2500 : 100);
        ctx.say(peek ? 'Peek at the cards! Then find two that are the same.' : 'Find two cards that are the same!');
      };
      deal();
    }
  });
})();
// END games-hub.js
