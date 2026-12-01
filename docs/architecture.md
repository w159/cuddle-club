# Cuddle Club: architecture and module contract

This is the contract every module follows. If code and this doc disagree, the doc wins; tell the lead instead of improvising a different API.

## Product goals

A pet game for a young girl (ages 3-9, adaptive): adopt, design, dress, care for and play with cats, puppies, bunnies, birds, bear cubs and fox kits. Learning hides inside play: counting, letters and spelling, adding and taking away, patterns, shapes and colors, memory, music, money (hearts), plant life cycles, animal facts, feelings.

Healthy-engagement rules (all modules):

- Never punish. No losing, no lives, no fail screens, no streak that breaks. A wrong answer gets a soft sound, a wobble and "Try again!"; the right answer is still reachable.
- No pressure timers in learning games. Only the chase game is real time.
- Everything a child must read is also spoken with `PP.speak` (pre-readers), and the game hub has a replay-voice button.
- Rewards come from doing things (care, games, garden), never from waiting or returning on a schedule. The daily gift has no streak.
- Built-in stretch break reminder (core) and a parent corner behind a grown-up question.
- No network, no ads, no links out. All data in localStorage on the device.
- Big tap targets (at least 56px), works with touch and mouse, readable at phone width (16px side gutter, no horizontal scroll).
- Delight everywhere: idle animations, sparkles, confetti, cute sounds, pets reacting to everything.

## Files and load order

Plain classic scripts, no modules, no build, no dependencies, must work when opened as `file://`. One global namespace `PP`. Every JS file starts with `window.PP = window.PP || {};` and ends with the line `// END <filename>` (the verifier waits for these markers).

```
index.html            core owner: shell only, links the files below in this order
css/base.css          core owner
css/screens.css       screens owner
css/games-hub.css     games-hub owner
css/games-learn.css   games-learn owner
css/games-studio.css  games-studio owner
css/paint.css         paint owner: Paint Studio layout and tools
js/core.js            core owner
js/art-pets.js        art owner
js/art-items.js       art owner
js/screens-pets.js    screens owner
js/screens-world.js   screens owner
js/games-hub.js       games-hub owner
js/games-learn.js     games-learn owner
js/games-studio.js    games-studio owner
js/paint-engine.js    paint owner: pure pixel engine, no DOM, testable in node
js/paint-pages.js     paint owner: coloring pages and the pet page, no DOM
js/paint-store.js     paint owner: PP.paintStore (IndexedDB) and PP.paintImg (PNG/SVG helpers, pet stamp, crayon texture)
js/paint-kit.js       paint owner: PP.paintKit (palettes, studio markup, one brush segment)
js/paint.js           paint owner: Paint Studio UI, storage and the paint game
js/boot.js            core owner: only calls PP.boot()
test.js               art owner: node test, run with `node test.js` (package.json `npm test`)
```

Files only define things at load time; nothing touches the DOM until `PP.boot()` runs from `js/boot.js`. Art files never touch the DOM at all (test.js loads them in a bare node vm with `window` set to the vm context).

CSS class prefixes to avoid collisions: core uses no prefix (shared components), screens use `s-`, games use `g-<gameId>-`. Keep each JS file under about 450 lines.

## State: `PP.S` (owned by core, saved to localStorage key `cuddle-club-v2`)

```
S = {
  v: 2,
  pets: Pet[], cur: petId,
  hearts: number,                       // currency, shown in header
  owned: string[],                      // ids of bought items, decor and room themes
  room: { theme: 'pink', decor: { [slot]: decorId } },
  pantry: { [cropId]: count },          // harvested food
  garden: Array(6) of null | { crop: cropId, planted: ms, water: 0|1|2 },
  stickers: string[], counts: { [countKey]: number },
  skill: { count, letters, math, memory, pattern, shapes, music },   // each 1..5
  settings: { sound: true, music: true, voice: true, ageBand: '5-6', breakMins: 20 },
  daily: { last: 'YYYY-MM-DD' },
  art: string[],                        // up to 6 painting data URLs (the fridge)
  t: ms                                 // last save time
}
Pet = { id, species, name, age: 'baby'|'grown', fur, fur2, pattern, eyes,
        hat, face, neck, body, outfit, stats: { food, clean, fun, sleep }, love: number, born: ms }
```

