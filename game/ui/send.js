// Sending something to Daddy: the window in the mailbox, the question before a painting goes, and the switch in the parent corner.
import { A } from '../app.js';
import { S, kids } from '../save.js';
import { ai } from '../ai/brain.js';
import { HEARTS, heartSVG } from '../data/hearts.js';
import { LIMIT, send, sendOn, setSend, mayIt, waitingMine, waitingBy, throwAway, sentCount, onOutbox, reason } from '../data/outbox.js';
import { sfx, speak } from '../audio.js';
import { SAY } from './send-words.js';
import { panel, ask, $, $$, icon, btn, esc } from './kit.js';

export { sendOn };
const dad = () => String(S.settings.dadName || '').trim() || 'Daddy';
const tell = k => { const [text, alt] = SAY[k], t = text.replace(/\{dad\}/g, () => dad()); speak(t, { alt }); return t; };

// ---------- in the mailbox: pick a heart or a picture from the wall ----------
export function sendBox() {
  const art = S.art; let off = () => {};
  const p = panel({ title: `Send to ${esc(dad())}`, icon: 'heart', cls: 'love sending', width: '40em', html: `<p class="mid soft waits" role="status" hidden></p><h3>Pick a heart</h3><div class="sendhearts">${HEARTS.map(h => `<button type="button" data-h="${h[0]}" aria-label="${h[1]}">${heartSVG(h[0])}</button>`).join('')}</div><h3>Or pick a painting</h3>${art.length ? `<div class="grid art">${art.map((u, i) => `<button type="button" class="card" data-i="${i}" aria-label="Painting ${i + 1}"><img alt="" src="${esc(u)}"></button>`).join('')}</div>` : `<div class="row center">${btn('Paint one', 'brush', 'grape', 'data-paint')}</div>`}`, onClose: () => off() });
  const count = () => waitingMine().then(n => { const w = $('.waits', p.body); w.hidden = !n; w.textContent = n === 1 ? 'One thing is waiting to go. It is safe here.' : `${n} things are waiting to go. They are safe here.`; }); off = onOutbox(count); count(); tell('pick');
  $$('[data-h]', p.body).forEach(b => b.onclick = () => { sfx.tap(); p.close(true); sure({ heart: b.dataset.h }, sendBox); });
  $$('[data-i]', p.body).forEach(b => b.onclick = () => { sfx.tap(); p.close(true); sure({ art: art[b.dataset.i] }, sendBox); });
  const paint = $('[data-paint]', p.body); if (paint) paint.onclick = () => { sfx.tap(); p.close(true); A.open('paint'); };
}

// ---------- one look before it goes, then where it went ----------
const FACE = { sent: 'heart', net: 'cloud', later: 'clock', help: 'hand', many: 'hearts', full: 'letter', off: 'lock', fail: 'photo' };
export function sure(what, back = () => {}) {
  const pic = what.heart ? `<div class="sendpic heart">${heartSVG(what.heart)}</div>` : `<div class="sendpic"><img alt="The painting" src="${esc(what.art)}"></div>`;
  const p = panel({ title: `Send this to ${esc(dad())}?`, icon: what.heart ? 'heart' : 'photo', cls: 'love sending', width: '27em', html: `${pic}<p class="mid sendsay" aria-live="polite" hidden></p><div class="row center sendgo">${btn('Not now', '', 'plain')}${btn('Send', 'letter', 'rose')}</div>`, x: false, keep: true }), [no, yes] = $$('.sendgo .btn', p.body), t = $('.sendpic', p.body), say = $('.sendsay', p.body); tell('sure');
  no.onclick = () => { sfx.back(); p.close(true); back(); };
  yes.onclick = async () => {
    no.disabled = yes.disabled = true; sfx.whoosh(); t.classList.add('go'); const fly = new Promise(r => setTimeout(r, 1100)); let how = 'fail'; try { how = await send(what); } catch (e) { console.warn('Cuddle Club: sending', e); } await fly; if (!p.open) return;
    t.className = 'sendpic heart done'; t.innerHTML = how === 'sent' && what.heart ? heartSVG(what.heart) : icon(FACE[how]); $('h2', p.el).textContent = how === 'sent' ? 'Sent!' : ['net', 'later', 'help'].includes(how) ? 'Safe in the mailbox' : how === 'many' ? 'So much love!' : 'Not this time';
    say.hidden = false; say.textContent = tell(how); if (how === 'sent') sfx.yay(); else sfx.good(); $('.sendgo', p.body).innerHTML = btn('Okay', 'check'); $('.sendgo .btn', p.body).onclick = () => { sfx.tap(); p.close(true); back(); };
  };
}

