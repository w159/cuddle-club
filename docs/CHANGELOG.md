# Changelog

## v15, branch feature/letters-from-daddy: letters that fit the day, and a game for each child

- The letter of the day fits the day: birthdays, holidays, the season, the day of the week, and the weather when a grown-up switches it on. No letter comes twice while there is another one, and two children never open the same letter on the same day. A storm that comes up later brings one more.
- New letters are only in the game when Daddy has read and kept those exact words (`tools/letters/README.md`). His first thirty are unchanged, and the letters a child had stay in the letter box.
- Something fun lies under each letter: things to do, would you rather, rhymes, true or silly, and secret messages in pictures. About 280 of them, in the game's own words and never signed by Daddy. They go round before one comes twice.
- The new letters get his voice in batches (`ALOUD` in `tools/voice/lines.mjs`). A letter without a recording is text, with no "Read it to me". The small games are text.
- Briar Briar is only for Briar, and so are the letters with her words in them.
- Jude has a game of his own: Paper planes. A letter from Daddy comes in pieces on paper planes, he catches them in the right order and hears it, and then sees how far his own plane flies. Six planes to unlock, and a badge.
- Parent corner: Weather in the letters. Pick a state and an airport. It is off at first, and only the airport is sent, to the National Weather Service.

## v15, branch feature/own-games: a game for every child

- Every child on the same iPad has a whole game of their own: pets, stars, hearts, clubhouse, garden, badges, wall of paintings, the unfinished painting, Daddy's letters, puzzle level. With one child nothing changes.
- Parent corner: Children lists everyone with their pets and stars. Add a child, change a name, set the age group and the birthday, or remove a game.
- Who is playing? shows each child's own pet and a sign, so nobody has to read. It asks at the start and is in the menu. The sign also sits beside the pet's picture during play.
- Things made for one child stay with that child, however the name is typed: `isFor('briar')`, `isFor('jude')` in `game/save.js`.
- Names that were already listed under More children shared one game until now. All of it stays Briar's; the others start their own, at the puzzle level they had.
- Shared by all children: sound and other settings, the photo album, Daddy's recordings except the name call and the special message, the family code.
- Save a copy holds every child's game. Copies made before still work.
- A picture is only hung up while enough room stays free for everyone's stars to be saved.

## v14, branch feature/game-backup: a copy of the whole game

- Parent corner: Save a copy puts the whole game in one file (pets, stars, hearts, clubhouse, paintings, photos, recordings). Restore a copy puts it back on this device or another one.
- A new device offers it on the first screen: I have a saved copy.
- Before anything is replaced, the copy and the game on the device are shown side by side.
- A file that is wrong, cut short, damaged or from a newer game is refused. With no room left, or when the device goes off half way, the old game stays.
- The family code is never in the file.

## v12, branch feature/natural-voices: Daddy talks like a person

- Daddy has a new voice, chosen by ear from four. It talks to the child the way people do: the pitch moves, the gaps differ, and it does not stop for a second at every full stop. All 71 of his lines are recorded again: the holiday letters, the thirty letters, Briar Briar and the hug. His words are the same.
- Every take was measured against people reading to children, and the closest one was kept (`tools/voice/rhythm.py`).
- When recordings change while the game is open, it reads them again instead of cutting them in the wrong places.

## v11, branch feature/crafted-look: the whole game made by hand, its look, sound and feel

- The island is lit after dark. Lamps, windows, the bakery oven and strings of lights throw warm pools on the ground and on whoever stands in them. Crystals, mushrooms and the fountain glow.
- The ground is painted anew: cobbles round the clubhouse, stones set in the paths, brush strokes in the grass, ripples in the sand. Stars, hearts and rocks are round and soft. The fountain has moving water. The moon shines on the sea.
- From December 12 to New Year's Day the green and the woods lie under snow and a Christmas tree stands by the clubhouse. The calendar of the device decides, nothing is stored.
- The clubhouse is rebuilt inside: a ceiling of mushroom gills, a fire in the hearth with the children's names cut into the beam above it, windows that show the sky and the weather outside, lanterns, small raincoats by the door. All eight room looks have it, and furniture stays where it was.
- The dressing room and the shop are a sewing room.
- The game opens at the real time of day. The camera comes down out of the clouds, the children are greeted by name, and Play sweeps down behind the pet without a cut.
- Good night: the moon button in the clubhouse puts the pets to bed by the fire. Then the island sleeps under the stars while the lighthouse turns, until somebody wakes it up.
- The stepping stones are mossy river stones, the dance stage has a striped shell, and the kicker on the sled run is snow with a path of ice. A star's beam no longer washes the picture yellow on a phone held upright, and the sea has no hard edge behind the peak.
- Birds peck and fly up when you run at them (robins in winter), butterflies, gulls, crabs that hurry off, fireflies.
- Every place has a quiet sound of its own: leaves and birds, waves and gulls, wind, crickets and an owl at night, the crackle of the fire.
- Windows are cream paper with a stitched edge, buttons are felt, titles are wooden signs, and curtains close and open between places.
- Paint sits on a wooden easel table with paper tags for the tools. While the clubhouse is being decorated its roof comes off like a doll's house, so no picture on the wall is hidden on tall screens.
- Portraits of the friends are drawn ahead of time and their shaders are kept. Before, the game stood still for a moment when a friend's first message came in.
- Fixed: a game that ended could trip over its own timers and stop the picture for a moment.