Stats are 0..100. Transient flags such as `napping` are deleted on load. Migration: if `cuddle-club-v2` is missing but the old key `kitty-cuddle-club` exists, convert its cats (`species: 'cat'`, `kitten -> baby`, `cat -> grown`, keep looks, outfit ids that still exist, stats; `love: 0`) and carry over hearts.

## Core API (`js/core.js`)

Helpers: `PP.$(sel, root=document)`, `PP.$$(sel, root)` (array), `PP.pick(arr)`, `PP.shuffle(arr)` (returns a copy), `PP.rand(lo, hi)` (integer, inclusive), `PP.esc(str)`, `PP.clamp(v, lo=0, hi=100)`.

State: `PP.S`, `PP.save()`, `PP.cur()` (current pet), `PP.bump(pet, statKey, delta)`, `PP.moodOf(pet)` returns `'sleep'` if napping, `'sad'` if any stat < 25, else `'happy'`. `PP.owns(id, cost)` is true when cost is 0 or `S.owned` has the id.

Sound (WebAudio, synthesized, respects `settings.sound`): `PP.sfx.pop() chime() yay() oops() munch() splash() sparkle() note(i)` (i = 0..7, a pentatonic scale, for the music game) and `PP.sfx.voice(speciesId)` (meow, woof, squeak, tweet, soft bear grumble, fox yip). Gentle background music loop when `settings.music` (very quiet, starts on first user tap).

Voice: `PP.speak(text)` uses `speechSynthesis` when `settings.voice`, cancels the previous utterance, strips emoji, friendly rate and pitch. Safe no-op when unsupported.

Rewards and progress:

- `PP.reward(n, x?, y?)` adds hearts, floats hearts toward the header counter, plays a sound, calls `PP.track('hearts', n)`.
- `PP.love(pet, n)` adds friendship. `PP.level(pet)` is `1 + floor(love / 25)`, max 20. On level up: confetti, sound, speech "<name> loves you even more! Friend level N!".
- `PP.track(key, n=1)` adds to `S.counts[key]` and awards any sticker whose rule is met. Use exactly these keys: `feed bath brush nap pet dress trick adopt adopt:<species> plant water harvest buy paint daily break win game:<gameId> hearts`.
- `PP.sticker(id)` awards one directly (popup with the sticker, sound, speech).
- `PP.STICKERS`: about 30 entries `{ id, emoji, name, hint, key, n }` (hint is how to earn it, e.g. "Give 10 baths"), plus two special rules checked in core: "Zoo Keeper" (pets of 4 different species) and "Best Friends" (any pet at friend level 5).
- `PP.difficulty(skill)` returns 1..5. `PP.result(skill, ok)` adapts: 3 right in a row moves up, 2 wrong in a row moves down. Starting level from `ageBand`: `3-4` -> 1, `5-6` -> 2, `7-9` -> 3 (applied when ageBand changes, too).

UI helpers:

- `PP.fx(el, x, y, text, extraClass='')` floating particle inside `el` (coordinates relative to `el`), removed with setTimeout, not animationend.
- `PP.confetti()` full-screen burst.
- `PP.say(text, speak=true)` shows a speech bubble in the current screen's `#say` element (screens render `<div class="bubble" id="say"></div>` inside their stage) and speaks it.
- `PP.modal({ html, buttons: [{ label, cls, onClick }], dismissable })` returns a `close()` function. `PP.toast(text)`.
- Events: `PP.on(name, fn)` returns an unsubscribe function; `PP.emit(name, data)`. Events: `tick` (every 20 s after stat decay), `hearts` (hearts changed).

Routing:

- Screens register `PP.SCREENS[name] = (app, arg) => {}`; `app` is the cleared `<main>` element.
- `PP.go(name, arg)` runs cleanup, marks the nav tab, renders. `PP.onLeave(fn)` registers cleanup for the current screen (timers, rAF, event unsubscribes); core runs and clears them on every `go`.
- Bottom nav (core renders): `home` Pets, `care` Care, `dress` Dress Up, `games` Games, `garden` Garden, `shop` Shop, `stickers` Stickers. Routes without a tab: `adopt`, `design` (arg: pet id), `game` (arg: game id).
- Initial route from `location.hash` only if `Object.hasOwn(PP.SCREENS, name)`, else `home`.

Time and health:

