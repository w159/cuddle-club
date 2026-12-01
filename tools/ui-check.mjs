// Real-browser UI gate for Cuddle Club: layout scan (tools/layout-check.html) in chromium AND webkit,
// plus a fill-bucket pixel test. Needs `playwright` (npm i --no-save playwright) and its browsers.
//
//   node tools/ui-check.mjs                       everything
//   node tools/ui-check.mjs --layout-only         skip the fill test
//   node tools/ui-check.mjs --fill-only           only the fill test
//   node tools/ui-check.mjs --sizes=1024x768,390x844 --screens=paint,home   (passed to the harness)
//   node tools/ui-check.mjs --browsers=chromium
//
// Writes ui-check-report.json, prints a table, emits GitHub annotations, exits 1 on any failure.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, webkit } from 'playwright';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = Object.fromEntries(process.argv.slice(2).map(a => { const m = /^--([^=]+)(?:=(.*))?$/.exec(a); return m ? [m[1], m[2] === undefined ? true : m[2]] : [a, true]; }));
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon' };

function serve() {
  const server = http.createServer((req, res) => {
    try {
      let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      if (p.endsWith('/')) p += 'index.html';
      const file = path.resolve(ROOT, '.' + p);
      if (file !== ROOT && !file.startsWith(ROOT + path.sep)) { res.writeHead(403).end('no'); return; }
      fs.readFile(file, (err, data) => {
        if (err) { res.writeHead(404).end('not found'); return; }
        res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' }).end(data);
      });
    } catch (e) { res.writeHead(400).end('bad'); }
  });
  return new Promise(resolve => server.listen(0, '127.0.0.1', () => resolve({ server, base: `http://127.0.0.1:${server.address().port}` })));
}

// ---------------------------------------------------------------- layout scan
async function layoutScan(type, name, base) {
  const browser = await type.launch();
  try {
    const ctx = await browser.newContext({ viewport: { width: 1400, height: 900 }, serviceWorkers: 'block' });
    const page = await ctx.newPage();
    const q = new URLSearchParams();
    if (args.sizes) q.set('sizes', args.sizes);
    if (args.screens) q.set('screens', args.screens);
    await page.goto(`${base}/tools/layout-check.html?${q}`);
    await page.waitForFunction(() => window.__layout && window.__layout.done, null, { timeout: 30 * 60 * 1000, polling: 1000 });
    const result = await page.evaluate(() => JSON.parse(JSON.stringify(window.__layout)));
    emitGroupNotices(name, result.groups);
    return { browser: name, ...result };
  } finally { await browser.close(); }
}

// ---------------------------------------------------------------- fill bucket test
// What is at a control's centre right now? Recorded before each click so a CI timeout names its cause.
async function probe(page, sel) {
  return page.evaluate(sel => {
    const el = document.querySelector(sel);
    const d = e => e ? `${e.tagName.toLowerCase()}#${e.id || ''}.${String(e.className && e.className.baseVal !== undefined ? e.className.baseVal : e.className || '').trim().replace(/\s+/g, '.')}` : 'none';
    const modals = [...document.querySelectorAll('.modal')].map(m => `${d(m)}[${(m.textContent || '').trim().slice(0, 40)}]`);
    const out = { sel, found: !!el, scrollY: window.scrollY, viewport: `${innerWidth}x${innerHeight}`, modals };
    const studio = document.querySelector('.p-studio');
    if (studio) out.studioScroll = `${studio.scrollLeft},${studio.scrollTop}`;
    if (!el) return out;
    const r = el.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2, hit = document.elementFromPoint(cx, cy);
    out.box = [r.x, r.y, r.width, r.height].map(Math.round);
    out.center = [Math.round(cx), Math.round(cy)];
    out.hit = d(hit);
    out.hitIsSelfOrChild = !!hit && (hit === el || el.contains(hit));
    out.hitInModal = !!(hit && hit.closest('.modal,[role=dialog]'));
    out.inViewport = r.width > 0 && r.height > 0 && cx >= 0 && cy >= 0 && cx <= innerWidth && cy <= innerHeight;
    return out;
  }, sel);
}

