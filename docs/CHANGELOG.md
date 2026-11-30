# Changelog

## 2026-11-30 (v4: Paint Studio)

- `js/paint.js`, `js/paint-engine.js`, `js/paint-store.js`, `js/paint-kit.js`, `js/paint-pages.js`, `css/paint.css`: Paint Studio rebuilt and moved out of `js/games-studio.js`. Full screen, every tool in reach on an iPad (`body.p-on` hides the tab bar and stops scrolling).
- Tools: fill bucket; brushes (marker, crayon, rainbow, glitter, spray) in 4 sizes; shapes (circle, square, heart, star, triangle; filled or outline; drag or tap); stamps (the pet plus 18 emoji); eraser; 16 colors, a custom color and a color picker that reads the painting; mirror painting.
- Undo and redo (buttons, Ctrl/Cmd+Z, Shift+Ctrl/Cmd+Z, Ctrl+Y). History stores only changed boxes, 40 steps.
- Coloring pages: 6 pages plus the current pet (`PP.PAINT_PAGES`, `PP.petPage`).
- My paintings gallery in Paint Studio and a "Paint on it" button on the fridge (`js/screens-pets.js`, `PP.paintOpen(url)`) open a saved painting to keep painting; "Save it" replaces it in place. The unfinished painting comes back after leaving.
- Storage: `S.art` keeps `data:image/jpeg` thumbnails, now 480px (format unchanged, old paintings open as they are). Full-size PNG per painting in IndexedDB `cuddle-club-paint`, store `kv`, key `'src:'` + FNV-1a hash of the thumbnail URL; draft under key `'draft'`; orphans deleted on open; fails soft without IndexedDB.
- `PP.save()` returns true or false (`js/core.js`); when false, Paint Studio restores `S.art` and tells the child.
- Service worker cache bumped to `cuddle-club-v4` with the new files (`sw.js`); `index.html` loads the new files after `games-studio`.
- Fixed: on iPad-size screens the paint tools sat below the canvas under the tab bar; saves that did not fit in storage failed silently.

## 2026-11-29 (v3: park, giggles, Daddy's love)

- `js/love.js`: love route behind the header 💌 button. Daddy's Mailbox (one new letter per day from `PP.LOVE_NOTES`, 30 timeless notes, re-readable), the Briar Briar call-and-response game (both versions), Daddy's Hug, photo album, and `PP.media` (IndexedDB, device only) for photos and Daddy's recorded voice clips managed in the parent corner.
- `js/park.js`: park tab with swings, slide, seesaw, bubbles, picnic sharing (early division), hide and seek, dance party; her pets plus visiting friends.
- `js/fun.js`: 40+ kid jokes, silly actions (tickle, sneeze, hiccups, toot with a parent toggle, tail chase, funny face), photo booth, three daily helper jobs (no streaks).
- Core: `settings.childName`/`dadName`/`sillySounds`, `track` event, 8th nav tab, parent corner extras. New pet mood `silly`. Service worker cache bumped.
- Verified headless: `node test.js` ok: 12517 pet renders; syntax on all JS; 186 harness passes, 0 exceptions (findings `v3-checks`). Real iPad check pending (findings `v3`).

## 2026-11-29 (installable app)

- Added `manifest.webmanifest`, `sw.js` (offline cache, bump `cuddle-club-vN` on every release), `icons/` (kitten drawn from `PP.petSVG`), iOS home-screen meta tags in `index.html`, service worker registration in `js/boot.js` (skipped on `file://`), safe-area header padding in `css/base.css`, `.gitignore`.
- Hosted on GitHub Pages: https://w159.github.io/cuddle-club/ (repo `w159/cuddle-club`, branch `main`). Verified: all 22 URLs return 200; served `index.html`, `js/core.js`, `sw.js` byte-identical to local.
- Removed the earlier claude.ai artifact page.

## 2026-11-29 (v2: Cuddle Club)

- Rebuilt as a multi-file game (`index.html` shell, `css/`, `js/`; contract in `docs/architecture.md`). Renamed Cuddle Club; v1 cats migrate from the `kitty-cuddle-club` save.
- Six species (cat, dog, bunny, bird, bear, fox) with baby and grown looks, 5 moods, about 35 dress-up items, 6 room themes and room decor (`js/art-pets.js`, `js/art-items.js`).
- Core (`js/core.js`): hearts, friend levels, about 30 stickers, adaptive difficulty per skill, read-aloud voice, synthesized sounds and species voices, background music, daily gift without streaks, stretch-break reminder, parent corner.
- Screens (`js/screens-pets.js`, `js/screens-world.js`): pets, adopt, design, dress, care with room and tricks, garden, shop with spoken arithmetic, sticker book.
- Nine games (`js/games-hub.js`, `js/games-learn.js`, `js/games-studio.js`): chase, Snack Count, Memory Match, Bubble Letters, Pattern Beads, Shape and Color Sort, Sing Along, Bakery Math, Paint Studio.
- Verified headless: `node test.js` ok: 10453 pet renders; `node --check` on all JS; fake-DOM smoke of every screen and all 9 games with 0 exceptions (findings `v2-world`, `v2-games-headless`).
- Fixed the v1 `#constructor` hash issue (router uses `Object.hasOwn`).
- Not verified: real-browser rendering, touch, speech and audio (findings `v2-world`, `v2-games` are needs-evidence).
- Known minor: `js/core.js` is about 570 lines, over the 450-line guideline.

## 2026-11-29 (v1)

- Added Kitty Cuddle Club (`index.html`): kitties gallery, design, dress up, care (feed, bath, brush, nap, pet) and chase-the-toy play. Saves to localStorage.
- Added `test.js` (`npm test`): renders 7600 look/outfit/mood combinations; passes ("ok: 7600 cat renders").
- Verified: fake-DOM run of all 5 tabs, care actions and play loop, 0 exceptions (findings `cat-game-v1`).
- Not verified: visual rendering, real touch input and sound in a browser (browser launch was not permitted).
- Known minor: a hand-typed hash such as `#constructor` shows a blank page (`index.html`, last line of script).