- Every 20 s each pet loses 1 point per stat (not `sleep` while napping), then `emit('tick')`. Offline decay: 0.5 per minute, capped at 30, never pushing a stat below 15.
- Daily gift: first open of a calendar day shows a wrapped present to tap open: `reward(10)`, `track('daily')`. No streaks.
- Stretch break: after `breakMins` of visible play (0 = off) show a friendly modal where the current pet leads 4 stretches (reach up high, touch your toes, wiggle like a puppy, take a big breath), about 8 s each, spoken. Then `track('break')`, `reward(5)`, timer resets.
- Parent corner: gear button in the header opens a grown-up question (multiply two random numbers 6..9, typed answer). Settings: sound, music, read-aloud, age band, break reminder (off/15/20/30 min), play time today, reset everything (two confirmations).

`base.css` provides tokens, layout, header, nav, `.big .opt .pill .sw .bubble .fx .modal .toast .stage`, confetti, the SVG animation classes from the art module (`.breathe .tail .eyes .ears`), trick animations `.trick-spin .trick-jump .trick-dance .trick-roll .trick-wave` (applied to a wrapper around a pet SVG), a wrong-answer `.wobble` and a correct-answer `.bounce`, and `prefers-reduced-motion` handling.

## Art API (`js/art-pets.js`, `js/art-items.js`)

- `PP.SPECIES`: `[{ id, name, baby, emoji, food, foodName, names: [8+ pet names], facts: [4+ short true kid facts] }]` for `cat` (Kitty/Kitten, fish), `dog` (Puppy grown name "Doggy"/baby "Puppy", bone), `bunny` (Bunny/Baby Bunny, carrot), `bird` (Birdie/Chick, seeds), `bear` (Bear/Cub, honey), `fox` (Fox/Kit, berries).
- Palettes: `PP.FUR` (12, warm, pastel and natural), `PP.EYES` (6), `PP.OUTFIT` (8), `PP.PATTERNS` (`solid stripes spots patches tuxedo`), `PP.PNAME` (display names).
- `PP.newPet(speciesId)` returns a full Pet with random looks, a name from that species, all stats 80, `love: 0`, all items `'none'`.
- `PP.petSVG(pet, mood)` returns an SVG string; mood is `happy | sad | sleep | joy | eat`. All species share `viewBox="0 -30 210 240"` and stand on the same baseline, so screens can swap species freely. Unique clipPath ids per call. Class hooks for CSS: `breathe` (whole body group), `tail`, `eyes` (open eyes group, blinks), `ears`. Pure function, no DOM. Escapes the pet name in `aria-label`.
- Species look: cat pointy ears and long tail; dog floppy ears, snout, short wagging tail; bunny tall ears, round cotton tail, buck teeth; bird round body, wings instead of front paws, beak, head tuft, tail feathers; bear round ears, round muzzle; fox big pointed ears with dark tips, white cheeks, big bushy tail with white tip. Kawaii style: big head, big shiny eyes, blush.
- `PP.ITEMS = { hat: [], face: [], neck: [], body: [] }`, each entry `{ id, name, cost }`, first entry `{ id: 'none', name: 'None', cost: 0 }`. Every item draws correctly on every species. Include at least: hat: bow (0), flower (0), party (20), crown (30), beanie (25), bunny ears headband (40), witch (40), tiara (50), strawberry hat (60), unicorn horn (80). face: glasses (0), freckles (15), hearts (25), stars (35), butterfly mask (50). neck: collar (0), bandana (20), bowtie (15), scarf (25), pearls (40), flower lei (45). body: sweater (0), overalls (35), tutu (30), cape (40), dress (50), fairy wings (80).
- `PP.ROOMS`: room themes `{ id, name, cost, wall, floor }` (CSS colors or gradients): pink (0), ocean (30), forest (40), candy (60), space (80), castle (100).
- `PP.DECOR`: `{ id, name, emoji, cost, slot }`, slots `floorL floorR wallL wallR window shelf`, 2-3 choices per slot, cost 10..60.

## Screens (`js/screens-pets.js`, `js/screens-world.js`)

