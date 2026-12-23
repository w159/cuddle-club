// Daddy's post office: letters and voice notes from his phone to his children's mailbox, and hearts and pictures from them to his page.
// Two doors with two codes. The game on their iPad knows the family code, and with it can only collect letters and give something to
// Daddy. Writing, and seeing what the children gave, need Daddy's own code, which is never typed on their iPad. Who something is from
// follows from the door it came through, never from what it says: nobody who has that iPad can write to them as Daddy.
// Words and recordings are locked (AES-256-GCM) before they are stored. Nothing of a letter is ever written to a log.
import { createCipheriv, createDecipheriv, createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { ORIGINS } from './app.js';
import { HEARTS } from './hearts.js';

export const SEND_FROM = 'https://cuddle-club-friends.vercel.app'; // Daddy's page is beside this server and nowhere else
const nameOf = n => String(n || '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, 14); // as long as a name in the game can be
export const MOST = { clip: 4e6, text: 2000, room: 700e6, sends: 60, syncs: 3000, clips: 600, wrong: 10, pic: 750000, shelf: 200e6, gives: 60 }; // room for his letters, shelf for what the children give: the free storage is 1 GB
const HOUR = 3600000, hash = s => createHash('sha256').update(String(s)).digest(), same = (a, b) => timingSafeEqual(hash(a), hash(b));
class Bad extends Error { constructor(why, status = 400) { super(why); this.status = status; } }

// what kind of recording a file really is, by its first bytes: only sound that a browser can play is let in
export function soundType(b) {
  const at = (i, s) => b.subarray(i, i + s.length).toString('latin1') === s; if (b.length < 64) return null;
  if (at(4, 'ftyp')) return 'audio/mp4'; if (at(0, 'ID3') || (b[0] === 0xff && [0xfb, 0xf3, 0xf2, 0xfa].includes(b[1]))) return 'audio/mpeg'; if (b[0] === 0xff && (b[1] & 0xf6) === 0xf0) return 'audio/aac';
  if (at(0, 'RIFF') && at(8, 'WAVE')) return 'audio/wav'; if (at(0, 'caff')) return 'audio/x-caf'; if (b.readUInt32BE(0) === 0x1a45dfa3) return 'audio/webm'; if (at(0, 'OggS')) return 'audio/ogg'; return null;
}
export const pictureType = b => b.length > 200 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff && b[b.length - 2] === 0xff && b[b.length - 1] === 0xd9 ? 'image/jpeg' : null; // the game sends nothing else, and whole
export function lock(code) {
  const key = scryptSync(String(code), 'cuddle-club letters', 32);
  return {
    seal(name, data) { const iv = randomBytes(12), c = createCipheriv('aes-256-gcm', key, iv); c.setAAD(Buffer.from(name)); const out = Buffer.concat([c.update(data), c.final()]); return Buffer.concat([iv, c.getAuthTag(), out]); },
    open(name, box) { try { const d = createDecipheriv('aes-256-gcm', key, box.subarray(0, 12)); d.setAAD(Buffer.from(name)); d.setAuthTag(box.subarray(12, 28)); return Buffer.concat([d.update(box.subarray(28)), d.final()]); } catch (e) { return null; } }, // null: Daddy's code was changed since
  };
}

export function makeMail({ env, store, now = Date.now, wrongWait = 400 }) {
  const extra = String(env.EXTRA_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean), games = [...ORIGINS, ...extra], pages = [SEND_FROM, ...extra]; let box = null;
  const long = c => String(c || '').length >= 12, need = () => !store ? 'storage' : !long(env.FAMILY_CODE) ? 'family code' : !long(env.DADDY_CODE) ? 'daddy code' : same(env.DADDY_CODE, env.FAMILY_CODE) ? 'two codes' : '';
  const keys = () => box || (box = lock(env.DADDY_CODE)), day = () => new Date(now()).toISOString().slice(0, 10), limit = async (what, most) => { if (await store.count(day(), what) > most) throw new Bad('enough for today', 429); };
  const idOf = v => { if (!/^[a-z0-9]{12,32}$/.test(v || '')) throw new Bad('id'); return v; }, ids = v => [...new Set((Array.isArray(v) ? v : []).filter(i => /^[a-z0-9]{12,32}$/.test(i)))].slice(0, 2000);
  const read = r => { const b = keys().open(r.id, r.body); return b ? { id: r.id, t: r.t, has: r.has, ...JSON.parse(b) } : { id: r.id, t: r.t, has: r.has, shut: true }; }, sound = async id => { const c = await store.clip(id), b = c && keys().open(id + ' clip', c); if (!b) throw new Bad('no recording', 404); return b; };

  const GAME = { // with the family code: collect, say what has arrived, and give something to Daddy
    async sync(b, place) { // the newest first, so letters that can no longer be opened never stand in the way of new ones
      if (!/^[a-z0-9]{8,32}$/.test(b.device || '')) throw new Bad('device'); await limit('sync', MOST.syncs); const have = ids(b.have);
      for (const what of ['got', 'opened', 'cant']) { const l = ids(b[what]); if (l.length) await store.see(b.device, place, what, l); }
      return { letters: (await store.waiting(have, 20)).map(read).filter(l => !l.shut), gone: have.length ? await store.gone(have) : [] };
    },
    async clip(b) { await limit('clip', MOST.clips); return sound(idOf(b.id)); },
    async may() { return { ok: true }; }, // the parent corner asks this before it switches sending on
    async give(b, place) { // a heart from the list, or one picture, and whose it is. Whatever else is sent along is not kept
      const id = idOf(b.id), heart = HEARTS.some(h => h[0] === b.heart) ? b.heart : null; let pic = null; if (!heart) { if (typeof b.data !== 'string' || !b.data) throw new Bad('empty'); pic = Buffer.from(b.data, 'base64'); if (pic.length > MOST.pic) throw new Bad('too big', 413); if (!pictureType(pic)) throw new Bad('not a picture', 415); }
      if (await store.given(id)) return { ok: true }; await limit('give', MOST.gives); const body = keys().seal(id + ' back', Buffer.from(JSON.stringify({ heart, from: nameOf(b.from) }))), sealed = pic && keys().seal(id + ' pic', pic);
      if (!await store.give({ id, place, body, pic: sealed, size: body.length + (sealed ? sealed.length : 0), most: MOST.shelf })) throw new Bad('no room', 507); return { ok: true };
    },
  }, DADDY = { // with Daddy's code: write, look back, take back, and see what the children gave
    async hello() { return { ok: true }; },
    async send(b, place, clip) {
      const id = idOf(b.id), text = String(b.text || '').replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f\u2028\u2029]/g, ' ').trim(); const to = nameOf(b.to); if (text.length > MOST.text) throw new Bad('too many words', 413); if (!text && !clip) throw new Bad('empty');
      let type = null; if (clip) { if (clip.length > MOST.clip) throw new Bad('too long', 413); type = soundType(clip); if (!type) throw new Bad('not a recording', 415); }
      await limit('send', MOST.sends); const secs = clip ? Math.max(0, Math.min(3600, Math.round(Number(b.secs)) || 0)) : 0, body = keys().seal(id, Buffer.from(JSON.stringify({ text, to, secs, type }))), sealed = clip && keys().seal(id + ' clip', clip), size = body.length + (sealed ? sealed.length : 0);
      if (!await store.add({ id, body, clip: sealed, size, most: MOST.room })) throw new Bad('no room', 507); return { ok: true, id }; // the same letter sent twice (a lost answer) is kept once
    },
    async sent() { return { letters: (await store.sent(300)).map(r => ({ ...read(r), seen: r.seen })) }; },
    async play(b) { return sound(idOf(b.id)); },
    async back(b) { return { ok: await store.back(idOf(b.id)) }; },
    async given() { const l = await store.gifts(500); return { gifts: l.map(g => { const o = keys().open(g.id + ' back', g.body); return { id: g.id, t: g.t, place: g.place, has: g.has, ...(o ? { from: '', ...JSON.parse(o) } : { shut: true }) }; }), full: l.reduce((n, g) => n + g.size, 0) / MOST.shelf }; },
    async look(b) { const id = idOf(b.id), p = await store.pic(id), o = p && keys().open(id + ' pic', p); if (!o) throw new Bad('no picture', 404); return o; },
    async drop(b) { return { ok: await store.drop(idOf(b.id)) }; },
  };

  return async function handle(req) {
    const from = req.headers.get('origin') || '', daddy = req.headers.has('x-daddy-code'), head = { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', vary: 'origin', ...(from ? { 'access-control-allow-origin': from } : {}) }, send = (status, b) => new Response(b === null ? null : JSON.stringify(b), { status, headers: { ...head, 'content-type': 'application/json' } });
    if (req.method === 'OPTIONS') { if (games.includes(from)) Object.assign(head, { 'access-control-allow-methods': 'POST', 'access-control-allow-headers': 'content-type, x-family-code', 'access-control-max-age': '86400' }); return send(204, null); } // only the family code may be sent from another address
    if (req.method !== 'POST') return send(405, { error: 'method' }); if (!(daddy ? pages : games).includes(from)) return send(403, { error: 'origin' }); const lack = need(); if (lack) return send(503, { error: 'not set up', need: lack });
    try {
      // ten wrong codes shut the door to that address for an hour. The count is in the storage, so a restart does not forget it
      const ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim(), who = 'wrong ' + hash(ip + env.DADDY_CODE).toString('hex').slice(0, 16) + ' ' + Math.floor(now() / HOUR);
      if (await store.count(day(), who, 0) >= MOST.wrong) return send(429, { error: 'code' }); const code = req.headers.get(daddy ? 'x-daddy-code' : 'x-family-code') || '';
      if (!same(code, daddy ? env.DADDY_CODE : env.FAMILY_CODE)) { await store.count(day(), who); await new Promise(r => setTimeout(r, wrongWait)); return send(401, { error: 'code' }); }
      let b, clip = null; if (Number(req.headers.get('content-length')) > MOST.clip + 2e5) throw new Bad('too long', 413);
      if (/^multipart\/form-data/.test(req.headers.get('content-type') || '')) { const f = await req.formData().catch(() => { throw new Bad('form'); }), c = f.get('clip'); try { b = JSON.parse(f.get('letter')); } catch (e) { throw new Bad('json'); } if (c && typeof c !== 'string') clip = Buffer.from(await c.arrayBuffer()); } else { const raw = await req.text(); if (raw.length > MOST.pic * 1.4) throw new Bad('size', 413); try { b = JSON.parse(raw); } catch (e) { throw new Bad('json'); } if (raw.length > 120000 && (!b || b.do !== 'give')) throw new Bad('size', 413); }
      const jobs = daddy ? DADDY : GAME; if (!b || typeof b !== 'object' || !Object.hasOwn(jobs, b.do)) throw new Bad('job'); const r = await jobs[b.do](b, from === ORIGINS[0] ? 'live' : 'copy', clip);
      return Buffer.isBuffer(r) ? new Response(r, { status: 200, headers: { ...head, 'content-type': pictureType(r) || soundType(r) || 'application/octet-stream' } }) : send(200, r);
    } catch (e) { if (e instanceof Bad) return send(e.status, { error: e.message }); console.error('mail', e.code || e.name); return send(502, { error: 'storage' }); }
  };
}
