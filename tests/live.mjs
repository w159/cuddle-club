// Asks the family's real server what it says to a stranger. It knows no code, so it can read and send nothing.
// 401 is the right answer: the function runs, the storage counted the wrong try, and all settings are there. 503 names what is missing.
const AT = 'https://cuddle-club-friends.vercel.app', GAME = 'https://w159.github.io'; let wrong = 0;
const ask = async (what, path, origin, body, head, want) => { let got; try { const r = await fetch(AT + path, { method: body ? 'POST' : 'GET', headers: { origin, ...(body ? { 'content-type': 'application/json' } : {}), ...head }, body: body && JSON.stringify(body), signal: AbortSignal.timeout(20000) }); got = `${r.status} ${(r.headers.get('content-type') || '').includes('json') ? await r.text() : r.headers.get('content-type')}`; } catch (e) { got = `no answer: ${e.message}`; } const ok = got.startsWith(want); if (!ok) wrong++; console.log(ok ? 'ok     ' : 'PROBLEM', what, '->', got.slice(0, 160)); };
await ask('the page', '/send/', AT, null, {}, '200 text/html');
await ask('the AI friends, a wrong code', '/api/friend', GAME, { do: 'hello' }, { 'x-family-code': 'not-the-code' }, '401');
await ask('the mailbox, a wrong code', '/api/mail', GAME, { do: 'sync' }, { 'x-family-code': 'not-the-code' }, '401');
await ask('sending, a wrong code', '/api/mail', AT, { do: 'hello' }, { 'x-daddy-code': 'not-the-code' }, '401');
await ask('sending from the game', '/api/mail', GAME, { do: 'hello' }, { 'x-daddy-code': 'not-the-code' }, '403');
await ask('another site', '/api/mail', 'https://example.com', { do: 'sync' }, { 'x-family-code': 'not-the-code' }, '403');
// is the page the one of this branch, and do its rules reach it at both its addresses? Red until the server has been deployed from here
const say = (ok, what, got) => { if (!ok) wrong++; console.log(ok ? 'ok     ' : 'PROBLEM', what, '->', got.slice(0, 500)); };
for (const at of ['/send/', '/send']) {
  const r = await fetch(AT + at, { signal: AbortSignal.timeout(20000) }).catch(() => null), html = r ? await r.text() : '', [csp, may, robots] = ['content-security-policy', 'permissions-policy', 'x-robots-tag'].map(k => (r && r.headers.get(k)) || 'none');
  say(html.includes('data-tab="given"'), `${at} has the tab for what the children send`, `${html.length} letters of page`);
  say(/default-src 'none'/.test(csp) && /img-src [^;]*blob:/.test(csp) && /microphone=\(self\)/.test(may) && robots === 'noindex', `${at} has its rules`, [csp, may, robots].join(' | '));
}
process.exit(wrong ? 1 : 0);
