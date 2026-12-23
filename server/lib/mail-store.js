// Where the letters are kept: a Postgres database (Neon, connected to this project in Vercel). Everything a person wrote or said
// arrives here already locked. `query(text, values)` must answer with a list of rows. The tables make themselves.
const TABLES = [
  'create table if not exists cuddle_letters (id text primary key, sent timestamptz not null default now(), body bytea, clip bytea, size int not null default 0, gone timestamptz)',
  'create table if not exists cuddle_seen (id text not null references cuddle_letters (id), device text not null, place text not null, what text not null, at timestamptz not null default now(), primary key (id, device, what))',
  'create table if not exists cuddle_back (id text primary key, sent timestamptz not null default now(), place text not null, body bytea, pic bytea, size int not null default 0, gone timestamptz)', // from the children to Daddy
  'create table if not exists cuddle_counts (day date not null, what text not null, n int not null, primary key (day, what))',
];
const ms = c => `(extract(epoch from ${c}) * 1000)::float8`, b64 = b => b ? Buffer.from(b).toString('base64') : null, buf = s => s ? Buffer.from(s, 'base64') : null;

export function sqlStore(query) {
  let made = null; const q = async (t, v = []) => { if (!made) made = (async () => { for (const s of TABLES) await query(s, []); })().catch(e => { made = null; throw e; }); await made; return query(t, v); };
  return {
    // adds n and answers the new count; with 0 it only looks
    async count(day, what, n = 1) {
      if (!n) { const r = await q('select n from cuddle_counts where day = $1 and what = $2', [day, what]); return r.length ? r[0].n : 0; }
      const r = await q('insert into cuddle_counts (day, what, n) values ($1, $2, $3) on conflict (day, what) do update set n = cuddle_counts.n + $3 returning n', [day, what, n]); if (r[0].n === n) await q('delete from cuddle_counts where day < $1::date - 7', [day]); return r[0].n;
    },
    // when the room runs out, the oldest recordings that are already on their iPad are let go here (it keeps its own copy)
    async add({ id, body, clip, size, most }) {
      const [{ used }] = await q('select coalesce(sum(size), 0)::float8 as used from cuddle_letters');
      if (used + size > most) { await q(`with old as (select l.id, sum(l.size) over (order by l.sent, l.id) as upto from cuddle_letters l where l.clip is not null and exists (select 1 from cuddle_seen s where s.id = l.id and s.what = 'got' and s.place = 'live')) update cuddle_letters l set clip = null, size = octet_length(l.body) from old where old.id = l.id and old.upto - l.size < $1`, [used + size - most + 1e5]); const [{ left }] = await q('select coalesce(sum(size), 0)::float8 as left from cuddle_letters'); if (left + size > most) return false; }
      await q(`insert into cuddle_letters (id, body, clip, size) values ($1, decode($2, 'base64'), decode($3, 'base64'), $4) on conflict (id) do nothing`, [id, b64(body), b64(clip), size]); return true;
    },
    async waiting(have, n) { return (await q(`select id, ${ms('sent')} as t, encode(body, 'base64') as body, clip is not null as has from cuddle_letters where gone is null and not (id = any($1::text[])) order by sent desc, id limit $2`, [have, n])).map(r => ({ ...r, body: buf(r.body) })); },
    async gone(ids) { return (await q('select id from cuddle_letters where gone is not null and id = any($1::text[])', [ids])).map(r => r.id); },
    async see(device, place, what, ids) { await q('insert into cuddle_seen (id, device, place, what) select l.id, $1, $2, $3 from cuddle_letters l where l.gone is null and l.id = any($4::text[]) on conflict do nothing', [device, place, what, ids]); },
    async clip(id) { const r = await q(`select encode(clip, 'base64') as clip from cuddle_letters where id = $1 and gone is null`, [id]); return r.length ? buf(r[0].clip) : null; },
    async sent(n) { return (await q(`select id, ${ms('sent')} as t, encode(body, 'base64') as body, clip is not null as has, coalesce((select json_agg(json_build_object('place', w.place, 'what', w.what, 't', w.t)) from (select place, what, ${ms('min(at)')} as t from cuddle_seen s where s.id = l.id group by place, what) w), '[]'::json) as seen from cuddle_letters l where gone is null order by sent desc, id limit $1`, [n])).map(r => ({ ...r, body: buf(r.body) })); },
    // the words and the recording are wiped at once. Only the name of the letter stays, so that their iPad knows to take it out
    async back(id) { return (await q('update cuddle_letters set body = null, clip = null, size = 0, gone = now() where id = $1 and gone is null returning id', [id])).length > 0; },

    // ---------- from the children to Daddy ----------
    async given(id) { return (await q('select 1 from cuddle_back where id = $1', [id])).length > 0; },
    async give({ id, place, body, pic, size, most }) { // in one step, so two that arrive together cannot both take the last room
      const r = await q(`with used as (select coalesce(sum(size), 0)::float8 as n from cuddle_back) insert into cuddle_back (id, place, body, pic, size) select $1, $2, decode($3, 'base64'), decode($4, 'base64'), $5 from used where n + $5 <= $6 on conflict (id) do nothing returning id`, [id, place, b64(body), b64(pic), size, most]); return r.length > 0 || (await q('select 1 from cuddle_back where id = $1', [id])).length > 0;
    },
    async gifts(n) { return (await q(`select id, ${ms('sent')} as t, place, encode(body, 'base64') as body, pic is not null as has, size from cuddle_back where gone is null order by sent desc, id limit $1`, [n])).map(r => ({ ...r, body: buf(r.body) })); },
    async pic(id) { const r = await q(`select encode(pic, 'base64') as pic from cuddle_back where id = $1 and gone is null`, [id]); return r.length ? buf(r[0].pic) : null; },
    async drop(id) { return (await q('update cuddle_back set body = null, pic = null, size = 0, gone = now() where id = $1 and gone is null returning id', [id])).length > 0; }, // its name stays, so the same one sent again by an iPad that missed the answer does not come back
  };
}

