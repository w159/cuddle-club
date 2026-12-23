// The iPad check: measures the game on the device it runs on. ui/check.js shows it. Nothing here sends anything, and nothing reads out
// a name, a letter, a code or anything else from the save: only sizes, times and counts.
// A line of the result is { id, name, state, say }. state: good, slow (works, but not well), fail, note (worth knowing), skip (not tested).
export const TEST = 'cuddle-club-check'; // the check's own storage key and database, never one of the game's
export const wait = ms => new Promise(r => setTimeout(r, ms));
export const within = (p, ms, late) => { let t; return Promise.race([p, new Promise(r => { t = setTimeout(() => r(late), ms); })]).finally(() => clearTimeout(t)); };
const why = e => String((e && e.name) || 'Error').slice(0, 30); // the kind of error only: its words could hold an address
const line = (id, name, state, say, facts = '') => ({ id, name, state, say, facts });
const list = l => l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' and ' + l[l.length - 1], some = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;

// ---------- speed ----------
// where the pet runs in each region: a loop on open ground, long enough for the whole measurement
export const COURSE = {
  green: [[4, 14], [2, 26], [-4, 32], [-12, 20]],
  woods: [[-44, 4], [-60, -2], [-74, -8], [-60, -2]],
  beach: [[0, 50], [2, 62], [2, 78], [-10, 70]],
  canyon: [[42, 4], [50, 4], [60, 8], [72, 12]],
  peak: [[-13, -36], [-29, -46], [-36, -60], [-35, -76]],
};
// gaps: milliseconds from each picture to the next. An average hides a jumpy game, so the worst ones are kept too.
export function paces(gaps, cap = 60) {
  const l = gaps.slice().sort((a, b) => a - b), n = l.length, sum = l.reduce((a, b) => a + b, 0), at = k => n ? l[Math.min(n - 1, Math.floor(n * k))] : 0, one = 1000 / cap;
  return { n, fps: sum ? n * 1000 / sum : 0, mid: at(0.5), p95: at(0.95), p99: at(0.99), max: n ? l[n - 1] : 0, late: n ? l.filter(g => g > one * 1.5).length / n : 0 };
}
export function judgePace(p, cap = 60) { // cap: what the screen does when nothing is drawn
  if (p.n < 5 || p.fps < 20) return 'fail';
  if (p.fps < Math.min(cap, 60) * 0.85) return 'slow';
  return p.p99 > 55 || p.max > 150 || p.late > 0.1 ? 'jumpy' : 'good';
}
export const capOf = blank => { const r = 1000 / (blank.mid || 16.7); return [120, 90, 60, 48, 30].find(c => Math.abs(r - c) < c * 0.12) || Math.max(1, Math.round(r)); };
const WORDS = { good: 'smooth', jumpy: 'jumpy', slow: 'slow', fail: 'much too slow' };
export function speedLines(runs, cap, blank = null) { // runs: [{ name, pace, half }]. blank: the pace with nothing drawn
  const out = runs.map(r => { if (!r.pace) return line('speed', r.name, 'skip', 'The check could not get there.'); const j = judgePace(r.pace, cap), p = r.pace; return line('speed', r.name, j === 'jumpy' ? 'slow' : j, `${Math.round(p.fps)} pictures a second, ${WORDS[j]}${j === 'good' ? '' : `. Longest wait ${Math.round(p.max)} ms`}.`); });
  // an even 30 with nothing drawn is a device saving power. An uneven one is a device that is busy with something else
  if (cap <= 40 || (blank && blank.fps < 45)) out.push(cap === 30 && (!blank || blank.p95 < 40) ? line('cap', 'Power', 'note', 'The device itself holds pictures to 30 a second. Low Power Mode does that. Switch it off in Settings, Battery, and check again.') : line('cap', 'Busy device', 'note', 'Even an empty screen is slow here right now, so the speeds above are not only the game. Close other apps and check again.'));
  if (runs.some(r => r.half)) out.push(line('half', 'Pictures', 'note', 'The game chose an even 30 pictures a second, because this device could not keep up with more.'));
  return out;
}
// one picture after another, for so many milliseconds. A page that was put away meanwhile starts over, so the time away is not counted as a wait.
// tick: a number that changes with every picture the game makes. The screen may ask for 60 while the game draws every other one (A.half), and only what is drawn counts
export function sample(ms, tick) {
  return new Promise(done => {
    let gaps = [], last = 0, from = 0, whole = true, was = tick ? tick() : 0; const hid = () => { gaps = []; last = from = 0; }; document.addEventListener('visibilitychange', hid);
    const f = t => { const now = tick ? tick() : 0, drawn = !tick || now !== was; was = now; if (t % 1) whole = false; if (!last) last = from = t; else if (drawn) { gaps.push(t - last); last = t; } if (t - from < ms) requestAnimationFrame(f); else { if (t - last > 100) gaps.push(t - last); /* it stood still to the end */ document.removeEventListener('visibilitychange', hid); done({ gaps, whole }); } }; requestAnimationFrame(f);
  });
}

