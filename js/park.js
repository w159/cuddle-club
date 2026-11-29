window.PP = window.PP || {};
PP.SCREENS = PP.SCREENS || {};

(() => {
  const st = (id, emoji, name, hint, key, n) => ({ id, emoji, name, hint, key, n });
  (PP.STICKERS = PP.STICKERS || []).push(
    st('p-parkpal', '🛝', 'Park Pal', 'Play 5 times at the park', 'park', 5),
    st('p-swingstar', '🌟', 'Swing Star', 'Finish the swings 3 times', 'park:swings', 3),
    st('p-bubblechamp', '🎈', 'Bubble Chaser', 'Finish park bubbles 3 times', 'park:bubbles', 3),
    st('p-fairshare', '🍓', 'Fair Share', 'Share 3 park picnics', 'park:picnic', 3),
    st('p-seeker', '🔍', 'Super Seeker', 'Win hide and seek 3 times', 'park:hide', 3),
    st('p-danceparty', '💃', 'Dance Party', 'Finish 3 dance parties', 'park:dance', 3),
  );

  const MOVES = ['dance', 'jump', 'spin', 'wave', 'roll'];
  const GIGGLES = ['Hee hee!', 'Ha ha!', 'Tee hee!', 'Wheee!'];

  const node = (host, tag, cls, html) => {
    const n = document.createElement(tag);
    n.className = cls;
    if (tag === 'button') n.type = 'button';
    if (html !== undefined) n.innerHTML = html;
    if (host) host.appendChild(n);
    return n;
  };
  const restart = (n, cls) => { n.classList.remove(cls); void n.offsetWidth; n.classList.add(cls); };

  /* ---------- who is at the park ---------- */
  const visitors = [];
  let crew = [];
  // A friendly neighbor pet with a species and name nobody else in the group has.
  const visitor = group => {
    const fresh = PP.SPECIES.filter(s => !group.some(p => p.species === s.id));
    const pet = PP.newPet(PP.pick(fresh.length ? fresh : PP.SPECIES).id);
    const sp = PP.SPECIES.find(s => s.id === pet.species);
    const names = sp.names.filter(n => !group.some(p => p.name === n));
    if (names.length) pet.name = PP.pick(names);
    return pet;
  };
  const gather = () => {
    const cur = PP.cur() || PP.newPet('cat');
    const group = [cur, ...PP.shuffle(PP.S.pets.filter(p => p.id !== cur.id)).slice(0, 2)];
    for (let i = 0; group.length < 3; i++) {
      if (!visitors[i] || group.some(p => p.name === visitors[i].name)) visitors[i] = visitor(group);
      group.push(visitors[i]);
    }
    return group;
  };

  // A pet standing in the scene; x and y are the percent position of its feet.
  const petAt = (host, pet, x, y, tag = 'div') => {
    const n = node(host, tag, 'p-pet', `<div class="p-art">${PP.petSVG(pet, 'happy')}</div>`);
    const art = n.firstElementChild || n;
    if (tag === 'button') n.setAttribute('aria-label', pet.name);
    const at = (px, py) => { n.style.left = px + '%'; n.style.top = py + '%'; };
    at(x, y);
    return {
      pet, el: n, art, at,
      look(mood) { art.innerHTML = PP.petSVG(pet, mood); },
      trick(move) {
        art.classList.remove('wobble', ...MOVES.map(m => 'trick-' + m));
        void art.offsetWidth;
        art.classList.add('trick-' + move);
      },
    };
  };

  const SLIDE_ART = `<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
    <path d="M13 94L23 33M27 94L35 33" stroke="#b5793f" stroke-width="2.4" fill="none"/>
    <path d="M15 82H29M17 71H31M19 60H32M20 50H33M22 41H34" stroke="#e0a45c" stroke-width="2.2"/>
    <path d="M23 33H43M43 33V92" stroke="#7f55d6" stroke-width="2.4" fill="none"/>
    <path d="M40 34C54 40 54 78 74 84H80" stroke="#ff6fb5" stroke-width="9" fill="none" stroke-linecap="round"/>
    <path d="M40 33C54 39 54 77 74 83H80" stroke="#ffb6da" stroke-width="3" fill="none" stroke-linecap="round"/></svg>`;
  const cover = body => `<svg viewBox="0 0 130 120" aria-hidden="true">${body}</svg>`;
  const TREE = cover('<rect x="52" y="76" width="26" height="44" rx="8" fill="#a8703f"/><g fill="#4fbf73"><circle cx="38" cy="62" r="36"/><circle cx="92" cy="62" r="36"/><circle cx="65" cy="40" r="38"/><circle cx="65" cy="72" r="36"/></g><g fill="#ff7b8f"><circle cx="40" cy="52" r="5"/><circle cx="84" cy="44" r="5"/><circle cx="74" cy="82" r="5"/></g>');
  const bush = dot => cover(`<g fill="#62c96a"><circle cx="30" cy="84" r="30"/><circle cx="100" cy="84" r="30"/><circle cx="48" cy="56" r="32"/><circle cx="84" cy="56" r="32"/><rect x="14" y="76" width="102" height="44" rx="18"/></g><g fill="${dot}"><circle cx="38" cy="60" r="7"/><circle cx="88" cy="70" r="7"/><circle cx="60" cy="92" r="7"/><circle cx="104" cy="98" r="6"/></g>`);
  const HIDE_SLIDE = cover('<rect x="14" y="40" width="100" height="80" rx="10" fill="#ffd966"/><path d="M6 46L64 10L122 46Z" fill="#a97dff"/><path d="M32 52C76 56 62 104 120 104" stroke="#ff6fb5" stroke-width="30" fill="none" stroke-linecap="round"/><path d="M32 46C80 50 70 96 120 96" stroke="#ffb6da" stroke-width="7" fill="none" stroke-linecap="round"/>');

  /* ---------- activities: each gets a kit, builds into kit.play, calls kit.finish ---------- */
  const swings = k => {
    const GOAL = 8;
    k.play.innerHTML = '<div class="p-frame"></div><div class="p-swing"><div class="p-seat"></div></div>';
    const swing = k.$('.p-swing'), rider = petAt(swing, k.pets[0], 50, 100);
    const fans = [petAt(k.play, k.pets[1], 11, 98), petAt(k.play, k.pets[2], 89, 98)];
    const btn = node(k.play, 'button', 'p-action p-push', '🤚 Push!');
    const score = node(k.play, 'span', 'p-score', '⭐ 0 / ' + GOAL);
    let amp = 12, phase = 0, counted = -1, big = 0, then = null, raf = 0, nagged = 0;
    const ready = () => Math.sin(phase) > 0.35 && Math.floor(phase / (2 * Math.PI)) !== counted;
    const step = now => {
      const dt = then === null ? 16 : PP.clamp(now - then, 0, 50); then = now;
      phase += dt * 2 * Math.PI / 2400;
      amp = Math.max(12, amp - dt * 0.0003);
      swing.style.transform = `rotate(${(amp * Math.sin(phase)).toFixed(2)}deg)`;
      btn.classList.toggle('p-ready', ready());
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    PP.onLeave(() => cancelAnimationFrame(raf));
    k.play.onpointerdown = () => {
      if (big >= GOAL) return;
      if (!ready()) {
        amp = Math.min(44, amp + 1);
        PP.sfx.pop();
        if (Date.now() - nagged > 4000) { nagged = Date.now(); k.say('Wait for the swing to come back, then push!'); }
        return;
      }
      counted = Math.floor(phase / (2 * Math.PI));
      amp = Math.min(44, amp + 5);
      big++;
      score.textContent = `⭐ ${big} / ${GOAL}`;
      k.giggle(rider);
      k.say(`Wheee! ${big}!`);
      rider.look('joy');
      k.later(() => rider.look('happy'), 900);
      fans[big % 2].trick('jump');
      if (big >= GOAL) k.finish('Eight big swings! You are a super pusher!');
    };
    k.say(`${k.pets[0].name} is on the swing! Tap to push when the swing comes back to you.`);
  };

  const slide = k => {
    k.play.innerHTML = `<div class="p-slideart">${SLIDE_ART}</div><div class="p-leaves">🍂🍁🍂<br>🍁🍂🍁🍂</div>`;
    const homes = [44, 61, 91], homeY = [99, 99, 72];
    const turns = new Set();
    let busy = false;
    const riders = k.pets.map((pet, i) => {
      const r = petAt(k.play, pet, homes[i], homeY[i], 'button');
      r.el.onclick = () => ride(r, i);
      return r;
    });
    const ride = (r, i) => {
      if (busy) return;
      if (turns.has(i)) {
        k.giggle(r); r.trick('wave');
        k.say(`${r.pet.name} had a turn! Tap a friend who is waiting.`);
        return;
      }
      busy = true; turns.add(i);
      r.el.classList.add('p-riding');
      // [x, y, ms, easing, what happens on arrival]
      const path = [
        [20, 94, 500, 'ease-in-out', () => k.say('Climb, climb, climb!')],
        [23, 73, 450, 'ease-out', PP.sfx.pop],
        [27, 52, 450, 'ease-out', PP.sfx.pop],
        [31, 34, 450, 'ease-out', PP.sfx.pop],
        [41, 34, 600, 'ease-in-out', () => { r.look('joy'); k.say('Wheee!'); PP.sfx.sparkle(); }],
        [52, 56, 300, 'ease-in'],
        [62, 76, 220, 'linear'],
        [75, 84, 200, 'linear'],
        [80, 97, 220, 'ease-out', () => {
          PP.sfx.splash(); r.trick('jump'); k.giggle(r);
          ['🍂', '🍁', '🍂'].forEach((leaf, n) => k.burst(r.el, leaf, (n - 1) * 60));
          k.say(`${turns.size} ${turns.size === 1 ? 'slide' : 'slides'}!`);
        }],
      ];
      const next = n => {
        if (n < path.length) {
          const [x, y, ms, ease, then] = path[n];
          r.el.style.transition = `left ${ms}ms ${ease}, top ${ms}ms ${ease}`;
          r.at(x, y);
          // Linger in the leaf pile before walking back.
          k.later(() => {
            if (then) then();
            if (n === path.length - 1) k.later(() => next(n + 1), 1300);
            else next(n + 1);
          }, ms);
          return;
        }
        r.look('happy');
        r.el.classList.remove('p-riding');
        r.at(homes[i], homeY[i]);
        r.el.classList.add('p-had');
        busy = false;
        if (turns.size === riders.length) k.finish(`Everybody had a turn! We counted ${turns.size} slides!`);
      };
      next(0);
    };
    k.say('Tap a friend to climb the ladder and slide down!');
  };

  const seesaw = k => {
    const GOAL = 10;
    k.play.innerHTML = '<div class="p-plank"></div><div class="p-pivot"></div>';
    const plank = k.$('.p-plank');
    const sides = [petAt(plank, k.pets[0], 13, 0), petAt(plank, k.pets[1], 87, 0)];
    petAt(k.play, k.pets[2], 50, 68);
    const score = node(k.play, 'span', 'p-score', '⭐ 0 / ' + GOAL);
    let up = 0, count = 0, busy = false;
    const zones = [0, 1].map(i => {
      const z = node(k.play, 'button', 'p-zone p-zone' + i, '<span>👇</span>');
      z.setAttribute('aria-label', `Bounce ${sides[i].pet.name}`);
      z.onclick = () => tap(i);
      return z;
    });
    const tilt = () => {
      plank.style.transform = `rotate(${up === 0 ? 12 : -12}deg)`;
      zones.forEach((z, i) => z.classList.toggle('p-ready', i === up));
    };
    const tap = i => {
      if (busy || count >= GOAL) return;
      if (i !== up) {
        PP.sfx.oops(); restart(sides[i].art, 'wobble');
        k.say('Tap the friend who is up high!');
        return;
      }
      busy = true; count++; up = 1 - up;
      tilt();
      const flyer = sides[up];
      flyer.trick('jump'); flyer.look('joy');
      k.giggle(flyer);
      score.textContent = `⭐ ${count} / ${GOAL}`;
      k.say(`${count}!`);
      k.later(() => { busy = false; flyer.look('happy'); }, 650);
      if (count >= GOAL) k.finish('Ten bouncy bounces! Up and down, up and down!');
    };
    tilt();
    k.say(`Seesaw time! Tap the friend who is up high.`);
  };

  const bubbles = k => {
    const GOAL = 20, me = PP.S.settings.childName || 'Briar';
    const pets = k.pets.map((p, i) => petAt(k.play, p, [52, 71, 89][i], 99));
    const wand = node(k.play, 'button', 'p-action p-wand p-ready', '🪄 Blow!');
    const score = node(k.play, 'span', 'p-score', '🫧 0 / ' + GOAL);
    const live = [];
    let pops = 0;
    const pop = (b, jumper) => {
      const i = live.indexOf(b);
      if (i < 0 || pops >= GOAL) return;
      live.splice(i, 1);
      k.burst(b, '💦');
      b.remove();
      pops++;
      PP.sfx.pop();
      score.textContent = `🫧 ${pops} / ${GOAL}`;
      const friend = jumper || PP.pick(pets);
      friend.trick('jump');
      if (pops % 5 === 0) k.giggle(friend);
      k.say(jumper ? `${jumper.pet.name} got one! ${pops}!` : `${pops}!`);
      if (pops >= GOAL) k.finish(`Twenty pops! ${me} and the pets popped them all!`);
    };
    wand.onclick = () => {
      if (pops >= GOAL) return;
      PP.sfx.sparkle();
      for (let i = 0; i < 4 && live.length < 14; i++) {
        const b = node(k.play, 'button', 'p-bubble');
        b.setAttribute('aria-label', 'Pop the bubble');
        b.style.left = (3 + i * 22 + PP.rand(0, 14)) + '%';
        b.style.top = PP.rand(48, 66) + '%';
        b.style.animationDuration = PP.rand(7, 10) + 's';
        b.onpointerdown = b.onclick = () => pop(b);
        live.push(b);
        k.later(() => { const n = live.indexOf(b); if (n >= 0) { live.splice(n, 1); b.remove(); } }, 10000);
      }
    };
    // The pets help now and then, but the child does most of the popping.
    k.every(() => { if (live.length > 1) pop(live[0], PP.pick(pets)); }, 5000);
    k.say(`Tap the wand to blow bubbles. Then ${me}, pop them!`);
  };

  const picnic = k => {
    const [n, total] = [[2, 4], [3, 6], [3, 9], [3, 12], [3, 15]][PP.difficulty('count') - 1];
    k.play.innerHTML = '<div class="p-picnic"><div class="p-basket"></div><div class="p-friends"></div></div>';
    const basket = k.$('.p-basket'), row = k.$('.p-friends');
    let held = null, missed = false, over = false;
    const hold = s => {
      if (held) held.classList.remove('on');
      held = s;
      if (s) s.classList.add('on');
    };
    const addSnack = () => {
      const s = node(basket, 'button', 'p-snack', '🍓');
      s.setAttribute('aria-label', 'Strawberry');
      s.onclick = () => { if (over) return; hold(s); PP.sfx.pop(); k.say('Now tap a plate!'); };
    };
    const friends = k.pets.slice(0, n).map(pet => {
      const col = node(row, 'div', 'p-friend');
      const who = petAt(col, pet, 0, 0);
      const plate = node(col, 'button', 'p-plate');
      const num = node(col, 'b', 'p-num');
      const back = node(col, 'button', 'p-return', '↩️');
      back.setAttribute('aria-label', `Take one back from ${pet.name}`);
      const f = { pet, who, plate, num, back, count: 0 };
      plate.setAttribute('aria-label', `${pet.name}'s plate`);
      plate.onclick = () => {
        if (over) return;
        if (!held) { restart(plate, 'wobble'); k.say('Tap a strawberry first!'); return; }
        held.remove(); held = null;
        f.count++;
        show(f);
        PP.sfx.munch(); restart(plate, 'bounce');
        k.say(`${pet.name} has ${f.count}.`);
        if (!basket.children.length) k.later(check, 1300);
      };
      back.onclick = () => {
        if (over || !f.count) return;
        f.count--;
        show(f);
        addSnack();
        PP.sfx.pop();
        k.say(`${pet.name} gave one back. Now ${pet.name} has ${f.count}.`);
      };
      return f;
    });
    const show = f => {
      f.plate.innerHTML = '<span>🍓</span>'.repeat(f.count);
      f.num.textContent = f.count;
      f.back.disabled = !f.count;
    };
    const check = () => {
      if (over || basket.children.length) return;
      const most = friends.reduce((a, b) => b.count > a.count ? b : a);
      const least = friends.reduce((a, b) => b.count < a.count ? b : a);
      if (most.count !== least.count) {
        if (!missed) PP.result('count', false);
        missed = true;
        PP.sfx.oops(); restart(most.plate, 'wobble'); restart(least.plate, 'wobble');
        k.say(`Hmm. ${most.pet.name} has ${most.count} and ${least.pet.name} has ${least.count}. Take one back from ${most.pet.name} and give it to ${least.pet.name}.`);
        return;
      }
      over = true;
      if (!missed) PP.result('count', true);
      friends.forEach(f => { f.who.look('eat'); f.who.trick('jump'); });
      PP.sfx.munch();
      k.finish(`Fair share! ${total} strawberries for ${n} friends is ${most.count} each!`);
    };
    friends.forEach(show);
    for (let i = 0; i < total; i++) addSnack();
    k.say(`Picnic time! Share ${total} strawberries so each friend gets the same. Tap a strawberry, then tap a plate.`);
  };

  const hide = k => {
    const SPOTS = [[17, 52, TREE, 'tree'], [50, 48, HIDE_SLIDE, 'slide'], [83, 52, TREE, 'tree'],
      [17, 97, bush('#ff8fc8'), 'pink bush'], [50, 97, bush('#ffd966'), 'yellow bush'], [83, 97, bush('#b48cff'), 'purple bush']];
    const spots = SPOTS.map(([x, y, art, name]) => {
      const b = node(k.play, 'button', 'p-spot', `<div class="p-hider"></div><div class="p-cover">${art}</div>`);
      b.style.left = x + '%'; b.style.top = y + '%';
      b.setAttribute('aria-label', `Look behind the ${name}`);
      const spot = { b, name, pet: null, found: false, hider: b.firstElementChild || b };
      b.onclick = () => look(spot);
      return spot;
    });
    PP.shuffle(spots).slice(0, k.pets.length).forEach((s, i) => {
      s.pet = k.pets[i];
      s.hider.innerHTML = PP.petSVG(s.pet, 'happy');
    });
    const score = node(k.play, 'span', 'p-score', `👀 0 / ${k.pets.length}`);
    let found = 0;
    const hidden = () => spots.filter(s => s.pet && !s.found);
    const peek = () => {
      const s = PP.pick(hidden());
      if (!s) return;
      s.b.classList.add('p-peek');
      k.later(() => s.b.classList.remove('p-peek'), 1100);
    };
    const look = s => {
      if (s.found) { PP.sfx.voice(s.pet.species); restart(s.b, 'bounce'); return; }
      if (!s.pet) {
        PP.sfx.oops(); restart(s.b, 'wobble'); k.burst(s.b, '🦋');
        k.say(`Just a butterfly behind the ${s.name}! Watch for someone peeking.`);
        k.later(peek, 700);
        return;
      }
      s.found = true; found++;
      s.hider.innerHTML = PP.petSVG(s.pet, 'joy');
      s.b.classList.add('p-found');
      score.textContent = `👀 ${found} / ${k.pets.length}`;
      PP.sfx.yay(); PP.sfx.voice(s.pet.species); k.burst(s.b, PP.pick(GIGGLES));
      k.say(`Found you, ${s.pet.name}!`);
      if (found === k.pets.length) k.finish('You found everybody! What a great seeker!');
    };
    k.every(peek, 2600);
    k.say('Hide and seek! Your friends are hiding. Tap a hiding spot to find them.');
  };

  const dance = k => {
    const BEATS = 72, TUNE = [0, 2, 4, 2, 5, 4, 2, 4, 0, 3, 5, 3, 7, 5, 4, 2];
    k.play.innerHTML = '<div class="p-disco"><i></i><i></i><i></i><i></i></div><div class="p-ball">🪩</div><div class="p-timer"><i></i></div>';
    const bar = k.$('.p-timer > i');
    const dancers = k.pets.map((pet, i) => {
      const d = petAt(k.play, pet, [19, 50, 81][i], i === 1 ? 96 : 82, 'button');
      let move = i;
      d.el.classList.add('p-dancer');
      d.look('joy');
      d.trick(MOVES[move]);
      d.el.onclick = () => {
        move = (move + 1) % MOVES.length;
        d.trick(MOVES[move]);
        k.giggle(d);
      };
      return d;
    });
    let beat = 0;
    const stop = k.every(() => {
      PP.sfx.note(TUNE[beat % TUNE.length]);
      if (beat % 2 === 0) PP.sfx.pop();
      if (beat % 4 === 0) k.burst(PP.pick(dancers).el, PP.pick(['🎵', '🎶', '⭐', '💖']));
      if (beat % 24 === 23) PP.confetti();
      beat++;
      bar.style.width = (100 * beat / BEATS) + '%';
      if (beat >= BEATS) { stop(); k.finish('What a dance party! Everybody has happy feet!'); }
    }, 420);
    k.say('Dance party! Tap a friend to change their dance move.');
  };

  const ACTIVITIES = [
    { id: 'swings', name: 'Swings', emoji: '🎠', hearts: 3, color: '#ffd1e8', play: swings },
    { id: 'slide', name: 'Slide', emoji: '🛝', hearts: 2, color: '#ffe3a3', play: slide },
    { id: 'seesaw', name: 'Seesaw', emoji: '⚖️', hearts: 2, color: '#d9ccff', play: seesaw },
    { id: 'bubbles', name: 'Bubbles', emoji: '🫧', hearts: 3, color: '#c4ecff', play: bubbles },
    { id: 'picnic', name: 'Picnic', emoji: '🧺', hearts: 4, color: '#ffd9c2', play: picnic },
    { id: 'hide', name: 'Hide and Seek', emoji: '🌳', hearts: 3, color: '#c9f2cf', play: hide },
    { id: 'dance', name: 'Dance Party', emoji: '💃', hearts: 4, color: '#ffc7f2', play: dance },
  ];

  /* ---------- the screen: route 'park', arg is an activity id ---------- */
  PP.SCREENS.park = (app, id) => {
    const act = ACTIVITIES.find(a => a.id === id);
    const cur = PP.cur();
    if (!act || !crew.length || (cur && crew[0].id !== cur.id)) crew = gather();
    app.innerHTML = `<div class="p-park ${act ? 'p-in p-' + act.id + '-on' : 'p-hub'}">
      <div class="p-top"><button type="button" class="p-btn p-back" aria-label="Back to the park">⬅️</button>
        <div class="p-line" aria-live="polite"></div>
        <button type="button" class="p-btn p-voice" aria-label="Hear it again">🔊</button></div>
      <div class="p-scene"><div class="p-sun">🌞</div><div class="p-cloud p-c1"></div><div class="p-cloud p-c2"></div><div class="p-cloud p-c3"></div>
        <div class="p-trees"><span>🌳</span><span>🌲</span><span>🌳</span></div><div class="p-flowers">🌷 🌼 🌸 🌻 🌷 🌼</div>
        <div class="p-play"></div><div class="p-party"></div></div>
      <div class="p-menu"></div></div>`;
    const q = sel => PP.$(sel, app);
    const play = q('.p-play'), line = q('.p-line'), party = q('.p-party'), back = q('.p-back');
    let last = '', alive = true, over = false;
    const timeouts = [], intervals = [];
    PP.onLeave(() => { alive = false; timeouts.forEach(clearTimeout); intervals.forEach(clearInterval); });
    back.hidden = !act;
    back.onclick = () => { PP.sfx.pop(); PP.go('park'); };
    q('.p-voice').onclick = () => PP.speak(last);

    const later = (fn, ms) => timeouts.push(setTimeout(() => { if (alive) fn(); }, ms));
    const say = text => {
      if (!alive || over) return;
      last = text; line.textContent = text; PP.speak(text);
    };
    const burst = (target, text, dx = 0) => {
      const a = play.getBoundingClientRect(), r = target.getBoundingClientRect();
      PP.fx(play, r.left - a.left + r.width / 2 + dx, r.top - a.top + r.height / 3, text);
    };

    if (!act) {
      crew.forEach((pet, i) => {
        const friend = petAt(play, pet, [22, 50, 78][i], i === 1 ? 97 : 89, 'button');
        friend.el.onclick = () => {
          friend.trick(PP.pick(MOVES));
          PP.sfx.voice(pet.species);
          burst(friend.el, PP.pick(GIGGLES));
          say(`${pet.name} says hi!`);
        };
      });
      ACTIVITIES.forEach(a => {
        const b = node(q('.p-menu'), 'button', 'p-card', `<span>${a.emoji}</span><b>${a.name}</b>`);
        b.style.background = a.color;
        b.onclick = () => { PP.sfx.pop(); PP.go('park', a.id); };
      });
      say(`Welcome to the park! ${crew[1].name} and ${crew[2].name} came to play. Pick something fun!`);
      return;
    }

    const kit = {
      play, pets: crew, say, later, burst,
      $: sel => PP.$(sel, play),
      // Returns a function that stops this repeating timer early.
      every(fn, ms) {
        const t = setInterval(() => { if (alive && !over) fn(); }, ms);
        intervals.push(t);
        return () => clearInterval(t);
      },
      giggle(friend) {
        PP.sfx.voice(friend.pet.species);
        burst(friend.el, PP.pick(GIGGLES));
      },
      // The cheerful ending: lets the last move play out, then celebrates once.
      finish(message, delay = 1600) {
        later(() => {
          if (over) return;
          const text = `${message} You earned ${act.hearts} hearts!`;
          say(text);
          over = true;
          play.classList.add('p-done');
          party.innerHTML = `<div class="p-win"><div class="p-winpets">${crew.map(p => `<div class="bounce">${PP.petSVG(p, 'joy')}</div>`).join('')}</div>
            <h3>Hooray!</h3><p>${PP.esc(message)}</p>
            <button type="button" class="big p-again">🔁 Again</button> <button type="button" class="big p-more">🛝 More park fun</button></div>`;
          PP.$('.p-again', party).onclick = () => PP.go('park', act.id);
          PP.$('.p-more', party).onclick = () => PP.go('park');
          PP.confetti();
          PP.sfx.yay();
          PP.reward(act.hearts);
          crew.filter(p => PP.S.pets.includes(p)).forEach(p => { PP.bump(p, 'fun', 15); PP.love(p, 2); });
          PP.track('park');
          PP.track('park:' + act.id);
        }, delay);
      },
    };
    act.play(kit);
  };
})();
// END park.js