// Draws a closed marker square with touch pointer events, picks the bucket and a blue paint, taps inside with a
// real touch, then reads canvas pixels: inside must be blue, outside must stay white.
async function fillTest(type, name, base) {
  const browser = await type.launch();
  const checks = [];
  const check = (label, ok, detail = '') => checks.push({ label, ok: !!ok, detail });
  try {
    const ctx = await browser.newContext({ viewport: { width: 1180, height: 820 }, deviceScaleFactor: 2, hasTouch: true, serviceWorkers: 'block' });
    // quiet, already-opened daily gift, no sound or speech
    await ctx.addInitScript(() => {
      const d = new Date(), p = n => String(n).padStart(2, '0');
      if (!localStorage.getItem('cuddle-club-v2')) {
        localStorage.setItem('cuddle-club-v2', JSON.stringify({ v: 2, pets: [], settings: { sound: false, music: false, voice: false, breakMins: 0 }, daily: { last: `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}` } }));
      }
    });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(String(e)));
    await page.goto(`${base}/index.html`);
    await page.waitForFunction(() => window.PP && window.PP.route);
    await page.evaluate(() => window.PP.go('game', 'paint'));
    await page.waitForSelector('.p-canvas', { state: 'visible' });
    await page.waitForTimeout(600);
    // probe the control (recorded as a check so CI prints it), then click it with a short timeout
    const press = async (sel, label) => {
      let info;
      try { info = await probe(page, sel); } catch (e) { info = { error: String(e) }; }
      check(`${label} reachable`, info.found && info.hitIsSelfOrChild && info.inViewport && !info.hitInModal && !info.modals.length, JSON.stringify(info));
      await page.locator(sel).click({ timeout: 10000 });
    };
    const canvas = page.locator('.p-canvas');
    await canvas.scrollIntoViewIfNeeded();
    const box = await canvas.boundingBox();
    check('canvas fits the 1180x820 viewport', box && box.x >= 0 && box.y >= 0 && box.x + box.width <= 1180 && box.y + box.height <= 820, JSON.stringify(box));

    // 1. closed square with the marker, drawn with touch pointer events
    await press('.p-tool[data-tool="brush"]', 'brush button');
    await page.evaluate(() => {
      const c = document.querySelector('.p-canvas'), r = c.getBoundingClientRect();
      const at = (fx, fy) => [r.left + r.width * fx, r.top + r.height * fy];
      const fire = (type, [x, y]) => c.dispatchEvent(new PointerEvent(type, { pointerId: 7, pointerType: 'touch', isPrimary: true, bubbles: true, cancelable: true, clientX: x, clientY: y, pressure: type === 'pointerup' ? 0 : 0.5 }));
      const corners = [[0.3, 0.3], [0.7, 0.3], [0.7, 0.7], [0.3, 0.7], [0.3, 0.3], [0.32, 0.32]];
      fire('pointerdown', at(...corners[0]));
      for (let i = 1; i < corners.length; i++) {
        const [a, b] = [corners[i - 1], corners[i]];
        for (let s = 1; s <= 12; s++) fire('pointermove', at(a[0] + (b[0] - a[0]) * s / 12, a[1] + (b[1] - a[1]) * s / 12));
      }
      fire('pointerup', at(...corners[corners.length - 1]));
    });
    await page.waitForTimeout(300);

    // 2. bucket + blue, then a real touch tap in the middle of the square
    await press('.p-tool[data-tool="fill"]', 'fill button');
    await press('.p-color[data-color="#3b6cf0"]', 'blue color');
    const tapX = box.x + box.width * 0.5, tapY = box.y + box.height * 0.5;
    await page.touchscreen.tap(tapX, tapY);
    await page.waitForTimeout(900); // the pour animation takes ~300ms

    const px = await page.evaluate(() => {
      const c = document.querySelector('.p-canvas'), g = c.getContext('2d'), W = c.width, H = c.height;
      const d = g.getImageData(0, 0, W, H).data;
      const at = (fx, fy) => { const i = (Math.round(H * fy) * W + Math.round(W * fx)) * 4; return [d[i], d[i + 1], d[i + 2]]; };
      const blue = i => Math.abs(d[i] - 59) < 40 && Math.abs(d[i + 1] - 108) < 40 && Math.abs(d[i + 2] - 240) < 40;
      let inBlue = 0, inTotal = 0, outBlue = 0, outTotal = 0;
      for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) {
        const fx = x / W, fy = y / H, i = (y * W + x) * 4;
        // inner area well inside the stroke (the marker is thick), and the margin well outside it
        if (fx > 0.4 && fx < 0.6 && fy > 0.4 && fy < 0.6) { inTotal++; if (blue(i)) inBlue++; }
        else if (fx < 0.2 || fx > 0.8 || fy < 0.2 || fy > 0.8) { outTotal++; if (blue(i)) outBlue++; }
      }
      return { W, H, center: at(0.5, 0.5), corner: at(0.05, 0.05), outside: at(0.9, 0.5), inBlue, inTotal, outBlue, outTotal };
    });
    check('inside pixels turned blue', px.inBlue / px.inTotal > 0.95, `${px.inBlue}/${px.inTotal} blue, center rgb(${px.center})`);
    check('outside pixels did not change', px.outBlue === 0 && px.corner.every(v => v > 240) && px.outside.every(v => v > 240), `outside blue ${px.outBlue}/${px.outTotal}, corner rgb(${px.corner}) right rgb(${px.outside})`);
    check('no page errors', errors.length === 0, errors.join(' | '));
  } catch (e) {
    check('fill test ran', false, String(e && e.stack || e).split('\n').map(l => l.trim()).filter(Boolean).join(' / ').slice(0, 1500));
  } finally { await browser.close(); }
  return { browser: name, checks, ok: checks.every(c => c.ok) };
}

