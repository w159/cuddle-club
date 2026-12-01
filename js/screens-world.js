window.PP = window.PP || {};
// Screens: garden, shop, sticker book. Defines only; DOM is touched when a screen renders.
(() => {
  PP.SCREENS = PP.SCREENS || {};
  PP.CROPS = [
    { id: 'carrot', name: 'Carrot', many: 'carrots', emoji: '🥕', growMins: 1 },
    { id: 'strawberry', name: 'Strawberry', many: 'strawberries', emoji: '🍓', growMins: 2 },
    { id: 'apple', name: 'Apple', many: 'apples', emoji: '🍎', growMins: 3 },
    { id: 'corn', name: 'Corn', many: 'ears of corn', emoji: '🌽', growMins: 4 },
    { id: 'sunflower', name: 'Sunflower', many: 'sunflowers', emoji: '🌻', growMins: 5 },
    { id: 'watermelon', name: 'Watermelon', many: 'watermelons', emoji: '🍉', growMins: 6 }
  ];
  const STAGE_ICON = { seed: '🌰', sprout: '🌱', growing: '🌿' };
  const BUG_GAP = 4000;
  let seed = 'carrot', lastBug = 0, shopTab = 'clothes';

  const crop = id => PP.CROPS.find(c => c.id === id);
  const hearts = n => `${n} ${n === 1 ? 'heart' : 'hearts'}`;
  const centerOf = el => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };

  // Growth clock: starts at the first watering and pauses halfway until the second one.
  function grown(plot, now = Date.now()) {
    if (!plot.water) return 0;
    const total = crop(plot.crop).growMins * 60000;
    return Math.max(0, Math.min((now - plot.planted) / total, plot.water >= 2 ? 1 : .5));
  }
  const stageOf = g => g >= 1 ? 'ready' : g >= .5 ? 'growing' : g >= .2 ? 'sprout' : 'seed';
  const thirsty = plot => !plot.water || (plot.water === 1 && grown(plot) >= .5);

  PP.SCREENS.garden = app => {
    const S = PP.S, timers = new Set(), last = [];
    // drop plots whose crop id is unknown (old or hand-edited save)
    S.garden = Array.from({ length: 6 }, (_, i) => (S.garden && S.garden[i] && crop(S.garden[i].crop)) ? S.garden[i] : null);
    app.innerHTML = `<h2 class="s-title">🌻 My Garden</h2>
      <div class="s-sky" id="s-sky"><span class="s-sun">☀️</span><div class="bubble" id="say"></div>
        ${['🦋', '🐞', '🦋'].map((b, i) => `<button class="s-bug" data-bug="${i}" aria-label="${b === '🐞' ? 'Ladybug' : 'Butterfly'}"><span>${b}</span></button>`).join('')}</div>
      <div class="s-soil"><div class="s-plots">${S.garden.map((_, i) => `<button class="s-plot" data-plot="${i}"></button>`).join('')}</div></div>
      <h3>🫘 Pick a seed (seeds are free!)</h3>
      <div class="s-seeds">${PP.CROPS.map(c => `<button class="s-seed" data-seed="${c.id}"><b>${c.emoji}</b><span>${c.name}</span><small>${c.growMins} min</small></button>`).join('')}</div>
      <h3>🧺 Pantry</h3><div class="s-pantry" id="s-pantry"></div>`;

    const pantry = () => {
      const have = PP.CROPS.filter(c => S.pantry[c.id] > 0);
      PP.$('#s-pantry', app).innerHTML = have.length
        ? have.map(c => `<span class="pill">${c.emoji} ${S.pantry[c.id]}</span>`).join('')
        : '<p class="s-hint">Harvest food to feed your pets!</p>';
    };
    const seeds = () => PP.$$('[data-seed]', app).forEach(b => b.classList.toggle('on', b.dataset.seed === seed));
    // repaint a plot only when it changes, so animations are not restarted every second
    const paint = (i, announce) => {
      const el = PP.$(`[data-plot="${i}"]`, app), plot = S.garden[i];
      if (!el) return;
      const g = plot ? grown(plot) : 0, stage = plot ? stageOf(g) : 'empty', dry = !!plot && thirsty(plot);
      const key = plot ? `${plot.crop}|${stage}|${dry}` : 'empty';
      if (!last[i] || last[i].key !== key) {
        const was = last[i];
        last[i] = { key };
        const c = plot && crop(plot.crop);
        el.className = `s-plot s-at-${stage}${dry ? ' s-dry' : ''}`;
        el.setAttribute('aria-label', plot ? `${c.name}, ${stage}${dry ? ', needs water' : ''}` : 'Empty spot. Tap to plant.');
        el.innerHTML = plot
          ? `<span class="s-plant">${stage === 'ready' ? c.emoji : STAGE_ICON[stage]}</span>${dry ? '<span class="s-drop">💧</span>' : ''}<span class="s-label">${stage === 'ready' ? 'Pick me!' : c.emoji + ' ' + stage}</span><span class="s-bar s-growbar"><i></i></span>`
          : '<span class="s-plus">➕</span><span class="s-label">Plant</span>';
        if (announce && was && plot) {
          if (stage === 'ready') { PP.sfx.chime(); PP.say(`Your ${c.name.toLowerCase()} is ready to pick!`); }
          else if (dry) PP.say(`Your ${c.name.toLowerCase()} is thirsty!`);
          else PP.say(stage === 'seed' ? `A ${c.name.toLowerCase()} seed!` : stage === 'sprout' ? `Look, a ${c.name.toLowerCase()} sprout!` : `Your ${c.name.toLowerCase()} is growing!`);
        }
      }
      const bar = PP.$('.s-growbar i', el); if (bar) bar.style.width = Math.round(g * 100) + '%';
    };

    const tapPlot = (el, i) => {
      const plot = S.garden[i];
      if (!plot) {
        const c = crop(seed);
        S.garden[i] = { crop: seed, planted: Date.now(), water: 0 };
        PP.save(); PP.sfx.pop(); paint(i);
        PP.say(`You planted a ${c.name.toLowerCase()} seed. It needs water!`); PP.track('plant');
        return;
      }
      const c = crop(plot.crop), g = grown(plot);
      if (g >= 1) {
        S.garden[i] = null; S.pantry[c.id] = (S.pantry[c.id] || 0) + 2;
        PP.save(); PP.sfx.yay(); paint(i); pantry();
        PP.fx(el, el.offsetWidth / 2, el.offsetHeight / 2, c.emoji);
        PP.say(`You picked 2 ${c.many}! Now you have ${S.pantry[c.id]}.`);
        PP.reward(2, ...centerOf(el)); PP.track('harvest');
      } else if (thirsty(plot)) {
        plot.planted = Date.now() - g * c.growMins * 60000; plot.water++;
        PP.save(); PP.sfx.splash(); paint(i);
        el.insertAdjacentHTML('beforeend', '<span class="s-can">🚿<i>💧💧💧</i></span>');
        const t = setTimeout(() => { const can = PP.$('.s-can', el); if (can) can.remove(); timers.delete(t); }, 1200);
        timers.add(t);
        PP.say(plot.water === 1 ? 'Glug glug! Now it can grow.' : 'One more drink! It will be ready soon.'); PP.track('water');
      } else {
        PP.sfx.pop(); PP.fx(el, el.offsetWidth / 2, el.offsetHeight / 3, '🌱');
        PP.say(`Your ${c.name.toLowerCase()} is busy growing. Plants take time!`);
      }
    };

    PP.$$('[data-plot]', app).forEach(b => b.onclick = () => tapPlot(b, Number(b.dataset.plot)));
    PP.$$('[data-seed]', app).forEach(b => b.onclick = () => {
      seed = b.dataset.seed; seeds(); PP.sfx.pop(); PP.say(`${crop(seed).name} seeds! Tap an empty spot.`);
    });

    const bugs = PP.$$('[data-bug]', app);
    // each bug flies in its own third of the sky, so two never sit on top of each other
    const BAND = [[2, 12], [35, 45], [68, 78]];
    const flyTo = b => { const [lo, hi] = BAND[Number(b.dataset.bug)] || BAND[0]; b.style.left = PP.rand(lo, hi) + '%'; b.style.top = PP.rand(4, 52) + '%'; };
    const wander = () => bugs.forEach(flyTo);
    bugs.forEach(b => b.onclick = () => {
      const now = Date.now(), sky = PP.$('#s-sky', app);
      PP.fx(sky, b.offsetLeft + 28, b.offsetTop + 28, '✨');
      if (now - lastBug >= BUG_GAP) {
        lastBug = now; PP.say(b.dataset.bug === '1' ? 'A ladybug says hello!' : 'A butterfly kiss!'); PP.reward(1, ...centerOf(b));
      } else PP.sfx.pop();
      flyTo(b);
    });

    S.garden.forEach((_, i) => paint(i));
    seeds(); pantry(); wander();
    const grow = setInterval(() => S.garden.forEach((_, i) => paint(i, true)), 1000);
    const fly = setInterval(wander, 3200);
    PP.onLeave(() => { clearInterval(grow); clearInterval(fly); timers.forEach(clearTimeout); });
  };

  // Everything buyable, per shop tab.
  function goods(tab) {
    if (tab === 'decor') return PP.DECOR.map(d => ({ ...d, kind: 'decor' }));
    if (tab === 'rooms') return PP.ROOMS.map(r => ({ ...r, kind: 'rooms' }));
    return ['hat', 'face', 'neck', 'body'].flatMap(slot => PP.ITEMS[slot].filter(i => i.cost > 0).map(i => ({ ...i, slot, kind: 'clothes' })));
  }
  function preview(g) {
    if (g.kind === 'decor') return `<span class="s-bigicon">${g.emoji}</span>`;
    if (g.kind === 'rooms') return `<span class="s-theme" style="background:${PP.esc(g.wall)}"><i style="background:${PP.esc(g.floor)}"></i></span>`;
    const p = PP.cur() || PP.newPet(PP.SPECIES[0].id);
    return PP.petSVG({ ...p, [g.slot]: g.id }, 'happy');
  }
  function inUse(g) {
    if (g.kind === 'rooms') return PP.S.room.theme === g.id;
    if (g.kind === 'decor') return PP.S.room.decor[g.slot] === g.id;
    const p = PP.cur(); return !!p && p[g.slot] === g.id;
  }
  function apply(g) {
    if (g.kind === 'rooms') PP.S.room.theme = g.id;
    else if (g.kind === 'decor') PP.S.room.decor[g.slot] = g.id;
    else if (PP.cur()) PP.cur()[g.slot] = g.id;
  }

  PP.SCREENS.shop = (app, wanted) => {
    const tabs = [['clothes', '👗', 'Clothes'], ['decor', '🧸', 'Room decor'], ['rooms', '🏠', 'Room themes']];
    const found = wanted && tabs.find(([t]) => goods(t).some(g => g.id === wanted));
    if (found) shopTab = found[0];
    app.innerHTML = `<h2 class="s-title">🛍️ Heart Shop</h2><p class="s-wallet" id="s-wallet"></p>
      <div class="opts s-tabs">${tabs.map(([t, e, l]) => `<button class="opt" data-tab="${t}">${e} ${l}</button>`).join('')}</div>
      <div class="s-shop" id="s-shop"></div>`;

    const render = () => {
      const wallet = PP.$('#s-wallet', app);
      if (!wallet) return; // a Buy modal can be confirmed after leaving the shop
      wallet.textContent = `You have ${hearts(PP.S.hearts)} 💖`;
      PP.$$('[data-tab]', app).forEach(b => b.classList.toggle('on', b.dataset.tab === shopTab));
      const list = goods(shopTab), box = PP.$('#s-shop', app);
      box.innerHTML = list.map(g => {
        const own = PP.owns(g.id, g.cost), used = own && inUse(g);
        const verb = g.kind === 'clothes' ? 'Wearing' : 'In use';
        return `<button class="s-good${own ? ' s-owned' : ''}${used ? ' on' : ''}${g.id === wanted ? ' s-wanted' : ''}" data-good="${g.id}">
          ${preview(g)}<span>${PP.esc(g.name)}</span><em class="s-price">${used ? '✅ ' + verb : own ? '👍 Yours' : g.cost + ' 💖'}</em></button>`;
      }).join('');
      PP.$$('[data-good]', box).forEach(b => b.onclick = () => choose(list.find(g => g.id === b.dataset.good)));
    };

    const choose = g => {
      PP.sfx.pop();
      if (PP.owns(g.id, g.cost)) {
        const off = inUse(g) && g.kind !== 'rooms';
        if (!off) apply(g);
        else if (g.kind === 'decor') delete PP.S.room.decor[g.slot];
        else PP.cur()[g.slot] = 'none';
        PP.save(); render();
        PP.speak(off ? `${g.name} is put away.` : g.kind === 'clothes' ? `Wearing the ${g.name}!` : `${g.name} is in your room!`);
        if (!off && g.kind === 'clothes' && PP.cur()) PP.track('dress');
        return;
      }
      const have = PP.S.hearts, short = g.cost - have;
      const line = short > 0
        ? `It costs ${hearts(g.cost)}. You have ${have}. You need ${short} more ${short === 1 ? 'heart' : 'hearts'}. Play games to earn more!`
        : `It costs ${hearts(g.cost)}. You have ${have}. After you buy it you will have ${have - g.cost}.`;
      const sum = short > 0 ? `${have} + <b>${short}</b> = ${g.cost}` : `${have} - ${g.cost} = <b>${have - g.cost}</b>`;
      PP.speak(line);
      PP.modal({
        html: `<div class="s-buy">${preview(g)}<h3>${PP.esc(g.name)}</h3><p class="s-modaltext">${line}</p><p class="s-sum">💖 ${sum}</p></div>`,
        dismissable: true,
        buttons: short > 0
          ? [{ label: '🎮 Play games', onClick: () => { PP.go('games'); } }, { label: 'OK', cls: 'ghost' }]
          : [{ label: '💖 Buy it!', onClick: () => { buy(g); } }, { label: 'Not now', cls: 'ghost' }]
      });
    };

    const buy = g => {
      // re-check: a double tap must not charge twice
      if (PP.owns(g.id, g.cost) || PP.S.hearts < g.cost) return;
      PP.S.hearts -= g.cost; PP.S.owned.push(g.id); apply(g); PP.save();
      PP.emit('hearts'); render(); PP.confetti(); PP.sfx.yay();
      PP.toast(`🎉 ${g.name} is yours!`);
      PP.speak(`Hooray! The ${g.name} is yours. You have ${hearts(PP.S.hearts)} now.`);
      PP.track('buy');
    };

    PP.$$('[data-tab]', app).forEach(b => b.onclick = () => {
      shopTab = b.dataset.tab; wanted = null; PP.sfx.pop(); PP.speak(tabs.find(t => t[0] === shopTab)[2]); render();
    });
    PP.onLeave(PP.on('hearts', render));
    render();
    if (found) {
      const el = PP.$('.s-wanted', app);
      if (el && el.scrollIntoView) el.scrollIntoView({ block: 'center' });
      PP.speak('Here it is! Tap it to see the price.');
    }
  };

  PP.SCREENS.stickers = app => {
    const have = new Set(PP.S.stickers), total = PP.STICKERS.length;
    const got = PP.STICKERS.filter(s => have.has(s.id)).length;
    app.innerHTML = `<h2 class="s-title">📒 Sticker Book</h2>
      <div class="s-count"><span>${got} of ${total} ⭐</span><div class="s-bar"><i class="s-high" style="width:${total ? Math.round(got / total * 100) : 0}%"></i></div></div>
      <div class="s-stickers">${PP.STICKERS.map((s, i) => `<button class="s-sticker${have.has(s.id) ? ' s-got' : ''}" style="--tilt:${(i * 7) % 9 - 4}deg" data-st="${s.id}">
        <b>${s.emoji}</b><span>${PP.esc(have.has(s.id) ? s.name : s.hint)}</span></button>`).join('')}</div>`;
    PP.$$('[data-st]', app).forEach(b => b.onclick = () => {
      const s = PP.STICKERS.find(x => x.id === b.dataset.st);
      if (have.has(s.id)) {
        PP.sfx.sparkle(); PP.fx(b, b.offsetWidth / 2, b.offsetHeight / 3, '✨'); PP.speak(s.name);
      } else { PP.sfx.pop(); PP.speak(`To get this sticker: ${s.hint}`); }
      b.classList.remove('bounce'); void b.offsetWidth; b.classList.add('bounce');
    });
    PP.speak(`You have ${got} of ${total} stickers.`);
  };
})();
// END screens-world.js