- `home`: pet cards (SVG, name, species emoji, friend level badge), tap selects and opens `care`, a pencil button opens `design`, a "New pet" card opens `adopt` (max 12 pets). Below: "Our fridge" strip showing `S.art` paintings.
- `adopt`: one big card per species with a sample pet; tapping creates `PP.newPet`, selects it, `track('adopt')`, `track('adopt:' + species)`, plays its voice, opens `design`.
- `design`: name input (max 14), baby or grown (labels from species), fur, pattern, pattern color (hidden for solid/tuxedo), eye color, "Surprise me", remove pet (only when more than one, confirm).
- `dress`: category tabs, item grid with mini previews of the current pet wearing the item; locked items show a lock and price and open `shop` with that item id. Outfit color swatches. Each change `track('dress')`.
- `care`: the stage is the pet's room (theme plus placed decor). Meters for tummy, clean, happy, energy. Actions: feed (species favorite food first, 3 other basic foods, plus pantry crops with counts), bath and brush (rub over the pet to fill), nap (night sky, Zzz, tap to wake), tricks (unlocked by friend level: 2 spin, 3 jump, 4 dance, 5 roll over, 6 wave; each `track('trick')`). Tap the pet to pet it. Care actions give love. The favorite food gets extra love and "My favorite!"; sometimes the pet shares a fact from its species. When a stat is low the pet says what it needs, aloud.
- `garden`: 6 plots. Plant a crop (free seeds), water it twice with the watering can, it grows in real minutes through spoken stages seed, sprout, growing, ready. Unwatered plants wait and show a water drop. Harvest gives pantry food (+2) and `reward(2)`. Crops `PP.CROPS = [{ id, name, emoji, growMins }]`: carrot 1, strawberry 2, apple 3, corn 4, sunflower 5, watermelon 6. Butterflies and ladybugs wander; tapping one gives 1 heart (at most once every few seconds).
- `shop` (arg: item id to highlight): tabs Clothes, Room decor, Room themes. Previews: current pet wearing clothes, decor emoji, theme swatch. Buying shows and speaks the arithmetic: "It costs 30 hearts. You have 45. After you buy it you will have 15." Not enough: "You need 12 more hearts. Play games to earn more!" Bought decor is placed in its slot; owned themes can be switched. `track('buy')`, confetti.
- `stickers`: sticker book, "12 of 30" progress, earned stickers in color, locked ones as grey silhouettes with their hint; tapping an earned sticker speaks its name.

## Games (`js/games-hub.js`, `js/games-learn.js`, `js/games-studio.js`)

Registry: game files call `PP.addGame({ id, name, emoji, color, skill, learn, play })` at load time. `games-hub.js` defines `PP.GAMES = []` and `PP.addGame` defensively (`PP.GAMES = PP.GAMES || []`) so load order between game files does not matter.

- `skill`: one of the `S.skill` keys, or `null` (chase, paint). `learn`: a short parent-facing label such as "Counting to 10".
- `play(el, ctx)`: `el` is an empty game area. `ctx = { pet, level, say(text), correct(x, y), wrong(el), end() }`.
  - `ctx.say(text)` sets the instruction line and speaks it; the hub's speaker button repeats the last one.
  - `ctx.correct(x, y)` yay sound, sparkle at x, y, `PP.result(skill, true)`, counts toward the reward.
  - `ctx.wrong(el)` soft sound, wobble on `el`, `PP.result(skill, false)`, "Try again!". Never ends the game.
  - `ctx.end()` shows the hub's celebration: stars, the pet cheering (joy mood), `reward(3 + correct, capped at 15)`, `PP.love(pet, 5)`, `track('win')`, `track('game:' + id)`, buttons Play again and More games.
  - Games run about 5 rounds then call `ctx.end()`. Clean up timers and rAF with `PP.onLeave`.
  - Read `ctx.level` once at start (1 easiest .. 5 hardest) and scale content.
- `games-hub.js`: `games` hub (cards with emoji, name, learn tag, the current pet cheering), `game` route (header with title, speaker, back button, then the game area), and the games `chase` (drag a toy, the pet chases and pounces; port from the first version), `count` (Snack Count: the pet asks for N snacks, tap snacks into the bowl, each one counted aloud; higher levels: "I have 3, I want 7 in all"), `memory` (Memory Match with animal cards, 2x2 up to 4x4 by level).
- `games-learn.js`: `letters` (Bubble Letters: level 1 pop the named letter; 2 pop the first letter of a pictured word; 3+ spell 3, 4, 5 letter words letter by letter from floating bubbles), `pattern` (Pattern Beads: make a bead necklace, pick what comes next; AB, AAB, ABC, ABB, AABB by level; the finished necklace shows on the pet), `shapes` (Shape and Color Sort: "tap all the blue toys", "find the triangles", then both at higher levels).
- `games-studio.js`: `music` (Sing Along: pets on a stage, each with a colored note; repeat the melody, length grows with level; pets sing with `PP.sfx.note`), `math` (Bakery Math: cookies on trays, adding with pictures; numbers grow with level; level 4+ adds taking away; 3 big answer buttons), `paint` moved to `js/paint.js` in v4 (see the Paint Studio section below).