// ---------------------------------------------------------------- reporting
const esc = s => String(s).replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A');
// window.__layout.groups -> ::notice lines, <= 3500 chars of message and <= 8 notices per browser
function emitGroupNotices(browser, lines) {
  lines = Array.isArray(lines) ? lines.map(String) : [];
  const MAX_CHARS = 3500, MAX_NOTICES = 8;
  const chunks = [];
  let i = 0;
  while (i < lines.length && chunks.length < MAX_NOTICES) {
    const cur = [];
    let len = 0;
    while (i < lines.length) {
      let l = lines[i];
      if (l.length > MAX_CHARS) l = l.slice(0, MAX_CHARS - 3) + '...';
      const add = l.length + (cur.length ? 1 : 0);
      if (cur.length && len + add > MAX_CHARS) break;
      cur.push(l); len += add; i++;
    }
    chunks.push(cur);
  }
  if (i < lines.length) {
    const note = `+${lines.length - i} more groups`;
    const last = chunks[chunks.length - 1];
    while (last.length > 1 && last.join('\n').length + 1 + note.length > MAX_CHARS) { last.pop(); i--; }
    last.push(`+${lines.length - i} more groups`);
  }
  chunks.forEach((c, n) => console.log(`::notice title=layout-groups-${browser}-${n}::${esc(c.join('\n'))}`));
}
function groupFindings(results) {
  const groups = new Map();
  for (const r of results) for (const f of r.failures || []) {
    const key = `${f.kind}|${f.path}`;
    const g = groups.get(key) || { kind: f.kind, path: f.path, detail: f.detail, sizes: new Set(), browsers: new Set(), screens: new Set() };
    g.sizes.add(f.size); g.browsers.add(r.browser); g.screens.add(f.screen);
    groups.set(key, g);
  }
  return [...groups.values()].sort((a, b) => b.sizes.size * b.browsers.size - a.sizes.size * a.browsers.size);
}
function printTable(results) {
  for (const r of results) {
    console.log(`\n=== ${r.browser}: ${r.failures.length} failures, ${r.warnings.length} warnings, ${r.screens.length} screen checks ===`);
    for (const f of r.failures.concat(r.warnings)) {
      console.log(`${f.sev === 'warn' ? 'warn' : 'FAIL'} | ${f.size.padEnd(9)} | ${f.screen.padEnd(20)} | ${f.kind.padEnd(15)} | ${f.path} | ${f.detail}${f.more ? ` (+${f.more} more screens)` : ''}`);
    }
  }
}