// ---------- touch ----------
export function touchLine(t) { // t: { delays, gaps, kind } from a finger on the pad
  if (!t || t.delays.length < 5) return line('touch', 'Touch', 'skip', 'Nobody rubbed the star, so this was not tested.');
  const d = t.delays.slice().sort((a, b) => a - b), at = k => d[Math.min(d.length - 1, Math.floor(d.length * k))], mid = at(0.5), bad = at(0.95), rate = 1000 / (t.gaps.reduce((a, b) => a + b, 0) / (t.gaps.length || 1) || 16.7), s = bad < 60 ? 'good' : bad < 160 ? 'slow' : 'fail';
  return line('touch', t.kind === 'mouse' ? 'Mouse' : 'Touch', s, `${s === 'good' ? 'Follows the finger at once' : s === 'slow' ? 'Follows the finger late' : 'Follows the finger far too late'}: ${Math.max(1, Math.round(mid))} ms, at worst ${Math.round(d[d.length - 1])} ms.`, `${t.kind === 'touch' ? '' : t.kind + ' '}${d.length} moves ${rate.toFixed(0)}/s delay ${mid.toFixed(1)}/${bad.toFixed(1)}/${d[d.length - 1].toFixed(1)}`);
}

// ---------- sound ----------
export function soundLine(r) { // r: { state, start, peak, moved, heard: true | false | undefined, error }
  const f = `${r.state} start ${Math.round(r.start || 0)} ms level ${(r.peak || 0).toFixed(2)} rate ${r.rate || 0} heard ${r.heard === undefined ? '?' : r.heard ? 'yes' : 'no'}${r.error ? ' ' + r.error : ''}`, L = (s, t) => line('sound', 'Sound', s, t, f);
  if (r.state === 'none') return L('fail', 'The game could not switch its sound on.');
  if (r.state !== 'running' || !r.moved) return L('fail', 'The sound stays asleep after a tap.');
  if (r.error || !(r.peak > 0.02)) return L('fail', 'The recorded voice did not play.');
  if (r.heard === false) return L('fail', 'The game plays, but you heard nothing. Check the volume and silent mode in Control Center.');
  if (r.start > 1500) return L('slow', `The voice took ${(r.start / 1000).toFixed(1)} seconds to start.`);
  return r.heard ? L('good', 'The voice plays, and you heard it.') : L('note', 'The voice plays inside the game. Nobody said whether it was heard.');
}

