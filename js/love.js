window.PP = window.PP || {};
// Love: Daddy's mailbox, the Briar Briar game, Daddy's hug, photos and voice clips.
// Defines only; the DOM is touched when a screen renders.

// ===================== LOVE NOTES: add new ones at the end =====================
// {child} = childName, {dad} = dadName, {daddy} = dadName in lower case
PP.LOVE_NOTES = [
  '{child}, {child}! I love you more than all the stars in the sky.',
  'You make my heart so happy, every single day.',
  'I am so proud of you, {child}. You are kind, brave and so smart.',
  'Love you, love you! (You know what to say!)',
  'You are my favorite person in the whole wide world.',
  'When you laugh, the whole world gets brighter.',
  'I love you to the moon and back, and back to the moon again!',
  'Nothing you could ever do would make me stop loving you.',
  'Your pets are lucky to have you, and so am I.',
  'Every time you are kind to someone, you make the world better. I love that about you.',
  'Did you know? You are the best thing that ever happened to me.',
  'I love your giggles, your hugs and your silly faces.',
  "It's okay to make mistakes. I love you just the same, always.",
  'You can do hard things, {child}. I believe in you.',
  'Close your eyes and feel a big hug. That one is from me!',
  "I love you when you're happy, and I love you when you're sad. I love you all the time.",
  '{child}, you shine like the sun.',
  'My love for you is bigger than the ocean.',
  'You are special because you are you.',
  'Thank you for being my {child}. Love you, love you!',
  'I love hearing about your day. You always have the best stories.',
  'You are so good at taking care of your pets. You have a big, caring heart.',
  'Two hearts, one love: yours and mine.',
  'You make me smile even on cloudy days.',
  "I'm the luckiest {daddy} in the world because I have you.",
  "Keep dreaming big dreams, {child}. I'll always cheer for you.",
  'Your hugs are the best hugs in the whole universe.',
  "You are loved. You are loved. You are loved. That's even more than two!",
  'Being your {daddy} is my favorite thing.',
  '{child}, {child}... {dad}, {dad}... Love you, love you... Love you too!',
];
// ===============================================================================

