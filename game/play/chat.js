// The friends' talk: chatting with picture answers, passing on Daddy's love, a word after a game, and Fern's story table.
// Everything here also works with no internet and with the AI switched off; then the lines are picked on the device.
import { A } from '../app.js';
import { S, save, pick, track, reward, skill } from '../save.js';
import { sfx, speak, hush } from '../audio.js';
import { $, $$, el, root, icon, btn, esc, panel, panelOpen, confetti } from '../ui/kit.js';
import { talk } from '../ui/hud.js';
import { dad } from '../ui/love.js';
import { unread } from '../data/mail.js';
import { petThumb } from '../gfx/thumbs.js';
import { ACTS, EXTRA } from './act.js';
import { lineOf, TOPICS, FEELINGS } from '../ai/bank.js';
import { sortTyped, checkReply, CARE, SERIOUS } from '../ai/guard.js';
import { TALES, PICTURES, serverKnows } from '../ai/tales.js';
import { STORIES } from '../data/stories.js';
import { loadPack } from '../voice.js';
import { ai, aiReady, call, facts, decide, fresh, rules, note, playedGame, sinceLove } from '../ai/brain.js';

export const TALK = { menu: 'Shall we make up a story, or shall I tell you one of mine?', shelf: 'Which one would you like to hear?', hero: 'Who is our story about?', place: 'Where do they go?', thing: 'And what do they find?' };
// a friend's recorded line as the talk box wants it. With another name than Daddy the words without a name are the ones said
export const line = (who, id) => { const t = lineOf(who, id); return t && { t: t.replace(/\{dad\}/g, dad()), alt: /\{dad\}/.test(t) && dad() !== 'Daddy' ? lineOf(who, 'loved0') : undefined }; };
const TELLER = { id: 'narrator', name: 'Storyteller', icon: 'lighthouse' }, care = k => ({ t: CARE[k], who: 'narrator' }), fill = o => ({ ...o, label: o.label.replace('{dad}', esc(dad())) });
const told = () => { ai().told = Date.now(); save(); };
export const openGames = () => [...ACTS, ...Object.values(EXTRA).filter(e => e.at)].map(a => a.id);
const game = id => ACTS.find(a => a.id === id) || EXTRA[id];

