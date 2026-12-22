// Puts a copy of the game beside the server, so it can be tried with the AI friends before it goes on the live site.
// The server trusts its own address, and nobody else can put a page there. Run by the build on Vercel: `npm run build`.
import fs from 'node:fs';
const from = new URL('../', import.meta.url), to = new URL('./public/', import.meta.url);
for (const f of ['index.html', 'manifest.webmanifest', 'sw.js', 'icons', 'game']) fs.cpSync(new URL(f, from), new URL(f, to), { recursive: true });
console.log('The game is copied to public/');
