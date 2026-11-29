window.PP = window.PP || {};
// Fun: jokes, silly actions, photo booth, daily helper jobs. Defines only; DOM is touched when asked.
(() => {
  PP.SCREENS = PP.SCREENS || {};
  const svg = (pet, mood) => PP.petSVG(pet, mood || PP.moodOf(pet));
  const make = (tag, cls, html) => { const el = document.createElement(tag); el.className = cls; if (html) el.innerHTML = html; return el; };
  const restart = (el, cls) => { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); };

  // A set of timeouts that can be cancelled together.
  function timerBag() {
    const ids = new Set();
    return {
      later(fn, ms) { const id = setTimeout(() => { ids.delete(id); fn(); }, ms); ids.add(id); },
      clear() { ids.forEach(clearTimeout); ids.clear(); },
    };
  }

  // ---------- sounds (WebAudio, respects settings.sound) ----------
  let ac = null;
  function audio() {
    if (!PP.S.settings.sound) return null;
    try {
      const A = window.AudioContext || window.webkitAudioContext;
      if (!ac && A) ac = new A();
      if (ac && ac.state === 'suspended') ac.resume();
    } catch (e) { console.warn('fun: no audio', e); }
    return ac;
  }
  function play(source, dur, vol, delay) {
    const g = ac.createGain(), t = ac.currentTime + delay;
    g.gain.setValueAtTime(0.001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.03, dur / 4));
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    source.connect(g); g.connect(ac.destination);
    source.start(t); source.stop(t + dur + 0.02);
  }
  function beep(f1, f2, dur, type = 'sine', vol = 0.1, delay = 0) {
    if (!audio()) return;
    try {
      const o = ac.createOscillator(), t = ac.currentTime + delay;
      o.type = type;
      o.frequency.setValueAtTime(f1, t);
      o.frequency.exponentialRampToValueAtTime(f2, t + dur);
      play(o, dur, vol, delay);
    } catch (e) { console.warn('fun: beep failed', e); }
  }
  function hiss(dur, vol = 0.12, delay = 0) {
    if (!audio()) return;
    try {
      const buf = ac.createBuffer(1, Math.ceil(ac.sampleRate * dur), ac.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const src = ac.createBufferSource();
      src.buffer = buf;
      play(src, dur, vol, delay);
    } catch (e) { console.warn('fun: noise failed', e); }
  }
  const SOUND = {
    giggle: (up = 0) => [0, 0.09, 0.18, 0.27].forEach((d, i) => beep(620 + up + (i % 2) * 160, 880 + up + (i % 2) * 160, 0.08, 'triangle', 0.1, d)),
    ah: d => beep(300, 520, 0.35, 'triangle', 0.09, d),
    choo: () => { hiss(0.4, 0.16); beep(700, 180, 0.3, 'sawtooth', 0.06); },
    hic: () => beep(260, 780, 0.1, 'square', 0.07),
    toot: () => [0, 0.09, 0.18, 0.27].forEach((d, i) => beep(150 - i * 8 + (i % 2) * 30, 80, 0.11, 'sawtooth', 0.09, d)),
    whirl: () => [0, 0.25, 0.5, 0.75].forEach((d, i) => beep(300 + i * 90, 900 + i * 90, 0.22, 'sine', 0.08, d)),
    shutter: () => { hiss(0.05, 0.2); beep(1500, 900, 0.04, 'square', 0.08, 0.05); hiss(0.07, 0.14, 0.1); },
  };

  // ---------- jokes ----------
  PP.JOKES = [
    ['What do you call a sleeping dinosaur?', 'A dino-snore!'],
    ['What do you call a bear with no teeth?', 'A gummy bear!'],
    ['Why did the chicken cross the playground?', 'To get to the other slide!'],
    ['What sound do porcupines make when they hug?', 'Ouch, ouch!'],
    ['What do you call a cat that loves to bowl?', 'An alley cat!'],
    ['Why do cows wear bells?', 'Because their horns do not work!'],
    ["What kind of fish comes out at night?", "A starfish!"],
    ['Where do cows go for fun?', 'To the moo-vies!'],
    ["What do snowmen eat for breakfast?", "Frosted flakes!"],
    ['Why are fish so smart?', 'Because they swim in schools!'],
    ['What do you call a dog magician?', 'A labra-cadabra-dor!'],
    ["What do cats like to eat for breakfast?", "Mice crispies!"],
    ['What is a cat\'s favorite color?', 'Purr-ple!'],
    ['What do bunnies like to dance to?', 'Hip hop!'],
    ['How do you know carrots are good for eyes?', 'Have you ever seen a bunny in glasses?'],
    ['Why did the bunny eat the birthday cake?', 'Because it was a hoppy birthday!'],
    ['What do you call a bird that is stuck on you?', 'A vel-crow!'],
    ['Why do birds fly south?', 'Because it is too far to walk!'],
    ['What is a parrot\'s favorite game?', 'Hide and speak!'],
    ['What do you call an owl who does magic?', 'Hoo-dini!'],
    ["Why do bears not wear shoes?", "Because they like to go bear foot!"],
    ["What do you call a bear in the rain?", "A drizzly bear!"],
    ['What is a fox\'s favorite school subject?', 'Fox and figures!'],
    ['Why did the fox sit on the clock?', 'It wanted to be on time!'],
    ["What do you call a sleeping bull?", "A bulldozer!"],
    ['What do you give a sick bird?', 'Tweet-ment!'],
    ['Why can\'t an elephant use the computer?', 'It is scared of the mouse!'],
    ['What do you call a duck that tells jokes?', 'A wise quacker!'],
    ['What do frogs order to eat?', 'French flies!'],
    ['Why did the banana go to the doctor?', 'It was not peeling well!'],
    ['What is a sheep\'s favorite sport?', 'Baa-sketball!'],
    ['What do you call a dancing sheep?', 'A baa-llerina!'],
    ['How do bees get to school?', 'On the school buzz!'],
    ['What did one plate say to the other?', 'Lunch is on me!'],
    ['Why did the cookie go to the nurse?', 'It felt crummy!'],
    ['What do you call a cold puppy?', 'A pup-sicle!'],
    ['What do you call a kitten in the mountains?', 'A mew-ntain climber!'],
    ['Why did the teddy bear skip dessert?', 'Because it was stuffed!'],
    ['What has four wheels and flies?', 'A garbage truck!'],
    ['What do you call two birds in love?', 'Tweet-hearts!'],
    ['How do you make an octopus laugh?', 'With ten-tickles!'],
    ['Why do giraffes have long necks?', 'Because their feet smell!'],
    ['What did the ocean say to the beach?', 'Nothing, it just waved!'],
    ["Why are elephants so wrinkly?", "Have you ever tried to iron one?"],
  ];

  let jokeBag = [];
  PP.joke = (pet, el) => {
    if (!el) return;
    if (!jokeBag.length) jokeBag = PP.shuffle(PP.JOKES);
    const [setup, punch] = jokeBag.pop();
    const ask = (setup.match(/^(Why|How|Where)\b/) || [])[1] || 'What';
    el.innerHTML = `<div class="f-joke"><div class="f-jokepet">${svg(pet, 'happy')}</div><div class="f-joketext">
      <p class="f-setup">${PP.esc(setup)}</p><button type="button" class="big f-reveal">🤔 ${ask}?</button></div></div>`;
    const card = PP.$('.f-joke', el), button = PP.$('.f-reveal', el);
    let told = false;
    PP.speak(setup);
    button.onclick = () => {
      if (told) { PP.sfx.pop(); PP.joke(pet, el); return; }
      told = true;
      PP.$('.f-setup', el).insertAdjacentHTML('afterend', `<p class="f-punch">${PP.esc(punch)}</p>`);
      button.textContent = '😂 Another one!';
      const face = PP.$('.f-jokepet', el);
      face.innerHTML = svg(pet, 'silly'); restart(face, 'f-funny');
      for (let i = 0; i < 8; i++) PP.fx(card, PP.rand(20, Math.max(60, card.clientWidth - 20)), PP.rand(30, 120), PP.pick(['😂', '🤣', '😆', '💖']));
      SOUND.giggle();
      PP.speak(`${punch} Hee hee hee!`);
      PP.track('joke');
      if (PP.S.counts.joke % 3 === 0) PP.reward(1);
    };
  };

  // ---------- silly actions ----------
  const SILLY = [['tickle', '🤭', 'Tickle'], ['sneeze', '🤧', 'Sneeze'], ['hiccup', '😮', 'Hiccups'], ['toot', '💨', 'Toot'], ['chase', '🌀', 'Chase tail'], ['funny', '🤪', 'Funny face']];
  const SILLY_CLASSES = ['f-wig', 'f-ah', 'f-choo', 'f-hic', 'f-blush', 'f-chase', 'f-funny'];

  // Puts the silly menu in `into` (default: right after the stage). Returns stop() for the caller.
  // onBusy(true) when a silly action starts, onBusy(false) when it ends by itself.
  PP.silly = (pet, petEl, stageEl, into, onBusy = () => {}) => {
    if (!petEl || !stageEl) return () => {};
    const bag = timerBag();
    const list = SILLY.filter(([id]) => id !== 'toot' || PP.S.settings.sillySounds !== false);
    const menu = make('div', 'f-silly', `<h3>🤪 Be silly!</h3><div class="f-sillygrid">${list.map(([id, e, l]) => `<button type="button" data-silly="${id}"><b>${e}</b><span>${l}</span></button>`).join('')}<button type="button" data-photo><b>📸</b><span>Photo booth</span></button></div>`);
    if (into) { into.innerHTML = ''; into.appendChild(menu); } else stageEl.parentNode.appendChild(menu);
    let tickles = 0, tickling = false, fit = false, calmRound = 0;

    const draw = mood => { petEl.innerHTML = svg(pet, mood); };
    const fx = (fxX, fxY, text, cls) => PP.fx(stageEl, stageEl.clientWidth * fxX, stageEl.clientHeight * fxY, text, cls);
    const puff = (cls, text) => { const c = make('span', 'f-cloud ' + cls); c.textContent = text; stageEl.appendChild(c); bag.later(() => c.remove(), 1600); };
    function calm() {
      bag.clear();
      tickling = false; fit = false; tickles = 0;
      stageEl.removeEventListener('pointerdown', tickle);
      PP.$$('.f-cloud', stageEl).forEach(c => c.remove());
      petEl.classList.remove(...SILLY_CLASSES);
    }
    function end() {
      calm(); draw();
      PP.$$('[data-silly]', menu).forEach(x => x.classList.remove('on'));
      onBusy(false);
    }
    const finish = ms => bag.later(end, ms);

    function tickle() {
      if (fit) return;
      tickles++;
      const round = ++calmRound;
      petEl.style.setProperty('--f-w', Math.min(14, tickles * 1.8) + 'deg');
      petEl.classList.add('f-wig'); draw('joy'); SOUND.giggle(tickles * 40);
      fx(0.2 + Math.random() * 0.6, 0.35 + Math.random() * 0.3, PP.pick(['🤭', '✨', '💕']));
      if (tickles >= 8) {
        fit = true; draw('silly');
        for (let i = 0; i < 10; i++) fx(0.08 + i * 0.09, 0.25 + (i % 3) * 0.15, PP.pick(['😂', '🤣', '💖']));
        PP.say('Hee hee hee hee! That tickles so much!');
        PP.track('silly');
        finish(2600);
        return;
      }
      // the giggles settle down if the tapping stops
      bag.later(() => { if (round === calmRound && !fit) end(); }, 1500);
    }

    const ACTIONS = {
      tickle() {
        tickling = true;
        stageEl.addEventListener('pointerdown', tickle);
        PP.say(`Tickle me! Tap ${pet.name} really fast!`);
      },
      sneeze() {
        PP.say('Ah... ah... CHOO!');
        restart(petEl, 'f-ah'); draw('happy'); SOUND.ah(0.1); SOUND.ah(0.8);
        bag.later(() => {
          petEl.classList.remove('f-ah'); restart(petEl, 'f-choo'); SOUND.choo(); draw('joy');
          puff('f-sneeze', '💨'); fx(0.5, 0.3, 'CHOO!', 'pop');
        }, 1500);
        [1900, 2300].forEach(ms => bag.later(() => draw('happy'), ms));
        [2100, 2500].forEach(ms => bag.later(() => draw('joy'), ms));
        bag.later(() => PP.say('Bless you! Hee hee!'), 2600);
        finish(3600);
        PP.track('silly');
      },
      hiccup() {
        PP.say('Uh oh... I have the hiccups!');
        for (let i = 0; i < 6; i++) bag.later(() => {
          restart(petEl, 'f-hic'); draw(i % 2 ? 'happy' : 'eat'); SOUND.hic();
          fx(0.3 + (i % 2) * 0.4, 0.32, 'Hic!');
        }, 1400 + i * 750);
        bag.later(() => PP.say('Phew! All gone!'), 6100);
        finish(7000);
        PP.track('silly');
      },
      toot() {
        SOUND.toot(); draw('happy'); puff('f-toot', '☁️');
        bag.later(() => { petEl.classList.add('f-blush'); draw('joy'); PP.say('Oops! Excuse me!'); }, 600);
        finish(3200);
        PP.track('silly');
      },
      chase() {
        PP.say('I am going to catch my tail!');
        restart(petEl, 'f-chase'); draw('joy'); SOUND.whirl();
        fx(0.2, 0.7, '💫'); fx(0.8, 0.7, '💫');
        bag.later(() => { PP.say('Whoa, I am so dizzy!'); draw('silly'); }, 2400);
        finish(4200);
        PP.track('silly');
      },
      funny() {
        PP.say('Blehhh! Look at my funny face!');
        draw('silly'); restart(petEl, 'f-funny'); SOUND.giggle(120);
        fx(0.25, 0.3, '😜'); fx(0.75, 0.3, '🤪');
        finish(3200);
        PP.track('silly');
      },
    };

    PP.$$('[data-silly]', menu).forEach(b => b.onclick = () => {
      const id = b.dataset.silly;
      // tapping Tickle again is one more tickle, not a restart
      if (id === 'tickle' && tickling) { tickle(); return; }
      calm(); draw();
      PP.$$('[data-silly]', menu).forEach(x => x.classList.toggle('on', x === b));
      PP.sfx.pop(); onBusy(true); ACTIONS[id]();
    });
    PP.$('[data-photo]', menu).onclick = () => { PP.sfx.pop(); PP.go('photo'); };
    PP.speak('Let us be silly!');
    PP.onLeave(calm);
    return () => { calm(); menu.remove(); };
  };

  // ---------- photo booth ----------
  const SIDE = 600, SAVED = 360, FRIDGE_MAX = 12;

  // Hangs a picture on the fridge. A full fridge asks which one to take down, so none vanishes by itself.
  PP.hangArt = (url, onDone = () => {}) => {
    const art = PP.S.art || [];
    const hang = next => { PP.S.art = next; PP.save(); onDone(true); };
    if (art.length < FRIDGE_MAX) { hang(art.concat(url)); return; }
    const ask = 'The fridge is full! Tap a picture to take down, so the new one fits.';
    const close = PP.modal({
      html: `<p class="modal-lead">${ask}</p><div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(100px,1fr));gap:16px;padding:8px 0">${art.map((u, i) =>
        `<button type="button" class="s-paint" style="width:auto;min-height:0" data-down="${i}" aria-label="Take down picture ${i + 1}"><img src="${PP.esc(u)}" alt="Picture ${i + 1}"></button>`).join('')}</div>`,
      // no backdrop or Escape dismissal: the caller must always hear back
      dismissable: false,
      buttons: [{ label: 'Keep them all', onClick: () => onDone(false) }],
    });
    PP.$$('[data-down]', close.el).forEach(b => b.onclick = () => {
      close(); PP.sfx.pop();
      hang(art.map((u, i) => i === Number(b.dataset.down) ? url : u));
    });
    PP.speak(ask);
  };
  // props: emoji, x, y, size (canvas pixels)
  const BACKDROPS = [
    { id: 'park', name: 'Park', emoji: '🌳', sky: ['#9fdcff', '#e4f7ff'], ground: '#8fd873', props: [['☀️', 500, 90, 90], ['🌳', 80, 380, 150], ['🌳', 525, 395, 120], ['🌷', 160, 530, 50], ['🌼', 450, 545, 50], ['🦋', 120, 150, 50]] },
    { id: 'beach', name: 'Beach', emoji: '🏖️', sky: ['#8fd3ff', '#fff3d6'], sea: '#4fb8e8', ground: '#ffe0a3', props: [['☀️', 90, 90, 90], ['🌴', 520, 330, 170], ['🐚', 110, 530, 55], ['🦀', 480, 540, 55], ['⛵', 110, 330, 60]] },
    { id: 'space', name: 'Space', emoji: '🚀', sky: ['#17123f', '#4b2d7f'], stars: true, props: [['🪐', 100, 110, 100], ['🚀', 500, 130, 90], ['🌙', 500, 470, 80], ['👽', 90, 500, 60]] },
    { id: 'rainbow', name: 'Rainbow', emoji: '🌈', sky: ['#ffd9f0', '#d9ecff'], rainbow: true, props: [['☁️', 80, 480, 150], ['☁️', 520, 480, 150], ['✨', 100, 110, 50], ['✨', 510, 100, 50]] },
    { id: 'castle', name: 'Castle', emoji: '🏰', sky: ['#c9b6ff', '#ffd0e4'], ground: '#a6dc8c', props: [['🏰', 300, 250, 330], ['🚩', 80, 330, 70], ['✨', 520, 110, 60], ['🌸', 100, 535, 50], ['🌸', 500, 535, 50]] },
  ];
  const FRAMES = [['#ff8fc8', '💖'], ['#ffd966', '⭐'], ['#8ee6b0', '🌸'], ['#a97dff', '🦋']];
  const PHOTO_STICKERS = ['👑', '🎀', '💖', '⭐', '🎈', '🌸', '🦋', '🍭', '🕶️', '🎩'];
  const SPOTS = [[300, 110], [140, 210], [460, 210], [150, 450], [450, 450], [210, 90], [390, 90], [100, 310], [500, 310], [300, 540]];

  function emojiAt(g, text, x, y, size) {
    g.font = size + 'px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#000';
    g.fillText(text, x, y);
  }
  function scenery(g, scene) {
    const sky = g.createLinearGradient(0, 0, 0, SIDE);
    sky.addColorStop(0, scene.sky[0]); sky.addColorStop(1, scene.sky[1]);
    g.fillStyle = sky; g.fillRect(0, 0, SIDE, SIDE);
    if (scene.stars) {
      g.fillStyle = '#fff';
      for (let i = 0; i < 70; i++) g.fillRect((i * 137) % SIDE, (i * 89 + i * i * 7) % SIDE, 2 + i % 3, 2 + i % 3);
    }
    if (scene.rainbow) ['#ff7b8a', '#ffab5e', '#ffe066', '#8ee6a0', '#7fcfff', '#b48cff'].forEach((c, i) => {
      g.strokeStyle = c; g.lineWidth = 30; g.beginPath(); g.arc(300, 480, 320 - i * 29, Math.PI, 0); g.stroke();
    });
    if (scene.sea) { g.fillStyle = scene.sea; g.fillRect(0, 350, SIDE, 100); }
    if (scene.ground) { g.fillStyle = scene.ground; g.beginPath(); g.ellipse(300, 600, 480, 175, 0, 0, Math.PI * 2); g.fill(); }
    scene.props.forEach(p => emojiAt(g, ...p));
  }
  /* Standalone SVG image of the pet, usable on a canvas. */
  function petImage(pet, mood, onload) {
    const art = PP.petSVG(Object.assign({}, pet, { name: 'pet' }), mood).replace(/<svg\b[^>]*>/, tag =>
      tag.replace(/\s(width|height|xmlns)="[^"]*"/g, '').replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg" width="420" height="480"'));
    const img = new Image();
    img.onload = onload;
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(art);
    return img;
  }

  PP.SCREENS.photo = app => {
    const pet = PP.cur(), bag = timerBag();
    PP.onLeave(bag.clear);
    const pick = (kind, i, label, name) => `<button type="button" class="f-pick" data-${kind}="${i}" aria-label="${name}">${label}</button>`;
    app.innerHTML = `<h2 class="f-title">📸 Photo booth</h2><div class="f-photo">
      <div class="f-viewer"><canvas width="${SIDE}" height="${SIDE}" aria-label="Photo of ${PP.esc(pet.name)}"></canvas><div class="f-count" aria-live="assertive"></div><div class="f-flash"></div></div>
      <div class="f-panel"><h3>Where are we?</h3><div class="f-picks">${BACKDROPS.map((b, i) => pick('scene', i, `${b.emoji}<small>${b.name}</small>`, b.name)).join('')}</div>
        <h3>Frame</h3><div class="f-picks">${FRAMES.map((f, i) => pick('frame', i, f[1], 'Frame ' + (i + 1))).join('')}</div>
        <h3>Stickers</h3><div class="f-picks">${PHOTO_STICKERS.map((s, i) => pick('sticker', i, s, 'Sticker ' + s)).join('')}${pick('clear', 0, '🧽<small>Clear</small>', 'Take stickers off')}</div>
        <div class="f-row"><button type="button" class="big f-snap">📸 Take photo</button><button type="button" class="big f-save" hidden>🧲 Save to the fridge</button><button type="button" class="opt f-back">🍼 Back to ${PP.esc(pet.name)}</button></div></div></div>`;
    const q = sel => PP.$(sel, app);
    const canvas = q('canvas'), g = canvas.getContext && canvas.getContext('2d');
    const count = q('.f-count'), snap = q('.f-snap'), saveBtn = q('.f-save');
    let scene = 0, frame = 0, last = '💖', placed = [], posed = false, busy = false, saved = false;
    const calmImg = petImage(pet, 'happy', paint), poseImg = petImage(pet, 'joy', paint);

    function paint() {
      if (!g) return;
      scenery(g, BACKDROPS[scene]);
      const img = posed ? poseImg : calmImg;
      if (img.complete && img.naturalWidth) g.drawImage(img, 110, 135, 380, 434);
      placed.forEach(s => emojiAt(g, s.e, s.x, s.y, 78));
      const [color, corner] = FRAMES[frame];
      g.strokeStyle = color; g.lineWidth = 36; g.strokeRect(18, 18, SIDE - 36, SIDE - 36);
      g.strokeStyle = '#fff'; g.lineWidth = 6; g.strokeRect(38, 38, SIDE - 76, SIDE - 76);
      [[38, 38], [562, 38], [38, 562], [562, 562]].forEach(([x, y]) => emojiAt(g, corner, x, y, 52));
    }
    function changed() { saved = false; saveBtn.disabled = false; paint(); }
    function mark() {
      PP.$$('[data-scene]', app).forEach(b => b.classList.toggle('on', Number(b.dataset.scene) === scene));
      PP.$$('[data-frame]', app).forEach(b => b.classList.toggle('on', Number(b.dataset.frame) === frame));
    }
    function addSticker(x, y) {
      placed = placed.concat({ e: last, x, y }).slice(-30);
      PP.sfx.sparkle(); changed();
    }
    PP.$$('[data-scene]', app).forEach(b => b.onclick = () => {
      scene = Number(b.dataset.scene); mark(); PP.sfx.pop(); PP.speak(BACKDROPS[scene].name); changed();
    });
    PP.$$('[data-frame]', app).forEach(b => b.onclick = () => { frame = Number(b.dataset.frame); mark(); PP.sfx.pop(); changed(); });
    PP.$$('[data-sticker]', app).forEach(b => b.onclick = () => {
      last = PHOTO_STICKERS[b.dataset.sticker];
      addSticker(...SPOTS[placed.length % SPOTS.length]);
    });
    q('[data-clear]').onclick = () => { placed = []; PP.sfx.splash(); changed(); };
    canvas.onpointerdown = e => {
      const r = canvas.getBoundingClientRect();
      addSticker((e.clientX - r.left) * SIDE / r.width, (e.clientY - r.top) * SIDE / r.height);
    };
    snap.onclick = () => {
      if (busy) return;
      busy = true; posed = false; snap.disabled = true; saveBtn.hidden = true; paint();
      [['3', 'Three'], ['2', 'Two'], ['1', 'One']].forEach(([digit, word], i) => bag.later(() => {
        count.textContent = digit; restart(count, 'f-tick'); PP.sfx.note(i * 2); PP.speak(word);
      }, i * 1000));
      bag.later(() => {
        count.textContent = ''; restart(q('.f-flash'), 'f-go'); SOUND.shutter();
        posed = true; busy = false; saved = false; paint();
        snap.disabled = false; snap.textContent = '🔁 Take another';
        saveBtn.hidden = false; saveBtn.disabled = false;
        PP.speak('Cheese! What a cute picture! Tap save to put it on the fridge.');
      }, 3000);
    };
    saveBtn.onclick = () => {
      if (saved) return;
      let url = '';
      try {
        const small = document.createElement('canvas');
        small.width = small.height = SAVED;
        small.getContext('2d').drawImage(canvas, 0, 0, SAVED, SAVED);
        url = small.toDataURL('image/jpeg', 0.75);
      } catch (e) {
        console.warn('fun: photo could not be saved', e);
        PP.toast('Oh, this picture could not be saved.'); PP.speak('Oh, this picture could not be saved.');
        return;
      }
      saved = true; saveBtn.disabled = true;
      PP.hangArt(url, hung => {
        if (!hung) { saved = false; saveBtn.disabled = false; return; }
        PP.confetti(); PP.sfx.yay();
        PP.toast('🧲 It is on the fridge!'); PP.speak('It is on the fridge!');
        PP.track('photo');
      });
    };
    q('.f-back').onclick = () => { PP.sfx.pop(); PP.go('care'); };
    mark(); paint();
    PP.speak('Photo booth! Pick a place, add some stickers, then take a photo.');
  };

  // ---------- daily helper jobs ----------
  const dad = () => PP.S.settings.dadName || 'Daddy';
  // id is also the track key that moves the job along
  const JOBS = [
    { id: 'feed', n: 2, emoji: '🍽️', go: 'care', text: () => 'Feed your pets 2 times' },
    { id: 'bath', n: 1, emoji: '🛁', go: 'care', text: () => 'Give a bath' },
    { id: 'park', n: 1, emoji: '🛝', go: 'park', text: () => 'Play in the park' },
    { id: 'joke', n: 1, emoji: '😂', go: 'care', text: () => 'Hear a joke' },
    { id: 'water', n: 1, emoji: '💧', go: 'garden', text: () => 'Water a plant' },
    { id: 'win', n: 1, emoji: '🏆', go: 'games', text: () => 'Finish a game' },
    { id: 'letter', n: 1, emoji: '💌', go: 'love', text: () => `Open ${dad()}'s letter` },
    { id: 'silly', n: 1, emoji: '🤪', go: 'care', text: () => 'Do a silly trick' },
    { id: 'photo', n: 1, emoji: '📸', go: 'photo', text: () => 'Take a photo' },
  ];
  const dayKey = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
  // Same date, same three jobs: a small seeded shuffle.
  function jobsFor(day) {
    let seed = Array.from(day).reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 7);
    const pool = JOBS.slice();
    return [0, 1, 2].map(() => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return pool.splice((seed >>> 8) % pool.length, 1)[0];
    });
  }
  PP.jobsFor = jobsFor;
  function jobState() {
    const day = dayKey(), j = PP.S.jobs;
    if (!j || j.day !== day || !j.count || !j.paid) PP.S.jobs = { day, count: {}, paid: {}, bonus: false };
    return PP.S.jobs;
  }
  function cheer(line) {
    const check = make('div', 'f-check');
    check.textContent = '✅';
    document.body.appendChild(check);
    setTimeout(() => check.remove(), 1600);
    PP.toast('✅ ' + line);
    // wait so the pet can finish its own sentence first
    setTimeout(() => PP.speak(line), 2200);
  }
  PP.on('track', ({ key, n }) => {
    if (!PP.S) return;
    const state = jobState(), todays = jobsFor(state.day), job = todays.find(x => x.id === key);
    if (!job || state.paid[key]) return;
    state.count[key] = (state.count[key] || 0) + n;
    if (state.count[key] >= job.n) {
      state.paid[key] = true;
      const all = !state.bonus && todays.every(x => state.paid[x.id]);
      if (all) state.bonus = true;
      PP.reward(5);
      cheer(all ? 'All three jobs done! You are a super helper!' : `Job done! ${job.text()}.`);
      if (all) { PP.confetti(); PP.reward(10); PP.track('job'); }
    }
    PP.save();
  });

  PP.jobsHome = el => {
    if (!el) return;
    const render = () => {
      const state = jobState(), todays = jobsFor(state.day);
      el.innerHTML = `<section class="f-jobs"><div class="f-jobshead"><h3>🧺 Today's helper jobs</h3><button type="button" class="opt f-read" aria-label="Read my jobs">🔊</button></div>
        <div class="f-joblist">${todays.map(job => {
          const done = !!state.paid[job.id], have = Math.min(job.n, state.count[job.id] || 0);
          return `<button type="button" class="f-job${done ? ' done' : ''}" data-job="${job.id}"><b>${job.emoji}</b><span>${PP.esc(job.text())}${job.n > 1 && !done ? ` <small>${have} of ${job.n}</small>` : ''}</span><i>${done ? '✅' : '💖 5'}</i></button>`;
        }).join('')}</div>
        <div class="f-jobsfoot"><span>${state.bonus ? '🌟 All done! Super helper!' : 'Do all 3 for 10 bonus hearts!'}</span><button type="button" class="opt f-booth">📸 Photo booth</button></div></section>`;
      PP.$$('[data-job]', el).forEach(b => b.onclick = () => {
        const job = todays.find(x => x.id === b.dataset.job);
        PP.sfx.pop();
        if (state.paid[job.id]) { PP.speak(`You did it! ${job.text()}.`); return; }
        PP.go(job.go);
        PP.speak(job.text());
      });
      PP.$('.f-read', el).onclick = () => PP.speak('Today\'s helper jobs. ' + todays.map(job => job.text() + (state.paid[job.id] ? ', done' : '')).join('. ') + '.');
      PP.$('.f-booth', el).onclick = () => { PP.sfx.pop(); PP.go('photo'); };
    };
    render();
    PP.onLeave(PP.on('track', render));
  };
})();
// END fun.js
