// Running an activity: how to play, countdown, score bar, medals and prizes. Each activity only supplies its own play.
import { S, save, track, reward, love, cur } from '../save.js';
import { sfx, playSong, speak, hush } from '../audio.js';
import { panel, el, root, icon, btn, confetti, closeAll, $ } from '../ui/kit.js';
import { signPost } from '../world/things.js';
import { A, dropWaits, wait } from '../app.js';
import { StarKick, HideSeek, Dash, Climb, Glide, Sled } from './acts-move.js';
import { Cookies, Bubbles, Mushrooms, Stones, Dance } from './acts-think.js';
import { Says, Riddles, Four } from './acts-more.js';
import { story, finished, afterwards, callerOff } from './chat.js';

// at: where its sign stands. how: pictures and a few words, read aloud. yay: what the narrator says for bronze, silver and gold.
export const ACTS = [
  { id: 'kick', yay: ['You kicked it like a champ!', 'What a striker! The crowd goes wild!', 'Nobody can stop your super kick!'], make: StarKick, name: 'Star Kick', zone: 'green', at: [-10, 28.5], icon: 'goal', color: '#35c081', how: [['kick', 'Run into the ball to kick it'], ['goal', 'Score past the goalie']], unit: 'goals', keys: ['game:chase'] },
  { id: 'cookies', yay: ['Those cookies look so yummy!', 'You are a cookie counting star!', 'The best baker on the whole island!'], make: Cookies, name: 'Cookie Catch', zone: 'green', at: [-17.5, -6.5], icon: 'cookie', color: '#ff9a3d', how: [['cookie', 'Catch cookies that add up to the number'], ['basket', 'Too many? The basket tips out!']], unit: 'orders', keys: ['game:count'], gold: 'game:math' },
  { id: 'music', yay: ['You have very good ears!', 'What a lovely mushroom song!', 'You remembered every single note!'], make: Mushrooms, name: 'Mushroom Music', zone: 'woods', at: [-66, 17.5], icon: 'mushroom', color: '#8f6bf2', how: [['note', 'Listen and watch the mushrooms'], ['jump', 'Bounce on them in the same order']], unit: 'notes', keys: ['game:memory'] },
  { id: 'stones', yay: ['You made it all the way across!', 'You spotted those patterns so well!', 'Not one toe got wet!'], make: Stones, name: 'Stepping Stones', zone: 'green', at: [24.5, -11], icon: 'stone', color: '#38a9f5', how: [['beads', 'Look at the pattern'], ['jump', 'Jump on the stone that comes next']], unit: 'steps', keys: ['game:pattern'] },
  { id: 'hide', yay: ['You found your friends!', 'Nobody can hide from you for long!', 'You have the sharpest eyes in the woods!'], make: HideSeek, name: 'Hide and Seek', zone: 'woods', at: [-50.5, 9.5], icon: 'eye', color: '#ff5c8a', how: [['tree', 'Your friends hide in the bushes'], ['hand', 'See a bush wiggle? Go and look!']], unit: 'found', keys: ['park:hide'] },
  { id: 'bubbles', yay: ['You popped so many letters!', 'You are a super speller!', 'Every word was just right!'], make: Bubbles, name: 'Word Bubbles', zone: 'beach', at: [-7.5, 63], icon: 'letters', color: '#38a9f5', how: [['bubble', 'Jump into the letter bubbles'], ['letters', 'Spell the word in order']], unit: 'words', keys: ['game:letters'] },
  { id: 'dash', yay: ['You ran the whole beach!', 'Wow, you are quick!', 'You ran like the wind!'], make: Dash, name: 'Beach Dash', zone: 'beach', at: [-29.5, 68.5], icon: 'flag', color: '#ff6f59', how: [['ring', 'Run through every ring'], ['clock', 'Be as fast as you can!']], unit: 'time', keys: [] },
  { id: 'dance', yay: ['You danced and danced!', 'What fantastic moves!', 'You are the star of the stage!'], make: Dance, name: 'Dance Party', zone: 'beach', at: [11, 72], icon: 'disco', color: '#8f6bf2', how: [['note', 'Watch the arrows fall'], ['hand', 'Tap its button when it lands in the ring']], unit: 'moves', keys: ['park:dance', 'game:music'] },
  { id: 'glide', yay: ['You flew over the whole canyon!', 'What a smooth pilot!', 'You were born to fly!'], make: Glide, name: 'Canyon Glide', zone: 'canyon', at: [60, 12.8], icon: 'glider', color: '#ffc53d', how: [['glider', 'Steer with the stick or arrow keys'], ['shapes', 'Fly through the shape you hear']], unit: 'shapes', keys: ['game:shapes'] },
  { id: 'sled', yay: ['Whee! What a ride!', 'You zoomed down that hill!', 'You are the champion of the snow!'], make: Sled, name: 'Sled Run', zone: 'peak', at: [3.4, -80.5], icon: 'sled', color: '#38a9f5', how: [['sled', 'Steer left and right down the hill'], ['heart', 'Grab hearts, dodge the snowmen']], unit: 'points', keys: [] },
];
// these are for fun: medals and hearts, but no Star Lights, so the island's 50 stay 50
export const EXTRA = {
  climb: { id: 'climb', yay: ['You reached the top!', 'You climbed so fast!', 'You are the champion of the mountain!'], make: Climb, name: 'Mountain Race', icon: 'flag', how: [['flag', 'Follow the flags up the path'], ['clock', 'Reach the top before time runs out']], unit: 'time', keys: [] },
  says: { id: 'says', yay: ['You are a good listener!', 'Captain Pip is very impressed!', 'You have the sharpest ears on the sea!'], make: Says, name: 'Pip Says', zone: 'green', at: [7, 18.5], icon: 'talk', color: '#38a9f5', how: [['talk', 'Copy the move when Pip says so'], ['close', 'No Pip says? Then do not move!']], unit: 'right', keys: ['game:says'] },
  riddles: { id: 'riddles', yay: ['You solved some tricky ones!', 'What a clever pirate you are!', 'No riddle is safe from you!'], make: Riddles, name: 'Riddle Reef', zone: 'beach', at: [-12, 72], icon: 'brain', color: '#8f6bf2', how: [['brain', 'Listen to the clues'], ['hand', 'Tap the picture you think it is']], unit: 'points', keys: ['game:riddles'] },
  four: { id: 'four', yay: ['You played a fine game!', 'You are a clever player!', 'You are the champion of the canyon!'], make: Four, name: 'Four Stars', zone: 'canyon', at: [58, 2], icon: 'star', color: '#ff6f59', how: [['hand', 'Tap a column to drop a star'], ['star', 'Get four in a row before Rusty does']], unit: 'wins', keys: ['game:four'] },
  story: { id: 'story', open: story, name: 'Story Spinner', zone: 'woods', at: [-58, 3], icon: 'book', color: '#35c081' },
};
export const FUN = Object.values(EXTRA).filter(e => e.at);
export const actPosts = g => [...ACTS, ...FUN].forEach(a => { const o = signPost(a.icon, a.color), [x, z] = a.at, y = g.W.T.height(x, z); o.position.set(x, y, z); const c = { kick: [0, 24], cookies: [-10, 2], sled: [0, -74], stones: [14, -8], says: [3, 18], riddles: [-8, 77], four: [56, 6], story: [-55, 1] }[a.id] || [0, 20]; o.rotation.y = Math.atan2(c[0] - x, c[1] - z); g.scene.add(o); g.W.solids.cyl(x, z, 0.45, y - 1, y + 2.9); g.W.spot({ x, z, r: 2.6, icon: a.icon, label: a.open ? a.name : `Play ${a.name}`, act: () => runAct(g, a.id) }); });