// ---------- saving ----------
// her save is only read. The test words go in and out in one go, with nothing in between, so closing the game cannot leave them behind
export function saveLines(ls, key, S, others = []) { // others: the keys of the other children's games, which are only looked at
  const out = [], word = 'check ' + 'x'.repeat(1000); let t = 0, ok = false, e1 = '';
  try { const a = performance.now(); ls.setItem(TEST, word); ok = ls.getItem(TEST) === word; ls.removeItem(TEST); ok = ok && ls.getItem(TEST) === null; t = performance.now() - a; } catch (e) { e1 = why(e); try { ls.removeItem(TEST); } catch (x) { /* nothing to remove */ } }
  out.push(line('save', 'Saving', ok ? t > 200 ? 'slow' : 'good' : 'fail', ok ? t > 200 ? `Saving works but takes ${Math.round(t)} ms.` : 'What is written can be read back.' : 'This device refuses to save. The game would be lost on closing.', `${ok ? 'ok' : e1 || 'differs'} ${t.toFixed(1)} ms`));
  let size = 0, whole = false; try { const raw = ls.getItem(key); size = raw ? raw.length : 0; const s = JSON.parse(raw); whole = !!s && s.v === S.v && Array.isArray(s.pets) && s.pets.length === S.pets.length && s.stars.length === S.stars.length && s.art.length === S.art.length && s.hearts === S.hearts; } catch (e) { whole = false; }
  let more = 0, lost = 0; for (const k of others) { try { const raw = ls.getItem(k); if (raw === null) continue; /* a child who has not played yet */ more++; size += raw.length; const s = JSON.parse(raw); if (!s || s.v !== S.v || !Array.isArray(s.pets)) lost++; } catch (e) { lost++; } }
  out.push(line('hers', more ? 'Saved games' : 'Saved game', whole && !lost ? 'good' : 'fail', !whole ? 'The saved game is not the same as the one being played.' : lost ? `${some(lost, 'game')} of another child cannot be read.` : more ? `All ${more + 1} children's games read back whole.` : 'Reads back whole.', `${Math.round(size / 1024)} K${more ? ` in ${more + 1} games` : ''}`));
  let room = 0; if (ok) for (const n of [1000000, 500000, 200000, 60000, 10000]) { try { ls.setItem(TEST, 'x'.repeat(n)); room = n; } catch (e) { /* that much does not fit */ } finally { ls.removeItem(TEST); } if (room) break; }
  out.push(line('room', 'Room for more', !ok ? 'skip' : room >= 500000 ? 'good' : room >= 60000 ? 'slow' : 'fail', !ok ? 'Not tested, because saving failed.' : room >= 500000 ? 'Plenty of room for more paintings.' : room >= 60000 ? 'Getting full. A few more paintings fit.' : 'Full. New paintings and pets may not be kept.', `${Math.round(room / 1024)}+ K free`));
  return out;
}
const ask = q => new Promise((ok, no) => { q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); }), over = tx => new Promise((ok, no) => { tx.oncomplete = () => ok(); tx.onerror = tx.onabort = () => no(tx.error); });
// opens a database as it is. One that does not exist yet is not made: an empty one would stop the game from setting up its own
const openHers = (idb, name) => new Promise((ok, no) => { let fresh = false; const q = idb.open(name); q.onupgradeneeded = () => { fresh = true; q.transaction.abort(); }; q.onsuccess = () => ok(q.result); q.onerror = e => { if (fresh) { if (e && e.preventDefault) e.preventDefault(); ok(null); } else no(q.error); }; });
export async function paintingsLine(idb, limit = 8000) {
  const L = (s, t, f) => line('big', 'Paintings and photos', s, t, f); if (!idb) return L('fail', 'This device has no place for full-size paintings.', 'none');
  const t0 = performance.now(), work = async () => {
    const q = idb.open(TEST, 1); q.onupgradeneeded = () => q.result.createObjectStore('t'); const db = await ask(q); let same = false;
    try { const big = new Uint8Array(1 << 20).map((v, i) => (i * 31) & 255), tx = db.transaction('t', 'readwrite'), end = over(tx); tx.objectStore('t').put(big.buffer, 'a'); await end; const back = await ask(db.transaction('t').objectStore('t').get('a')), b = back && new Uint8Array(back); same = !!b && b.length === big.length && b.every((v, i) => v === big[i]); } finally { db.close(); await tidy(null, idb); }
    const ms = performance.now() - t0; if (!same) return L('fail', 'A test picture did not come back the way it went in.', 'differs');
    for (const name of ['cuddle-club-paint', 'cuddle-club-media', 'cuddle-club-mail', 'cuddle-club-before']) { const d = await openHers(idb, name); if (!d) continue; try { for (const s of [...d.objectStoreNames]) { const c = await ask(d.transaction(s).objectStore(s).openCursor()); if (c) void c.value; } } finally { d.close(); } } // the first thing in each, read and let go
    const all = performance.now() - t0; return L(all > 3000 ? 'slow' : 'good', all > 3000 ? `They open, but it takes ${(all / 1000).toFixed(1)} seconds.` : 'Full-size pictures save and open.', `1 MB ${Math.round(ms)} ms, all ${Math.round(all)} ms`);
  };
  return within(work().catch(e => L('fail', 'The store for paintings and photos does not work.', why(e))), limit, L('fail', 'The store for paintings and photos did not answer.', `no answer in ${limit} ms`));
}
// takes away whatever an earlier check left behind. It should never find anything
export function tidy(ls, idb) { try { if (ls) ls.removeItem(TEST); } catch (e) { /* storage is blocked */ } return idb ? within(new Promise(r => { try { const q = idb.deleteDatabase(TEST); q.onsuccess = q.onerror = () => r(); } catch (e) { r(); } }), 2000) : Promise.resolve(); }