async function main() {
  const { server, base } = await serve();
  const types = { chromium, webkit };
  const names = String(args.browsers || 'chromium,webkit').split(',');
  const layout = [], fills = [];
  let crashed = false;
  try {
    for (const name of names) {
      if (!args['fill-only']) {
        try { layout.push(await layoutScan(types[name], name, base)); }
        catch (e) { crashed = true; layout.push({ browser: name, failures: [{ size: '-', screen: '-', kind: 'harness-error', sev: 'fail', path: name, detail: String(e && e.message || e), more: 0 }], warnings: [], screens: [] }); }
      }
      if (!args['layout-only']) fills.push(await fillTest(types[name], name, base).catch(e => ({ browser: name, ok: false, checks: [{ label: 'fill test ran', ok: false, detail: String(e) }] })));
    }
  } finally { server.close(); }

  printTable(layout);
  for (const f of fills) {
    console.log(`\n=== fill bucket (${f.browser}, dpr 2, touch, 1180x820): ${f.ok ? 'PASS' : 'FAIL'} ===`);
    f.checks.forEach(c => console.log(`${c.ok ? 'ok  ' : 'FAIL'} ${c.label}${c.detail ? ' - ' + c.detail : ''}`));
  }

  const report = { generated: new Date().toISOString(), layout, fill: fills };
  fs.writeFileSync(path.join(ROOT, 'ui-check-report.json'), JSON.stringify(report, null, 2));

  // GitHub annotations (harmless noise outside Actions)
  // fill-test lines come first: GitHub keeps only 10 errors per step and the layout groups could use them all up
  fills.filter(f => !f.ok).forEach(f => console.log(`::error title=fill-test::${esc(`${f.browser}: ` + f.checks.filter(c => !c.ok).map(c => `${c.label} (${c.detail})`).join('; '))}`));
  // all fill tests passed: one notice naming each browser and each check
  if (fills.length && fills.every(f => f.ok)) console.log(`::notice title=fill-test::${esc('PASS ' + fills.map(f => `${f.browser} [${f.checks.map(c => c.label).join('; ')}]`).join(' | '))}`);
  const groups = groupFindings(layout);
  groups.slice(0, 10).forEach(g => console.log(`::error title=layout::${esc(`${g.kind} ${g.path} - ${g.detail} [${g.sizes.size} sizes: ${[...g.sizes].slice(0, 4).join(' ')}; ${[...g.browsers].join('+')}; screens: ${[...g.screens].slice(0, 3).join(' ')}]`)}`));
  if (groups.length > 10) console.log(`::error title=layout::${esc(`...and ${groups.length - 10} more layout problem groups, see layout-report notice`)}`);
  let compact = JSON.stringify({ layout: layout.map(r => ({ b: r.browser, f: r.failures, w: r.warnings })), fill: fills });
  if (compact.length > 60000) compact = compact.slice(0, 60000) + '...TRUNCATED';
  console.log(`::notice title=layout-report::${esc(compact)}`);

  const bad = crashed || layout.some(r => r.failures.length) || fills.some(f => !f.ok);
  console.log(bad ? '\nUI CHECK: FAIL' : '\nUI CHECK: PASS');
  process.exit(bad ? 1 : 0);
}
main().catch(e => { console.error(e); process.exit(2); });