export const best = id => S.medals[id] || { m: 0, best: null };
export const hard = () => S.settings.ageBand === '7-9'; // ages 8 to 10 get tighter goals
const fmt = s => { const m = Math.floor(s / 60), q = s % 60; return `${m}:${q < 10 ? '0' : ''}${q.toFixed(1)}`; };
export const showScore = (d, v) => d.unit === 'time' ? fmt(v) : `${v} ${d.unit}`;

export function runAct(g, id, opts = {}) {
  const d = typeof id === 'object' ? id : ACTS.find(a => a.id === id) || EXTRA[id]; callerOff(); if (d.open) { g.input.release(); d.open(g); return; } const b = best(id), say = d.how.map(h => h[1]).join('. '); g.input.release(); let go = false;
  panel({ title: d.name, icon: d.icon, width: '32em', html: `<div class="how">${d.how.map(h => `<div>${icon(h[0])}<p>${h[1]}</p></div>`).join('')}</div>${b.best !== null ? `<p class="mid soft best">${icon(MED[b.m] || 'star')} Your best: <b>${showScore(d, b.best)}</b></p>` : ''}`, buttons: [{ label: 'Play!', icon: 'play', cls: 'big', act: () => { go = true; } }], say: `${d.name}. ${say}.`, onClose: () => { if (go) begin(g, d, opts); } });
}
const MED = { 1: 'medal_bronze', 2: 'medal_silver', 3: 'medal_gold' };
export const WORD = { 1: 'Well done!', 2: 'Great job!', 3: 'Gold! Amazing!' };

