// Daddy's page: write or record, look it over, send it, see what has arrived, take one back, and look at what the children sent. It talks only to the server it came from.
// What is not sent yet stays on this phone (IndexedDB), so a lost connection or a closed page loses nothing.
import { icon } from '../game/ui/icons.js';
import { HEARTS, heartSVG } from '../game/data/hearts.js';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)], CODE = 'daddy-code', MOST = 180, ROOM = 4e6;
$$('[data-i]').forEach(e => { e.innerHTML = icon(e.dataset.i); });
let code = ''; try { code = localStorage.getItem(CODE) || ''; } catch (e) { /* a private window: ask each time */ }
const newId = () => [...crypto.getRandomValues(new Uint8Array(12))].map(b => (b % 36).toString(36)).join('') + Date.now().toString(36);
const say = (sel, text, bad) => { const m = $(sel); m.textContent = text || ''; m.classList.toggle('bad', !!bad); }, clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const day = t => new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }), when = t => new Date(t).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

// ---------- the server ----------
async function ask(body, { clip, ms = 20000, withCode = code } = {}) {
  const stop = new AbortController(), t = setTimeout(() => stop.abort(), ms), headers = { 'x-daddy-code': encodeURIComponent(withCode) === withCode ? withCode : 'not-plain-text' }; let data = JSON.stringify(body);
  if (body.do === 'send') { data = new FormData(); data.set('letter', JSON.stringify(body)); if (clip) data.set('clip', clip, 'clip'); } else headers['content-type'] = 'application/json';
  try { const r = await fetch('/api/mail', { method: 'POST', cache: 'no-store', credentials: 'omit', signal: stop.signal, headers, body: data }); if (r.ok) return body.do === 'play' || body.do === 'look' ? await r.blob() : await r.json(); const j = await r.json().catch(() => ({})); throw Object.assign(new Error(j.error || r.status), { status: r.status, need: j.need }); } finally { clearTimeout(t); }
}
const NEED = { storage: 'The server has no storage yet. Connect the Neon database to cuddle-club-friends in Vercel, then redeploy.', 'daddy code': 'DADDY_CODE is missing in Vercel, or shorter than 12 characters. Save it, then redeploy.', 'family code': 'FAMILY_CODE is missing in Vercel.', 'two codes': 'DADDY_CODE and FAMILY_CODE are the same. Make them different, so nobody with their iPad can write as you.' };
const why = e => e.status === 503 ? NEED[e.need] || 'The server is not set up yet.' : e.status === 401 ? 'That is not your code. Check DADDY_CODE in Vercel.' : e.status === 429 ? (e.message === 'code' ? 'Too many wrong codes. Try again in an hour.' : 'That is enough for today. Try again tomorrow.') : e.status === 413 ? 'That is too long to send. Try a shorter recording.' : e.status === 415 ? 'That file is not a recording the game can play.' : e.status === 507 ? 'The storage is full. Take back some old voice notes first.' : e.status ? 'The server had a problem. Try again in a minute.' : navigator.onLine === false ? 'There is no internet right now.' : 'The server did not answer. Try again in a minute.';

// ---------- the code ----------
function gate(text, bad) { stopRec(); $('#app').hidden = true; $('#gate').hidden = false; say('#gate .msg', text, bad); }
function enter() { $('#gate').hidden = true; $('#app').hidden = false; tab('new'); count(); }
$('#gate form').onsubmit = async e => { e.preventDefault(); const c = $('#code').value.trim(); if (!c) return say('#gate .msg', 'Type your code first.', true); say('#gate .msg', 'Checking...'); try { await ask({ do: 'hello' }, { withCode: c }); code = c; try { localStorage.setItem(CODE, c); } catch (q) { /* not remembered */ } $('#code').value = ''; $('#code').blur(); enter(); } catch (q) { say('#gate .msg', why(q), true); } };
$('.forget').onclick = () => { code = ''; try { localStorage.removeItem(CODE); } catch (e) { /* nothing kept */ } gate('This phone has forgotten the code.'); };
function tab(k) { $$('nav button').forEach(b => b.setAttribute('aria-selected', String(b.dataset.tab === k))); $('#new').hidden = k !== 'new'; $('#sent').hidden = k !== 'sent'; $('#given').hidden = k !== 'given'; if (k !== 'new') { stopRec(); $('.voice audio').pause(); } if (k === 'sent') list(); if (k === 'given') gifts(); }
$$('nav button').forEach(b => { b.onclick = () => tab(b.dataset.tab); });

