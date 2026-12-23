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
// is the page the one of this branch? It is red until the server has been deployed from here
const page = await fetch(AT + '/send/', { signal: AbortSignal.timeout(20000) }).then(async r => ({ html: await r.text(), rules: r.headers.get('content-security-policy') || '' }), () => ({ html: '', rules: '' })), third = page.html.includes('data-tab="given"') && /img-src [^;]*blob:/.test(page.rules); if (!third) wrong++; console.log(third ? 'ok     ' : 'PROBLEM', 'what the children send has its tab, and its pictures may be shown');
process.exit(wrong ? 1 : 0);
