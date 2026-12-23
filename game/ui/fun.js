// Something fun for today: a little thing to do, a silly question, a rhyme, true or silly, or a secret message in pictures. It lies under
// the letter of the day. The words are the game's own (game/data/today.js) and are never signed by Daddy.
import { S, save, reward, track, shuffle, today, pick, players } from '../save.js';
import { deal, itemOf, CHEER } from '../data/today.js';
import { sky } from '../data/weather.js';
import { A } from '../app.js';
import { sfx, speak } from '../audio.js';
import { sib } from './daily.js';
import { panel, closeAll, $, $$, icon, btn, esc, confetti } from './kit.js';

const KIND = { do: ['Try this', 'sprout', 'leaf'], rather: ['Would you rather', 'shapes', 'grape'], rhyme: ['Finish the rhyme', 'note', 'sky'], true: ['True or silly?', 'laugh', 'sun'], code: ['A secret message', 'eye', 'coral'] };
const kindOf = c => c[0].split('.')[0], had = () => { const l = S.love; return l.fun && typeof l.fun === 'object' && !Array.isArray(l.fun) ? l.fun : (l.fun = {}); };
// the one that lies there today stays until it is done, also when the game is closed in between
function card(fresh) { const h = had(); if (!fresh && h.day === today() && Array.isArray(h.now) && itemOf(h.now)) return h.now; h.now = deal(h, { hour: new Date().getHours(), sky: sky(), sib: players().length > 1, not: h.now ? kindOf(h.now) : '' }); h.day = today(); h.ok = false; save(); return h.now; }
export const funCard = () => { const k = KIND[kindOf(card())]; return `<button type="button" class="funcard" data-fun>${icon(k[1])}<span><small>Something fun for today</small><b>${k[0]}</b></span>${icon('next', 'go')}</button>`; };
const fill = t => t.replace(/\{sib\}/g, () => sib() || 'somebody');
// a sign for every letter of a secret message
const SIGN = { a: 'apple', b: 'ball', c: 'cat', d: 'dog', e: 'flower', f: 'fish', g: 'gift', h: 'hat', i: 'icecream', j: 'joke', k: 'kite', l: 'lighthouse', m: 'moon', n: 'note', o: 'compass', p: 'palette', q: 'crown', r: 'rainbow', s: 'star', t: 'tree', u: 'umbrella', v: 'flame', w: 'watermelon', x: 'glitter', y: 'sun', z: 'bolt' };

