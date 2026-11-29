window.PP = window.PP || {};
// Learning games: Bubble Letters, Pattern Beads, Shape and Color Sort.
(function () {
  PP.GAMES = PP.GAMES || [];
  PP.addGame = PP.addGame || (g => PP.GAMES.push(g));

  const ROUNDS = 5;
  const PRAISE = ['Hooray!', 'You did it!', 'Super!', 'Wow, great job!', 'Amazing!'];

  // Shared setup: game area, tracked timers, and the current pet cheering.
  function stage(el, ctx, id) {
    let dead = false;
    const timers = [];
    PP.onLeave(() => { dead = true; timers.forEach(clearTimeout); });
    const later = (fn, ms) => timers.push(setTimeout(() => { if (!dead) fn(); }, ms));
    const add = (parent, tag, cls, html) => {
      const n = document.createElement(tag);
      n.className = cls.split(' ').map(c => `g-${id}-${c}`).join(' ');
      if (tag === 'button') n.type = 'button';
      if (html !== undefined) n.innerHTML = html;
      parent.appendChild(n);
      return n;
    };
    el.innerHTML = '';
    const root = add(el, 'div', 'root');
    const top = add(root, 'div', 'top');
    const pet = add(top, 'div', 'buddy', PP.petSVG(ctx.pet, 'happy'));
    let mood = 0;
    const cheer = () => {
      const m = ++mood;
      pet.innerHTML = PP.petSVG(ctx.pet, 'joy');
      pet.classList.remove('bounce');
      void pet.offsetWidth; // restart the animation
      pet.classList.add('bounce');
      later(() => { if (m === mood) pet.innerHTML = PP.petSVG(ctx.pet, 'happy'); }, 900);
    };
    // centre of a node, relative to the game area
    const at = node => {
      const r = node.getBoundingClientRect(), a = el.getBoundingClientRect();
      return [r.left + r.width / 2 - a.left, r.top + r.height / 2 - a.top];
    };
    const spark = node => { const [x, y] = at(node); PP.sfx.pop(); PP.fx(el, x, y, '✨'); cheer(); };
    const win = node => { ctx.correct(...at(node)); cheer(); };
    return { root, top, add, later, cheer, spark, win };
  }

  /* ---------- Bubble Letters ---------- */
  const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
  const words = s => s.split(' ').map(w => w.split(':'));
  const WORDS = {
    3: words('CAT:🐱 SUN:☀️ DOG:🐶 BEE:🐝 PIG:🐷 COW:🐮 BUS:🚌 HAT:🎩 EGG:🥚 ANT:🐜 FOX:🦊 KEY:🔑 BED:🛏️ OWL:🦉'),
    4: words('FISH:🐟 CAKE:🎂 FROG:🐸 STAR:⭐ DUCK:🦆 BEAR:🐻 MOON:🌙 TREE:🌳 BOAT:⛵ LION:🦁 BALL:⚽ BOOK:📖'),
    5: words('APPLE:🍎 HOUSE:🏠 HEART:❤️ TIGER:🐯 ZEBRA:🦓 WHALE:🐳 PIZZA:🍕 MOUSE:🐭 SNAIL:🐌 PANDA:🐼 HORSE:🐴')
  };

  function letterRounds(lv) {
    if (lv === 1) return PP.shuffle(ABC).slice(0, ROUNDS).map(l => ({ word: l, need: l, emoji: '' }));
    if (lv === 2) {
      const seen = {};
      return PP.shuffle(WORDS[3].concat(WORDS[4]))
        .filter(([w]) => !seen[w[0]] && (seen[w[0]] = true))
        .slice(0, ROUNDS).map(([word, emoji]) => ({ word, need: word[0], emoji }));
    }
    return PP.shuffle(WORDS[lv]).slice(0, ROUNDS).map(([word, emoji]) => ({ word, need: word, emoji }));
  }

  function letters(el, ctx) {
    const id = 'letters', lv = PP.clamp(ctx.level, 1, 5);
    const { root, top, add, later, spark, win } = stage(el, ctx, id);
    const rounds = letterRounds(lv);
    const card = add(top, 'div', 'card');
    const pond = add(root, 'div', 'pond');
    let n = 0;

    function round() {
      const { word, need, emoji } = rounds[n];
      const low = word.toLowerCase(), spell = need.length > 1;
      let pos = 0, misses = 0;
      card.innerHTML = '';
      if (emoji) add(card, 'div', 'emoji', emoji);
      const row = add(card, 'div', 'slots');
      const slots = word.split('').map(ch => add(row, 'span', 'slot', ch));
      const mark = () => slots.forEach((s, i) => {
        const open = i >= pos && i < need.length;
        // ghost letters guide the child; level 2 and 5 hide them until a miss
        const hidden = open && (lv === 2 || lv === 5) && !(i === pos && misses);
        s.className = `g-letters-slot${open ? ' g-letters-open' : ''}${i === pos ? ' g-letters-next' : ''}`;
        s.textContent = hidden ? '?' : word[i];
      });
      mark();

      const count = [5, 6, 6, 7, 8][lv - 1];
      const extra = PP.shuffle(ABC.filter(l => !word.includes(l))).slice(0, count - need.length);
      pond.innerHTML = '';
      const bubbles = PP.shuffle(need.split('').concat(extra)).map((ch, i) => {
        const float = add(pond, 'span', 'float');
        float.style.animationDelay = `-${(i * 0.7) % 3}s`;
        const b = add(float, 'button', `bubble c${i % 5}`, ch);
        b.onclick = () => tap(b, ch);
        return { b, ch };
      });

      function tap(b, ch) {
        if (b.disabled || pos >= need.length) return;
        if (ch !== need[pos]) {
          misses++;
          ctx.wrong(b);
          mark();
          const was = pos, hint = misses;
          later(() => {
            if (pos !== was || misses !== hint || rounds[n].word !== word) return;
            ctx.say(`Look for the letter ${need[pos]}.`);
            if (misses > 1) {
              const hit = bubbles.find(x => !x.b.disabled && x.ch === need[pos]);
              if (hit) hit.b.classList.add('g-letters-glow');
            }
          }, 1100);
          return;
        }
        b.disabled = true;
        b.classList.add('g-letters-popped');
        bubbles.forEach(x => x.b.classList.remove('g-letters-glow'));
        pos++;
        misses = 0;
        mark();
        if (pos < need.length) { spark(b); PP.speak(ch); return; }
        PP.sfx.pop();
        win(b);
        ctx.say(lv === 1 ? `${PP.pick(PRAISE)} That is the letter ${need}!`
          : !spell ? `Yes! ${low} starts with ${need}!`
            : `${word.split('').join(', ')}. That spells ${low}!`);
        later(() => { if (++n < ROUNDS) round(); else ctx.end(); }, spell ? 2800 : 2200);
      }

      ctx.say(lv === 1 ? `Pop the letter ${need}!`
        : !spell ? `Here is a ${low}. Pop the first letter of ${low}!`
          : lv < 5 ? `Let's spell ${low}! First pop the letter ${need[0]}.`
            : `Let's spell ${low}! Pop the letters in order.`);
    }
    round();
  }

  /* ---------- Pattern Beads ---------- */
  const BEADS = [
    { n: 'pink', c: '#ff6fb5', s: '♥' }, { n: 'blue', c: '#3d96f5', s: '●' },
    { n: 'yellow', c: '#f5b800', s: '★' }, { n: 'green', c: '#35b866', s: '◆' },
    { n: 'purple', c: '#9a68ee', s: '✿' }, { n: 'orange', c: '#ff8426', s: '▲' }
  ];
  const UNITS = ['AB', 'AAB', 'ABC', 'ABB', 'AABB']; // by level

  // Bead necklace drawn in the pet viewBox so it lines up with the neck.
  // ponytail: copies the head geometry of art-pets.js; keep in step if the art moves.
  function necklace(pet, beads) {
    const baby = pet.age === 'baby', hr = baby ? 46 : 42, nk = (baby ? 101 : 90) + hr * 0.92;
    const dots = beads.map((b, i) => {
      const t = i / (beads.length - 1), u = 1 - t;
      const x = u * u * (100 - hr * 0.8) + 2 * u * t * 100 + t * t * (100 + hr * 0.8);
      const y = (u * u + t * t) * (nk - 8) + 2 * u * t * (nk + 30);
      return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="5" fill="${b.c}" stroke="#fff" stroke-width="1.5"/>`;
    }).join('');
    return `<svg class="g-pattern-over" viewBox="0 -30 210 240" aria-hidden="true">${dots}</svg>`;
  }

  function pattern(el, ctx) {
    const id = 'pattern', lv = PP.clamp(ctx.level, 1, 5);
    const { root, top, add, later, cheer, win } = stage(el, ctx, id);
    const colors = PP.shuffle(BEADS).slice(0, 3);
    const unit = UNITS[lv - 1].split('').map(ch => colors['ABC'.indexOf(ch)]);
    const strand = add(top, 'div', 'strand');
    const choices = add(root, 'div', 'choices');
    const made = [];
    const paint = (node, b) => { node.style.background = b.c; node.textContent = b.s; };
    const thread = b => { made.push(b); paint(add(strand, 'span', 'bead'), b); };
    for (let i = 0; i < unit.length * 2; i++) thread(unit[i % unit.length]);
    let n = 0;

    function round() {
      const want = unit[made.length % unit.length];
      const hole = add(strand, 'span', 'bead hole', '?');
      let locked = false, misses = 0;
      choices.innerHTML = '';
      const buttons = PP.shuffle(colors).map(b => {
        const btn = add(choices, 'button', 'bead pick');
        paint(btn, b);
        btn.setAttribute('aria-label', `${b.n} bead`);
        btn.onclick = () => {
          if (locked) return;
          if (b !== want) {
            ctx.wrong(btn);
            const hint = ++misses;
            later(() => {
              if (locked || hint !== misses) return;
              ctx.say(`Say it with me: ${made.slice(-unit.length * 2).map(x => x.n).join(', ')}. What comes next?`);
              if (misses > 1) buttons.find(x => x.b === want).btn.classList.add('g-pattern-glow');
            }, 1100);
            return;
          }
          locked = true;
          hole.remove();
          thread(want);
          PP.sfx.pop();
          win(strand.lastChild);
          n++;
          if (n < ROUNDS) {
            ctx.say(`${PP.pick(PRAISE)} ${want.n}!`);
            later(round, 1600);
          } else later(finish, 1200);
        };
        return { b, btn };
      });
      ctx.say(n === 0 ? `${made.slice(-unit.length * 2).map(x => x.n).join(', ')}. Which bead comes next?` : 'Which bead comes next?');
    }

    function finish() {
      choices.remove();
      top.classList.add('g-pattern-done');
      const model = add(root, 'div', 'model');
      model.innerHTML = PP.petSVG(Object.assign({}, ctx.pet, { neck: 'none' }), 'joy') + necklace(ctx.pet, made);
      PP.confetti();
      PP.sfx.sparkle();
      cheer();
      ctx.say(`You made a beautiful necklace! Look at ${ctx.pet.name} wearing it!`);
      later(() => ctx.end(), 4500);
    }
    round();
  }

  /* ---------- Shape and Color Sort ---------- */
  const COLORS = { red: '#ff5d6c', blue: '#4da3ff', yellow: '#ffc928', green: '#4cc77a', purple: '#a878f2' };
  const SHAPES = {
    circle: '<circle cx="50" cy="50" r="44"/>',
    square: '<rect x="10" y="10" width="80" height="80" rx="8"/>',
    triangle: '<path d="M50 6L95 91H5Z"/>',
    star: '<path d="M50 3L64 33L97 37L73 60L80 94L50 77L20 94L27 60L3 37L36 33Z"/>',
    heart: '<path d="M50 91C20 69 5 52 5 33C5 18 17 9 29 9C39 9 47 15 50 24C53 15 61 9 71 9C83 9 95 18 95 33C95 52 80 69 50 91Z"/>'
  };
  const toySVG = (shape, fill) => `<svg viewBox="0 0 100 100" aria-hidden="true"><g fill="${fill}" stroke="#5a3d6b" stroke-width="3" stroke-linejoin="round">${SHAPES[shape]}</g><g fill="#3a2a40"><circle cx="40" cy="52" r="4"/><circle cx="60" cy="52" r="4"/></g><path d="M42 63Q50 71 58 63" fill="none" stroke="#3a2a40" stroke-width="3" stroke-linecap="round"/></svg>`;
  // by level: toys on the rug, how many colors and shapes, what the question asks
  const SORT = [
    { toys: 6, kinds: 3, ask: ['color'] },
    { toys: 6, kinds: 3, ask: ['shape'] },
    { toys: 8, kinds: 4, ask: ['color', 'shape'] },
    { toys: 9, kinds: 4, ask: ['both'] },
    { toys: 12, kinds: 5, ask: ['both'] }
  ];

  function sortRound(lv, n) {
    const cfg = SORT[lv - 1], ask = cfg.ask[n % cfg.ask.length];
    const colors = PP.shuffle(Object.keys(COLORS)).slice(0, cfg.kinds);
    const shapes = PP.shuffle(Object.keys(SHAPES)).slice(0, cfg.kinds);
    const color = colors[0], shape = shapes[0];
    const match = t => (ask === 'shape' || t.color === color) && (ask === 'color' || t.shape === shape);
    const total = PP.rand(2, lv < 3 ? 3 : 4);
    const toys = [];
    for (let i = 0; i < total; i++) {
      toys.push({ color: ask === 'shape' ? PP.pick(colors) : color, shape: ask === 'color' ? PP.pick(shapes) : shape });
    }
    // near misses share one trait with the target
    if (ask === 'both') toys.push({ color, shape: shapes[1] }, { color: colors[1], shape });
    const others = [];
    colors.forEach(c => shapes.forEach(s => { const t = { color: c, shape: s }; if (!match(t)) others.push(t); }));
    while (toys.length < cfg.toys) toys.push(PP.pick(others));
    const text = ask === 'color' ? `Tap all the ${color} toys!`
      : ask === 'shape' ? `Find all the ${shape}s!` : `Find all the ${color} ${shape}s!`;
    return { ask, color, shape, total, text, match, toys: PP.shuffle(toys) };
  }

  function shapes(el, ctx) {
    const id = 'shapes', lv = PP.clamp(ctx.level, 1, 5);
    const { root, top, add, later, spark, win } = stage(el, ctx, id);
    const clue = add(top, 'div', 'clue');
    const rug = add(root, 'div', 'rug');
    const box = add(root, 'div', 'box');
    let n = 0;

    function round() {
      const r = sortRound(lv, n);
      let found = 0, misses = 0;
      clue.innerHTML = r.ask === 'color' ? `<span class="g-shapes-blob" style="background:${COLORS[r.color]}"></span>`
        : toySVG(r.shape, r.ask === 'shape' ? '#fff' : COLORS[r.color]);
      rug.innerHTML = '';
      box.innerHTML = '<span class="g-shapes-label">🧺</span>';
      const buttons = r.toys.map(t => {
        const b = add(rug, 'button', 'toy', toySVG(t.shape, COLORS[t.color]));
        b.setAttribute('aria-label', `${t.color} ${t.shape}`);
        b.onclick = () => {
          if (b.disabled || found >= r.total) return;
          if (!r.match(t)) {
            ctx.wrong(b);
            const hint = ++misses, was = n;
            later(() => {
              if (was !== n || hint !== misses || found >= r.total) return;
              ctx.say(r.text);
              if (misses > 1) buttons.forEach(x => { if (r.match(x.t) && !x.b.disabled) x.b.classList.add('g-shapes-glow'); });
            }, 1100);
            return;
          }
          b.disabled = true;
          b.classList.remove('g-shapes-glow');
          b.classList.add('g-shapes-gone');
          add(box, 'span', 'kept', toySVG(t.shape, COLORS[t.color]));
          if (++found < r.total) { spark(b); PP.speak(String(found)); return; }
          PP.sfx.pop();
          win(b);
          ctx.say(`${PP.pick(PRAISE)} You found all ${r.total}!`);
          later(() => { if (++n < ROUNDS) round(); else ctx.end(); }, 2200);
        };
        return { b, t };
      });
      ctx.say(r.text);
    }
    round();
  }

  PP.addGame({ id: 'letters', name: 'Bubble Letters', emoji: '🫧', color: '#8fd3ff', skill: 'letters', learn: 'Letters and spelling', play: letters });
  PP.addGame({ id: 'pattern', name: 'Pattern Beads', emoji: '📿', color: '#ffb3d9', skill: 'pattern', learn: 'Patterns', play: pattern });
  PP.addGame({ id: 'shapes', name: 'Shape and Color Sort', emoji: '🔷', color: '#b9e88f', skill: 'shapes', learn: 'Shapes and colors', play: shapes });
})();
// END games-learn.js