## v10, branch feature/christmas-letters: letters for the holidays

- On Christmas Eve, Christmas Day, New Year's Eve and New Year's Day the letter of the day is about that day. Daddy read and kept every one of them. Briar and Jude each get a different one, with their own name.
- His first thirty letters are unchanged and go on on every other day. The letters a child had stay in the letter box, and older ones come out a few at a time.
- How a new letter gets into the game: `tools/letters/README.md`.

## 2026-12-22 (v9: friends who talk back, and four new games)

- Every friend can chat. The child answers with pictures: how I feel, be silly, tell me something, Daddy, what to play. 260 new recorded lines, in each friend's own voice.
- The friends pass on that Daddy loves the child and wishes he could be there: when asked, after a game, and once in a while during play. They never speak as Daddy and never promise a visit.
- With the AI friends switched on in the parent corner, a decision model picks the line that fits, what to play next and how hard it should be. A talk model adds a sentence or two that is new each time, new riddles and new stories. Both run on Ollama, behind a small server that holds the key (`server/`).
- Off, or with no internet, all of it still works with the recorded lines and simple rules on the device.
- Four new games: Pip Says, Riddle Reef, Four Stars and Story Spinner. They give hearts and medals, not Star Lights, so the island still has 50.
- Sad, scared, unsafe or private words get fixed answers that send the child to a grown-up. Typing is off until a parent switches it on.
- Parent corner: AI friends on and off, the family code, what is sent, what was said, and more than one child, each with their own levels.

## 2026-12-22 (v8: a stick you can see, and a camera that follows)

- On a touch screen a joystick now waits in the bottom left corner. Push it to run. A thumb that lands elsewhere on the left still brings the stick to it. It is gone in menus, while someone talks, in the dance and in pet care, and for keyboard and mouse players.
- The camera swings in behind the pet by itself, whichever way it runs and after it stops. Drag on the right to look around, and it comes back.
- Holding the stick still runs straight on while the camera swings. A new push goes where the thumb points on the screen.
- Games played in one small spot (Star Kick, Cookie Catch, Word Bubbles, Mushroom Music, Stepping Stones) keep the calmer camera they had.

## 2026-12-22 (v7: real voices)

- Every friend, the pets, Daddy's letters and a storyteller now have a voice of their own, with a feeling chosen for each line. The device's robot voice is gone.
- The words on screen and the mouths keep pace with the voice. The music steps back while someone talks. Skipping stops the voice.
- The voices are kept for offline play, in a cache of their own.
- Typed-in names that were not recorded get a line without the name, so no line changes voice half way.
- How the voices are made: `architecture.md`, Voices.

## 2026-12-22 (v6, branch feature/island-rebuild: Star Island)

The game is rebuilt from the ground up for ages 6 to 10. The cards and tap scenes are replaced by a 3D island you explore as your own pet. What the game is: `design.md`. How it is built: `architecture.md`.

- New: five regions, running, jumping, swimming and gliding, 50 Star Lights, ten friends with quests, ten activities with medals, moves that unlock, a day and night, music for each region.
- Rebuilt: pets and dressing room in 3D, hands-on pet care, a clubhouse to walk around in and decorate, garden, playground, shop, badges, helper jobs, jokes, photos.
- Paint Studio rebuilt: bucket with patterns, 12 brushes, lines that bend, 16 shapes, stamps, words, pick up and move, four mirrors, two-finger zoom, more coloring pages, any color.
- Kept: every pet, heart, item, badge, painting, photo and voice clip. Daddy's letters, Briar Briar, the hug and the album are in the mailbox, word for word.
- The save moved to `cuddle-club-v3`. The old save is read once and left as it was.
- `js/`, `css/`, `tools/` and `test.js` are gone. Tests are `tests/unit.mjs` and `tests/play.mjs`.