## Testing

- `node test.js` renders every species x pattern x item x mood x age through `PP.petSVG` and fails on `NaN`, `undefined`, unbalanced tags or an unescaped name.
- Every JS file passes `node --check`.
- A fake-DOM smoke run boots the app, visits every screen, and starts every game for a few frames with zero exceptions.

### UI check tools (real browser)

- `tools/layout-check.html` with `tools/layout-check.js`: loads the app in frames and visits every route at 8 sizes (1280x800, 1440x900, 1920x1080, 1024x768, 768x1024, 1180x820, 820x1180, 390x844), plus the `park-picnic-15` route. It reports overflow, clipping, covers that can never be tapped, and breaks of the scene-under-nav rule. Run it by opening `tools/layout-check.html?compact=1` on any static host (`compact=1` hides the raw report and keeps the summary).
- `tools/ui-check.mjs`: Playwright gate that runs the layout check in chromium and webkit, plus a fill-bucket check; writes `ui-check-report.json`. Run with `node tools/ui-check.mjs` (needs Playwright installed, which is not in `package.json`).
- `.github/workflows/ui-check.yml`: CI runs `tools/ui-check.mjs` on pushes to `feature/**`, pull requests and manual dispatch, and uploads the report.
- `npm test` (`node test.js`) is the headless pet-render and paint-engine suite above; it does not need a browser.

## v3 additions: park, joy, helper jobs, Daddy's love

The player is Briar; she calls her father Daddy. Their call and response game: Daddy says "Briar, Briar", Briar says "Daddy, Daddy", Daddy says "Love you, love you", Briar says "Love you too" ("too" sounds like "two": everything in this game comes in twos). Variation: after "Daddy, Daddy" Daddy says "What, what", Briar says "Love you, love you" and Daddy gets to say "Love you too". All Daddy wording is timeless: love, pride, encouragement. Never mention being near, away, coming home or missing someone.

New files (classic scripts, same rules as above, each ends with `// END <filename>`):

```
js/love.js    css/love.css    love owner: Daddy's mailbox, Briar Briar game, Daddy's hug, photos and voice clips
js/park.js    css/park.css    park owner: the park screen and its activities
js/fun.js     css/fun.css     fun owner: jokes, silly actions, photo booth, daily helper jobs, plus integration edits
```

Load order: after `js/games-studio.js`, before `js/boot.js`: `love.js`, `park.js`, `fun.js`. CSS after `games-studio.css` in the same order. Prefixes: `l-`, `p-`, `f-`.

Core changes (fun owner edits core.js):

- `settings.childName` (default `'Briar'`) and `settings.dadName` (default `'Daddy'`), editable in the parent corner.
- `PP.track(key, n)` also emits `PP.emit('track', { key, n })` after counting.
- Modules may push stickers into `PP.STICKERS` at load time (same shape). New count keys: `park`, `park:<activity>`, `joke`, `silly`, `photo`, `hug`, `letter`, `briar`, `job`.
- Nav gets an 8th tab `park` (🛝 Park) after `garden`. The header gets a `#love-btn` button (💌) before the hearts pill that opens route `love`; love.js shows a dot on it when a new letter is waiting via `PP.loveBadge()`.
- Parent corner calls `PP.parentExtras(el)` when defined, passing an element at the bottom of the panel (love.js fills it with photo and voice controls).

Shared hooks:

- `PP.media` (love.js, IndexedDB database `cuddle-club-media`, device only, never uploaded): `putClip(key, blob)`, `clipURL(key)` (Promise of an object URL or null), `playClip(key)` (Promise of true if a recording played, false otherwise, so callers fall back to `PP.speak`), `addPhoto(blob)` (downscales to 1024px JPEG), `photos()` (Promise of `[{ id, url }]`), `removePhoto(id)`. Clip keys: `briar`, `loveyou`, `lovetoo`, `what`, `goodnight`, `special`. All calls fail soft (no IndexedDB: return null/false/[]).
- `PP.loveHome(el)` (love.js) renders the home screen mailbox card into `el`. `PP.jobsHome(el)` (fun.js) renders today's helper jobs card. Home screen calls both if defined.
- `PP.silly(pet, petEl, stageEl)` (fun.js) opens the silly menu for the care screen; `PP.joke(pet, el)` (fun.js) tells one joke inside `el`.
- New pet mood `silly` in `PP.petSVG` (tongue out, one eye winking); fun owner adds it to art-pets.js and test.js.