(() => {
  PP.SCREENS = PP.SCREENS || {};
  const HUG_MS = 5200, HUG_REWARD_GAP_MS = 120000, MAX_RECORD_MS = 60000, MAX_AUDIO_BYTES = 15e6;
  const CLIPS = [['briar', '{child}, {child}'], ['loveyou', 'Love you, love you'], ['lovetoo', 'Love you too'], ['what', 'What, what'], ['goodnight', 'Goodnight'], ['special', 'A special message']];

  const settings = () => (PP.S && PP.S.settings) || {};
  const child = () => String(settings().childName || '').trim() || 'Briar';
  const dad = () => String(settings().dadName || '').trim() || 'Daddy';
  const fill = t => t.replace(/\{child\}/g, () => child()).replace(/\{dad\}/g, () => dad()).replace(/\{daddy\}/g, () => dad().toLowerCase());
  const today = () => { const d = new Date(), p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
  const restart = (el, cls) => { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); };
  const warn = (what, err) => console.warn('Cuddle Club love: ' + what, err);

  function state() {
    const s = PP.S.love || (PP.S.love = { count: 0, last: '', hugAt: 0 });
    s.count = Math.max(0, Math.floor(Number(s.count)) || 0);
    return s;
  }
  const waiting = () => !!PP.S && state().last !== today();

  // ---------- device-only media store (IndexedDB), every call fails soft ----------
  let dbOpen = null;
  function database() {
    if (dbOpen) return dbOpen;
    dbOpen = new Promise(resolve => {
      if (!window.indexedDB) return resolve(null);
      const timer = setTimeout(() => resolve(null), 4000); // iPad Safari can hang on open
      try {
        const req = window.indexedDB.open('cuddle-club-media', 1);
        req.onupgradeneeded = () => {
          req.result.createObjectStore('clips');
          req.result.createObjectStore('photos', { keyPath: 'id', autoIncrement: true });
        };
        req.onsuccess = () => { clearTimeout(timer); req.result.onclose = () => { dbOpen = null; }; resolve(req.result); };
        req.onerror = () => { clearTimeout(timer); warn('open failed', req.error); resolve(null); };
      } catch (e) { clearTimeout(timer); warn('open failed', e); resolve(null); }
    }).then(db => { if (!db) dbOpen = null; return db; });
    return dbOpen;
  }
  // Resolves { ok, value }.
  const store = (name, mode, op) => database().then(db => !db ? { ok: false } : new Promise(resolve => {
    const fail = err => { warn(name + ' ' + mode + ' failed', err); resolve({ ok: false }); };
    try {
      const tx = db.transaction(name, mode), req = op(tx.objectStore(name));
      tx.oncomplete = () => resolve({ ok: true, value: req.result });
      tx.onerror = tx.onabort = () => fail(tx.error);
    } catch (e) { dbOpen = null; fail(e); }
  }));
  const toURL = rec => URL.createObjectURL(new Blob([rec.data], { type: rec.type }));
  const clipURLs = {}, photoURLs = {};
  const forget = (map, key) => { if (map[key]) URL.revokeObjectURL(map[key]); delete map[key]; };

  // putClip(key, null) deletes the clip
  async function putClip(key, blob) {
    try {
      const rec = blob ? { data: await blob.arrayBuffer(), type: blob.type } : null;
      const res = await store('clips', 'readwrite', s => rec ? s.put(rec, key) : s.delete(key));
      if (res.ok) forget(clipURLs, key);
      return res.ok;
    } catch (e) { warn('save clip failed', e); return false; }
  }
  async function clipURL(key) {
    try {
      if (clipURLs[key]) return clipURLs[key];
      const res = await store('clips', 'readonly', s => s.get(key));
      if (!res.ok || !res.value) return null;
      return clipURLs[key] || (clipURLs[key] = toURL(res.value));
    } catch (e) { warn('read clip failed', e); return null; }
  }

  // One shared player: iPad only lets an element play later if a tap started it once.
  const SILENCE = 'data:audio/wav;base64,UklGRiYAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQIAAAAAAA==';
  let player = null, playToken = 0, armed = false, endClip = null;
  const getPlayer = () => player || (player = window.Audio ? new window.Audio() : null);
  function armAudio() {
    if (armed || !window.Audio || !document.addEventListener) return;
    armed = true;
    const bless = () => {
      document.removeEventListener('click', bless, true);
      const a = getPlayer();
      a.src = SILENCE;
      const p = a.play();
      if (p) p.catch(e => { if (e.name === 'NotAllowedError') document.addEventListener('click', bless, true); });
    };
    document.addEventListener('click', bless, true);
  }
  function stopClip() { playToken++; if (player) player.pause(); if (endClip) endClip(true); }
  // Resolves when playback ends: true if a recording played (or a newer request replaced this one,
  // so the caller stays quiet), false if there is none, read aloud is off, or it cannot play.
  async function playClip(key, force) {
    if (!force && settings().voice === false) return false;
    stopClip();
    const mine = playToken;
    const url = await clipURL(key);
    if (mine !== playToken) return true;
    const a = url && getPlayer();
    if (!a) return false;
    try {
      if (window.speechSynthesis) window.speechSynthesis.cancel();
      a.src = url;
      return await new Promise(resolve => {
        const done = ok => { clearTimeout(timer); if (endClip === done) endClip = null; a.onended = a.onerror = null; resolve(ok); };
        // gives up if playback never starts; once started, allows a long recording
        let timer = setTimeout(() => done(false), 4000);
        endClip = done;
        a.onended = () => done(true);
        a.onerror = () => done(false);
        Promise.resolve(a.play()).then(() => {
          if (endClip !== done) return;
          clearTimeout(timer); timer = setTimeout(() => done(true), 180000);
        }, e => { if (mine === playToken) warn('play failed', e); done(mine !== playToken); });
      });
    } catch (e) { warn('play failed', e); return false; }
  }

  // Shrink to at most 1024px on the long side, as JPEG.
  const shrink = blob => new Promise((resolve, reject) => {
    const img = new window.Image(), url = URL.createObjectURL(blob);
    const done = (fn, v) => { clearTimeout(timer); URL.revokeObjectURL(url); fn(v); };
    const timer = setTimeout(() => done(reject, new Error('picture timed out')), 15000);
    img.onerror = () => done(reject, new Error('not a picture'));
    img.onload = () => {
      const k = Math.min(1, 1024 / Math.max(img.width, img.height)), c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k));
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      c.toBlob(out => out ? done(resolve, out) : done(reject, new Error('could not shrink picture')), 'image/jpeg', 0.85);
    };
    img.src = url;
  });
  async function addPhoto(blob) {
    try {
      const small = await shrink(blob), data = await small.arrayBuffer();
      const res = await store('photos', 'readwrite', s => s.add({ data, type: 'image/jpeg' }));
      return res.ok ? res.value : null;
    } catch (e) { warn('add photo failed', e); return null; }
  }
  async function photos() {
    try {
      const res = await store('photos', 'readonly', s => s.getAll());
      return res.ok ? res.value.map(r => ({ id: r.id, url: photoURLs[r.id] || (photoURLs[r.id] = toURL(r)) })) : [];
    } catch (e) { warn('read photos failed', e); return []; }
  }
  async function removePhoto(id) {
    const res = await store('photos', 'readwrite', s => s.delete(id));
    if (res.ok) forget(photoURLs, id);
    return res.ok;
  }
  PP.media = { putClip, clipURL, playClip: key => playClip(key), addPhoto, photos, removePhoto };

  // ---------- shared screen bits ----------
  // Timers, voice and clips that stop when the screen is left.
  function scope() {
    let alive = true;
    const ids = [];
    PP.onLeave(() => {
      alive = false; ids.forEach(clearTimeout); stopClip();
      if (window.speechSynthesis) window.speechSynthesis.cancel();
    });
    return { alive: () => alive, later: (fn, ms) => ids.push(setTimeout(fn, ms)) };
  }
  // A slower, lower voice for Daddy's lines when there is no recording.
  function sayWarm(text) {
    const synth = window.speechSynthesis;
    if (!synth || !window.SpeechSynthesisUtterance) return PP.speak(text);
    if (!settings().voice) return;
    synth.cancel();
    const u = new window.SpeechSynthesisUtterance(text);
    u.rate = 0.82; u.pitch = 0.75; u.lang = 'en-US';
    synth.speak(u);
  }
  const daddySays = (key, text, sc) => PP.media.playClip(key).then(ok => { if (!ok && sc.alive()) sayWarm(text); });
  const head = title => `<div class="l-bar"><button type="button" class="pill l-back" aria-label="Back">⬅️</button><h2>${title}</h2></div>`;
  const wireBack = app => { PP.$('.l-back', app).onclick = () => { PP.sfx.pop(); PP.go('love'); }; };

  // ---------- main love screen ----------
  function mainView(app, sc) {
    const pet = PP.cur(), d = PP.esc(dad()), c = PP.esc(child()), isNew = waiting();
    const choice = (v, emoji, label, extra = '') => `<button type="button" class="l-choice l-choice-${v}${extra}" data-view="${v}"><span>${emoji}</span><b>${label}</b></button>`;
    app.innerHTML = `<div class="l-room"><div class="l-floaters" aria-hidden="true" data-layout-ok>${'<i>💗</i><i>💕</i><i>💖</i>'.repeat(3)}</div>
      <h2>${d} loves you, ${c}!</h2><div class="bubble" id="say"></div>
      <button type="button" class="l-holder" aria-label="${PP.esc(pet.name)} holding a big heart">${PP.petSVG(pet, 'joy')}<span class="l-bigheart">💖</span></button></div>
      <div class="l-choices">${choice('mail', isNew ? '💌' : '📮', d + "'s Mailbox", isNew ? ' l-new' : '')}${choice('game', '💞', c + ' ' + c + ' game')}${choice('hug', '🤗', d + "'s Hug")}</div>
      <section class="l-album" hidden><h3>📸 ${d} and ${c}</h3><div class="l-strip"></div></section>`;
    PP.$$('[data-view]', app).forEach(b => b.onclick = () => { PP.sfx.pop(); PP.go('love', b.dataset.view); });
    const holder = PP.$('.l-holder', app);
    holder.onclick = () => { restart(holder, 'bounce'); PP.sfx.voice(pet.species); PP.say(`${dad()} loves you so much!`); };
    const album = PP.$('.l-album', app), strip = PP.$('.l-strip', app);
    const drawAlbum = () => PP.media.photos().then(list => {
      if (!sc.alive()) return;
      album.hidden = !list.length;
      strip.innerHTML = list.map((p, i) => `<button type="button" class="l-photo" data-i="${i}" aria-label="Photo ${i + 1}"><img src="${PP.esc(p.url)}" alt="Photo ${i + 1}"></button>`).join('');
      PP.$$('[data-i]', strip).forEach(b => b.onclick = () => {
        PP.sfx.sparkle(); PP.speak(`${dad()} and ${child()}!`);
        PP.modal({ html: `<img class="l-bigphoto" src="${PP.esc(list[b.dataset.i].url)}" alt="${PP.esc(dad())} and ${PP.esc(child())}">`, buttons: [{ label: 'Love it! 💖' }] });
      });
    });
    drawAlbum();
    PP.onLeave(PP.on('lovemedia', drawAlbum));
    PP.speak(isNew ? `You have a letter from ${dad()}! Tap the mailbox.` : `${dad()} loves you, ${child()}! Pick the mailbox, the ${child()} ${child()} game, or a hug.`);
  }

  // ---------- mailbox ----------
  const TOMORROW = 'A new letter comes tomorrow.';
  function mailView(app, sc) {
    const pet = PP.cur(), notes = PP.LOVE_NOTES;
    app.innerHTML = `${head(`💌 ${PP.esc(dad())}'s Mailbox`)}<div class="l-desk"></div>
      <section class="l-box"><h3>📮 My letter box</h3><div class="l-letters"></div></section>`;
    wireBack(app);
    const desk = PP.$('.l-desk', app), letters = PP.$('.l-letters', app);

    function show(i) {
      const text = fill(notes[i]);
      stopClip();
      desk.innerHTML = `<article class="l-paper"><span class="l-stamp" aria-hidden="true">💖</span><p class="l-note">${PP.esc(text)}</p><p class="l-sign">Love, ${PP.esc(dad())}</p></article>
        <div class="l-row"><button type="button" class="big l-read">🔊 Read it to me</button><button type="button" class="big l-hear" hidden>🎙️ Hear ${PP.esc(dad())}</button></div>
        ${waiting() ? '' : `<p class="l-hint">${TOMORROW}</p>`}`;
      PP.$('.l-read', desk).onclick = () => { stopClip(); PP.speak(text); };
      const hear = PP.$('.l-hear', desk);
      hear.onclick = () => daddySays('special', text, sc);
      PP.media.clipURL('special').then(url => { if (url && sc.alive()) hear.hidden = false; });
      // one utterance: a second speak() would cut the letter off
      PP.speak(waiting() ? text : `${text} ${TOMORROW}`);
    }
    function drawBox() {
      const n = Math.min(state().count, notes.length);
      letters.innerHTML = n ? Array.from({ length: n }, (_, i) => `<button type="button" class="l-letter" data-n="${i}" aria-label="Letter ${i + 1}"><span>💌</span><b>${i + 1}</b></button>`).join('') : '<p class="l-hint">Your letters will live here.</p>';
      PP.$$('[data-n]', letters).forEach(b => b.onclick = () => { PP.sfx.pop(); show(Number(b.dataset.n)); });
    }
    drawBox();
    if (!waiting()) return show((Math.max(1, state().count) - 1) % notes.length);

    const line = `${pet.name} has a letter from ${dad()}! Tap it to open it!`;
    desk.innerHTML = `<div class="l-carry"><div class="l-carrypet">${PP.petSVG(pet, 'happy')}</div>
      <button type="button" class="l-envelope" aria-label="Open the letter">💌</button></div><p class="l-line">${PP.esc(line)}</p>`;
    const envelope = PP.$('.l-envelope', desk);
    envelope.onclick = () => {
      envelope.onclick = null;
      if (!waiting()) return;
      const s = state();
      s.count++; s.last = today(); PP.save();
      show((s.count - 1) % notes.length); drawBox(); PP.loveBadge();
      PP.sfx.sparkle(); PP.confetti();
      PP.reward(2); PP.track('letter');
    };
    PP.sfx.voice(pet.species); PP.speak(line);
  }

  // ---------- Briar Briar: call and response ----------
  const ANSWERS = { dad: ['👨', '{dad}, {dad}'], lovetoo: ['💕', 'Love you too'], loveyou: ['💞', 'Love you, love you'] };
  const SILLY = [['🍌', 'Banana, banana'], ['🦆', 'Quack, quack'], ['🐮', 'Moo, moo'], ['🧦', 'Stinky socks'], ['🥒', 'Pickle, pickle']];
  // call = [Daddy's clip key, Daddy's line, Briar's answer, true when Daddy gets the last word]
  const HELLO = ['briar', '{child}, {child}', 'dad'];
  const USUAL = [HELLO, ['loveyou', 'Love you, love you', 'lovetoo']];
  const WHAT = [HELLO, ['what', 'What, what', 'loveyou', true]];
  function gameView(app, sc) {
    const pet = PP.cur(), calls = [...USUAL, ...WHAT, ...PP.pick([USUAL, WHAT])];
    app.innerHTML = `${head(`💞 ${PP.esc(child())} ${PP.esc(child())}`)}<div class="l-game">
      <div class="l-speech" aria-live="polite"><svg viewBox="0 0 200 170" preserveAspectRatio="none" aria-hidden="true"><path d="M100 166C40 126 4 94 4 52C4 22 27 4 54 4C74 4 91 15 100 32C109 15 126 4 146 4C173 4 196 22 196 52C196 94 160 126 100 166Z"/></svg><div><small></small><b></b></div></div>
      <div class="l-gamepet"><div class="bubble" id="say"></div><div class="l-petart">${PP.petSVG(pet, 'happy')}</div></div>
      <div class="l-twos" aria-hidden="true"></div><div class="l-answers"></div>
      <div class="l-row"><button type="button" class="opt l-again">🔊 ${PP.esc(dad())} again</button><button type="button" class="opt l-hearall">🔊 My choices</button></div></div>`;
    wireBack(app);
    const q = sel => PP.$(sel, app);
    const answers = q('.l-answers'), art = q('.l-petart'), twos = q('.l-twos'), speech = q('.l-speech');
    let at = 0, locked = false, current = null, offered = [];

    function daddyLine(key, text) {
      current = [key, fill(text)];
      PP.$('small', speech).textContent = `${dad()} says`;
      PP.$('b', speech).textContent = current[1];
      restart(speech, 'bounce');
      daddySays(key, current[1], sc);
    }
    function turn() {
      if (at >= calls.length) return finish();
      const [key, text, want] = calls[at];
      const right = [ANSWERS[want][0], fill(ANSWERS[want][1]), true];
      offered = PP.shuffle([right, ...PP.shuffle(SILLY).slice(0, at < 2 ? 1 : 2)]);
      answers.innerHTML = offered.map((o, i) => `<button type="button" class="l-answer" data-i="${i}"><span>${o[0]}</span><b>${PP.esc(o[1])}</b></button>`).join('');
      art.innerHTML = PP.petSVG(pet, 'happy');
      locked = false;
      daddyLine(key, text);
      PP.$$('[data-i]', answers).forEach(btn => btn.onclick = () => {
        if (locked) return;
        const [, line, ok] = offered[btn.dataset.i];
        stopClip();
        if (!ok) {
          PP.sfx.oops(); restart(btn, 'wobble');
          PP.say(`Almost! ${dad()} says "${current[1]}". You say "${right[1]}"!`);
          return;
        }
        locked = true;
        btn.classList.add('l-right', 'bounce');
        art.innerHTML = PP.petSVG(pet, 'joy');
        PP.sfx.voice(pet.species); PP.sfx.sparkle(); PP.say(line);
        twos.textContent = '💕'.repeat(Math.min(16, 2 ** at)); // hearts double: 2, 4, 8...
        restart(twos, 'bounce');
        const last = calls[at][3];
        at++;
        sc.later(() => {
          if (!last) return turn();
          answers.innerHTML = '';
          daddyLine('lovetoo', 'Love you too');
          sc.later(turn, 2600);
        }, 2200);
      });
    }
    function finish() {
      const line = 'Love you too... and two!', note = '"Too" and "two" sound the same! So our love comes in twos.';
      q('.l-game').innerHTML = `<div class="l-finale"><div class="l-twohearts" aria-hidden="true"><span>💖</span><span>💖</span></div>
        <h2>${line}</h2><p>${note}</p><div class="l-row"><button type="button" class="big l-replay">🔁 Play again</button><button type="button" class="big l-done">💝 All done</button></div></div>`;
      q('.l-replay').onclick = () => PP.go('love', 'game');
      q('.l-done').onclick = () => PP.go('love');
      PP.confetti(); PP.sfx.yay(); PP.speak(`${line} ${note}`);
      PP.reward(5); PP.track('briar');
    }
    q('.l-again').onclick = () => { if (current) daddySays(current[0], current[1], sc); };
    q('.l-hearall').onclick = () => { stopClip(); PP.speak(offered.map(o => o[1]).join('... or... ')); };
    turn();
  }

  // ---------- Daddy's hug: press and hold ----------
  function hugView(app, sc) {
    const pet = PP.cur(), ask = `Press and hold the big heart for a hug from ${dad()}!`;
    app.innerHTML = `${head(`🤗 ${PP.esc(dad())}'s Hug`)}<div class="l-hug"><span class="l-moon" aria-hidden="true">🌙</span><span class="l-rocket" aria-hidden="true">🚀</span>
      <div class="l-hugpet">${PP.petSVG(pet, 'happy')}</div><p class="l-hugtext" aria-live="polite">${PP.esc(ask)}</p>
      <button type="button" class="l-hugbtn" aria-label="Press and hold for a hug"><span>💖</span></button></div>`;
    wireBack(app);
    const hug = PP.$('.l-hug', app), btn = PP.$('.l-hugbtn', app), heart = PP.$('span', btn), text = PP.$('.l-hugtext', app), art = PP.$('.l-hugpet', app);
    const stages = [[0, `${dad()} loves you this much...`], [0.45, 'this much...'], [0.68, 'THIS MUCH...']];
    let holding = false, full = false, raf = 0, start = 0, stage = -1, note = -1;
    PP.onLeave(() => { holding = false; cancelAnimationFrame(raf); });
    const size = p => { heart.style.transform = `scale(${1 + p * 1.3})`; };

    function frame() {
      if (!holding) return;
      const p = Math.min(1, (Date.now() - start) / HUG_MS);
      size(p);
      const n = Math.floor(p * 7);
      if (n !== note) { note = n; PP.sfx.note(n); }
      if (stage + 1 < stages.length && p >= stages[stage + 1][0]) {
        text.textContent = stages[++stage][1];
        text.style.fontSize = 24 + stage * 8 + 'px';
        PP.speak(text.textContent);
      }
      if (p < 1) raf = requestAnimationFrame(frame); else finish();
    }
    function press() {
      if (holding || full) return;
      holding = true; start = Date.now(); stage = note = -1;
      hug.classList.add('l-holding');
      raf = requestAnimationFrame(frame);
    }
    function release() {
      if (!holding) return;
      holding = false; cancelAnimationFrame(raf);
      hug.classList.remove('l-holding'); size(0);
      text.textContent = 'Keep holding for a great big hug!';
      PP.speak(text.textContent);
    }
    function finish() {
      holding = false; full = true;
      hug.classList.remove('l-holding'); hug.classList.add('l-hugged');
      art.innerHTML = PP.petSVG(pet, 'joy');
      text.textContent = 'to the moon and back!';
      text.style.fontSize = '44px';
      PP.confetti(); PP.sfx.yay(); PP.speak(text.textContent);
      const s = state();
      if (Date.now() - (s.hugAt || 0) >= HUG_REWARD_GAP_MS) { s.hugAt = Date.now(); PP.reward(1); }
      PP.track('hug');
      sc.later(() => {
        full = false; hug.classList.remove('l-hugged'); size(0);
        art.innerHTML = PP.petSVG(pet, 'happy');
        text.textContent = 'Hold the heart for another hug!';
        text.style.fontSize = '';
      }, 5000);
    }
    btn.onpointerdown = e => {
      e.preventDefault();
      if (btn.setPointerCapture) btn.setPointerCapture(e.pointerId);
      press();
    };
    btn.onpointerup = btn.onpointercancel = btn.onlostpointercapture = release;
    btn.onkeydown = e => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); press(); } };
    btn.onkeyup = btn.onblur = release;
    btn.oncontextmenu = e => e.preventDefault();
    PP.speak(ask);
  }

  const VIEWS = { mail: mailView, game: gameView, hug: hugView };
  PP.SCREENS.love = (app, arg) => (Object.hasOwn(VIEWS, arg) ? VIEWS[arg] : mainView)(app, scope());

  // ---------- home card and header dot ----------
  PP.loveHome = el => {
    if (!el) return;
    const isNew = waiting(), d = PP.esc(dad());
    el.innerHTML = `<button type="button" class="l-home${isNew ? ' l-new' : ''}"><span aria-hidden="true">${isNew ? '💌' : '💝'}</span>
      <span><b>${isNew ? `A letter from ${d}!` : `${d}'s love corner`}</b><small>${isNew ? 'Tap to open it' : 'Letters, games and hugs'}</small></span></button>`;
    PP.$('button', el).onclick = () => { PP.sfx.pop(); PP.go('love', isNew ? 'mail' : undefined); };
  };
  // core calls this after every screen render, which also readies audio for the next tap
  PP.loveBadge = () => {
    armAudio();
    const btn = PP.$('#love-btn');
    if (!btn || !PP.S) return;
    const isNew = waiting();
    btn.classList.toggle('l-new', isNew);
    btn.setAttribute('aria-label', isNew ? `A new letter from ${dad()}` : `${dad()}'s love corner`);
  };

  // ---------- parent corner: photos and voice clips ----------
  let recording = null; // { key, stop }
  let askingMic = false;

  // First tap arms the button, second tap within 4 seconds deletes.
  function twoTap(btn, run) {
    const label = btn.textContent;
    let armedUntil = 0;
    btn.onclick = () => {
      if (Date.now() < armedUntil) { armedUntil = 0; btn.textContent = label; return run(); }
      armedUntil = Date.now() + 4000;
      btn.textContent = 'Tap again to delete';
      setTimeout(() => { btn.textContent = label; }, 4000);
    };
  }

  async function record(panel, key, btn, tell, saved) {
    if (recording) { const same = recording.key === key; recording.stop(); if (same) return; }
    if (askingMic) return;
    const media = window.navigator && window.navigator.mediaDevices;
    if (!media || !media.getUserMedia || !window.MediaRecorder) return tell('Recording is not available here. Use "Choose a recording" instead.');
    let stream = null;
    try {
      askingMic = true;
      stream = await media.getUserMedia({ audio: true });
      if (panel.isConnected === false) return stream.getTracks().forEach(t => t.stop());
      const rec = new window.MediaRecorder(stream), parts = [], began = Date.now();
      let watch = 0;
      const stop = () => { if (rec.state !== 'inactive') rec.stop(); };
      rec.ondataavailable = e => { if (e.data && e.data.size) parts.push(e.data); };
      rec.onerror = e => { warn('recorder error', e.error || e); stop(); };
      rec.onstop = async () => {
        clearInterval(watch); stream.getTracks().forEach(t => t.stop());
        if (recording && recording.stop === stop) recording = null;
        btn.textContent = '⏺️ Record'; btn.classList.remove('on');
        if (!parts.length) return tell('Nothing was recorded. Please try again.');
        const ok = await putClip(key, new Blob(parts, { type: rec.mimeType || parts[0].type }));
        tell(ok ? 'Saved!' : 'Could not save on this iPad.'); saved();
      };
      stopClip(); rec.start();
      recording = { key, stop };
      btn.textContent = '⏹️ Stop'; btn.classList.add('on');
      tell('Recording... tap Stop when you are done.');
      // closing the parent corner or leaving it running too long ends the recording
      watch = setInterval(() => { if (panel.isConnected === false || Date.now() - began > MAX_RECORD_MS) stop(); }, 400);
    } catch (e) {
      warn('record failed', e);
      if (stream) stream.getTracks().forEach(t => t.stop());
      tell(e && (e.name === 'NotAllowedError' || e.name === 'SecurityError')
        ? 'The microphone is blocked. Allow microphone access for Cuddle Club in iPad Settings, or use "Choose a recording".'
        : 'Could not use the microphone. Use "Choose a recording" instead.');
    } finally { askingMic = false; }
  }

  PP.parentExtras = el => {
    if (!el) return;
    const d = PP.esc(dad());
    el.innerHTML = `<div class="l-parent"><h3>📸 Photos of ${d} and ${PP.esc(child())}</h3>
      <p class="l-private">Photos and recordings stay on this iPad only.</p>
      <label class="opt l-file">➕ Add photos<input type="file" class="l-addphoto" accept="image/*" multiple></label>
      <p class="l-msg l-photomsg" role="status"></p><div class="l-thumbs"></div>
      <h3>🎙️ ${d}'s voice</h3>${CLIPS.map(([key, label]) => `<div class="l-clip" data-clip="${key}"><b>"${PP.esc(fill(label))}"</b> <small></small>
        <div class="opts"><button type="button" class="opt l-rec">⏺️ Record</button><label class="opt l-file">📁 Choose a recording<input type="file" accept="audio/*"></label>
        <button type="button" class="opt l-play" disabled>▶️ Play</button><button type="button" class="opt l-del" disabled>🗑️ Delete</button></div><p class="l-msg" role="status"></p></div>`).join('')}</div>`;
    const changed = () => PP.emit('lovemedia');
    const thumbs = PP.$('.l-thumbs', el), photoMsg = PP.$('.l-photomsg', el), add = PP.$('.l-addphoto', el);
    const drawThumbs = () => photos().then(list => {
      thumbs.innerHTML = list.map((p, i) => `<figure><img src="${PP.esc(p.url)}" alt="Photo ${i + 1}"><button type="button" class="opt" data-i="${i}">Remove</button></figure>`).join('');
      PP.$$('[data-i]', thumbs).forEach(b => twoTap(b, async () => {
        const ok = await removePhoto(list[b.dataset.i].id);
        photoMsg.textContent = ok ? 'Photo removed.' : 'Could not remove that photo.';
        drawThumbs(); changed();
      }));
    });
    add.onchange = async () => {
      const files = Array.from(add.files || []);
      add.value = '';
      if (!files.length) return;
      photoMsg.textContent = 'Adding...';
      let failed = 0;
      for (const file of files) if (await addPhoto(file) == null) failed++;
      photoMsg.textContent = failed ? `${failed} photo(s) could not be saved.` : 'Saved!';
      drawThumbs(); changed();
    };
    drawThumbs();

    PP.$$('[data-clip]', el).forEach(row => {
      const key = row.dataset.clip, status = PP.$('small', row), msg = PP.$('.l-msg', row);
      const rec = PP.$('.l-rec', row), file = PP.$('input', row), play = PP.$('.l-play', row), del = PP.$('.l-del', row);
      const tell = t => { msg.textContent = t; };
      const refresh = () => clipURL(key).then(url => {
        status.textContent = url ? '✅ saved' : 'not recorded yet';
        play.disabled = del.disabled = !url;
      });
      rec.onclick = () => record(el, key, rec, tell, refresh);
      file.onchange = async () => {
        const f = file.files && file.files[0];
        file.value = '';
        if (!f) return;
        if (f.type && !/^(audio|video)\//.test(f.type)) return tell('That file is not a recording.');
        if (f.size > MAX_AUDIO_BYTES) return tell('That recording is too big. Please pick a shorter one.');
        tell(await putClip(key, f) ? 'Saved!' : 'Could not save on this iPad.');
        refresh();
      };
      play.onclick = async () => { if (!await playClip(key, true)) tell('This recording could not be played.'); };
      twoTap(del, async () => { stopClip(); tell(await putClip(key, null) ? 'Deleted.' : 'Could not delete it.'); refresh(); });
      refresh();
    });
  };

  // ---------- stickers, and the header dot when a new day starts while open ----------
  PP.STICKERS = PP.STICKERS || [];
  PP.STICKERS.push(
    // names stay generic: settings are not loaded yet when these are pushed
    { id: 'l-letters', emoji: '💌', name: 'Love Letters', hint: 'Open 5 love letters', key: 'letter', n: 5 },
    { id: 'l-briar', emoji: '💞', name: 'Love Game', hint: 'Play the love game 3 times', key: 'briar', n: 3 },
    { id: 'l-hug', emoji: '🤗', name: 'Big Hug', hint: 'Get 10 big hugs', key: 'hug', n: 10 },
  );
  if (PP.on) PP.on('tick', () => PP.loveBadge());
})();
// END love.js
