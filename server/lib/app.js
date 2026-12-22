// The friends' server: one address, five jobs. It holds the Ollama key, checks the family code, keeps to the limits, and lets
// through only what passes the safety rules. Nothing a child does is stored here and nothing is written to a log but error codes.
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { sortTyped, checkReply, tidy } from './guard.js';
import { lineOf, TOPICS, FEELINGS, THINGS, STORY, alike, nameOf } from './bank.js';
import * as P from './prompts.js';
import { ollama } from './ollama.js';

export const ORIGINS = ['https://w159.github.io', 'https://cuddle-club-friends.vercel.app']; // the live site, and the copy for trying things out beside this server
const SAFE = 0.8, WORRY = 0.35, TURNS = 5; // how sure the second check must be; how worried is worried; the longest talk
const pick = a => a[Math.floor(Math.random() * a.length)], shuffle = a => a.map(v => [Math.random(), v]).sort((x, y) => x[0] - y[0]).map(q => q[1]);
const oneOf = (v, l) => l.includes(v) ? v : undefined, count = (v, most = 999) => Math.max(0, Math.min(most, Math.floor(Number(v)) || 0)), hash = s => createHash('sha256').update(String(s)).digest();
class Bad extends Error { constructor(why, status = 400) { super(why); this.status = status; } }

