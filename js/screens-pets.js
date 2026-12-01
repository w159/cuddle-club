window.PP = window.PP || {};
// Screens: home, adopt, design, dress, care. Defines only; DOM is touched when a screen renders.
(() => {
  PP.SCREENS = PP.SCREENS || {};
  const MAX_PETS = 12;
  const SLOTS = [['hat', '🎀', 'Hats'], ['face', '👓', 'Faces'], ['neck', '💎', 'Necks'], ['body', '👕', 'Clothes']];
  const STATS = [['food', '🍎', 'Tummy'], ['clean', '🫧', 'Clean'], ['fun', '🎈', 'Happy'], ['sleep', '⚡', 'Energy']];
  const ACTS = [['feed', '🍽️', 'Feed'], ['bath', '🛁', 'Bath'], ['brush', '🪮', 'Brush'], ['nap', '🌙', 'Nap'], ['tricks', '🎪', 'Tricks'], ['fact', '💡', 'Fact'], ['silly', '🤪', 'Silly'], ['joke', '😂', 'Joke']];
  const TRICKS = [['spin', 2, '🌀', 'Spin'], ['jump', 3, '🦘', 'Jump'], ['dance', 4, '💃', 'Dance'], ['roll', 5, '🤸', 'Roll over'], ['wave', 6, '👋', 'Wave']];
  const BASICS = [['🥛', 'milk'], ['🍪', 'cookie'], ['🧁', 'cupcake'], ['🍌', 'banana'], ['🥪', 'sandwich'], ['🧀', 'cheese']];
  const NEEDS = {
    food: ["I'm hungry! Can I have a snack?", 'feed'], clean: ['I need a bath!', 'bath'],
    fun: ["Let's play! Brush me or ask for a trick!", 'brush'], sleep: ["I'm sleepy... nap time?", 'nap']
  };
  let dressTab = 'hat';

  const species = p => PP.SPECIES.find(s => s.id === p.species) || PP.SPECIES[0];
  const svg = (p, mood) => PP.petSVG(p, mood || PP.moodOf(p));
  const opt = (k, v, label, on) => `<button class="opt${on ? ' on' : ''}" data-k="${k}" data-v="${v}">${label}</button>`;
  const swatches = (k, list, val) => `<div class="sw">${list.map((c, i) => `<button class="${c === val ? 'on' : ''}" style="background:${c}" data-k="${k}" data-v="${c}" aria-label="color ${i + 1}"></button>`).join('')}</div>`;
  const stage = (p, mood) => `<div class="stage s-preview"><div class="bubble" id="say"></div><div class="s-pet" id="s-pet">${svg(p, mood)}</div></div>`;
  const draw = (p, mood) => { const el = PP.$('#s-pet'); if (el) el.innerHTML = svg(p, mood); };
  const markOn = btn => { PP.$$(`[data-k="${btn.dataset.k}"]`).forEach(b => b.classList.toggle('on', b === btn)); };

  // Timers that die with the screen.
  function timers() {
    const ids = new Set();
    PP.onLeave(() => ids.forEach(clearTimeout));
    return (fn, ms) => { const id = setTimeout(() => { ids.delete(id); fn(); }, ms); ids.add(id); return id; };
  }

  function needPet(app) {
    if (PP.cur()) return false;
    app.innerHTML = '<div class="s-empty"><div class="s-big-emoji">🐾</div><h2>Adopt a friend first!</h2><button class="big" id="s-go-adopt">Meet the animals</button></div>';
    PP.$('#s-go-adopt', app).onclick = () => PP.go('adopt');
    return true;
  }

  PP.SCREENS.home = app => {
    const S = PP.S, art = (S.art || []).filter(u => /^data:image\//.test(u));
    const cards = S.pets.map(p => `<div class="s-card${p.id === S.cur ? ' on' : ''}">
      <button class="s-cardmain" data-pet="${PP.esc(p.id)}">${svg(p)}<span class="s-name">${species(p).emoji} ${PP.esc(p.name)}</span></button>
      <span class="s-badge" title="Friend level">⭐ ${PP.level(p)}</span>
      <button class="s-pencil" data-edit="${PP.esc(p.id)}" aria-label="Change how ${PP.esc(p.name)} looks">✏️</button></div>`).join('');
    const add = S.pets.length < MAX_PETS ? '<button class="s-card s-add" id="s-add"><b>+</b><span>New pet</span></button>' : '';
    app.innerHTML = `<div id="s-loveh"></div><div id="s-jobsh"></div><h2 class="s-title">🏡 My Pet Family</h2><div class="s-grid">${cards}${add}</div>
      <section class="s-fridge"><h3>🧲 Our fridge</h3><div class="s-fridge-row">${art.length
        ? art.map((u, i) => `<button class="s-paint" data-art="${i}" aria-label="Painting ${i + 1}"><img src="${PP.esc(u)}" alt="Painting ${i + 1}"></button>`).join('')
        : '<button class="s-paint s-paint-empty" id="s-paint">🎨<span>Paint a picture to hang here!</span></button>'}</div></section>`;
    PP.$$('[data-pet]', app).forEach(b => b.onclick = () => {
      S.cur = b.dataset.pet; PP.save(); PP.sfx.voice(PP.cur().species); PP.go('care');
    });
    PP.$$('[data-edit]', app).forEach(b => b.onclick = () => { PP.sfx.pop(); PP.go('design', b.dataset.edit); });
    PP.$$('[data-art]', app).forEach(b => b.onclick = () => {
      PP.sfx.sparkle(); PP.speak('What a beautiful painting!');
      const url = art[b.dataset.art], buttons = [{ label: 'So pretty! 💖' }];
      if (PP.paintOpen) buttons.unshift({ label: '🎨 Paint on it', cls: 'opt', onClick: () => { PP.paintOpen(url); } });
      PP.modal({ html: `<img class="s-bigpaint" src="${PP.esc(url)}" alt="Painting">`, dismissable: true, buttons });
    });
    if (add) PP.$('#s-add', app).onclick = () => { PP.sfx.pop(); PP.go('adopt'); };
    if (!art.length) PP.$('#s-paint', app).onclick = () => PP.go('game', 'paint');
    if (PP.loveHome) PP.loveHome(PP.$('#s-loveh', app));
    if (PP.jobsHome) PP.jobsHome(PP.$('#s-jobsh', app));
  };

  PP.SCREENS.adopt = app => {
    const full = PP.S.pets.length >= MAX_PETS;
    const samples = PP.SPECIES.map(s => PP.newPet(s.id));
    app.innerHTML = `<h2 class="s-title">🐾 Who wants a home?</h2>${full ? '<p class="s-hint">Your house is full! 12 friends live here.</p>' : ''}
      <div class="s-grid s-adopt">${PP.SPECIES.map((s, i) => `<button class="s-card s-adoptcard" data-i="${i}" ${full ? 'disabled' : ''}>${PP.petSVG(samples[i], 'happy')}<span class="s-name">${s.emoji} ${PP.esc(s.name)}</span></button>`).join('')}</div>`;
    PP.$$('[data-i]', app).forEach(b => b.onclick = () => {
      if (PP.S.pets.length >= MAX_PETS) return;
      const p = samples[b.dataset.i];
      PP.S.pets.push(p); PP.S.cur = p.id; PP.save();
      PP.sfx.voice(p.species); PP.confetti(); PP.go('design', p.id);
      PP.say(`Hi! I'm ${p.name}! Thank you for adopting me!`);
      PP.track('adopt'); PP.track('adopt:' + p.species);
    });
    PP.speak('Who wants a home? Tap a friend!');
  };

  PP.SCREENS.design = (app, id) => {
    if (needPet(app)) return;
    const p = PP.S.pets.find(x => x.id === id) || PP.cur(), sp = species(p);
    PP.S.cur = p.id; PP.save();
    const plain = () => p.pattern === 'solid' || p.pattern === 'tuxedo';
    app.innerHTML = `<div class="s-split">${stage(p, 'happy')}<div class="s-panel" data-scroll-ok>
      <h3>📛 Name</h3><input id="s-nm" maxlength="14" autocomplete="off" value="${PP.esc(p.name)}" aria-label="Pet name">
      <h3>🎂 Age</h3><div class="opts">${opt('age', 'baby', '🍼 ' + PP.esc(sp.baby), p.age === 'baby')}${opt('age', 'grown', sp.emoji + ' ' + PP.esc(sp.name), p.age === 'grown')}</div>
      <h3>🎨 Fur color</h3>${swatches('fur', PP.FUR, p.fur)}
      <h3>🐆 Pattern</h3><div class="opts">${PP.PATTERNS.map(v => opt('pattern', v, PP.PNAME[v] || v, p.pattern === v)).join('')}</div>
      <div id="s-fur2" ${plain() ? 'hidden' : ''}><h3>🖌️ Pattern color</h3>${swatches('fur2', PP.FUR, p.fur2)}</div>
      <h3>👀 Eye color</h3>${swatches('eyes', PP.EYES, p.eyes)}
      <div class="s-row"><button class="big" id="s-rnd">🎲 Surprise me!</button><button class="big" id="s-done">💖 All done!</button></div>
      ${PP.S.pets.length > 1 ? '<button class="opt s-remove" id="s-del">👋 Say goodbye</button>' : ''}</div></div>`;
    PP.$$('[data-k]', app).forEach(b => b.onclick = () => {
      p[b.dataset.k] = b.dataset.v; markOn(b); PP.$('#s-fur2', app).hidden = plain();
      draw(p, 'joy'); PP.sfx.pop(); PP.save();
      if (b.dataset.k === 'pattern') PP.speak(PP.PNAME[p.pattern] || p.pattern);
      if (b.dataset.k === 'age') PP.speak(p.age === 'baby' ? sp.baby : sp.name);
    });
    const nm = PP.$('#s-nm', app);
    nm.oninput = () => { p.name = nm.value.slice(0, 14).trim() || sp.name; PP.save(); };
    nm.onchange = () => PP.say(`Hi! I'm ${p.name}!`);
    PP.$('#s-rnd', app).onclick = () => {
      const r = PP.newPet(p.species);
      ['fur', 'fur2', 'pattern', 'eyes', 'age'].forEach(k => p[k] = r[k]);
      PP.save(); PP.go('design', p.id); PP.sfx.sparkle(); PP.say('Ta-da!');
    };
    PP.$('#s-done', app).onclick = () => { PP.sfx.chime(); PP.go('care'); };
    const del = PP.$('#s-del', app);
    if (del && PP.S.pets.length > 1) del.onclick = () => {
      const q = `Say goodbye to ${p.name}? ${p.name} will go to live somewhere else.`;
      PP.speak(q);
      PP.modal({ html: `<p class="s-modaltext">${PP.esc(q)}</p>`, dismissable: true, buttons: [
        { label: `Keep ${p.name} 💖` },
        { label: 'Goodbye', cls: 'ghost', onClick: () => {
          if (PP.S.pets.length < 2) return;
          PP.S.pets = PP.S.pets.filter(x => x !== p); PP.S.cur = PP.S.pets[0].id; PP.save(); PP.go('home');
        } }] });
    };
  };

  PP.SCREENS.dress = app => {
    if (needPet(app)) return;
    const p = PP.cur(), later = timers();
    app.innerHTML = `<div class="s-split">${stage(p)}<div class="s-panel" data-scroll-ok>
      <div class="opts s-tabs">${SLOTS.map(([k, e, l]) => `<button class="opt" data-tab="${k}">${e} ${l}</button>`).join('')}</div>
      <div class="s-items" id="s-items"></div><h3>🌈 Outfit color</h3>${swatches('outfit', PP.OUTFIT, p.outfit)}
      <button class="big" id="s-rd">✨ Surprise outfit</button></div></div>`;
    let calm;
    const show = line => {
      draw(p, 'joy'); clearTimeout(calm); calm = later(() => draw(p), 900);
      PP.save(); PP.say(line); PP.track('dress');
    };
    const grid = () => {
      PP.$$('[data-tab]', app).forEach(b => b.classList.toggle('on', b.dataset.tab === dressTab));
      const box = PP.$('#s-items', app);
      box.innerHTML = PP.ITEMS[dressTab].map(it => {
        const open = PP.owns(it.id, it.cost);
        return `<button class="s-item${p[dressTab] === it.id ? ' on' : ''}${open ? '' : ' s-locked'}" data-item="${it.id}" aria-label="${PP.esc(it.name)}${open ? '' : ', costs ' + it.cost + ' hearts'}">
          ${it.id === 'none' ? '<b class="s-none">🚫</b>' : PP.petSVG({ ...p, [dressTab]: it.id }, 'happy')}<span>${PP.esc(it.name)}</span>${open ? '' : `<em class="s-price">🔒 ${it.cost}💖</em>`}</button>`;
      }).join('');
      PP.$$('[data-item]', box).forEach(b => b.onclick = () => {
        const it = PP.ITEMS[dressTab].find(x => x.id === b.dataset.item);
        PP.sfx.pop();
        if (!PP.owns(it.id, it.cost)) return PP.go('shop', it.id);
        p[dressTab] = it.id; grid();
        show(it.id === 'none' ? 'All natural!' : `${it.name}! ${PP.pick(['Do I look cute?', 'So pretty!', 'I love it!', 'Fancy!'])}`);
      });
    };
    PP.$$('[data-tab]', app).forEach(b => b.onclick = () => { dressTab = b.dataset.tab; PP.sfx.pop(); PP.speak(SLOTS.find(s => s[0] === dressTab)[2]); grid(); });
    PP.$$('[data-k="outfit"]', app).forEach(b => b.onclick = () => { p.outfit = b.dataset.v; markOn(b); PP.sfx.pop(); grid(); show('What a nice color!'); });
    PP.$('#s-rd', app).onclick = () => {
      SLOTS.forEach(([k]) => p[k] = PP.pick(PP.ITEMS[k].filter(it => PP.owns(it.id, it.cost))).id);
      p.outfit = PP.pick(PP.OUTFIT);
      PP.$$('[data-k="outfit"]', app).forEach(b => b.classList.toggle('on', b.dataset.v === p.outfit));
      PP.sfx.sparkle(); grid(); show('Party time!');
    };
    grid();
  };

  function roomHTML() {
    const S = PP.S, room = PP.ROOMS.find(r => r.id === S.room.theme) || PP.ROOMS[0];
    const decor = Object.values(S.room.decor || {}).map(id => {
      const d = PP.DECOR.find(x => x.id === id);
      return d ? `<span class="s-decor s-slot-${d.slot}" title="${PP.esc(d.name)}">${d.emoji}</span>` : '';
    }).join('');
    return `<div class="s-wall" style="background:${PP.esc(room.wall)}"></div><div class="s-floor" style="background:${PP.esc(room.floor)}"></div>${decor}`;
  }

  PP.SCREENS.care = app => {
    if (needPet(app)) return;
    const p = PP.cur(), sp = species(p), later = timers();
    let mode = null, needed = false, progress = 0, lastRub = 0, lastPet = 0, lastLove = 0, lastNeed = 0, napT = 0, napGain = 0, calm = 0, tricking = false, stopSilly = null;
    app.innerHTML = `<div class="s-split"><div class="stage s-room" id="s-st">${roomHTML()}
        <div class="s-night" aria-hidden="true"><span>🌙</span><i>✦</i><i>✧</i><i>✦</i></div>
        <div class="bubble" id="say"></div><div class="s-petpos"><div class="s-pet" id="s-pet">${svg(p)}</div></div><div class="s-foam" id="s-foam"></div></div>
      <div class="s-panel" data-scroll-ok><div class="s-who"><h2>${sp.emoji} ${PP.esc(p.name)}</h2><span class="s-level" id="s-level"></span></div>
        <div class="s-bar s-lovebar"><i id="s-love"></i></div>
        <div class="s-meters">${STATS.map(([k, e, l]) => `<div class="s-meter"><span>${e} ${l}</span><div class="s-bar"><i id="s-m-${k}"></i></div></div>`).join('')}</div>
        <div class="s-acts">${ACTS.map(([k, e, l]) => `<button class="s-act" data-a="${k}"><b>${e}</b><span>${l}</span></button>`).join('')}</div>
        <div class="s-sub" id="s-sub"><p class="s-hint">Tap ${PP.esc(p.name)} to give cuddles! 💕</p></div></div></div>`;
    const st = PP.$('#s-st', app), sub = PP.$('#s-sub', app), foam = PP.$('#s-foam', app);

    const meters = () => {
      STATS.forEach(([k]) => {
        const v = Math.round(p.stats[k]), bar = PP.$('#s-m-' + k, app);
        if (bar) { bar.style.width = v + '%'; bar.className = v < 30 ? 's-low' : v < 60 ? 's-mid' : 's-high'; }
      });
      const lv = PP.level(p), tag = PP.$('#s-level', app), love = PP.$('#s-love', app);
      if (tag) tag.textContent = '⭐ Friend level ' + lv;
      if (love) love.style.width = (lv >= 20 ? 100 : (p.love % 25) * 4) + '%';
    };
    const flash = (mood, ms = 1000) => { draw(p, mood); clearTimeout(calm); calm = later(() => draw(p), ms); };
    const box = () => st.getBoundingClientRect();
    const spot = (fx, fy) => { const r = box(); return [r.width * fx, r.height * fy]; };
    const middle = () => { const r = box(); return [r.left + r.width / 2, r.top + r.height / 2]; };
    const fxAt = (fx, fy, text, cls) => PP.fx(st, ...spot(fx, fy), text, cls);
    const love = n => { PP.love(p, n); meters(); PP.save(); };
    const clearNeed = () => PP.$$('.s-act', app).forEach(b => b.classList.remove('s-need'));
    const speakNeed = greet => {
      const [k, v] = Object.entries(p.stats).sort((a, b) => a[1] - b[1])[0];
      clearNeed();
      if (v < 45 && NEEDS[k]) {
        const btn = PP.$(`[data-a="${NEEDS[k][1]}"]`, app);
        if (btn) btn.classList.add('s-need');
        lastNeed = Date.now(); PP.say(NEEDS[k][0]);
      } else if (greet) {
        const kid = PP.S.settings.childName || 'friend';
        PP.say(PP.pick([`Hi ${kid}!`, `Hi ${kid}! I love you!`, 'I love you!', `Hi ${kid}! It's ${p.name}!`, 'Cuddle time!', 'You make me so happy!']));
      }
    };

    function endMode() {
      if (stopSilly) { stopSilly(); stopSilly = null; draw(p); }
      mode = null; progress = 0; st.classList.remove('s-bath', 's-brushing', 's-rubbing'); foam.innerHTML = '';
      sub.innerHTML = `<p class="s-hint">Tap ${PP.esc(p.name)} to give cuddles! 💕</p>`;
      PP.$$('.s-act', app).forEach(b => b.classList.remove('on'));
    }

    function cuddle(e) {
      const now = Date.now(); if (now - lastPet < 250) return; lastPet = now;
      const r = box();
      PP.fx(st, e.clientX - r.left, e.clientY - r.top, PP.pick(['💖', '💕', '💗', '🥰']));
      PP.bump(p, 'fun', 3); flash('joy');
      if (Math.random() < .35) PP.sfx.voice(p.species); else PP.sfx.pop();
      if (Math.random() < .25) PP.say(PP.pick(['Hehe, that tickles!', 'I love you!', 'More cuddles!', 'You are my best friend!']));
      PP.track('pet'); meters(); PP.save();
      if (now - lastLove > 3000) { lastLove = now; love(1); }
    }

    function rub(e) {
      const now = Date.now(); if (now - lastRub < 70) return;
      const pet = PP.$('#s-pet', app).getBoundingClientRect(), x = e.clientX, y = e.clientY;
      if (x < pet.left || x > pet.right || y < pet.top || y > pet.bottom) return;
      lastRub = now;
      const r = box(), bath = mode === 'bath';
      PP.fx(st, x - r.left, y - r.top, bath ? PP.pick(['🫧', '🫧', '💧']) : PP.pick(['✨', '⭐', '💫']));
      if (bath) {
        PP.bump(p, 'clean', 3);
        foam.insertAdjacentHTML('beforeend', `<i style="left:${x - r.left}px;top:${y - r.top}px;--d:${PP.rand(26, 52)}px"></i>`);
      } else { PP.bump(p, 'clean', 1); PP.bump(p, 'fun', 2); }
      if (Math.random() < .12) (bath ? PP.sfx.splash : PP.sfx.pop)();
      progress = Math.min(100, progress + 4);
      const bar = PP.$('#s-prog', app); if (bar) bar.style.width = progress + '%';
      meters();
      if (progress >= 100) {
        const was = mode; endMode(); PP.sfx.yay(); flash('joy', 1600);
        for (let i = 0; i < 7; i++) fxAt(.2 + i * .1, .5 + (i % 2) * .15, was === 'bath' ? '💦' : '🌟');
        PP.say(was === 'bath' ? 'Squeaky clean! Thank you!' : 'So soft and fluffy!');
        if (needed) PP.reward(3, ...middle());
        love(needed ? 4 : 1); PP.track(was);
      }
      PP.save();
    }

    function startRub(kind) {
      mode = kind; progress = 0; needed = p.stats[kind === 'bath' ? 'clean' : 'fun'] < 90;
      st.classList.add(kind === 'bath' ? 's-bath' : 's-brushing', 's-rubbing');
      sub.innerHTML = `<h3>${kind === 'bath' ? '🧽 Rub bubbles all over ' : '🪮 Brush the fur of '}${PP.esc(p.name)}!</h3>
        <div class="s-bar s-progress"><i id="s-prog" style="width:0%"></i></div><button class="opt" id="s-stop">All done</button>`;
      PP.$('#s-stop', app).onclick = () => { PP.sfx.pop(); endMode(); };
      if (kind === 'bath') PP.sfx.splash();
      PP.say(kind === 'bath' ? 'Splish splash! Rub me with your finger!' : 'Brush me with your finger, please!');
    }

    function feedMenu(basics) {
      mode = null;
      const pantry = (PP.CROPS || []).filter(c => PP.S.pantry[c.id] > 0);
      const foods = [{ e: sp.food, n: sp.foodName }, ...basics.map(([e, n]) => ({ e, n })), ...pantry.map(c => ({ e: c.emoji, n: c.name, crop: c.id }))];
      sub.innerHTML = `<h3>😋 Pick a yummy snack</h3><div class="s-foods">${foods.map((f, i) => `<button class="s-food${i ? '' : ' s-fave'}" data-f="${i}" aria-label="${PP.esc(f.n)}">${f.e}${f.crop ? `<em>${PP.S.pantry[f.crop]}</em>` : ''}${i ? '' : '<small>⭐</small>'}</button>`).join('')}</div>
        ${pantry.length ? '' : '<p class="s-hint">Grow food in the garden to fill your pantry! 🌱</p>'}`;
      PP.$$('[data-f]', sub).forEach(b => b.onclick = () => feed(foods[b.dataset.f], basics));
    }

    function feed(f, basics) {
      if (p.stats.food >= 97) { PP.sfx.oops(); PP.say("I'm so full! Maybe later."); return; }
      const fave = f.e === sp.food, hungry = p.stats.food < 80;
      let left = '';
      if (f.crop) {
        const n = --PP.S.pantry[f.crop];
        left = n ? ` ${n} left in the pantry.` : ' That was the last one!';
      }
      PP.bump(p, 'food', fave ? 28 : 20); if (fave) PP.bump(p, 'fun', 6);
      fxAt(.5, .58, f.e, 'pop'); PP.sfx.munch(); flash('eat', 1100); clearNeed();
      let line = fave ? 'My favorite!' : PP.pick(['Yum yum!', 'Delicious!', 'Nom nom nom!', 'Thank you!']);
      if (fave && Math.random() < .45) line += ' Did you know? ' + PP.pick(sp.facts);
      if (f.crop) { feedMenu(basics); line += left; }
      PP.say(line);
      if (fave) fxAt(.5, .35, '💖');
      if (hungry) PP.reward(1, ...middle());
      love(fave ? 5 : 2); PP.track('feed');
    }

    function nap() {
      mode = 'nap'; napGain = 0; p.napping = true; clearNeed();
      st.classList.add('s-sleeping'); draw(p, 'sleep');
      PP.$$('.s-act', app).forEach(b => b.disabled = true);
      sub.innerHTML = `<h3>🌙 Shhh... ${PP.esc(p.name)} is sleeping</h3><button class="big" id="s-wake">☀️ Wake up</button>`;
      PP.$('#s-wake', app).onclick = wake;
      PP.say('Night night...'); PP.sfx.chime();
      napT = setInterval(() => {
        const before = p.stats.sleep;
        PP.bump(p, 'sleep', 5); napGain += p.stats.sleep - before; meters();
        fxAt(.62 + Math.random() * .1, .35, PP.pick(['💤', 'Z', 'z']));
        if (p.stats.sleep >= 100) wake();
      }, 600);
    }

    function wake() {
      if (mode !== 'nap') return;
      clearInterval(napT); delete p.napping; st.classList.remove('s-sleeping');
      PP.$$('.s-act', app).forEach(b => b.disabled = false);
      endMode(); draw(p); PP.sfx.voice(p.species);
      PP.say('Good morning! I feel great!');
      // a very short nap earns nothing, so tap-sleep-tap cannot be farmed
      if (napGain >= 10) { PP.reward(2, ...middle()); love(3); PP.track('nap'); }
      PP.save();
    }

    function trickMenu(quiet) {
      mode = null;
      const lv = PP.level(p);
      sub.innerHTML = `<h3>🎪 Tricks</h3><div class="s-foods">${TRICKS.map(([k, need, e, l]) => `<button class="s-trick${lv < need ? ' s-locked' : ''}" data-t="${k}"><b>${lv < need ? '🔒' : e}</b><span>${l}</span>${lv < need ? `<small>Level ${need}</small>` : ''}</button>`).join('')}</div>`;
      PP.$$('[data-t]', sub).forEach(b => b.onclick = () => {
        const [k, need, e, l] = TRICKS.find(t => t[0] === b.dataset.t);
        if (PP.level(p) < need) { PP.sfx.oops(); PP.say(`${l} opens at friend level ${need}. Keep caring for me!`); return; }
        if (tricking) return;
        tricking = true;
        const el = PP.$('#s-pet', app);
        el.classList.add('trick-' + k); draw(p, 'joy'); clearTimeout(calm);
        PP.sfx.voice(p.species); fxAt(.3, .35, e); fxAt(.7, .35, '✨');
        later(() => {
          el.classList.remove('trick-' + k); tricking = false; draw(p);
          if (PP.level(p) !== lv && PP.$('[data-t]', sub)) trickMenu(true);
        }, 1700);
        PP.bump(p, 'fun', 8); clearNeed();
        PP.say(`Watch me ${l.toLowerCase()}!`);
        love(2); PP.track('trick');
      });
      if (!quiet) PP.say(lv < 2 ? 'Take care of me and I will learn tricks!' : 'Which trick should I do?');
    }

    PP.$$('.s-act', app).forEach(b => b.onclick = () => {
      if (mode === 'nap') return;
      const a = b.dataset.a;
      PP.sfx.pop(); endMode(); b.classList.add('on'); b.classList.remove('s-need');
      if (a === 'feed') { feedMenu(PP.shuffle(BASICS.filter(f => f[0] !== sp.food)).slice(0, 3)); PP.say('What should I eat?'); }
      if (a === 'bath' || a === 'brush') startRub(a);
      if (a === 'nap') nap();
      if (a === 'tricks') trickMenu(false);
      if (a === 'fact') {
        const fact = PP.pick(sp.facts);
        sub.innerHTML = `<p class="s-fact">💡 ${PP.esc(fact)}</p>`;
        flash('joy'); PP.say(fact);
      }
      if (a === 'silly' && PP.silly) {
        clearTimeout(calm); draw(p);
        // 'silly' mode keeps cuddles, rubbing and the tick redraw off the pet only while it clowns around
        stopSilly = PP.silly(p, PP.$('#s-pet', app), st, sub, busy => {
          mode = busy ? 'silly' : null;
          if (busy) { clearTimeout(calm); clearNeed(); }
        });
      }
      if (a === 'joke' && PP.joke) PP.joke(p, sub);
    });
    st.onpointerdown = e => { if (mode === 'nap') wake(); else if (mode === 'silly') return; else if (mode) rub(e); else cuddle(e); };
    st.onpointermove = e => { if (mode === 'bath' || mode === 'brush') rub(e); };

    PP.onLeave(PP.on('tick', () => {
      meters();
      if (!mode && !tricking) { draw(p); if (Date.now() - lastNeed > 55000) speakNeed(false); }
    }));
    PP.onLeave(() => { clearInterval(napT); delete p.napping; PP.save(); });
    meters();
    later(() => { if (!mode) speakNeed(true); }, 400);
  };
})();
// END screens-pets.js