export function openFun(fresh) {
  const c = card(fresh), k = kindOf(c), it = itemOf(c), [name, ic, col] = KIND[k], p = panel({ title: name, icon: ic, cls: `fun fun-${k}`, width: '34em', html: '<div class="funbox"></div>' }), box = $('.funbox', p.body); let over = false;
  const end = (say, happy = true) => { if (over) return; over = true; const h = had(); if (!h.ok) { h.ok = true; if (h.paid !== today() || (h.times || 0) < 5) { h.times = h.paid === today() ? (h.times || 0) + 1 : 1; h.paid = today(); reward(2); } track('fun'); } save(true); if (happy) { sfx.yay(); confetti(70); }
    const f = document.createElement('div'); f.className = 'funend'; f.innerHTML = `${say ? `<p class="funsay" role="status">${esc(say)}</p>` : ''}<div class="row center">${btn('One more', 'redo', 'sky funmore')}${btn('All done', 'check', 'fundone')}</div>`; box.appendChild(f); $('.funmore', f).onclick = () => { p.close(true); openFun(true); }; $('.fundone', f).onclick = () => { sfx.tap(); p.close(); }; f.scrollIntoView({ block: 'nearest' }); if (say) speak(say); };
  const wrong = b => { sfx.no(); b.classList.remove('wob'); void b.offsetWidth; b.classList.add('wob'); };
  if (k === 'do') {
    const t = fill(it), draws = /^Draw |^Write your name/.test(t); box.innerHTML = `<p class="funbig">${esc(t)}</p><div class="row center funacts">${draws ? btn('Paint it here', 'palette', 'grape paints') : ''}${btn('Another idea', 'redo', 'plain funskip')}${btn('I did it!', 'check', 'did')}</div>`; speak(t);
    $('.did', box).onclick = () => { $('.funacts', box).remove(); end(''); }; $('.funskip', box).onclick = () => { sfx.page(); p.close(true); openFun(true); }; if (draws) $('.paints', box).onclick = () => { sfx.tap(); closeAll(); A.open('paint'); };
  } else if (k === 'rather') {
    const q = `Would you rather ${it[0]}, or ${it[1]}?`; box.innerHTML = `<div class="rather">${it.map((o, i) => `<button type="button" class="pickme ${['grape', 'coral'][i]}" data-i="${i}"><span>${esc(o)}</span></button>`).join('<i>or</i>')}</div>`; speak(q);
    $$('[data-i]', box).forEach(b => b.onclick = () => { if (over) return; $$('[data-i]', box).forEach(o => o.classList.add(o === b ? 'yes' : 'no')); sfx.sparkle(); end(pick(CHEER), false); });
  } else if (k === 'rhyme') {
    const [line, word, ...not] = it; box.innerHTML = `<p class="funbig">${esc(line)} <u>?</u></p><div class="words">${shuffle([word, ...not]).map((w, i) => `<button type="button" class="btn ${['sky', 'grape', 'sun'][i]}" data-w="${esc(w)}"><span>${esc(w)}</span></button>`).join('')}</div>`; speak(line);
    $$('[data-w]', box).forEach(b => b.onclick = () => { if (over) return; if (b.dataset.w !== word) return wrong(b); const u = $('u', box); u.textContent = word; u.classList.add('in'); $('.words', box).remove(); end(''); speak(`${line} ${word}.`); });
  } else if (k === 'true') {
    const [t, yes, why] = it; box.innerHTML = `<p class="funbig">${esc(t)}</p><div class="words">${btn('True', 'check', 'leaf', 'data-y="1"')}${btn('Silly', 'laugh', 'sun', 'data-y="0"')}</div>`; speak(t);
    $$('[data-y]', box).forEach(b => b.onclick = () => { if (over) return; const right = Number(b.dataset.y) === yes; $('.words', box).remove(); end(why, right); if (!right) sfx.pop(); }); // a wrong guess is a surprise and not a mistake
  } else {
    const need = [...new Set(it.replace(/ /g, ''))], extra = shuffle('aeiostrnlmhpbdgk'.split('').filter(l => !need.includes(l))).slice(0, Math.max(0, Math.min(3, 12 - need.length))), key = [...need, ...extra].sort(), all = [...it]; let at = 0;
    box.innerHTML = `<p class="mid soft">Every picture is a letter. Find the letter for the one that shines.</p><div class="code">${it.split(' ').map(w => `<span class="cword">${[...w].map(l => `<i>${icon(SIGN[l])}<b></b></i>`).join('')}</span>`).join('')}</div><div class="codekey">${key.map(l => `<button type="button" data-l="${l}" aria-label="${l}">${icon(SIGN[l])}<b>${l}</b></button>`).join('')}</div>`; const slots = $$('.code i', box), letters = all.filter(l => l !== ' '), next = () => slots.forEach((s, i) => s.classList.toggle('now', i === at)); next(); speak('Every picture is a letter. Find the letter for the one that shines.');
    $$('[data-l]', box).forEach(b => b.onclick = () => { if (over) return; if (b.dataset.l !== letters[at]) return wrong(b); $('b', slots[at]).textContent = letters[at]; slots[at].classList.add('in'); sfx.note(at % 8); at++; next(); if (at === letters.length) { $('.codekey', box).remove(); setTimeout(() => end(it[0].toUpperCase() + it.slice(1) + '!'), 350); } });
  }
  return p;
}