// ---------- playing with no internet ----------
export function readList(sw) { // the file list out of the text of sw.js
  const name = k => (new RegExp(`const ${k} = '([^']+)'`).exec(sw) || [])[1], packs = (/PACKS = \[([^\]]*)\]/.exec(sw) || ['', ''])[1].match(/\w+/g) || [], files = [...sw.matchAll(/^\s+'([^']+)',$/gm)].map(m => m[1]);
  return name('CACHE') && name('VOICES') && files.length > 20 && packs.length ? { cache: name('CACHE'), voices: name('VOICES'), files, packs: packs.map(p => `game/voice/${p}.bin`) } : null;
}
const num = k => Number((/v(\d+)$/.exec(k) || [])[1] || 0);
export async function offlineLines(env) { // env: { caches, sw (navigator.serviceWorker), fetch, base, copy: this address keeps nothing on purpose, born: when the page was opened }
  const G = (s, t, f) => line('files', 'Plays with no internet', s, t, f), V = (s, t, f) => line('voices', 'Voices with no internet', s, t, f);
  if (env.copy) return [G('skip', 'This test copy keeps nothing. Check it on the real game.', 'test copy'), V('skip', 'This test copy keeps nothing. Check it on the real game.', '')];
  if (!env.sw || !env.caches) return [G('fail', 'This browser cannot keep a copy. A private window does that.', 'no support'), V('fail', 'Not kept.', '')];
  const url = f => new URL(f, env.base).href, reg = await within(env.sw.getRegistration(env.base), 4000), keys = (await env.caches.keys()).filter(k => /^cuddle-club-v\d+$/.test(k)).sort((a, b) => num(b) - num(a)), vkeys = (await env.caches.keys()).filter(k => /^cuddle-club-voices/.test(k));
  let news = null, net = true; try { const r = await within(env.fetch(url('sw.js'), { cache: 'no-store' }), 8000); if (!r || !r.ok) net = false; else news = readList(await r.text()); } catch (e) { net = false; }
  if (net && !news) return [G('fail', 'The check could not read the list of files.', 'list unreadable'), V('skip', 'Not tested.', '')];
  const has = keys[0], out = []; if (!has || !reg) out.push(G('fail', 'No copy of the game is kept, so it needs the internet.', `${has ? 'copy' : 'no copy'}, ${reg ? 'helper' : 'no helper'}`));
  else {
    const store = await env.caches.open(has), kept = (await store.keys()).map(r => r.url), want = news && news.cache === has ? news.files.map(url) : (env.loaded || []), gone = want.filter(u => !kept.includes(u)); let empty = 0, date = 0;
    for (const u of want.filter(u => !gone.includes(u))) { const r = await store.match(u); const size = r && r.ok ? (await r.arrayBuffer()).byteLength : 0; if (!size) empty++; if (u === url('index.html') && r) date = Date.parse(r.headers.get('date')) || 0; }
    const lost = gone.length + empty, f = `${has.slice(12)}${news ? news.cache === has ? ' newest' : ' newest ' + news.cache.slice(12) : ' newest unknown'}, ${want.length - lost} of ${want.length} files${env.sw.controller ? '' : ', not in charge yet'}${date > env.born + 10000 ? ', arrived after opening' : ''}`;
    out.push(lost ? G('fail', `${some(lost, 'file')} missing from the copy on this device.`, f) : news && news.cache !== has ? G('slow', 'An older version is kept. Close the game, open it with internet, and check again.', f) : !news ? G('note', 'The copy is there. With no internet the check cannot tell if it is the newest.', f) : G('good', 'The whole game is on this device, in its newest version.', f));
  }
  const packs = news ? news.packs : null, vname = news ? news.voices : vkeys[0]; if (!packs) { out.push(V('skip', 'Needs the internet for this test.', '')); return out; }
  if (!vkeys.includes(vname)) { out.push(V('fail', 'The voices are not kept yet. Play for a minute with internet, then check again.', `0 of ${packs.length}`)); return out; }
  const store = await env.caches.open(vname), ends = env.ends || {}; let ok = 0, cut = 0, mb = 0; for (const p of packs) { const r = await store.match(url(p)); if (!r || !r.ok) continue; const b = await r.arrayBuffer(); mb += b.byteLength / 1048576; if (b.byteLength < (ends[p] || 1)) cut++; else if (env.opens && !await env.opens(p, b)) cut++; else ok++; }
  const f = `${ok} of ${packs.length} packs, ${mb.toFixed(1)} MB${cut ? `, ${cut} damaged` : ''}`; out.push(cut ? V('fail', `${some(cut, 'voice file is', 'voice files are')} damaged.`, f) : ok < packs.length ? V('slow', `${ok} of ${packs.length} voices are kept. Play for a minute with internet, then check again.`, f) : V('good', 'All the voices are on this device.', f)); return out;
}