Hearts: park activities 2-4 hearts per finished activity, jokes 1 heart per 3 jokes, helper jobs 5 each plus 10 for all three, Briar Briar game 5, opening a letter 2. No streaks anywhere.

## v4 additions: Paint Studio

The `paint` game moved out of `js/games-studio.js` into five files (classic scripts, same rules as above, each ends with `// END <filename>`), plus `css/paint.css`:

```
js/paint-engine.js  PP.paintEngine: pure pixel helpers on ImageData-shaped images, no DOM (fill, crop, paste, clip, union, history, hash, shapePath, lineArt, colorAt, rgba, hex), so test.js runs it in node
js/paint-store.js   PP.paintStore (IndexedDB) and PP.paintImg (PNG/SVG helpers, pet stamp, crayon texture)
js/paint-kit.js     PP.paintKit: palettes, studio markup, one brush segment
js/paint-pages.js   PP.PAINT_PAGES (6 coloring pages, each an 800 x 800 SVG) and PP.petPage(pet, lineArt) (the current pet as a square 800 x 800 SVG drawn on the whole page)
js/paint.js         Paint Studio UI: registers the `paint` game via PP.addGame, defines PP.paintOpen
```

Load order: `paint-engine.js`, `paint-store.js`, `paint-kit.js`, `paint-pages.js`, `paint.js` after `js/games-studio.js` and before `js/love.js` (`index.html`); `css/paint.css` after `css/games-studio.css`.

Storage:

- `S.art` format is unchanged: up to 6 `data:image/jpeg` thumbnails (480px, quality 0.8), oldest dropped. Paintings saved before v4 open as they are.
- The full-size 800 x 800 PNG of each painting lives in IndexedDB database `cuddle-club-paint`, object store `kv`, under key `'src:' + FNV-1a hash` (8 hex digits, `paintEngine.hash`) of that painting's thumbnail URL. Opening a painting uses the PNG when present and falls back to the thumbnail.
- The unfinished painting is stored under key `'draft'` (`{ png, editing, t }`): saved about 1.2 s after a change and on leaving the game, restored on open, cleared by "Hang it up", "Save it" and New page.
- On open, `src:` keys whose thumbnail is no longer in `S.art` are deleted (orphan cleanup).
- Fails soft: with no IndexedDB (or a hung or failed open, 4 s limit) every `PP.paintStore` call (`get put del keys`) returns null or `[]` and Paint Studio still works from the thumbnails.
- `PP.save()` now returns `true` when the write reached localStorage and `false` when it did not (`js/core.js`). Paint Studio restores the previous `S.art`, saves again and tells the child the fridge is too full.

Behavior:

- Undo history (`paintEngine.history`) stores only the changed box (before and after pixels) of each step: 40 steps, with a 120 MB cap.
- Saving a painting that was opened from the fridge replaces it at its own spot in `S.art` ("Save it"); a new one is appended ("Hang it up", through `PP.hangArt` if defined). Both call `track('paint')`.
- `PP.paintOpen(url)` (js/paint.js) sets `PP.paintEdit` and routes to `game` `paint`; the fridge modal in `js/screens-pets.js` shows a "Paint on it" button when it is defined. Paint Studio opens that painting if it is still in `S.art`.
- While Paint Studio is open `document.body` has class `p-on`: the tab bar is hidden and page scroll is off (`css/paint.css`). It is removed in `PP.onLeave`.
- Keyboard: Ctrl/Cmd+Z undo, Shift+Ctrl/Cmd+Z and Ctrl+Y redo.
- Service worker cache is `cuddle-club-v4` and precaches the three new JS files and `css/paint.css` (`sw.js`).

### Paint Studio look and motion (redesign)

