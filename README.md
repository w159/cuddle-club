# Cuddle Club

A 3D island adventure for children of 6 to 10, played in a browser on an iPad, phone or computer. You make a pet, play as that pet, and bring back the 50 Star Lights that blew out of the lighthouse.

- No accounts, no ads, no links out. Everything stays on the device, unless a parent types the family code. That switches on the AI friends and Daddy's letters from his phone. With a switch of its own, a child can also send Daddy a heart or a picture. The weather has a switch of its own (`docs/architecture.md`).
- Works with no network after the first visit. On an iPad: open the site in Safari, Share, Add to Home Screen.
- Every child has a game of their own on the same device. Add a child in the parent corner.
- No build step. The files in this repository are the game.

## Run it

```
npx serve .          # or: python3 -m http.server 8080
```

Open the address it prints. A plain `file://` page will not work, because browsers do not load modules from files.

## Test it

```
npm test             # save migration, copy and restore, paint bucket, offline list, house rules, the friends' server, Daddy's letters, sending to Daddy, the iPad check (needs Node 22, nothing to install)
npm i --no-save playwright && npx playwright install chromium webkit
npm run play -- webkit screens out     # plays the game in a real browser and saves pictures
```

`tests/play.mjs` lists its parts at the top. GitHub Actions runs them on every push to a feature branch.

## Release it

GitHub Pages serves the main branch. Before a release: add new files to the list in `sw.js` (`npm test` checks it) and raise the number in `CACHE`, or installed copies keep playing the old version.

## For parents

Menu, Settings, For grown-ups. A multiplication question opens it. There you can set names, the learning level, the stretch break and picture quality, and add photos and record your voice for the mailbox. The family code from Vercel goes there too, once. It switches on the AI friends, and brings in the letters and voice notes that Daddy sends from his phone. The weather in the letters has a switch of its own. The iPad check there tries the game on that device and ends in one screen to photograph.

Daddy writes and records at https://cuddle-club-friends.vercel.app/send/, with a code of his own, to one child or to all of them. What they send him is on the same page, under From them. It is off until Send to Daddy is switched on in the parent corner. Setting that up: `server/README.md`, Daddy's letters.

The game lives on one device only. **Save a copy** in the parent corner puts all of it in one file: pets, stars, hearts, clubhouse, paintings, photos, recordings and the letters from Daddy's phone. **Restore a copy** puts it back there or on another device, and a new device also offers it on the first screen (I have a saved copy). The file holds names, photos and voices, so keep it somewhere private. It does not hold the family code: type that again on a new device.

## Where things are

| Path | What |
|---|---|
| `game/main.js`, `game/game.js` | Start-up and the island while you play |
| `game/opening.js`, `game/ambience.js` | Title, greeting and good night; the quiet sounds of each place |
| `game/world/` | Ground, plants, buildings, sky, lights, seasons, animals |
| `game/drift/` | The second island, for children with all 50 stars |
| `game/gfx/`, `game/tex/` | How light falls on things, what they are made of, and the textures |
| `game/pet/` | The pets, their movements and clothes |
| `game/play/` | Walking, camera, friends, stars, garden, toys, the activities and the friends' chats |
| `game/ai/` | What the friends can say, the safety rules, and the link to the server |
| `server/` | The small server that holds the Ollama key and Daddy's letters |
| `server/public/send/` | Daddy's page: write, record, send, take back, and see what the children sent |
| `game/home/` | The clubhouse, pet care, decorating |
| `game/paint/` | Paint Studio |
| `game/ui/` | Panels, buttons, icons, dressing room, mailbox, parent corner |
| `game/data/` | Words, clothes, furniture, letters, photos and recordings, the copy of the whole game |
| `game/voice/` | The recorded voices |
| `tools/textures/` | How the textures are made |
| `tools/voice/` | How the voices are made |
| `tools/letters/` | How a new letter gets into the game |
| `docs/design.md` | What the game is and why |
| `docs/architecture.md` | How the code fits together |
| `docs/licenses.md` | Where every asset comes from |

Daddy's first thirty letters are in `game/data/words.js` and do not change. More of them go through `tools/letters/README.md`, which starts with him reading them. A new letter has no recording until one is made (`docs/architecture.md`, Voices); until then it has no Read it to me button.