// ---------- the letter that is being written, kept on this phone until it has gone out ----------
let now = { id: newId(), to: null, text: '', clip: null, secs: 0 }, tried = false, busy = false, url = '', timer = 0;
const base = new Promise(r => { try { const q = indexedDB.open('daddy-letters', 1); q.onupgradeneeded = () => q.result.createObjectStore('draft'); q.onsuccess = () => r(q.result); q.onerror = () => r(null); } catch (e) { r(null); } });
const draft = (mode, op) => base.then(d => d && new Promise(r => { try { const t = d.transaction('draft', mode), q = op(t.objectStore('draft')); t.oncomplete = () => r(q.result); t.onerror = t.onabort = () => r(null); } catch (e) { r(null); } }));
async function keep() { const l = now, data = l.clip ? await l.clip.arrayBuffer() : null; if (l === now) await draft('readwrite', s => s.put({ id: l.id, to: l.to, text: l.text, secs: l.secs, data, type: l.clip ? l.clip.type : '' }, 'now')); }
function changed() { if (tried) { now.id = newId(); tried = false; } clearTimeout(timer); timer = setTimeout(keep, 400); draw(); }
const box = $('#text'), player = $('.voice audio');
function draw() {
  $('.paper .when').textContent = day(Date.now()); box.style.height = 'auto'; box.style.height = Math.max(136, box.scrollHeight) + 'px'; const left = 2000 - box.value.length; $('.count').hidden = left > 200; $('.count').textContent = `${left} letters left`;
  player.hidden = !now.clip; $('.drop').hidden = !now.clip; $('.rec .t').textContent = rec ? 'Stop' : now.clip ? 'Record again' : 'Record'; $('.voice .file').hidden = !!rec || !!now.clip; $('.go').disabled = busy || !!rec || !(now.clip || now.text.trim());
}
function setClip(blob, secs) { now.clip = blob; now.secs = Math.round(secs) || 0; if (url) URL.revokeObjectURL(url); url = blob ? URL.createObjectURL(blob) : ''; if (blob) player.src = url; else { player.pause(); player.removeAttribute('src'); } }
box.oninput = () => { now.text = box.value; changed(); };
$('.drop').onclick = () => { setClip(null, 0); say('.vmsg', ''); changed(); };

