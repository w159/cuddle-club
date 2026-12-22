// Limits that hold however often the server is restarted. A small ledger for the day is kept in storage. To write it seldom, a
// running copy of the server takes calls from it a few at a time (a lease) and hands them out itself.
export const LIMITS = { family: 400, device: 200, minute: 20, lease: 8 };
const day = t => new Date(t).toISOString().slice(0, 10);

export function limits({ store, now = Date.now, max = LIMITS }) {
  const held = new Map(), recent = new Map(); let today = '';
  async function lease(id, d) {
    for (let i = 0; i < 4; i++) {
      const at = await store.get(d), v = at ? at.value : { all: 0, dev: {} }, dev = v.dev[id] || 0, n = Math.min(max.lease, max.family - v.all, max.device - dev);
      if (n <= 0) return 0; if (await store.put(d, { all: v.all + n, dev: { ...v.dev, [id]: dev + n } }, at ? at.tag : null)) return n;
    }
    return 0; // four others were quicker: say no rather than count wrong
  }
  // takes `n` calls for a device: '' when allowed, otherwise why not
  return async function take(id, n = 1) {
    const t = now(), d = day(t); if (d !== today) { today = d; held.clear(); recent.clear(); }
    const l = (recent.get(id) || []).filter(q => t - q < 60000); if (l.length >= max.minute) return 'slow down';
    let have = held.get(id) || 0; while (have < n) { const more = await lease(id, d); if (!more) { held.set(id, have); return 'enough for today'; } have += more; }
    held.set(id, have - n); l.push(t); recent.set(id, l); return '';
  };
}
export function memoryStore() { const m = new Map(); let tag = 0; return { get: async k => m.has(k) ? { value: JSON.parse(m.get(k)[0]), tag: m.get(k)[1] } : null, put: async (k, v, t) => { const at = m.get(k); if ((at ? at[1] : null) !== t) return false; m.set(k, [JSON.stringify(v), String(++tag)]); return true; } }; }
// Vercel's Runtime Cache, which every running copy of the server in a region shares and which outlives a restart. It is free, but it
// is a cache: it has no locks and may forget. So a write first looks whether someone else wrote meanwhile, and each copy
// remembers the highest count it has seen. A burst can go a few calls over; the credit on the Ollama account is the hard stop.
export function cacheStore(cache) {
  const key = k => `cuddle-club-friends:limits:${k}`, seen = new Map();
  const look = async k => { const c = await cache.get(key(k)), s = seen.get(k); return c && s ? (c.n >= s.n ? c : s) : c || s || null; };
  return {
    async get(k) { const c = await look(k); return c ? { value: c.v, tag: c.n } : null; },
    async put(k, v, tag) { const c = await look(k); if ((c ? c.n : null) !== tag) return false; const next = { n: (tag || 0) + 1, v }; for (const o of seen.keys()) if (o !== k) seen.delete(o); seen.set(k, next); await cache.set(key(k), next, { ttl: 172800 }); return true; },
  };
}
