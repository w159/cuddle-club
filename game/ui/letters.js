// The mailbox itself: the letter of the day from the game's own box, and what Daddy writes or says on his phone.
// The words of the letters are Daddy's own and stay as he wrote them.
import { A } from '../app.js';
import { S, save, bus, cur, track, reward, today } from '../save.js';
import { LOVE_NOTES } from '../data/words.js';
import { playClip, clipURL, stopClip } from '../data/media.js';
import { mine, seen, unread, opened, cant, loadMail, sync } from '../data/mail.js';
import { LETTER_ALT } from '../data/alt.js';
import { sfx, speak, hush, canSay } from '../audio.js';
import { panel, $, $$, icon, btn, esc, confetti } from './kit.js';
import { dad, fillName, openMail, says } from './love.js';

const daily = () => S.love.last !== today(), D = { who: 'daddy' };
export const mailWaiting = () => daily() || unread().length > 0;
export const letterDay = t => new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

export function letters() {
  const s = S.love, notes = LOVE_NOTES; s.count = Math.max(0, Math.floor(Number(s.count)) || 0);
  let at = null; // the letter from his phone that lies open, 'idle' when nothing new is waiting, or null
  let off = () => {};
  const p = panel({
    title: `${esc(dad())}'s mailbox`, icon: 'letter', cls: 'love', width: '36em',
    html: `<div class="desk"></div><div class="sentbox" hidden><h3 class="box">Sent by ${esc(dad())}</h3><div class="letters sent"></div></div><h3 class="box">My letter box</h3><div class="letters own"></div>`,
    buttons: [{ label: `More from ${esc(dad())}`, icon: 'hearts', cls: 'rose', act: () => { setTimeout(() => openMail('home'), 60); } }],
    onClose: () => { stopClip(); off(); },
  });
  const desk = $('.desk', p.body), own = $('.letters.own', p.body), sent = $('.letters.sent', p.body), dot = () => { if (A.game && A.game.hud) A.game.mailDot(); };
  const envelope = (html, act, cls = '') => { desk.innerHTML = `<button type="button" class="envelope ${cls}" aria-label="Open the letter">${icon('letter')}${cls ? icon('heart', 'mark') : ''}</button><p class="mid"><b>${html}</b></p>`; $('.envelope', desk).onclick = act; };

  // ---------- the letter of the day ----------
  const show = i => {
    const text = fillName(notes[i]), o = { ...D, alt: LETTER_ALT[i] }; at = null; stopClip();
    desk.innerHTML = `<article class="paper">${icon('heart', 'seal')}<p>${esc(text)}</p><b>Love, ${esc(dad())}</b></article><div class="row center">${btn('Read it to me', 'speaker', 'sky')}<button type="button" class="btn rose hear" hidden>${icon('mic')}<span>Hear ${esc(dad())}</span></button></div>${daily() ? '' : '<p class="mid soft">A new letter comes tomorrow.</p>'}`;
    const r = $('.btn', desk); r.hidden = !canSay(text, o); r.onclick = () => { stopClip(); speak(text, o); };
    const h = $('.hear', desk); h.onclick = () => says('special', text, () => p.open); clipURL('special').then(u => { if (u && p.open) h.hidden = false; }); speak(text, o);
  };
  const list = () => {
    const n = Math.min(s.count, notes.length); own.innerHTML = n ? Array.from({ length: n }, (_, i) => `<button type="button" data-n="${i}" aria-label="Letter ${i + 1}">${icon('letter')}<b>${i + 1}</b></button>`).join('') : '<p class="soft">Your letters will live here.</p>';
    $$('[data-n]', own).forEach(b => b.onclick = () => { sfx.page(); show(Number(b.dataset.n)); });
  };
  const ofTheDay = () => {
    envelope(`${esc(cur().name)} has a letter from ${esc(dad())}! Tap to open it.`, () => { if (!daily()) return; s.count++; s.last = today(); save(true); sfx.page(); sfx.sparkle(); confetti(80); show((s.count - 1) % notes.length); list(); reward(5); track('letter'); dot(); });
    speak(`${cur().name} has a letter from ${dad()}!`, { alt: dad() === 'Daddy' ? 'There is a letter from Daddy!' : 'There is a letter for you!' });
  };

  // ---------- what Daddy sent from his phone: it keeps its day, and opens as often as they like, with or without internet ----------
  const hear = (l, tapped) => {
    const b = $('.hearmail', desk), note = $('.hearmsg', desk); b.classList.add('down'); note.textContent = '';
    playClip('mail ' + l.id, true).then(ok => { if (at !== l || !p.open) return; b.classList.remove('down'); if (!ok && tapped) { cant(l); note.textContent = `${dad()}'s voice will not play here. Please show this to a grown-up.`; } });
  };
  const showSent = l => {
    stopClip(); hush(); at = l;
    desk.innerHTML = `<article class="paper sent"><small class="when">${letterDay(l.t)}</small>${icon('heart', 'seal')}<p>${l.text ? esc(l.text) : `A message in ${esc(dad())}'s own voice`}</p><b>Love, ${esc(dad())}</b></article><div class="row center">${l.data ? btn(`Hear ${esc(dad())}`, 'speaker', 'rose hearmail') : ''}${mailWaiting() ? btn('Next letter', 'next', 'sky nextmail') : ''}</div><p class="mid soft hearmsg" role="status"></p>`;
    const h = $('.hearmail', desk), n = $('.nextmail', desk); if (n) n.onclick = () => { sfx.page(); next(); };
    if (h) { h.onclick = () => { if (h.classList.contains('down')) stopClip(); else hear(l, true); }; hear(l); }
  };
  const openSent = l => { opened(l); sfx.page(); sfx.sparkle(); confetti(120); showSent(l); listSent(); reward(5); track('letter'); dot(); };
  const listSent = () => {
    const l = mine().reverse(); $('.sentbox', p.body).hidden = !l.length;
    sent.innerHTML = l.map((q, i) => `<button type="button" data-m="${i}" class="${seen(q) ? '' : 'new'}" aria-label="${seen(q) ? '' : 'New: '}${q.data ? 'Voice note' : 'Letter'} from ${letterDay(q.t)}">${icon(q.data ? 'mic' : 'letter')}<b>${letterDay(q.t)}</b></button>`).join('');
    $$('[data-m]', sent).forEach(b => b.onclick = () => { const o = l[b.dataset.m]; if (seen(o)) { sfx.page(); showSent(o); } else openSent(o); });
  };

  // what lies on the desk: first what Daddy sent, then the letter of the day, then the last one again
  function next() {
    const l = unread()[0]; at = null; stopClip();
    if (l) { envelope(`${esc(dad())} sent you ${l.data ? 'his voice' : 'a letter'}! Tap to open it.`.replace('his voice', 'a voice note'), () => openSent(l), 'sent'); speak(`There is a letter from ${dad()}!`, { alt: 'There is a letter for you!' }); return; }
    if (daily()) { ofTheDay(); return; } show((Math.max(1, s.count) - 1) % notes.length); at = 'idle';
  }
  // letters can come in, or be taken back, while the mailbox is open
  off = bus.on('mail', e => { if (!p.open) return; listSent(); if (at && at !== 'idle' && !mine().includes(at)) next(); else if (e.fresh && at === 'idle') next(); });
  list(); listSent(); next(); loadMail().then(() => sync());
}