// ---------- who it is for: the names stay on this phone, and only the chosen one goes along, locked in the letter ----------
let names = []; try { names = JSON.parse(localStorage.getItem('daddy-names')) || []; } catch (e) { /* none yet */ }
function people() {
  const l = names.length > 1 ? [...names, ''] : [], n = $('.names'); n.replaceChildren(...l.map(k => { const b = document.createElement('button'); b.type = 'button'; b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', String(now.to === k)); b.textContent = k ? `For ${k}` : names.length === 2 ? 'For both' : 'For all'; b.onclick = () => { now.to = k; say('.smsg', ''); people(); changed(); }; return b; }));
  if (names.length < 2) now.to = null; else if (now.to && !names.includes(now.to)) now.to = null; $('.names-edit').textContent = names.length ? 'Change names' : 'Add your children\'s names';
}
$('.names-edit').onclick = () => { $('.spell').hidden = !$('.spell').hidden; $('#names').value = names.join(', '); if (!$('.spell').hidden) $('#names').focus(); };
$('.spell').onsubmit = e => { e.preventDefault(); names = [...new Set($('#names').value.split(',').map(n => n.trim().slice(0, 14)).filter(Boolean))].slice(0, 6); try { localStorage.setItem('daddy-names', JSON.stringify(names)); } catch (q) { /* only for now */ } $('.spell').hidden = true; people(); };

// ---------- recording ----------
// AAC in an MP4 file is what an iPhone records and every iPad plays, so it is asked for first
const TYPES = ['audio/mp4;codecs=mp4a.40.2', 'audio/mp4', 'audio/webm;codecs=opus', 'audio/webm'];
let rec = null; const stopRec = () => { if (rec) rec.stop(); };
$('.rec').onclick = async () => {
  if (rec) { rec.stop(); return; } if (busy) return; const md = navigator.mediaDevices; if (!md || !md.getUserMedia || !window.MediaRecorder) return say('.vmsg', 'This browser cannot record. Record in Voice Memos, save it to Files, and choose the file here.', true); player.pause(); say('.vmsg', ''); let st = null, ac = null;
  const me = rec = { stop() { me.off = true; } }; draw();
  try {
    st = await md.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); if (me.off) throw Object.assign(new Error('stopped'), { name: 'Stopped' });
    const parts = []; let r = null, why = null, t0 = 0, w = 0, loud = 0, heard = false, full = false;
    // a browser can say that it knows a format and still refuse to start with it, so the next one gets its turn; '' is the browser's own choice
    for (const t of [...TYPES.filter(t => MediaRecorder.isTypeSupported(t)), '']) { try { r = new MediaRecorder(st, { ...(t ? { mimeType: t } : {}), audioBitsPerSecond: 64000 }); r.start(1000); break; } catch (e) { why = e; r = null; } } if (!r) throw why;
    try { ac = new (window.AudioContext || window.webkitAudioContext)(); const a = ac.createAnalyser(), v = new Uint8Array(a.fftSize = 512); ac.createMediaStreamSource(st).connect(a); ac.resume(); me.level = () => { a.getByteTimeDomainData(v); return Math.max(...v.map(q => Math.abs(q - 128))) / 128; }; } catch (e) { me.level = null; }
    const secs = () => (performance.now() - t0) / 1000; me.stop = () => { if (r.state !== 'inactive') { me.secs = secs(); r.stop(); } }; r.ondataavailable = e => { if (e.data && e.data.size) parts.push(e.data); }; r.onerror = me.stop; st.getAudioTracks().forEach(t => { t.onended = me.stop; });
    r.onstop = () => { clearInterval(w); st.getTracks().forEach(t => { t.onended = null; t.stop(); }); if (ac) ac.close().catch(() => {}); if (rec === me) rec = null; $('.live').hidden = true; const b = new Blob(parts, { type: (r.mimeType || (parts[0] || {}).type || 'audio/mp4').split(';')[0] }), s = me.secs || secs(); if (b.size < 200 || s < 0.7) { say('.vmsg', 'That was too short. Tap Record, talk, then tap Stop.', true); draw(); return; } setClip(b, s); say('.vmsg', full ? 'That is 3 minutes, the most that fits. It is all here: listen to it below, or record again.' : me.level && !heard ? 'I could not hear anything. Is something covering the microphone? Listen before you send it.' : b.type === 'audio/webm' || !MediaRecorder.isTypeSupported(TYPES[0]) ? 'Saved. This browser records in a format that an older iPad may not play. Safari on an iPhone is safer.' : 'Listen to it before you send it.', me.level && !heard && !full); changed(); };
    r.onstart = () => { t0 = performance.now(); }; t0 = performance.now(); $('.live').hidden = false; w = setInterval(() => { const s = secs(); $('.live .time').textContent = clock(s); if (me.level) { loud = Math.max(me.level(), loud * 0.8); if (loud > 0.02) heard = true; $('.live .level').style.setProperty('--v', Math.min(100, loud * 160) + '%'); } if (s >= MOST) { full = true; me.stop(); } }, 100); draw();
  } catch (e) { if (st) st.getTracks().forEach(t => t.stop()); if (ac) ac.close().catch(() => {}); if (rec === me) rec = null; $('.live').hidden = true; draw(); if (e.name !== 'Stopped') say('.vmsg', !st && (e.name === 'NotAllowedError' || e.name === 'SecurityError') ? 'The microphone is blocked for this page. On an iPhone: Settings, Apps, Safari, Microphone, Allow. Then load this page again. You can also choose a file.' : !st && e.name === 'NotFoundError' ? 'No microphone was found. You can choose a file instead.' : `The recording could not start (${e.name}). Close other apps that use the microphone and try again, or choose a file.`, true); }
};
// a call, or another app: what was recorded so far is kept
document.addEventListener('visibilitychange', () => { if (document.hidden) { stopRec(); keep(); } else if (!$('#app').hidden) { if (!$('#sent').hidden) list(); else if (!$('#given').hidden) gifts(); else count(); } });
window.addEventListener('pagehide', () => { stopRec(); keep(); });
$('.voice input').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return; if (f.size > ROOM) return say('.vmsg', `That file is ${(f.size / 1e6).toFixed(1)} MB. The most is 4 MB, which is about 4 to 8 minutes of talking.`, true);
  say('.vmsg', 'Opening...'); const u = URL.createObjectURL(f), secs = await new Promise(r => { const a = new Audio(), t = setTimeout(() => r(0), 6000), end = v => { clearTimeout(t); r(v); }; a.preload = 'metadata'; a.onloadedmetadata = () => end(Number.isFinite(a.duration) ? a.duration : 0); a.onerror = () => end(-1); a.src = u; }); URL.revokeObjectURL(u); if (secs < 0) return say('.vmsg', 'This phone cannot play that file, so their iPad may not either. Try another one.', true); setClip(f, secs); say('.vmsg', 'Listen to it before you send it.'); changed();
};

// ---------- sending ----------
$('.go').onclick = async () => {
  if (busy) return; if (names.length > 1 && now.to === null) { say('.smsg', 'Choose who it is for, at the top.', true); $('.who').scrollIntoView({ block: 'center' }); return; } busy = true; draw(); box.disabled = true; $('.rec').disabled = true; $('.drop').disabled = true; say('.smsg', 'Sending...'); const l = now; clearTimeout(timer); await keep();
  try { tried = true; await ask({ do: 'send', id: l.id, to: l.to || '', text: l.text, secs: l.secs }, { clip: l.clip, ms: 90000 }); await draft('readwrite', s => s.delete('now')); tried = false; now = { id: newId(), to: null, text: '', clip: null, secs: 0 }; people(); box.value = ''; setClip(null, 0); say('.smsg', ''); say('.vmsg', ''); $('.write').hidden = true; $('.done').hidden = false; scrollTo(0, 0); }
  catch (e) { if (e.status === 401) gate(why(e), true); say('.smsg', why(e) + (e.status && ![429, 500, 502, 504].includes(e.status) ? '' : ' Your letter is kept on this phone, so you can tap Send again.'), true); }
  busy = false; box.disabled = false; $('.rec').disabled = false; $('.drop').disabled = false; draw();
};
$('.again').onclick = () => { $('.done').hidden = true; $('.write').hidden = false; draw(); };

// ---------- what was sent ----------
function state(l) {
  const at = (p, w) => (l.seen || []).find(s => s.place === p && s.what === w); if (at('live', 'cant')) return ['bad', 'Their iPad could not play the recording']; if (at('live', 'opened')) return ['open', `Opened ${when(at('live', 'opened').t)}`]; if (at('live', 'got')) return ['', `In the mailbox since ${when(at('live', 'got').t)}`];
  if (at('copy', 'opened')) return ['', 'Opened in the test copy, not on their iPad yet']; if (at('copy', 'got')) return ['', 'In the test copy, not on their iPad yet']; return ['', 'Waiting for the game to open'];
}
let asked = 0;
async function list() {
  const mine = ++asked, L = $('.list'); if (!L.children.length) say('.lmsg', 'Looking...'); let l; try { l = (await ask({ do: 'sent' })).letters; } catch (e) { if (mine !== asked) return; if (e.status === 401) return gate(why(e), true); return say('.lmsg', why(e), true); } if (mine !== asked) return;
  say('.lmsg', l.length ? '' : 'Nothing sent yet.'); L.replaceChildren(...l.map(q => {
    const n = document.createElement('article'), [cls, text] = state(q); n.className = 'card item'; n.innerHTML = `<div class="top"><span class="to"></span><span class="state ${cls}">${text}</span></div><p class="text"></p><div class="row"></div><p class="msg" role="status"></p>`; const t = $('.text', n), row = $('.row', n), m = $('.msg', n); $('.to', n).textContent = when(q.t) + (q.to ? `, for ${q.to}` : names.length > 1 ? names.length === 2 ? ', for both' : ', for all' : ''); t.textContent = q.shut ? 'Sent with an older code, so it cannot be shown here.' : q.text; t.hidden = !t.textContent; const add = (label, cls2, act) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn ' + cls2; b.textContent = label; b.onclick = () => act(b); row.append(b); return b; };
    if (q.has && !q.shut) add(`Hear it${q.secs ? ` (${clock(q.secs)})` : ''}`, 'plain', async b => { b.disabled = true; m.textContent = 'Getting it...'; try { const a = document.createElement('audio'); a.controls = true; a.src = URL.createObjectURL(await ask({ do: 'play', id: q.id }, { ms: 60000 })); row.before(a); b.remove(); m.textContent = ''; a.play().catch(() => {}); } catch (e) { b.disabled = false; m.textContent = why(e); } }); else if (q.secs && !q.shut) m.textContent = 'The recording was let go here to make room. Their iPad keeps its own.';
    const back = add('Take it back', 'plain', () => { row.querySelectorAll('.btn').forEach(b => { b.hidden = true; }); m.textContent = 'Take it back? It also leaves their iPad, even if it has been opened.'; const yes = add('Yes, take it back', 'rose', async () => { yes.disabled = no.disabled = true; try { await ask({ do: 'back', id: q.id }); n.remove(); if (!L.children.length) say('.lmsg', 'Nothing sent yet.'); } catch (e) { yes.disabled = no.disabled = false; m.textContent = why(e); } }), no = add('Keep it', 'plain', () => { yes.remove(); no.remove(); m.textContent = ''; row.querySelectorAll('.btn').forEach(b => { b.hidden = false; }); }); }); void back; return n;
  }));
}

// ---------- what the children sent. The pictures are fetched when they come into view, and stay in the server until he deletes them ----------
const SEEN = 'daddy-gifts-seen'; let shown = 20, ask2 = 0, looked = 0; try { looked = Number(localStorage.getItem(SEEN)) || 0; } catch (e) { /* counts all of them as new */ }
const pics = new Map(), badge = n => { const b = $('nav .new'); b.hidden = !n; b.textContent = n > 99 ? '99+' : n; b.setAttribute('aria-label', `${n} new`); };
const count = () => ask({ do: 'given' }).then(r => { if ($('#given').hidden) badge(r.gifts.filter(g => g.t > looked).length); }).catch(() => {}); // only a number on the tab: a problem shows when he opens it
const sight = 'IntersectionObserver' in window ? new IntersectionObserver(l => l.forEach(e => { if (e.isIntersecting) { sight.unobserve(e.target); e.target.load(); } }), { rootMargin: '400px' }) : null;
function gift(g, isNew) {
  const n = document.createElement('article'), h = HEARTS.find(q => q[0] === g.heart); n.className = 'card gift' + (g.has ? '' : ' heart');
  n.innerHTML = `<div class="top"><span><strong></strong>${when(g.t)}${g.place === 'live' ? '' : ', from the test copy'}</span>${isNew ? '<b>New</b>' : ''}</div>${g.shut ? '<p class="soft">Sent with an older code, so it cannot be shown here.</p>' : g.has ? '<div class="pic">Getting it...</div>' : `${heartSVG(g.heart)}<p>${h ? h[1] : 'A heart'}</p>`}<div class="row"></div><p class="msg" role="status"></p>`;
  $('strong', n).textContent = g.from ? `From ${g.from}` : '';
  const row = $('.row', n), m = $('.msg', n), add = (label, cls, act) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn ' + cls; b.textContent = label; b.onclick = () => act(b); row.append(b); return b; };
  if (g.has && !g.shut) {
    const name = `from-${(g.from || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'them'}-${new Date(g.t).toISOString().slice(0, 10)}.jpg`, share = add('Save or share', 'rose', async () => { const f = new File([pics.get(g.id)], name, { type: 'image/jpeg' }); if (navigator.canShare && navigator.canShare({ files: [f] })) { try { await navigator.share({ files: [f] }); return; } catch (e) { if (e.name === 'AbortError') return; } } const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); }), pic = $('.pic', n); share.disabled = true;
    pic.load = async () => { try { if (!pics.has(g.id)) pics.set(g.id, await ask({ do: 'look', id: g.id }, { ms: 60000 })); const i = new Image(); i.alt = g.from ? `A picture from ${g.from}` : 'A picture they sent you'; i.src = URL.createObjectURL(pics.get(g.id)); await i.decode(); pic.replaceChildren(i); share.disabled = false; } catch (e) { pic.textContent = e.status || !pics.has(g.id) ? why(e) : 'This picture cannot be shown.'; const b = document.createElement('button'); b.type = 'button'; b.className = 'link'; b.textContent = 'Try again'; b.onclick = () => { pic.textContent = 'Getting it...'; pic.load(); }; pic.append(b); } };
  }
  add('Delete', 'plain', () => { row.querySelectorAll('.btn').forEach(b => { b.hidden = true; }); m.textContent = `Delete this ${g.has ? 'picture' : 'heart'} for good?${g.has ? ' Save it first if you want to keep it.' : ''}`; const yes = add('Yes, delete it', 'rose', async () => { yes.disabled = no.disabled = true; try { await ask({ do: 'drop', id: g.id }); pics.delete(g.id); n.remove(); if (!$('.gifts').children.length) gifts(); } catch (e) { yes.disabled = no.disabled = false; m.textContent = why(e); } }), no = add('Keep it', 'plain', () => { yes.remove(); no.remove(); m.textContent = ''; row.querySelectorAll('.btn').forEach(b => { b.hidden = false; }); }); });
  return n;
}
async function gifts() {
  const mine = ++ask2, L = $('.gifts'); if (!L.children.length) say('.gmsg', 'Looking...'); let r; try { r = await ask({ do: 'given' }); } catch (e) { if (mine !== ask2) return; if (e.status === 401) return gate(why(e), true); return say('.gmsg', why(e), true); } if (mine !== ask2) return;
  const l = r.gifts, was = looked; say('.gmsg', !l.length ? 'Nothing yet. On their iPad, open the parent corner and switch on Send to Daddy. Then they can send you a heart or a picture.' : r.full > 0.8 ? 'The space for their pictures is nearly full. Save the ones you like, then delete some here.' : '', r.full > 0.8);
  L.replaceChildren(...l.slice(0, shown).map(g => gift(g, g.t > was))); $('.more').hidden = l.length <= shown; $('.more').onclick = () => { shown += 20; gifts(); }; $$('.pic', L).forEach(p => sight ? sight.observe(p) : p.load());
  badge(0); if (l.length && l[0].t > looked) { try { localStorage.setItem(SEEN, l[0].t); } catch (e) { /* counted again next time */ } looked = l[0].t; }
}

draft('readonly', s => s.get('now')).then(d => { if (d) { now = { id: d.id, to: d.to ?? null, text: d.text || '', clip: null, secs: d.secs || 0 }; tried = true; box.value = now.text; if (d.data) setClip(new Blob([d.data], { type: d.type }), d.secs); } people(); draw(); });
if (code) { enter(); ask({ do: 'hello' }).catch(e => { if (e.status === 401 || e.status === 503) gate(why(e), true); }); } else gate('');
draw(); if (document.fonts) document.fonts.ready.then(draw);
