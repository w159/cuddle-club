// Save a copy and Restore, for the parent corner and for the first screen of a new device. The work is done in data/backup.js.
import { S } from '../save.js';
import { makeCopy, openCopy, restore, aboutHere } from '../data/backup.js';
import { panel, $, icon, btn, esc } from './kit.js';
import { sfx } from '../audio.js';
import { dad } from './love.js';

const WHY = {
  not: 'That is not a copy of this game. Its name ends in .cuddle.', new: 'That copy was made by a newer version of the game. Close the game, open it again on Wi-Fi, and try once more.', cut: 'That copy is not complete. If it is in iCloud, open the Files app and let it download first.', bad: 'That copy is damaged and cannot be used.',
  read: 'The paintings and photos on this device could not be read. Close the game, open it again, and try once more.', full: 'There is not enough room on this device. Free some space and try again.', fail: 'It did not work.',
}, SAME = ' Nothing here was changed.';
const why = e => { if (!WHY[e.why]) console.warn('Cuddle Club copy', e); return WHY[e.why] || WHY.fail; };
const megs = n => n < 1e5 ? 'less than 0.1 MB' : `${(n / 1e6).toFixed(1)} MB`, day = t => new Date(t).toLocaleString([], { month: 'long', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' });
const picker = label => `<label class="btn plain file bring">${icon('open')}<span>${label}</span><input type="file" aria-label="${label}"></label>`; // no accept: an iPad greys out endings it does not know

export const backupBox = () => `<h3>A copy of the whole game</h3><div class="backup"><p class="soft">One file with every child's pets, stars, hearts, clubhouse and paintings, and the photos, recordings and letters from ${esc(dad())}'s phone, to put back on this device or on another one. It holds names, photos and voices, so keep it somewhere private. The family code is not in it: type it again on a new device. Neither is what still waits to go to ${esc(dad())}.</p><div class="row">${btn('Save a copy', 'save', 'sky keep')}${btn('Save the file', 'check', 'hand', 'hidden')}${picker('Restore a copy')}</div><p class="soft bmsg" role="status"></p></div>`;
export function wireBackup(box) {
  const tell = t => { const m = $('.bmsg', box); if (m) m.textContent = t; }, keep = $('.keep', box), hand = $('.hand', box); let file = null, url = '';
  if (keep) keep.onclick = async () => {
    sfx.tap(); keep.disabled = true; hand.hidden = true; tell('Packing...');
    try { file = await makeCopy((n, all) => { if (n % 5 === 0) tell(`Packing ${n} of ${all}...`); }); keep.disabled = false; keep.hidden = true; hand.hidden = false; tell(`The copy is ready (${megs(file.size)}). Tap Save the file${touch() ? ', then Save to Files' : ''}.`); } catch (e) { keep.disabled = false; tell(why(e) + ' No copy was made.'); }
  };
  // a second tap hands the file over: browsers only open the share window right after one. An installed iPad app has no way back from a
  // download, so there the share window is used. On a computer it is an ordinary download.
  const touch = () => navigator.maxTouchPoints > 0 && !!navigator.canShare && navigator.canShare({ files: [file] }), again = () => { hand.hidden = true; keep.hidden = false; };
  const download = () => { if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(file); const a = document.createElement('a'); a.href = url; a.download = file.name; document.body.appendChild(a); a.click(); a.remove(); tell(`Look for ${file.name} in your downloads.`); again(); };
  if (hand) hand.onclick = async () => { sfx.tap(); if (!touch()) { download(); return; } try { await navigator.share({ files: [file] }); tell(`Done. The file is called ${file.name}.`); again(); } catch (e) { if (e.name === 'AbortError') tell('Not saved yet. Tap Save the file to choose a place.'); else if (e.name !== 'InvalidStateError') download(); } };
  const input = $('.bring input', box); input.onchange = async () => { const f = input.files[0]; input.value = ''; if (!f) return; sfx.tap(); input.disabled = true; tell('Checking the copy...'); try { const copy = await openCopy(f, (n, all) => { if (n % 5 === 0) tell(`Checking ${n} of ${all}...`); }); tell(''); offer(copy, S.pets.length ? await aboutHere() : null, tell); } catch (e) { tell(why(e) + SAME); } input.disabled = false; };
}
const ROWS = [['pets', 'Pets'], ['stars', 'Star Lights'], ['hearts', 'Hearts'], ['paintings', 'Paintings'], ['photos', 'Photos'], ['clips', 'Recordings'], ['letters', 'Phone letters']], one = v => Array.isArray(v) ? esc(v.join(', ')) || 'None' : v, cell = (a, k) => a.kids && k in a.kids[0] ? a.kids.map(q => `<b>${esc(q.name)}:</b> ${one(q[k])}`).join('<br>') : one(a[k]);
function offer(copy, here, tell) { // side by side, so that nobody swaps a full game for an old one by mistake
  panel({ title: here ? 'Replace the game on this device?' : 'Put this game on this device?', icon: 'save', width: '36em', cls: 'swap', keep: true, x: false, html: `<p>This copy was made on <b>${esc(day(copy.made))}</b>.${here ? ` ${here.kids ? `The games of ${esc(here.kids.map(q => q.name).join(' and '))} that are here now` : 'The game that is here now'} will be gone for good. To keep ${here.kids ? 'them' : 'it'} too, save a copy first.` : ''}</p><div class="sides ${here ? '' : 'one'}"><i></i><b>The copy</b>${here ? '<b>Here now</b>' : ''}${ROWS.map(([k, l]) => `<span>${l}</span><span>${cell(copy.about, k)}</span>${here ? `<span>${cell(here, k)}</span>` : ''}`).join('')}</div>`,
    buttons: [{ label: here ? 'Keep the game here' : 'Not now', cls: 'plain', act: () => tell(here ? 'Nothing here was changed.' : '') }, { label: here ? 'Replace it' : 'Put it here', icon: 'check', cls: here ? 'coral' : '', act: () => { put(copy, tell); } }] });
}
async function put(copy, tell) {
  const p = panel({ title: 'Putting the game back', icon: 'save', width: '26em', keep: true, x: false, html: '<p class="mid" role="status">Keep the game open. This takes a moment.</p><div class="meter wide" style="--v:4;--c:#35c081;margin:1em 0 .4em"><i></i></div>' }), end = (title, text, label) => { p.close(true); panel({ title, icon: 'save', width: '28em', keep: true, x: false, html: `<p class="mid" role="status">${text}</p>`, buttons: [{ label, icon: 'play', act: () => { location.reload(); return false; } }] }); };
  try { await restore(copy, n => { $('.meter', p.body).style.setProperty('--v', n * 25); }); end('It is all back', 'Every pet, star and painting in the copy is on this device now.', 'Open the game'); }
  catch (e) { if (e.why === 'half') { end('It did not work', 'The game that was here comes back when it opens again.', 'Open it again'); return; } p.close(true); tell(why(e) + SAME); }
}
// a new device has no game yet, so the first screen offers it too, behind the same question
export const bring = () => { const p = panel({ title: 'Restore a copy', icon: 'save', width: '30em', html: `<div class="backup"><p>Pick the file that was saved with <b>Save a copy</b> in the parent corner. Its name ends in .cuddle.</p><div class="row center" style="margin-top:1em">${picker('Choose the file')}</div><p class="soft mid bmsg" role="status"></p></div>` }); wireBackup(p.body); };