- Every paint selector in `css/paint.css` is scoped under `.p-studio`, because `css/park.css` loads later and has unscoped `.p-btn` and `.p-frame` rules that would otherwise win.
- Layout: craft-table ground; the canvas sits on `.p-board` (clipboard paper, clip drawn by `::before`/`::after` with `pointer-events: none`). `layout()` in `js/paint.js` reads the board's computed padding to size the biggest square that fits. The canvas, `.p-box` and `.p-board` are never transformed (pointer mapping uses `getBoundingClientRect`); the undo/redo wobble swings only the clip and pulses the board shadow.
- Tool rack: inline SVG art supplies from `PP.paintKit` (brush, eraser, bucket, shapes block, stamp, mirror). The colored parts use `currentColor` / `--cur`, set from the selected color. Palette: paint blobs on a cream palette panel. The options drawer `.p-tray` shows live brush previews drawn with `paintKit.segment`; shape icons switch to outlines when `data-hollow="true"`.
- Brushes added: `neon` and `watercolor` (per-side dab under mirror). Strokes use quadratic smoothing; pen pressure scales width 0.5x to 1.3x.
- Animations: fill pours through a growing circular clip on the overlay (about 300 ms) and stamps pop (about 220 ms), then commit once through `commit()`, so pixels and undo steps match the instant path (checked by the harness `motion.js`: 0 pixels different, same undo count). `settle()` finishes any running pour or pop before a new stroke, undo/redo, save, new page, the gallery wall or leaving. Touch ripple and stamp sparks are DOM elements removed after their animation. All timers go through `later()` and are cleared in `PP.onLeave`.
- `prefers-reduced-motion: reduce` turns off slide, wobble, pour and pop; fills and stamps commit at once.
- Gallery wall: My paintings and Coloring pages open a full-screen wall of framed pictures (`.p-wall`, `.p-pic`), "New painting" first; it opens even with no saved paintings.
- Saving: a framed snapshot flies into a gold frame (`.p-hang`, `.p-hangframe`) before the celebration modal; a `flying` guard blocks a double save.
- New sounds in `PP.sfx` (`js/core.js`): glug, boing, squeak, scratch, swoosh.

### Fill bucket

`paintEngine.fill(img, x, y, rgba, tol = 64, gap = 2)` (pure, tested in `test.js`) works like the classic MS Paint bucket, with kid-friendly edges:

- **Area:** pixels within `tol` (sum of the 4 channel differences) of the tapped pixel, 4-connected. Everything else is a wall and is never painted. Because the area is relative to the tapped pixel, a refill replaces whatever color is there, up to the line.
- **Gap rule:** a hole in a line up to `gap` canvas px wide still holds the paint back (walls are grown by `ceil(gap/2)`, the flood runs between the grown walls, then the area takes those pixels back without crossing a wall). `js/paint.js` passes `gap = ceil(2 CSS px in canvas px)` (2 to 6), so crayon grain, a skipped marker pixel and a 2 CSS px slit stay closed; a wider opening pours out like an open door. A tap right next to a line, inside the closing zone, closes nothing for that tap. Spray paint is dots, not a line: it only bounds a fill where the dots are denser than the gap rule. Coloring-page regions narrower than the closing zone are sealed off.
- **Soft edges, no halo:** wall pixels that touch the area and are only partly line (anti-aliasing, the fade of a neon glow, up to 40 px deep) are re-mixed, not skipped: the line color is the wall pixel within 2 px that reaches furthest along that pixel's own direction away from the tapped color, `a` is the pixel's share of it, and the new pixel is `p + (1 - a) * (fill - tapped)`. The old color's share becomes the new color, the line's share stays, and the walk stops at pixels that are 97 percent line. Nothing outside the line moves.
- **Pointer to pixel:** `paintEngine.toCanvas(clientX, clientY, rect, side)` maps `clientX/Y` (CSS px on mouse, pen and touch at any devicePixelRatio) through the canvas rect to the fixed 800 px backing store and clamps to the last pixel. The canvas, box and board are never transformed, so devicePixelRatio 2 touch maps the same as a mouse.
- **Pour:** a 300 ms circular clip shows the already computed pixels over the overlay and `land()` writes them in one `putImageData` (one undo step). A tap that would change nothing says so ("That spot is already that color!") instead of staying silent.
- **Bucket drawer:** the fill tool's drawer shows a tipped paint can pouring the picked color (`paintKit.pourIcon`) and the hint. Every rack supply has its name printed under it (`.p-lab`), and the size picker (brush, eraser, stamp) shows true-scale dots (`--px` canvas px times `--k`, set by `layout()`) with Tiny, Small, Medium, Big under them.