// ---------- how it was opened ----------
export function openedLine({ icon, touch, kept, copy }) {
  const L = (name, state, say, f) => line('open', name, state, say, f + (kept ? ', kept' : ''));
  if (copy) return L('The real game', 'skip', 'This is a test copy at another address, with a game of its own.', 'copy');
  if (icon) return L('Home screen icon', 'good', 'The game was opened from its icon.', 'icon');
  return touch ? L('Safari tab', 'note', 'Safari can clear a game that nobody touches for seven days of using Safari. Save a copy in the parent corner to be safe. The home screen icon starts with an empty game, and the copy can be restored there.', 'tab') : L('Browser window', 'good', 'The game was opened in a browser.', 'window');
}

// ---------- the whole result ----------
export const NAMES = { good: 'Good', slow: 'Slow', fail: 'Failed', note: 'Note', skip: 'Not tested' };
export function verdict(lines, dev = 'iPad') {
  const n = s => lines.filter(l => l.state === s), bad = n('fail'), slow = n('slow'), names = l => { const u = [...new Set(l.map(q => q.name))]; return u.length > 3 ? u.slice(0, 2).join(', ') + ` and ${u.length - 2} more` : list(u); };
  if (bad.length) return { state: 'fail', say: `${some(bad.length, 'thing')} failed: ${names(bad)}` };
  if (slow.length) return { state: 'slow', say: `It works, but ${some(slow.length, 'thing is', 'things are')} slow or not complete: ${names(slow)}` };
  if (n('skip').length) return { state: 'note', say: `Everything that was tested is good. Not tested: ${names(n('skip'))}` };
  return { state: 'good', say: n('note').length ? `Everything works on this ${dev}. ${some(n('note').length, 'thing')} to know: ${names(n('note'))}` : `All good on this ${dev}` };
}
const agent = ua => { const v = (/Version\/([\d.]+)/.exec(ua) || [])[1], c = (/Chrome\/(\d+)/.exec(ua) || [])[1], o = (/OS (\d+[_\d]*) like/.exec(ua) || [])[1]; return `${c ? 'Chrome ' + c : v ? 'Safari ' + v : 'browser'}${o ? ' OS ' + o.replace(/_/g, '.') : ''}`; };
const f1 = v => (Math.round(v * 10) / 10).toFixed(1);
export function figures(d) { // the small print: exact numbers, nothing else
  const s = d.screen || {}, l = [`CHECK 1 ${d.when} ${d.version || ''} ${agent(d.ua || '')}, ${s.w}x${s.h}@${s.dpr} touch ${s.touch} ${d.gpu || ''}`, `empty ${f1(d.blank.fps)}/s cap ${d.cap} clock ${d.whole ? 'whole ms' : 'fine'} picture ${d.tiers.join('>')} ${d.quality}${d.runs.some(r => r.half) ? ' half' : ''}${d.error ? ' error ' + d.error : ''}`];
  for (const r of d.runs) l.push(r.pace ? `${r.id} ${f1(r.pace.fps)}/s ms ${f1(r.pace.mid)}/${f1(r.pace.p95)}/${f1(r.pace.p99)}/${f1(r.pace.max)} late ${f1(r.pace.late * 100)}% arrive ${Math.round(r.arrive)} work ${f1(r.work)} calls ${r.calls} tri ${Math.round(r.tris / 1000)}k q${r.tier}` : `${r.id} none`);
  for (const q of d.lines) if (q.facts) l.push(`${q.id} ${q.facts}`); return l;
}
export const deviceName = (ua, touch) => /iPad/.test(ua) || (/Macintosh/.test(ua) && touch > 1) ? 'iPad' : /iPhone/.test(ua) ? 'iPhone' : 'device';