// the same in memory, for tests that need nothing installed. tests/mail.mjs puts both through the same checks
export function memoryMail(now = Date.now) {
  const G = new Map(), kept = () => [...G.values()].filter(g => !g.gone).sort((a, b) => b.t - a.t || (a.id < b.id ? -1 : 1)); const L = new Map(), seen = [], counts = new Map(), live = () => [...L.values()].filter(l => !l.gone).sort((a, b) => a.t - b.t || (a.id < b.id ? -1 : 1)), used = () => [...L.values()].reduce((n, l) => n + l.size, 0);
  return {
    async count(day, what, n = 1) { const k = day + what, v = (counts.get(k) || 0) + n; if (n) counts.set(k, v); return v; },
    async add({ id, body, clip, size, most }) { for (const l of live()) { if (used() + size <= most) break; if (l.clip && seen.some(s => s.id === l.id && s.what === 'got' && s.place === 'live')) { l.clip = null; l.size = l.body.length; } } if (used() + size > most) return false; if (!L.has(id)) L.set(id, { id, t: now(), body, clip, size }); return true; },
    async waiting(have, n) { return live().reverse().filter(l => !have.includes(l.id)).slice(0, n).map(l => ({ id: l.id, t: l.t, body: l.body, has: !!l.clip })); },
    async gone(ids) { return ids.filter(i => L.has(i) && L.get(i).gone); },
    async see(device, place, what, ids) { for (const id of ids) if (L.has(id) && !L.get(id).gone && !seen.some(s => s.id === id && s.device === device && s.what === what)) seen.push({ id, device, place, what, t: now() }); },
    async clip(id) { const l = L.get(id); return l && !l.gone && l.clip ? l.clip : null; },
    async sent(n) { return live().reverse().slice(0, n).map(l => { const w = {}; for (const s of seen.filter(s => s.id === l.id)) { const k = s.place + s.what; if (!w[k] || w[k].t > s.t) w[k] = { place: s.place, what: s.what, t: s.t }; } return { id: l.id, t: l.t, body: l.body, has: !!l.clip, seen: Object.values(w) }; }); },
    async back(id) { const l = L.get(id); if (!l || l.gone) return false; Object.assign(l, { body: null, clip: null, size: 0, gone: now() }); return true; },
    async given(id) { return G.has(id); },
    async give({ id, place, body, pic, size, most }) { if (G.has(id)) return true; if (kept().reduce((n, g) => n + g.size, 0) + size > most) return false; G.set(id, { id, t: now(), place, body, pic, size }); return true; },
    async gifts(n) { return kept().slice(0, n).map(g => ({ id: g.id, t: g.t, place: g.place, body: g.body, has: !!g.pic, size: g.size })); },
    async pic(id) { const g = G.get(id); return g && !g.gone && g.pic ? g.pic : null; },
    async drop(id) { const g = G.get(id); if (!g || g.gone) return false; Object.assign(g, { body: null, pic: null, size: 0, gone: now() }); return true; },
  };
}