// ---------- a chat with one of the friends ----------
export async function chat(g, n) {
  const id = n.id, who = { id, name: n.pet.name, species: n.pet.species, actor: n.a }, short = n.pet.name.replace('Captain ', ''), say = async (lines, options) => { let r = -1; lines = lines.filter(Boolean); for (const l of lines) note(l.who ? 'Storyteller' : short, l.t, l.ai ? 'ai' : 'line'); const cut = lines.findIndex(l => l.who); if (cut < 0) return talk(who, lines, options); if (cut) await talk(who, lines.slice(0, cut)); r = await talk(TELLER, lines.slice(cut), options); return r; }; let hello = line(id, fresh(id, ['hello'])), turns = 0; g.twoShot(n.a); track('chat');
  const quit = async () => { await say([line(id, 'bye0')]); g.freeShot(); };
  while (turns++ < 6) {
    const typing = S.settings.aiType && aiReady(), opts = [...TOPICS.map(fill), ...(typing ? [{ id: 'type', icon: 'pencil', label: 'Say something' }] : []), { id: 'bye', icon: 'wave_hand', label: 'Bye' }].map((o, i) => ({ ...o, cls: ['sky', 'sun', 'grape', 'rose', '', 'plain', 'plain'][i] })), r = await say([hello], opts); hello = line(id, 'more0'); const t = opts[r]; if (!t) { g.freeShot(); return; } if (t.id === 'bye') break; note('Child', t.label, 'child');
    if (t.id === 'daddy') { await love(g, n, who, say); continue; }
    if (t.id === 'next') { const d = await decide(id, 'hello', null, openGames()), a = game(d.next); if (!a) continue; const go = await say([line(id, 'next0')], [{ label: a.name, icon: a.icon }, { label: 'Not now' }]); if (go === 0) { g.freeShot(); g.runAct(a.id); return; } continue; }
    let feeling, topic = t.id, typed;
    if (t.id === 'type') { typed = await ask(); if (typed === null) continue; const k = sortTyped(typed); note('Child', typed, 'child'); if (k !== 'ok') { if (await careFor(g, k, say)) { g.freeShot(); return; } continue; } topic = 'silly'; }
    if (topic === 'feel') { const f = await say([line(id, 'ask0')], FEELINGS.map((o, i) => ({ ...o, cls: ['sun', 'grape', 'sky', 'coral', 'sky', 'rose'][i] }))); const o = FEELINGS[f]; if (!o) break; feeling = o.id; note('Child', o.label, 'child'); if (o.local) { await feel(g, n, o.id, say); continue; } }
    if (!await exchange(id, topic, feeling, typed, say, g)) { g.freeShot(); return; }
  }
  await quit();
}
// recorded line, then new words with answers to tap, back and forth a few times. false: the chat is over
async function exchange(id, topic, feeling, typed, say, g) {
  const own = () => line(id, fresh(id, [topic === 'feel' ? feeling : topic])); if (!aiReady()) { await say([own()]); return true; }
  let q = { do: 'say', friend: id, topic, feeling, typed, facts: facts() };
  for (;;) {
    const w = thinking(); let r = null; try { r = await call(q, 16000); } catch (e) { /* the recorded line below */ } w(); if (!r) { await say([q.note ? { t: CARE.lost, who: 'narrator' } : own()]); return true; }
    if (r.care) return !await careFor(g, r.care, say); const l = line(id, r.line) || own(), ok = r.text && !checkReply(r.text) && (r.picks || []).every(p => !checkReply(p, { max: 34, words: 5 })); if (!ok) { await say([l]); return true; }
    const picks = r.note ? r.picks.slice(0, 3) : [], k = await say([l, { t: r.text, ai: true }], picks.length ? [...picks.map((p, i) => ({ label: esc(p), cls: ['sky', 'sun', 'grape'][i] })), { label: 'Bye', icon: 'wave_hand', cls: 'plain' }] : undefined); if (!picks.length) return false; if (k < 0) return false; if (k >= picks.length) return true; note('Child', picks[k], 'child'); q = { do: 'say', friend: id, topic, feeling, note: r.note, pick: picks[k], facts: facts() };
  }
}
const thinking = () => { const b = el(`<div class="toast dots" role="status">${icon('talk')}<i></i><i></i><i></i></div>`), t = setTimeout(() => root().appendChild(b), 350); return () => { clearTimeout(t); b.remove(); }; };
async function feel(g, n, k, say) { const go = await say([line(n.id, k + '0'), care(k === 'lonely' ? 'miss' : k === 'sad' ? 'sad' : 'scared')].slice(0, k === 'cross' ? 1 : 2), k === 'cross' ? [{ label: 'Better!', icon: 'check' }, { label: 'Paint it', icon: 'palette', cls: 'grape' }] : [{ label: 'A hug', icon: 'hug', cls: 'rose' }, { label: 'My letters', icon: 'letter', cls: 'sky' }, { label: 'Okay', icon: 'check' }]); const to = k === 'cross' ? [null, 'paint'][go] : [['mail', 'hug'], ['mail', 'letters'], null][go]; if (!to) return; g.freeShot(); if (Array.isArray(to)) A.open(...to); else A.open(to); await shut(); g.twoShot(n.a); }
const shut = () => new Promise(r => { const t = setInterval(() => { if (!panelOpen() && !A.hold && !A.stage) { clearInterval(t); r(); } }, 300); });
async function love(g, n, who, say) { sfx.sparkle(); const l = line(n.id, fresh(n.id, ['love'])); told(); g.fx.hearts(n.a.p.x, n.a.p.y + 1.6, n.a.p.z, 14); const r = await say([l], [{ label: 'My letters', icon: 'letter', cls: 'sky' }, { label: 'A hug', icon: 'hug', cls: 'rose' }, { label: 'Aw!', icon: 'heart' }]); if (r > 1 || r < 0) return; g.freeShot(); A.open('mail', ['letters', 'hug'][r]); await shut(); g.twoShot(n.a); }
// a fixed answer. The serious ones stay on the screen, and end the chat
async function careFor(g, k, say) { if (!SERIOUS.includes(k)) { await say([care(k)]); return false; } note('Storyteller', CARE[k], 'line'); g.freeShot(); await new Promise(r => panel({ title: 'Please tell a grown-up', icon: 'heart', width: '30em', cls: 'care', html: `<p style="font-size:1.3em">${esc(CARE[k])}</p>`, buttons: [{ label: 'Okay', icon: 'check' }], x: false, keep: true, say: CARE[k], onClose: r })); return true; }
// off unless a parent switches it on: a line to type, or to say with the microphone key of the keyboard
function ask() { return new Promise(r => { let v = null; const p = panel({ title: 'Say something', icon: 'pencil', width: '30em', html: '<label class="set big"><input type="text" maxlength="120" autocomplete="off" autocapitalize="sentences" aria-label="Your words" style="flex:1;width:100%"></label><p class="soft">Do not type names, places or numbers. Your grown-up can see this chat.</p>', buttons: [{ label: 'Back', cls: 'plain' }, { label: 'Say it', icon: 'talk', act: () => { v = $('input', p.body).value; } }], onClose: () => r(v) }); const i = $('input', p.body); i.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') { v = i.value; p.close(true); } }; setTimeout(() => i.focus(), 200); }); }

// ---------- a friend pops up for a moment while you play ----------
let card = null; export const callerOff = () => { if (card) card(); };
export function caller(g, id, l, button) {
  callerOff(); const n = id && g.friends.get(id), short = n ? n.pet.name.replace('Captain ', '') : 'You have mail!', b = el(`<div class="caller" role="status">${n ? `<img alt="" src="${petThumb(n.pet, 'head')}">` : icon('letter', 'mail')}<p><b>${esc(short)}</b>${esc(l.t)}</p>${button ? btn(button.label, button.icon, 'go sky') : ''}<button type="button" class="x" aria-label="Close">${icon('close')}</button></div>`); root().appendChild(b); let t = 0; const watch = setInterval(() => { if (A.stage || A.hold || g.act) off(); }, 250), off = card = () => { clearTimeout(t); clearInterval(watch); b.remove(); if (card === off) card = null; }; $('.x', b).onclick = () => { hush(); off(); }; const go = $('.go', b); if (go) go.onclick = () => { sfx.tap(); hush(); off(); button.act(); }; sfx.chime(); if (n) note(short, l.t, 'line'); speak(l.t, { who: id || 'narrator', alt: l.alt }).then(s => { t = setTimeout(off, Math.max(button ? 9000 : 6000, (s || 0) * 1000 + 3000)); });
}
const HOST = { green: ['pip', 'poppy'], woods: ['bruno', 'fern'], beach: ['coral', 'sandy'], canyon: ['rusty', 'dot'], peak: ['frost', 'breeze'] };
const near = g => { const l = HOST[g.zone] || HOST.green; return l[Math.floor(Math.random() * l.length)]; };
// once in a while, when nothing else is going on: the nearest friend passes on that Daddy loves them
let nextLook = 0;
export function visit(g) {
  if (A.time < nextLook) return; nextLook = A.time + 15; if (panelOpen() || g.act || A.stage || A.talking || g.mode !== 'play' || card || document.querySelector('.toast, .zone, .hint')) return; if (postman(g)) return; if (sinceLove() < 12) return; const id = near(g); told(); g.fx.hearts(g.player.p.x, g.player.p.y + 1.5, g.player.p.z, 10); caller(g, id, line(id, fresh(id, ['love'])), { label: 'My letters', icon: 'letter', act: () => A.open('mail', 'letters') });
}
// something Daddy sent from his phone has come in: said once for each letter, to the child it is for
const called = new Set();
function postman(g) {
  const id = q => q.id + ' ' + S.settings.childName, l = unread().filter(q => !called.has(id(q))); if (!l.length) return false; l.forEach(q => called.add(id(q))); g.fx.hearts(g.player.p.x, g.player.p.y + 1.5, g.player.p.z, 14);
  caller(g, null, { t: `There is a letter from ${dad()}!`, alt: 'There is a letter for you!' }, { label: 'Open it', icon: 'letter', act: () => A.open('mail', 'letters') }); return true;
}
// ---------- after a game: a word about how it went, how hard it is next time, and what to try next ----------
const SKILL = { cookies: 'math', bubbles: 'letters', music: 'memory', stones: 'pattern', glide: 'shapes', says: 'says', riddles: 'riddles', four: 'four' };
export function finished(g, d, medal, slips, best) { // asked while the medal is still on the screen, so the answer is ready
  playedGame(d.id); const last = { id: d.id, medal, slips: slips || 0, best }, id = near(g); return { id, last, choice: decide(id, medal > 1 ? 'win' : 'try', last, openGames()) };
}
export async function afterwards(g, f) {
  const c = await Promise.race([f.choice, new Promise(r => setTimeout(() => r(null), 1500))]) || rules(f.id, f.last.medal > 1 ? 'win' : 'try', f.last, openGames()), k = SKILL[f.last.id]; if (k && c.by === 'ai' && c.level && c.level !== 'same') { S.skill[k] = Math.max(1, Math.min(5, skill(k) + (c.level === 'harder' ? 1 : -1))); save(); }
  A.decided = c; if (panelOpen() || g.act || A.stage || A.talking || g.mode !== 'play') return; if (c.love) told(); const a = game(c.next), l = line(f.id, c.love || c.line); caller(g, f.id, l, a ? { label: a.name, icon: a.icon, act: () => g.runAct(a.id) } : null);
}

// ---------- Story Spinner: make one from three pictures, or hear one of Fern's own ----------
const lastOf = {}; // no page is told the same way twice in a row
const turn = (k, list) => { const l = list.filter(t => t !== lastOf[k]); return lastOf[k] = pick(l.length ? l : list); };
// the seven pages for three pictures
export const tell = (hero, place, thing) => [turn('hero ' + hero, TALES.hero[hero]), turn('place ' + place, TALES.place[place]), TALES.thing[thing], TALES.oops[place], TALES.solve[thing][hero], TALES.after[thing], turn('end', TALES.end)];
export function story(g) {
  let got = {}, fetched = null, over = false; const keys = ['hero', 'place', 'thing'], p = panel({ title: 'Story Spinner', icon: 'book', width: '40em', cls: 'spinner', html: '<div class="slots"></div><div class="stage"></div>', onClose: () => { hush(); over = true; } }), slots = $('.slots', p.body), stage = $('.stage', p.body), ask = k => speak(TALK[k], { who: 'fern' }); track('story'); playedGame('story'); ['fern', 'spinner'].forEach(loadPack);
  const draw = () => { slots.innerHTML = keys.map(k => `<span class="${got[k] ? 'on' : ''}">${got[k] ? icon(got[k].icon) : '?'}</span>`).join(''); };
  const cards = (l, act) => { $('.grid4', stage).innerHTML = l.map((o, i) => `<button type="button" class="card" data-i="${i}">${icon(o.icon)}<span>${esc(o.label)}</span>${o.done ? `<b class="own" role="img" aria-label="Heard">${icon('check')}</b>` : ''}</button>`).join(''); $$('[data-i]', stage).forEach(b => b.onclick = () => { sfx.sparkle(); act(l[b.dataset.i], +b.dataset.i); }); };
  const menu = () => { got = {}; slots.innerHTML = ''; stage.innerHTML = `<h3 class="mid">${TALK.menu}</h3><div class="grid4 two"></div>`; cards([{ icon: 'wand', label: 'Make a story' }, { icon: 'book', label: "Fern's stories" }], (o, i) => i ? shelf() : step()); ask('menu'); };
  // ---- Fern's own stories ----
  const shelf = () => { loadPack('stories'); slots.innerHTML = ''; const heard = S.tales = Array.isArray(S.tales) ? S.tales : []; stage.innerHTML = `<h3 class="mid">${TALK.shelf}</h3><div class="grid4 shelf"></div><div class="row center">${btn('Back', 'back', 'plain')}</div>`; cards(STORIES.map(s => ({ icon: s.icon, label: s.title, done: heard.includes(s.id) })), (o, i) => { const s = STORIES[i]; pages([{ icons: [s.icon], text: s.title, title: true }, ...s.pages.map(([, icons, text]) => ({ icons, text }))], null, 'fern', () => { if (!heard.includes(s.id)) heard.push(s.id); finish(shelf); }); }); $('.row .btn', stage).onclick = () => { sfx.tap(); menu(); }; ask('shelf'); };
  // ---- one from three pictures ----
  const step = () => { draw(); const k = keys.find(q => !got[q]); if (!k) { choose(); return; } stage.innerHTML = `<h3 class="mid">${TALK[k]}</h3><div class="grid4"></div>`; cards(PICTURES[k], o => { got[k] = o; step(); }); ask(k); };
  const three = (l, all) => l.map((text, i) => ({ icons: keys.map(k => got[k].icon), text, upto: all ? 2 : i, now: all ? -1 : [0, 1, 2, 1, 0, 2][i] }));
  const choose = () => { const ids = keys.map(k => got[k].id), known = keys.every(k => serverKnows(k, got[k].id)); fetched = known && S.settings.ageBand === '7-9' && aiReady() ? call({ do: 'story', parts: Object.fromEntries(keys.map((k, i) => [k, ids[i]])), facts: facts() }, 20000).catch(() => null) : null; pages(three(tell(...ids)), null, 'fern', () => fetched ? again() : finish(step)); }; // told out loud first, then, for those who can read, a brand new one
  const pages = (l, title, voice, done) => { let i = -1; const many = l.filter(q => !q.title).length, skip = l.length - many; p.el.classList.add('telling'); const next = () => { if (over) return; i++; if (i >= l.length) { p.el.classList.remove('telling'); done(); return; } const q = l[i], upto = q.upto ?? q.icons.length; stage.innerHTML = `${title ? `<h3 class="mid">${esc(title)}</h3>` : ''}<div class="page"><div class="pic">${q.icons.map((n, j) => `<b class="${j <= upto ? 'in' : ''}${j === (q.now ?? (q.title ? 0 : -1)) ? ' now' : ''}">${icon(n)}</b>`).join('')}</div>${q.title ? `<h2 class="mid">${esc(q.text)}</h2>` : `<p>${esc(q.text)}</p>`}</div><div class="row center"><small class="soft">${q.title ? '' : `${i + 1 - skip} / ${many}`}</small>${btn(i === l.length - 1 ? 'The end' : 'Next', i === l.length - 1 ? 'check' : 'next')}</div>`; sfx.page(); if (voice) speak(q.text, { who: voice }); $('.btn', stage).onclick = () => { hush(); sfx.tap(); next(); }; }; next(); };
  const again = () => { stage.innerHTML = `<div class="mid"><p style="font-size:1.2em">Want a brand new one with the same pictures? You read this one!</p><div class="row center">${btn('New story', 'book', 'grape')}${btn('All done', 'check')}</div></div>`; const b = $$('.btn', stage); b[1].onclick = () => finish(step); b[0].onclick = async () => { b[0].disabled = true; const w = thinking(), r = await fetched; w(); if (over) return; const ok = r && Array.isArray(r.pages) && [r.title, ...r.pages].every(t => !checkReply(t, { max: 260, words: 44 })); if (!ok) { finish(step); return; } note('Fern', r.title + ': ' + r.pages.join(' '), 'ai'); pages(three(r.pages, true), r.title, null, () => finish(step)); }; };
  const finish = more => { if (over) return; got = {}; slots.innerHTML = ''; confetti(60); sfx.yay(); reward(4); stage.innerHTML = `<div class="mid"><h2>The end!</h2><div class="row center">${btn('Another story', 'redo', 'sky')}${btn('All done', 'check')}</div></div>`; const b = $$('.btn', stage); b[0].onclick = () => { sfx.tap(); more(); }; b[1].onclick = () => p.close(); };
  menu();
}