export function makeApp({ env, fetch = globalThis.fetch, take, wrongWait = 400 }) {
  const ai = ollama({ env, fetch }), origins = [...ORIGINS, ...String(env.EXTRA_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean)], tries = new Map();
  // a talk is carried by the game in a note that only this server can write, so its earlier words cannot be made up
  const sign = t => { const b = Buffer.from(JSON.stringify(t)).toString('base64url'); return b + '.' + createHmac('sha256', 'talk:' + env.FAMILY_CODE).update(b).digest('base64url'); };
  const read = n => { if (!n) return []; const [b, s] = String(n).slice(0, 4000).split('.'), want = createHmac('sha256', 'talk:' + env.FAMILY_CODE).update(b || '').digest('base64url'); if (!s || s.length !== want.length || !timingSafeEqual(Buffer.from(s), Buffer.from(want))) throw new Bad('note'); return JSON.parse(Buffer.from(b, 'base64url')); };
  const top = (a, want, sure = 0) => a && a.type === 'choice' && want.includes(a.choice) && !(Number(a.confidence) < sure) ? a.choice : null, level = a => a && a.type === 'noul' && Number.isFinite(a.noul) ? a.noul : NaN;
  // facts about play: only numbers and names from fixed lists are read, whatever else is sent
  const facts = f => { f = f && typeof f === 'object' ? f : {}; const ids = Object.keys(P.ACTIVITIES), played = {}; for (const id of ids) { const q = (f.played || {})[id]; if (q) played[id] = { times: count(q.times), best_medal: ['none', 'bronze', 'silver', 'gold'][count(q.medal, 3)] }; } const l = f.last && oneOf(f.last.id, ids) ? { activity: P.ACTIVITIES[f.last.id], medal: ['none', 'bronze', 'silver', 'gold'][count(f.last.medal, 3)], slips: count(f.last.slips, 99), new_best: !!f.last.best, gave_up: !!f.last.quit } : null; return { child_age: oneOf(f.age, ['6 to 7', '8 to 10']) || '6 to 7', time_of_day: oneOf(f.time, ['morning', 'afternoon', 'evening']) || 'afternoon', minutes_played: count(f.mins, 600), minutes_since_told_loved: count(f.love, 600), just_played: l, played }; };
  // text a child will read: the word rules first, then the decision model has a look. Anything short of a clear yes is a no.
  const clean = async (parts, most) => { const l = parts.map(tidy); for (const t of l) { const why = checkReply(t, most); if (why) return null; } const a = await ai.ask({ text: l.join('\n') }, { ok: P.kidSafe }); return level(a.ok) >= SAFE ? l : null; };

  const JOBS = {
    async hello() { return { ok: true }; },
    // one look at how things are going: a line to say, whether to pass on Daddy's love, what to play next, how hard
    async pick(b) {
      const friend = b.friend, f = facts(b.facts), kinds = { win: ['win'], try: ['try'], hello: ['hello'] }[b.when]; if (!P.known(friend) || !kinds) throw new Bad('friend or time');
      const open = Object.keys(P.ACTIVITIES).filter(id => (Array.isArray(b.open) ? b.open : []).includes(id) && !(b.facts && b.facts.last && b.facts.last.id === id)).slice(0, 16), q = { line: P.pickLine(friend, kinds), love: P.sayLove, lovely: P.pickLine(friend, ['love']) };
      if (open.length > 1) q.next = P.pickNext(open); if (b.when !== 'hello') q.level = P.pickLevel;
      const a = await ai.ask({ friend: P.FRIENDS[friend], moment: b.when, ...f }, q), n = level(a.love);
      return { line: top(a.line, Object.keys(q.line.criteria)), love: n >= 0.5 ? top(a.lovely, Object.keys(q.lovely.criteria)) : null, next: open.length > 1 ? top(a.next, open) : open[0] || null, level: q.level ? top(a.level, ['easier', 'same', 'harder'], 0.5) : null };
    },
    // the friend answers: first a recorded line picked by the decision model, then a sentence or two that is new
    async say(b) {
      const friend = b.friend, topic = oneOf(b.topic, TOPICS.filter(t => !t.local).map(t => t.id)), feeling = oneOf(b.feeling, FEELINGS.filter(t => !t.local).map(t => t.id)), f = facts(b.facts); if (!P.known(friend) || !topic) throw new Bad('friend or topic'); let turns = read(b.note); if (turns.length && turns[0].who !== friend) throw new Bad('note');
      let typed = '';
      if (b.typed !== undefined) { // off unless the server's owner turns it on as well as the parent
        if (env.TYPED_CHAT !== 'on') throw new Bad('typing is off', 403); const kind = sortTyped(b.typed); if (kind !== 'ok') return { care: kind }; typed = tidy(b.typed); const a = await ai.ask({ child_wrote: typed }, { worry: P.worry, personal: P.personal }); if (!(level(a.worry) < WORRY)) return { care: 'sad' }; if (!(level(a.personal) < 0.5)) return { care: 'private' };
      }
      const now = turns[turns.length - 1]; if (now && !now.pick) { if (typed) now.pick = typed; else { if (!now.picks.includes(b.pick)) throw new Bad('pick'); now.pick = b.pick; } }
      const last = turns.length >= TURNS - 1, kinds = turns.length ? (last ? ['bye'] : ['listen']) : typed ? ['listen'] : topic === 'feel' ? [feeling || 'happy'] : [topic], line = P.pickLine(friend, kinds), ids = Object.keys(line.criteria), seen = turns.map(t => t.line), left = ids.filter(i => !seen.includes(i));
      let id = (left.length ? left : ids)[0]; if (left.length > 1) { const a = await ai.ask({ friend: P.FRIENDS[friend], child_age: f.child_age, topic, talk: turns.map(t => ({ friend: t.say, child: t.pick })) }, { line: { ...line, criteria: Object.fromEntries(left.map(i => [i, line.criteria[i]])) } }); id = top(a.line, left) || id; }
      let text = null, picks = []; for (let i = 0; i < 2 && !text; i++) { const w = await ai.write(P.system(f.child_age), P.sayPrompt({ friend, topic, feeling, said: lineOf(friend, id), turns, last, typed })), l = [w.say, ...(last ? [] : (w.picks || []).slice(0, 3))]; if (!last && l.length < 3) continue; const ok = l.slice(1).every(q => !checkReply(tidy(q), { max: 34, words: 5 })) && await clean(l, { max: 200, words: 36 }); if (ok) [text, ...picks] = ok; }
      picks = [...new Set(picks)]; if (!text) return { line: id, text: null, picks: [], note: null };
      turns = [...turns, { who: friend, line: id, say: text, picks }]; return { line: id, text, picks, note: last ? null : sign(turns) };
    },
    // a riddle that the decision model can solve from four pictures, so a child can too
    async riddle(b) {
      const f = facts(b.facts), had = Array.isArray(b.had) ? b.had : [], free = THINGS.filter(t => !had.includes(t)), answer = pick(free.length ? free : THINGS), rest = []; for (const t of shuffle(THINGS)) if (rest.length < 3 && !alike(t, answer) && !rest.some(q => alike(q, t))) rest.push(t); const four = shuffle([answer, ...rest]);
      const w = await ai.write(P.system(f.child_age), P.riddlePrompt(answer)), clues = (w.clues || []).slice(0, 3), word = new RegExp(nameOf(answer).split(' ').map(q => q.replace(/s$/, '')).join('|'), 'i'); if (clues.length < 3 || clues.some(c => word.test(c))) return { answer: null };
      const ok = await clean(clues, { max: 90, words: 14 }); if (!ok) return { answer: null }; const a = await ai.ask({ clues: ok }, { which: P.solve(four) }); return top(a.which, four, 0.5) === answer ? { answer, four, clues: ok } : { answer: null };
    },
    async story(b) {
      const p = {}; for (const k of Object.keys(STORY)) { p[k] = oneOf((b.parts || {})[k], STORY[k].map(q => q.id)); if (!p[k]) throw new Bad('parts'); }
      const w = await ai.write(P.system(facts(b.facts).child_age), P.storyPrompt(p), { most: 420, ms: 12000 }), l = [w.title, ...(w.pages || []).slice(0, 4)]; if (l.length < 5) return { pages: null }; const ok = await clean(l, { max: 260, words: 44 }); return ok ? { title: ok[0], pages: ok.slice(1) } : { pages: null };
    },
  };
  const COST = { hello: 1, pick: 1, say: 2, riddle: 2, story: 2 };

  return async function handle(req) {
    const from = req.headers.get('origin') || '', okFrom = origins.includes(from), head = { 'content-type': 'application/json', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', vary: 'origin', ...(from ? { 'access-control-allow-origin': from } : {}) }, send = (status, body) => new Response(body === null ? null : JSON.stringify(body), { status, headers: head });
    // a page at another address is refused too, but it may read why, so the parent corner can say so
    if (req.method === 'OPTIONS') { if (from) Object.assign(head, { 'access-control-allow-methods': 'POST', 'access-control-allow-headers': 'content-type, x-family-code', 'access-control-max-age': '86400' }); return send(204, null); }
    if (req.method !== 'POST') return send(405, { error: 'method' }); if (!okFrom) return send(403, { error: 'origin' });
    if (!env.OLLAMA_API_KEY || String(env.FAMILY_CODE || '').length < 12) return send(503, { error: 'not set up' });
    try {
      const ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim(), t = Date.now(), bad = (tries.get(ip) || []).filter(q => t - q < 3600000); if (bad.length >= 10) return send(429, { error: 'code' });
      if (!timingSafeEqual(hash(req.headers.get('x-family-code') || ''), hash(env.FAMILY_CODE))) { bad.push(t); tries.set(ip, bad); await new Promise(r => setTimeout(r, wrongWait)); return send(401, { error: 'code' }); }
      const raw = await req.text(); if (raw.length > 8000) throw new Bad('size', 413); let b; try { b = JSON.parse(raw); } catch (e) { throw new Bad('json'); } if (!b || typeof b !== 'object' || !Object.hasOwn(JOBS, b.do)) throw new Bad('job'); if (!/^[a-z0-9]{8,32}$/.test(b.device || '')) throw new Bad('device');
      const no = await take(b.device, COST[b.do]); if (no) return send(429, { error: no }); return send(200, await JOBS[b.do](b));
    } catch (e) { if (e instanceof Bad) return send(e.status, { error: e.message }); console.error('friend', e.status || e.name); return send(502, { error: e.status === 401 ? 'ollama key' : e.status === 402 ? 'ollama credits' : 'ollama' }); }
  };
}
