// Puts the letters Daddy has kept into the game, in the words he kept them in. Nothing else gets in.
// Run: node tools/letters/keep.mjs <all.js> <choices.json>
// all.js: every letter that was written, as LETTERS. choices.json: { "storm.4": { "v": "keep", "t": "the words he saw or changed" } }, taken
// from his reading page. Letters that were kept before stay, unless he now says 'skip'. Check the result with check.mjs.
import fs from 'node:fs'; import path from 'node:path'; import { pathToFileURL, fileURLToPath } from 'node:url';
const HERE = fileURLToPath(new URL('../../game/data/letters.js', import.meta.url)), { LETTERS: all } = await import(pathToFileURL(path.resolve(process.argv[2]))), { LETTERS: had } = await import(pathToFileURL(HERE));
const said = JSON.parse(fs.readFileSync(process.argv[3], 'utf8')), kept = JSON.parse(JSON.stringify(had)); let n = 0, own = 0;
for (const [id, { v, t }] of Object.entries(said)) {
  const [g, i] = id.split('.'); if (!all[g] || all[g][i] === undefined) throw new Error(`there is no letter ${id}`);
  if (v !== 'keep') { if (kept[g]) delete kept[g][i]; continue; }
  const text = String(t || '').replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').trim(); if (!text) throw new Error(`${id} was kept with no words`); // a phone types curly quotes
  if (text !== all[g][i]) own++; (kept[g] = kept[g] || {})[i] = text; n++;
}
const groups = Object.keys(all).filter(g => kept[g] && Object.keys(kept[g]).length), body = groups.map(g => `  ${g}: {\n${Object.keys(kept[g]).sort((a, b) => a - b).map(i => `    ${i}: ${JSON.stringify(kept[g][i])},\n`).join('')}  },\n`).join('');
const file = fs.readFileSync(HERE, 'utf8'); fs.writeFileSync(HERE, file.slice(0, file.indexOf('export const LETTERS')) + `export const LETTERS = {\n${body}};\n`);
console.log(`${n} letters kept, ${own} of them in words he changed`);
