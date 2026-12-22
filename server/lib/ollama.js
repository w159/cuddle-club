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
      const j = await post('/api/chat', { model: talk, stream: false, think: false, format, options: { temperature: 0.8, num_predict: most }, messages: [{ role: 'system', content: system }, { role: 'user', content: text }] }, ms);
      const c = String((j.message || {}).content || '').replace(/^```(?:json)?\s*|\s*```$/g, ''); return JSON.parse(c);
    },
    // picks or measures; never writes
    async ask(state, questions, ms = 5000) { const j = await post('/v1/systemone', { model: decide, state, questions }, ms); if (!j || !j.answers) throw new Error('no answers'); return j.answers; },
  };
}