// g: the island's game, or the Drift (drift/drift.js), which answers to the same names and has its own prizes in won()
export function begin(g, d, opts) {
  if (g.act) g.act.stopNow(); // never two games at once
  const bar = el(`<div class="acts thru"><div class="score"></div></div>`), quit = el(`<button type="button" class="hb quit" aria-label="Pause">${icon('pause')}</button>`); root().append(bar, quit); const score = $('.score', bar), pills = {}; let over = false, paused = false, prompt = null;
  const X = { // what an activity can ask for
    g, d, opts, hard: hard(),
    pill(k, ic, text) { let p = pills[k]; if (!p) { p = pills[k] = el(`<div class="pill ${k}">${icon(ic)}<span></span></div>`); score.appendChild(p); } const s = $('span', p); if (s.textContent !== String(text)) { s.textContent = text; if (k !== 'time') { p.classList.remove('hit'); void p.offsetWidth; p.classList.add('hit'); } } },
    prompt(html, say) { if (prompt) prompt.remove(); prompt = null; if (html) { prompt = el(`<div class="prompt">${html}</div>`); bar.appendChild(prompt); } if (say) speak(say); },
    add(node) { bar.appendChild(node); return node; }, finish(v, medal, extra) { if (!over) done(v, medal, extra); }, stop: () => close(), later: (s, f) => wait(s, f, act),
  };
  g.act = null; g.hud.setAct(null); g.hud.setGoal(); g.stars.point(); g.leave = null; g.rig.free(); if (g.player.held) g.player.drop(); if (g.loose) g.loose.back(); const act = d.make(X); act.pause = pause; act.win = X.finish; act.stopNow = X.stop; const song = act.song; g.act = act; act.d = d; act.live = false; g.hud.h.classList.add('acting'); if (act.solo) g.hud.show(false); if (song) playSong(song, true);
  const real = act.update.bind(act); act.update = (dt, inp, play) => { if (paused) return; if (!act.live) { inp.x = inp.y = 0; inp.held = false; } real(dt, inp, play && act.live); };
  function pause() { if (paused || over) return; paused = true; panel({ title: 'Paused', icon: d.icon, html: `<p class="mid" style="font-size:1.2em">Keep playing ${d.name}?</p>`, x: false, buttons: [{ label: 'Stop', cls: 'plain', act: () => { close(); } }, { label: 'Keep playing', icon: 'play' }], onClose: () => { paused = false; } }); }
  quit.onclick = () => { sfx.tap(); pause(); };
  const count = act.count ?? 3; let n = count; const tick = () => { if (over) return; if (n > 0) { g.hud.big(n); sfx.tick(); n--; wait(0.75, tick, act); } else { if (count) { g.hud.big('Go!'); sfx.go(); } act.live = true; if (act.begin) act.begin(); } }; wait(0.35, tick, act);
  function close() { if (over) return; over = true; clean(); if (opts.done) opts.done(false); }
  function clean() { dropWaits(act); if (act.end) act.end(); bar.remove(); quit.remove(); g.act = null; g.player.busy = null; if (g.player.held) g.player.drop(); g.loopsOff(); g.hud.h.classList.remove('acting'); g.hud.show(true); g.rig.free(); g.goalT = 0; g.pair = null; hush(); g.song(); if (act.back) { g.player.body.teleport(act.back[0], act.back[1], act.back[2]); if (act.back[3] !== undefined) g.player.body.yaw = act.back[3]; g.rig.snap(g.player.body); } }
  function done(v, medal, extra = '') {
    over = true; act.live = false; const old = best(d.id), better = old.best === null || (d.unit === 'time' ? v < old.best : v > old.best), hearts = [0, 4, 7, 12][medal]; S.medals[d.id] = { m: Math.max(old.m, medal), best: better ? v : old.best }; d.keys.forEach(k => track(k)); if (medal === 3 && d.gold) track(d.gold); if (medal === 3 && old.m < 3) track('goldmedal'); track('win'); reward(hearts); love(cur(), 3); save(true); const next1 = opts.done || g.drift ? null : finished(g, d, medal, X.slips ? X.slips() : 0, better && old.best !== null);
    medal === 3 ? sfx.fanfare() : sfx.yay(); if (medal > 1) confetti(medal === 3 ? 140 : 70); g.player.busy = null; g.player.actor.anim.play('cheer', 2.2);
    wait(0.9, () => { clean(); let again = false; const one = !g.drift && !S.stars.includes(`a-${d.id}-1`), two = medal === 3 && !g.drift && !S.stars.includes(`a-${d.id}-2`), next = medal < 3 && !opts.done ? `<p class="mid soft">${act.goal ? `Gold: ${act.goal}` : ''}</p>` : '';
      panel({ cls: 'result', width: '27em', html: `<div class="mid">${icon(MED[medal], 'huge')}<h2>${WORD[medal]}</h2><p>${d.yay[medal - 1]}</p><p class="num">${showScore(d, v)}${better && old.best !== null ? ' <b class="price star">New best!</b>' : ''}</p>${extra}<p><span class="price">${icon('heart')} +${hearts}</span></p>${next}</div>`, buttons: opts.done ? [{ label: 'Yay!', icon: 'check' }] : [{ label: 'Play again', icon: 'redo', cls: 'sky', act: () => { again = true; } }, { label: 'Done', icon: 'check' }], say: `${WORD[medal]} ${d.yay[medal - 1]}`, keep: true, x: false, onClose: async () => { if (opts.done) { opts.done(true); return; } const on = () => again ? begin(g, d, opts) : next1 && afterwards(g, next1); if (g.drift) { await g.won(d, medal); on(); return; } if (EXTRA[d.id]) { on(); return; } if (one) await g.gotStar(`a-${d.id}-1`, `${d.name} star`); if (two) await g.gotStar(`a-${d.id}-2`, 'Gold medal star'); on(); } }); });
  }
}
