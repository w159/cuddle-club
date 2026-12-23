# Cuddle Club

A 3D island adventure for children of 6 to 10, played in a browser on an iPad, phone or computer. You make a pet, play as that pet, and bring back the 50 Star Lights that blew out of the lighthouse.

- No accounts, no ads, no links out. Everything stays on the device, unless a parent types the family code. That switches on the AI friends and Daddy's letters from his phone. With a switch of its own, a child can also send Daddy a heart or a picture (`docs/architecture.md`).
- Works with no network after the first visit. On an iPad: open the site in Safari, Share, Add to Home Screen.
- No build step. The files in this repository are the game.

## Run it

```
npx serve .          # or: python3 -m http.server 8080
```

Open the address it prints. A plain `file://` page will not work, because browsers do not load modules from files.

## Test it

```
npm test             # save migration, paint bucket, offline list, house rules, the friends' server, Daddy's letters, sending to Daddy (needs Node 22, nothing to install)
npm i --no-save playwright && npx playwright install chromium webkit
npm run play -- webkit screens out     # plays the game in a real browser and saves pictures
```

`tests/play.mjs` lists its parts at the top. GitHub Actions runs them on every push to a feature branch.

## Release it

GitHub Pages serves the main branch. Before a release: add new files to the list in `sw.js` (`npm test` checks it) and raise the number in `CACHE`, or installed copies keep playing the old version.

## For parents

Menu, Settings, For grown-ups. A multiplication question opens it. There you can set names, the learning level, the stretch break and picture quality, and add photos and record your voice for the mailbox. The family code from Vercel goes there too, once. It switches on the AI friends, and brings in the letters and voice notes that Daddy sends from his phone.

Daddy writes and records at https://cuddle-club-friends.vercel.app/send/, with a code of his own, to one child or to all of them. What they send him is on the same page, under From them. It is off until Send to Daddy is switched on in the parent corner. Setting that up: `server/README.md`, Daddy's letters.

## Where things are

| Path | What |
|---|---|
| `game/main.js`, `game/game.js` | Start-up and the island while you play |
| `game/world/` | Ground, plants, buildings, sky |
| `game/pet/` | The pets, their movements and clothes |
| `game/play/` | Walking, camera, friends, stars, garden, toys, the activities and the friends' chats |
| `game/ai/` | What the friends can say, the safety rules, and the link to the server |
| `server/` | The small server that holds the Ollama key and Daddy's letters |
| `server/public/send/` | Daddy's page: write, record, send, take back, and see what the children sent |
| `game/home/` | The clubhouse, pet care, decorating |
| `game/paint/` | Paint Studio |
| `game/ui/` | Panels, buttons, icons, dressing room, mailbox, parent corner |
| `game/data/` | Words, clothes, furniture, letters |
| `game/voice/` | The recorded voices |
| `tools/voice/` | How the voices are made |
| `docs/design.md` | What the game is and why |
| `docs/architecture.md` | How the code fits together |
| `docs/licenses.md` | Where every asset comes from |

The letters of the day are in `game/data/words.js`. Add a line, raise the number in `sw.js`, and it arrives in the mailbox. A new letter has no recording until one is made (`docs/architecture.md`, Voices); until then it has no Read it to me button.