// ---------- the parent corner. The family code is typed once, under AI friends ----------
export const sendCorner = () => `<h3>Send to ${esc(dad())}</h3><div class="sendbox"><label class="set"><span>Children may send hearts and pictures to ${esc(dad())}'s page</span><input type="checkbox" data-send ${sendOn() ? 'checked' : ''}></label><p class="soft sendmsg" role="status"></p>${btn('Throw away what is waiting', 'trash', 'plain sendclear', 'hidden')}
    <p class="soft"><b>What is sent, to your own server and shown only on ${esc(dad())}'s own page:</b> the color of the heart, or the one picture the child picks from the clubhouse wall, the child's name as you typed it under Children, and when. That can be a painting or an island photo of the pet. <b>Never sent:</b> the album's photos, recordings, or a picture nobody picked. None of it goes to Ollama. At most ${LIMIT.day} things a day from each child. What is waiting is not in a copy of the game. ${esc(dad())} can delete them on his page.</p></div>`;
const WHY = { 400: 'The server is not ready for this yet.', 401: 'The family code was changed. Type the new one below.', 403: 'This copy of the game cannot send anything.', 429: 'Enough tries for now. Try again later.', 503: 'The server is not ready for this yet.' }, WAIT = { net: ', for the internet', later: ', the server has had enough for now', help: ', the server did not take the family code' };
export function wireSend(root) {
  const box = $('.sendbox', root), on = $('[data-send]', box), msg = $('.sendmsg', box), bin = $('.sendclear', box); let turn = 0, asking = false; // the last tap counts: an answer to an earlier one switches nothing on
  const show = async note => { const by = await waitingBy(), l = Object.entries(by), n = l.reduce((a, q) => a + q[1], 0), all = sentCount(); if (!box.isConnected || asking) return; on.checked = sendOn(); bin.hidden = !n; msg.textContent = note || [!ai().code ? 'Off. Type the family code below, once, then switch this on.' : sendOn() ? 'On.' : 'Off. Nothing is sent.', all ? `Sent so far: ${all}.` : '', n ? `Waiting: ${n}${kids().length > 1 ? ` (${l.map(q => `${q[0]} ${q[1]}`).join(', ')})` : ''}${(sendOn() && WAIT[reason()]) || ''}.` : ''].filter(Boolean).join(' '); };
  on.onchange = async () => { sfx.tap(); const mine = ++turn; asking = false; if (!on.checked) { setSend(false); show(); return; } if (!ai().code) { show(); return; } asking = true; msg.textContent = 'Checking...'; const st = await mayIt(); if (mine !== turn || !box.isConnected) return; asking = false; if (st === 200) { setSend(true); show(); } else show(WHY[st] || (navigator.onLine === false ? 'There is no internet right now.' : 'The server did not answer. Try again in a minute.')); };
  bin.onclick = () => ask('Throw it away?', 'What is waiting will not be sent. The pictures stay on the wall.', 'Throw away', 'Keep', async () => { show(await throwAway() ? '' : 'Could not do that on this device.'); }, { cls: 'coral', say: false });
  const off = onOutbox(() => { if (box.isConnected) show(); else off(); }); show(); return () => show();
}
