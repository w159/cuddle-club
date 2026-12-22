// The only place that talks to Ollama. The key is read from the environment and goes nowhere else.
const BASE = 'https://ollama.com';
export function ollama({ env, fetch }) {
  const base = env.OLLAMA_BASE || BASE, talk = env.TALK_MODEL || 'deepseek-v4.1-flash:1214', decide = env.DECIDE_MODEL || 'clef-2';
  const post = async (path, body, ms) => {
    const r = await fetch(base + path, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${env.OLLAMA_API_KEY}` }, body: JSON.stringify(body), signal: AbortSignal.timeout(ms) });
    if (!r.ok) throw Object.assign(new Error(`ollama ${path} ${r.status}`), { status: r.status }); return r.json();
  };
  return {
    // writes a little text in a fixed shape. Thinking is off: it costs more and takes longer.
    async write(system, { text, format }, { most = 220, ms = 9000 } = {}) {
      // the shape is also written out in words, because a cloud model may not keep to `format` by itself
      const shape = JSON.stringify(Object.fromEntries(Object.entries(format.properties).map(([k, v]) => [k, v.type === 'array' ? Array(v.minItems).fill('...') : '...']))), ask = `${text}\nAnswer with only this JSON, filled in, and nothing before or after it:\n${shape}`;
      const j = await post('/api/chat', { model: talk, stream: false, think: false, format, options: { temperature: 0.8, num_predict: most }, messages: [{ role: 'system', content: system }, { role: 'user', content: ask }] }, ms);
      const c = String((j.message || {}).content || ''), from = c.indexOf('{'), to = c.lastIndexOf('}'); if (from < 0 || to < from) return {}; try { return JSON.parse(c.slice(from, to + 1)); } catch (e) { return {}; } // not the shape: treated as nothing said
    },
    // picks or measures; never writes
    async ask(state, questions, ms = 5000) { const j = await post('/v1/systemone', { model: decide, state, questions }, ms); if (!j || !j.answers) throw new Error('no answers'); return j.answers; },
  };
}