## 2026-12-01 (round 3, branch feature/polish-layout-fill, not yet merged to main: layout, fill bucket, park, tooling)

17 commits since `df70586`.

- Layout on every screen at 8 sizes (1280x800, 1440x900, 1920x1080, 1024x768, 768x1024, 1180x820, 820x1180, 390x844): shell, games hub, care, love room, paint studio, paint top bar in Safari, paint tray in one row on tablets, page labels, picnic above the bottom bar.
- Fill bucket like MS Paint: floods the area bounded by line edges, fills under anti-aliased edges with no halo, closes small gaps, refills filled areas, pour animation. True-scale size picker; labeled tools.
- Park redesign: layered SVG landscape and equipment, illustrated activity tiles, tap feedback. Picnic sizing: bigger pets on small picnics, the 15-snack worst case fits. Hide-and-seek trees stand on the ground.
- Tooling: `tools/layout-check.html` real-browser checker (every route at 8 sizes; overflow, clipping, never-tappable covers, scene-under-nav rule, `park-picnic-15` route); `tools/ui-check.mjs` Playwright gate in chromium and webkit with a fill-bucket check; `.github/workflows/ui-check.yml` CI.
- Service worker cache bumped to `cuddle-club-v5` (`sw.js`).

## 2026-12-01 (v5: fill bucket and paint polish)

- `js/paint-engine.js`: the fill bucket rewritten to behave like the classic MS Paint bucket on a child's own lines. Anti-aliased edges and soft glows are re-mixed, so no halo of the old color is left and the line keeps its shape (before: a faint white or grey ramp stayed between fill and line; a refill left the old color's tint there). Tiny holes in a line (up to about 2 CSS px: crayon grain, a skipped marker pixel) no longer leak; wider openings still pour out. Refilling a filled area replaces the old color up to the line. New `paintEngine.toCanvas` maps pointer positions to canvas pixels and clamps them (devicePixelRatio 2 touch maps like a mouse; no mapping bug was reproduced, this is hardening).
- `js/paint.js`, `js/paint-kit.js`, `css/paint.css`: every rack tool and Mirror has its name printed under it; the size picker shows true-scale dots labeled Tiny, Small, Medium, Big; the bucket drawer shows a tipped paint can pouring the picked color with a hint; a tap that changes nothing now says so.
- `test.js`: 6 new paint tests (anti-aliased ring, refill, gap rule, crayon grain, neon glow, pointer mapping), each shown failing on the old engine first.
- Not run here: the browser harness (`run.js`, `motion.js`) and a real iPad; no browser could be launched.

## 2026-11-30 (v4: Paint Studio redesign)

- `css/paint.css`, `js/paint-kit.js`, `js/paint.js`, `js/core.js`: Paint Studio redrawn as a craft table. Paper on a clipboard, hand-drawn art supplies (brush, eraser, bucket, shapes block, stamp, mirror) that take on the chosen color, glossy paint blobs on a palette, an options drawer with live brush previews, candy buttons and a gold "Hang it up" frame.
- Painting feels richer: smoother strokes, Apple Pencil pressure, two new brushes (Neon, Watercolor), the bucket pours in, stamps pop with sparkles, a ripple where a finger lands, a paper wobble on undo and redo, new sounds (glug, boing, squeak, scratch, swoosh). Reduced-motion setting turns the animations off.
- My paintings and Coloring pages open a gallery wall of framed pictures, "New painting" first, also when nothing is saved yet. Saving flies the painting into a gold frame before the celebration.
- Fixed in review: paper too small on portrait phones (tray and palette now capped), landscape tool rack clipped on short screens, wobble moved the canvas box, a stray timer survived leaving, board padding hard-coded, mirrored watercolor lighter on one side, outline shapes drawn filled in the drawer.
- Storage, saved paintings, undo history and the committed pixels are unchanged. Verified headless (jsdom + node-canvas): `npm test` ok; harness 133 of 134 (the one miss is the informational fill-speed budget in node-canvas), 0 console errors, old paintings open; `motion.js` shows the animated fill and stamp end in the same pixels and undo steps as the instant path. Not yet checked in a real browser.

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
