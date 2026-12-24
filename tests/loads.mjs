// Run: npm test. Every file of the game starts without an error, also the ones that are only fetched later, like the Drift.
import assert from 'node:assert';
import fs from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
const nul = new Proxy(function () {}, { get: (t, k) => k === Symbol.toPrimitive ? () => 0 : k === 'measureText' ? () => ({ width: 9 }) : nul, apply: () => nul, construct: () => nul, set: () => true }), G = globalThis; // stands for anything a page has
Object.assign(G, { window: G, addEventListener() {}, matchMedia: () => ({ matches: false, addEventListener() {} }), localStorage: { getItem: () => null, setItem() {}, removeItem() {} }, document: { addEventListener() {}, querySelector: () => nul, querySelectorAll: () => [], createElement: () => nul, body: nul, documentElement: nul, head: nul } });
const ROOT = new URL('../game/', import.meta.url), all = d => fs.readdirSync(new URL(d, ROOT), { withFileTypes: true }).flatMap(f => f.isDirectory() ? f.name === 'vendor' ? [] : all(d + f.name + '/') : /\.js$/.test(f.name) && f.name !== 'main.js' ? [d + f.name] : []); // main.js runs the game itself
test('every file starts', async () => { const l = all(''); assert.ok(l.length > 100, fileURLToPath(ROOT)); const bad = []; for (const f of l) await import(new URL(f, ROOT)).catch(e => bad.push(`${f}: ${e.message}`)); assert.deepStrictEqual(bad, []); });
