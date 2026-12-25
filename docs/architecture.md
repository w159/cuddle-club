# Architecture

Plain JavaScript modules, no build step, one library (three.js, kept in the repository). GitHub Pages serves the main branch as it is.

## Start-up

`index.html` holds a canvas (`#gl`), an overlay (`#ui`) and a loading picture. `game/main.js` loads the save, builds the island behind the title, then either makes the first pet and plays the story, or goes straight to play.

`A` in `game/app.js` is the one shared object: the game, the renderer, the open scene, and `A.open(name)` for every window. Modules use it instead of importing each other in circles.

## Frame loop

`main.js` runs it. One of two things is drawn:

- the island (`Game.update`, then `game.scene`), or
- a stage (`A.stage`): the clubhouse, pet care or the dressing room. A stage is `{ scene, cam, update(dt), resize(w, h), close() }` and is opened with `A.setStage`.

Paint Studio covers the screen, so it sets `A.hold` and nothing is drawn behind it.

`watch()` in `main.js` measures the frame rate every 2 seconds and moves between five quality tiers (`TIERS`: pixel density, shadow size, how much grass and how far, layers of fur). The plainest one, for a device with no graphics chip, also has no shadows and no textures. A parent can fix the tier.

## Movement and camera, the rules

1. A push means the same thing at every moment. Nothing may keep an older meaning of a held stick or key.
2. The view trails behind on a long lead (`LEAD` in `camera.js`), as in Roblox's "Follow" camera: running away from it or at it turns nothing, running to one side brings it round slowly, standing still never does.
3. Nothing in the picture is chased with `damp()` toward a moving pet, because the gap then changes with every uneven frame. The camera is worked out from the pet's own place plus small smoothed offsets, exact for any time between two pictures.
4. A place, a speed or a facing that other code sets (`teleport`, `body.v.set`, `body.yaw =`) is noticed by `tick()`, which starts its springs afresh from there.

5. The time between two pictures goes through `Beat` in `app.js`. The browser tells it with a wobble of a few milliseconds, the screen has none. Each picture counts as whole beats of the screen.
6. Round things (trees, stumps, friends) are run round, not run into: see `by` in `body.js`.

The numbers follow games children know. In body heights, since the sizes differ:

| | Here | Unity Starter Assets, sprint | ecctrl 2, run | Roblox |
|---|---|---|---|---|
| Speed, heights a second | 3.7 | 3.0 | 3.6 | about 3 |
| To 90% speed | 0.16 s | 0.23 s | | |
| Turning the figure | a quarter of a second | `RotationSmoothTime` 0.12 | | |
| Goes where pushed | at once, whichever way it faces | the same | the same | the same |
| View | comes round at 28 degrees a second at most | player only | player only | "automatically rotates if the player walks left or right" |

Sources: Unity's `ThirdPersonController` (`SprintSpeed` 5.335, `SpeedChangeRate` 10, a figure 1.8 high), ecctrl's API reference (`maxRunVel` 5, a capsule 1.2 high on a 0.2 gap), Roblox's reference for `StarterPlayer` and `DevTouchCameraMovementMode` (`CharacterWalkSpeed` 16 studs). Only the numbers were taken, no code.

`tests/unit.mjs` holds these to numbers, at 30, 60, 120 and uneven frames. `node tests/play.mjs webkit smooth` runs the same way through an older copy of the game (`OLD_GAME`, or the folder `old`) and this one, and prints every picture: its time, its cost, where the pet and the view were.

## Physics

`game/physics/` is an engine of our own, with no library in it. Everything that moves asks the same laws. One unit is 0.3924 m, so gravity of 25 units/s2 is the real 9.81 m/s2 and a pet is a plush animal 57 cm tall that weighs 14 kg.

| Module | Job |
|---|---|
| `physics/laws.js` | Gravity, the densities of air and water, drag, rolling resistance, the speed for a height, the grip and bounce of each material (`MAT`) |
| `physics/engine.js` | Rigid bodies made of balls and boxes: mass, inertia, spin, contact, friction, restitution, stacks, hinges, ropes, sleep. Steps of 1/120 s, solved with impulses that are kept from step to step |
| `physics/touch.js` | Where two shapes touch, and how deep |
| `physics/waves.js`, `physics/wind.js` | The height of the sea at any place and time, and one breeze for everything light |
| `play/loose.js` | The things a child can push, kick, lift, throw, stack, float and hang. `KIND` holds the size, weight and material of each, and `new Builder('snow')` in its `look` says what matter it shows (names in `gfx/matter.js`). Each place draws its sets once while it is built, so no shader is made in the middle of a run |
| `world/litter.js` | Where they lie. `find()` looks for a level, empty place, and `L.keep` keeps the races and the football clear |

Rules:

1. A force is worked out from the state at the start of a step, and pushes come in pairs: a pet that throws a pumpkin is pushed back.
2. The pet moves itself (`play/body.js`), so it is not a tumbling body, but its weight, its falls and its pushes are the engine's.
3. Things that lie still fall asleep and cost nothing. A thing far from the pet is not worked out at all.
4. Things that nobody looks at for a while go back to where they belong, so a child cannot lose them or block a path with them.
5. Where a law would spoil a game, the help is a force with a name in the code, never a jump in place or speed:

| Help | What it is in the engine |
|---|---|
| A short hop when the button is let go early | the pet pulls itself down (`TUCK`) |
| Second and third jump, steering in the air | a puff of air of its own |
| Glider | a wing that carries more than its size could |
| Warm wind in Canyon Glide | blows where the next ring is |
| Mushrooms, trampolines, clouds, sled ramps | wound springs that add speed (`springUp`) |
| Cookies in Cookie Count | small parachutes |
| Trails of moonlight, boost strips, the post box | a pull along the way |
| Swing | the pet pumps by itself |
| Star Kick | the foot helps the ball to the open corner |
| Sled | the pet paddles when it would stop |
| Bubbles in the Drift | lift the pet back after a fall |

`tests/physics.mjs` holds the engine to the formulas (fall, bounce, slope, pendulum, momentum, spin, float, drag). `tests/loose.mjs` plays with the things. `node tests/play.mjs chromium loose` does it in a browser and films it, beside the game before when a copy of that is in `old/`. `node tests/play.mjs webkit cost` measures a picture on every step of fineness, before and now. On a Mac in Safari's engine at iPad size the engine adds about half a thousandth of a second to a picture (moving: 0.6 before, 1.1 now), and all five steps stay at about 60 pictures a second.

## The island

| Module | Job |
|---|---|
| `world/layout.js` | Every position: regions, paths, buildings, the sled track |
| `world/terrain.js` | Height at any point, the mask that says what lies where, the ground mesh, and the shader that lays turf, soil, sand, rock, snow and flagstones |
| `world/grass.js` | Blades of grass round the eye. They find their height and color in a picture of the land, on the graphics chip |
| `world/sky.js`, `world/clouds.js` | Time of day, sun and moon, the two shadow maps, the sky, and the clouds, which are marched into a panorama a little in every picture |
| `world/sea.js` | Sea, river and ponds. The swell comes from `physics/waves.js`, the same that carries a swimmer |
| `world/props.js` | Scatters plants, puts up buildings, collects the solid shapes |
| `world/collide.js` | Solid boxes and cylinders in a grid |
| `world/world.js` | Joins these. `spot()` adds something you can use when near; `nearest()` finds it |
| `world/glow.js` | The light map: one 1024 x 1024 picture of the island with lamplight, shade, ground height and magic light. Every material reads it, so a hundred lamps cost the same as one. Also `paintTile()`, soft noise and the shapes of the flagstones |
| `world/strings.js` | Strings of small lights, one mesh for all beads |
| `world/season.js` | Snow (`U.snow`) and the Christmas tree by date. `?day=12-25` shows another day |
| `world/water.js`, `world/life.js` | The fountain; birds, butterflies, gulls, crabs, fireflies |
| `play/body.js` | Walking, jumping, swimming, gliding against ground and solids. `tick()` always runs in steps of about 1/120 s. On the ground the pet runs the way it faces, and turning and speed are springs that do not overshoot (`spring()` in `gfx/core.js`) |
| `play/camera.js` | The follow camera and fixed shots. `steer()` hands out the camera's way, which is always "up" for the stick and the keys. `follow()` lets it trail behind on its lead. An activity with `calm: true` holds the view still |
| `play/input.js` | Touch, keys, mouse and gamepad turned into one set of values |
| `play/act.js` | Runs an activity: how to play, countdown, medals, prizes. The activities are in `acts-move.js`, `acts-think.js` and `acts-more.js` |

Trees and buildings between the camera and the pet are drawn as a dot pattern that melts away (`fade` in `gfx/core.js`).

All models are built by `Builder` in `gfx/core.js` from simple shapes with colors in the vertices, and in `aMat` what each corner is made of and where the pattern lies. Leaves are cards cut out of `tex/leaves.webp` (`crown()` in `world/models.js`). Plants are instanced by area, so parts off the screen cost nothing.

## The Drift

The second island is a stage (`A.stage`), like the clubhouse. `Drift` in `game/drift/drift.js` answers to the same names as `Game` (`player`, `rig`, `hud`, `fx`, `W`, `act`), so talking, photos, the activity runner and the moving code are shared and not copied.

| File in `game/drift/` | Job |
|---|---|
| `gate.js` | The Star Island side: the cloud boat at the pier. Loaded at 50 stars, and the rest only when the boat sails |
| `layout.js` | Every position, as numbers: isles, trails, the steps of the tower, pearls, lamps |
| `world.js`, `sky.js`, `things.js` | Builds it. The light of lamps is painted on (`Halos`), there are no extra light sources |
| `critters.js` | The six friends, the fluffles and Oona |
| `drift.js` | Coming, going, talking, riding, the song and the ending |
| `acts.js`, `tunes.js` | The games and the tune maker |
| `lines.js` | Every spoken line, with its feeling |
| `state.js` | The save: one object, `S.drift`. Everything it needs has a default, so an old save needs no change |

- While a child is in the Drift, `A.away` holds it and `A.setStage(null)` goes back there, so the dressing room leads to the right island.
- `play/act.js` takes the description of a game as well as the name of one. When `g.drift` is set, it leaves prizes to `g.won()`.
- Medal times come from distances and the speed of the pet (`lampTimes`, `climbTimes`, `flockTimes`), so they follow when running changes.
- `tests/drift.mjs` climbs the tower with the real `Body`, at today's speed, slower and quicker, and solves hundreds of mirror puzzles. `tests/play-drift.mjs` plays the whole story in a browser with `tests/drift-bot.mjs` holding the stick. The `drift` workflow runs it, and fails on any problem.

## Light and stages

| Module | Job |
|---|---|
| `gfx/air.js` | Works out how air scatters sunlight: the sky as a small picture, the color of the sun, and the soft light from all sides |
| `gfx/light.js` | The one shader for all solid things. It takes the place of three.js's Lambert shader, so every `MeshLambertMaterial` follows it without knowing. Also the haze, the water over things, the film curve, and `U`, what all shaders know |
| `gfx/matter.js` | Loads `game/tex` into one stack of textures and lays them on things. If a picture is missing, plain color stands in |
| `gfx/chip.js` | Finds out whether there is a graphics chip. Without one the game starts with the plainest picture and shorter shaders (`BARE`) |
| `pet/fur.js` | Layers of hair over a part of a pet, fewer with distance |

- The air of the scene being drawn is set by `wear()`. A stage may bring its own as `skyAir`, and `wide` for how far the eye is open. Without them it has the light of a room.
- Shaders of our own that work with light use the text `AIR`. They go through the film curve. Others give the color that is shown.
- Both islands have the same two shadow lamps: a fine map round the pet and a wide one of the whole land. The number of lamps is part of a shader, so a scene with another number needs a second set of all of them. Keep the two islands alike.
- A step of picture quality must not change a shader: new ones for everything take seconds, and the slowest devices step most. So without shadows the shaders stay and `uShade` switches the look at the shadow map off.
- `takeIn()` in `main.js` draws everything of a place once before it shows, so nothing is put together for the first time in the middle of a run. At the start this happens in small pieces behind the title (`inPieces()`), so that the title shows early. Houses and the Drift ask for all their shaders at once while the curtain is closed (`shaders()`). `warm()` in `gfx/thumbs.js` draws the friends' portraits in small steps for the same reason.
- Edges of leaves and hair are cut by coverage (`covered()`). That leaves holes in the picture through which the page would shine, so `solid()` closes them once after every picture on the screen. Do not blend the leaves instead: a graphics chip then draws every hidden leaf too.
- Textures are made by `tools/textures/make.py` and `leaves.py`. Run them again after a change and commit the pictures.
- `tests/play-look.mjs` takes pictures of the same places in the live game and in this one, and measures what a picture costs on every tier.

`U.isle` is the light map in use and `U.lamp` says how strongly the lamps shine. The island follows its own night. A stage may bring its own map: set `isle`, `isleSize` (metres) and `lamp` on it, as `home/home.js` does. Without them a stage has no lamplight.

`home/room.js` builds the clubhouse. `opening.js` holds the title, the sweep down to the pet and the good night. `ambience.js` makes the sounds of a place; it plays through the music's bus, so it steps back while someone talks, and it is silent when sounds are off.

## Pets

`pet/model.js` builds one from its description, `pet/items.js` dresses it, `pet/anim.js` moves it. `play/actor.js` wraps these for use in a scene.

## The save

`game/save.js` writes one whole game for each child, all of the same shape:

| Key in `localStorage` | What it is |
|---|---|
| `cuddle-club-v3` | The first child's game, where it always was. The version before this one can still open it |
| `cuddle-club-kid-<id>` | Each other child's game |
| `cuddle-club-family` | Who there is and who is playing: `{ v: 1, now, list: [{ id, name, mark, start }] }`. First written when there is a second child |

`S` is the game of the child who is playing and is only ever written to the key it came from. Changing the child writes the other game first and `now` last, so a cut in between leaves everyone where they were. In the middle of play the page then starts again; at the title `load()` is enough, because nothing has been built from `S` yet.

- **Whose is it?** What is put in `S` is per child by itself. Something kept outside the save uses `mine('name')` as its key. `S.settings` is the same for everyone apart from `OWN_SET` (name, age group). What belongs to the device, such as the family code, is listed in `DEVICE`.
- **Made for one child?** Ask `isFor('briar')` or `isFor('jude')`, never the name. `kid()` is who is playing, `players()` is everyone. `S.about` holds who it is and the birthday (`MM-DD`).
- **No list, or a damaged one**: `gather()` makes it again from the games that are there. Children who were only names so far shared one game: it stays with the name in the first game's save, else Briar.
- **Room**: Safari and Chrome give a site about 5 MB here for all children together. `roomy()` keeps some of it free: a picture that would use it up is not hung, and a new game is not begun.
- **A way back**: `game/data/before.js` keeps the first child's save as it was before the first start of this version, in the database `cuddle-club-before`. To use it, run this on the page and then reload: `(await import('./game/data/before.js')).wayBack()`.

- The first game's keys, `cuddle-club-v2` and `kitty-cuddle-club`, are read once and never written or removed. If something goes wrong they are still whole.
- Paintings: small pictures in the save (`art`), full size in IndexedDB `cuddle-club-paint`, store `kv`, under `src:` and a hash of the small picture. The same place and names as before. The unfinished painting is `draft3`, for another child `draft3-<id>`; the old `draft` is read and kept.
- Photos and voice clips: IndexedDB `cuddle-club-media`, for all children. Only the name call (`briar`) and the special message (`special`) are per child, with `-<id>` behind the key.
- Letters from Daddy's phone: IndexedDB `cuddle-club-mail`, store `letters`, one record for each (`id`, `t`, `to`, `text`, `secs`, `type`, `data`, `by`, `opened`, `told`). A store of its own, so an older version of the game still opens the photos and clips.
- Hearts and pictures that are waiting to go to Daddy: IndexedDB `cuddle-club-outbox`, store `items`. Empty except while something waits. Each record says which child it is from (`kid`, the id of the game, and `name`). A copy of the game leaves it out, so nothing is sent a second time from another device.
- A damaged save is copied to `<key>-bad` and the game starts from the next older one.

## A copy of the whole game

`game/data/backup.js` makes and reads the file, `game/ui/backup.js` is what a parent sees. The file is made on the device and sent nowhere.

The file is 16 letters (`CUDDLE-CLUB-COPY`), the format number, the length of the list, the list's SHA-256, the list as JSON, then every piece of bytes one after the other. The list holds every child's save, every record of every store, and the length and SHA-256 of each piece. All of it is checked before a parent is asked anything.

A restore is all or nothing:

1. Read the whole file into memory. Stop everything else from writing: `freeze()` in `save.js`, which the stores ask with `frozen()`.
2. Write the old records to a database of their own, `cuddle-club-undo`.
3. Set `cuddle-club-restoring` in `localStorage` to the SHA-256 of all the new saves together.
4. Replace the paintings, the photos and clips, and the phone letters, each database in one transaction, and read them back.
5. Write the saves, the list of children last. When all of them are there the new game counts. Remove the mark and the old records.

When a step fails, the old records are put back at once. When the device goes off in between, `main.js` finds the mark at the next start and `recover()` finishes the job: if the saves are already the new ones it only tidies up, otherwise it puts the old records back.

- **A new store** in one of the databases in `BASES` is copied without any change. **A new database** needs one line in `BASES`, and its `store()` has to ask `frozen()` before it writes, and `npm test` fails until it is there.
- **Something that belongs to the device** and not to the game, such as the family code, goes in `DEVICE` in `game/save.js`. It is never written to a file, and a restore keeps the device's own. Put every new secret there.
- A store that the file does not know, because the file is older, is left as it is. A file with a store that the game does not know is refused as newer.
- Raise `FORMAT` only when an older game could no longer read the file correctly.
- Format 1 holds one game: `{ made, game, bases, parts }`, and is still what a device with one child writes. Format 2 adds `family` (the list) and `kids` (the other games by id). A game that knows only format 1 refuses format 2 as newer and changes nothing. Restoring replaces every child's game on the device, and the parent is shown whose.
- On a touch screen the file goes through the share window (Save to Files), because an installed iPad app has no way back from a download page. Elsewhere it is a download.

## The mailbox

| File | Job |
|---|---|
| `game/data/mailbag.js` | Which letter comes. No clock, storage or network of its own, so `tests/letters.mjs` can play years of days |
| `game/data/letters.js` | The letters Daddy has kept, beside his first thirty in `words.js` |
| `game/ui/daily.js` | Hands the chooser what it needs and writes down what came |
| `game/data/today.js`, `game/ui/fun.js` | Something fun under the letter: the words, and the windows |
| `game/data/planes.js`, `game/ui/planes.js` | Paper planes: the rules and how a plane flies, and the screen |
| `game/data/weather.js`, `game/ui/skybox.js` | The weather, and its switch in the parent corner |

`choose()` looks at a day in this order: a day that comes once a year (birthday, holiday), counting letters (the 10th, the 100th), the weather, the season and the day of the week, and then any letter, from the group with the most left. A letter that needs daylight, the morning or the evening waits for it. An id is the group and the number in it (`storm.4`, his own are `first.0` to `first.29`) and never changes, because `S.love.got` holds them with their days. A save from before that list counted the first thirty, and `gotten()` turns the count into the list.

`ONLY` in `mailbag.js` names the letters with words that are only Briar's. They never reach another child, and neither do her game and badge (`who` in `catalog.js`).

`S.love.fun` holds which small games came and `S.love.planes` the planes: both are per child and are copied with the game.

**Weather.** Off until a parent picks an airport. Then `https://api.weather.gov/stations/<airport>/observations/latest` is asked at the start and about twice an hour. It is the National Weather Service of the United States: open data, no account, no key. Nothing else is sent: no town, no name, no position. The airport is in `DEVICE`, so it is shared by the children and is in no copy of the game. A report older than two and a half hours does not count. With no answer the letters go by the season.

## Voices

All speech is recorded. `speak(text, { who, key, alt })` in `game/audio.js` looks a line up by speaker and words (`lineKey` in `game/voice.js`), plays it, lowers the music meanwhile and returns its length, which paces the words on screen. `alt` is said when the line itself was not recorded, for example with a typed-in name. With neither, it stays silent. The device's own voice is never used.

`game/voice/` holds one file for each speaker, with its clips one after the other, and `index.json`, which says where each starts. The storyteller's file is fetched at the start and the rest once the child is playing.

To add or change a spoken line:

1. Change the words in the game, then run `node tools/voice/lines.mjs`. It lists every line with its speaker and mood in `tools/voice/lines.json`. `npm test` names each line that has no recording.
2. Put the ids of the new lines in `only` in `tools/voice/job.json` and push to a feature branch. The `voices` workflow says them with VoxCPM2 in the voices of `tools/voice/refs/` (`<who>.flac`, or `<who>-<mood>.flac` where a feeling has a reference of its own), writes each take down again with a speech recognizer, checks that it still sounds like the same character, keeps the best one and prints the clips. Daddy is said with Qwen3-TTS (`"program": "qwen"` in `cast.json`): every take is also measured for its rhythm and melody (`tools/voice/rhythm.py`) and the one closest to people reading to children is kept, so give it 6 `tries`. `job.json`: `{ "mode": "record", "tries": 4, "cfg": 2, "only": [ids], "who": [0, 1] }`, with one number in `who` for each machine. With `"rhythm": true` in the job, or on a voice in `cast.json`, every take is also judged by the rhythm of natural talk, as Daddy's are; the Drift's friends are.
3. Run `python3 tools/voice/pack.py <run id>`. It reads the clips from the workflow's log and writes `game/voice/`.
4. Put `job.json` back to `{ "mode": "check", "who": [0, 1, 2, 3] }` and push: the workflow then listens to the finished files and prints what it hears next to each line.
5. Raise `CACHE` in `sw.js`. Change the name of `VOICES` too, but only if a file changed that devices already have: it makes every device fetch all the files again.

New lines go in a file of their own (`pack` in `lines.mjs`, and `PACKS` in `sw.js`), added at the end of the list. Then the older files stay the same to the byte, and a device that has them fetches only the new one. `riddles.bin`, `spinner.bin` and `stories.bin` were added this way. For the same reason `RETIRED` in `game/ai/tales.js` keeps three endings that are no longer told.

## Riddles and stories

| File | What it holds |
|---|---|
| `game/data/riddles.js` | 120 riddles, two for each of the 60 pictures, three clues each. The save remembers which were heard (`riddles`), so all of them come by before one comes back |
| `game/ai/tales.js` | Story Spinner: six heroes, six places, six things. Seven pages: who, where, what they find, something silly there (by place), the way out (written for each hero with each thing), what comes of it (by thing), an ending |
| `game/data/stories.js` | Ten whole stories of seven pages, told by Fern. The save remembers which were heard (`tales`) |

`npm test` holds all of them to the same rules as the words of a model (`checkReply` in `game/ai/guard.js`). The first four heroes, places and things are the ones the server can write a new story about.

## The AI friends

| File | Job |
|---|---|
| `game/play/chat.js` | The chats, the friend who pops up, what comes after a game, Story Spinner and Fern's own stories |
| `game/ai/brain.js` | Asks the server, and has an answer of its own when it cannot |
| `game/ai/bank.js` | Every line a friend can say in a chat, and the lists of pictures |
| `game/ai/guard.js` | The safety rules: what a child may send, what a model may say, and the fixed answers |
| `game/ai/where.js` | The server's address, the only outside address in the game. Daddy's letters use it too |
| `server/` | The server on Vercel that holds the Ollama key. See `server/README.md` |

Two models do two different jobs:

- The **decision model** (`clef-2`) only chooses: a recorded line, whether to pass on Daddy's love, the next game, easier or harder. It also checks whatever the talk model writes, and has to solve a riddle before a child gets it.
- The **talk model** (`deepseek-v4.1-flash:1214`) writes the new sentences, riddles and stories. They have no recording, so they are shown and not spoken. A recorded line always comes first, so a child who cannot read yet still gets an answer. New riddles and stories are only offered at the level for ages 8 to 10.

What is sent: the age group, the time of day, the names and medals of games, the pictures that were tapped, and the friend's last words. Names, photos, recordings, paintings and letters are never sent to the AI friends. Words about Daddy come only from the recorded lines: anything a model writes about family is thrown away.

What a child types (off by default, on the server and in the parent corner) goes through `sortTyped` on the device first. Only harmless words are sent. The rest get a fixed answer from `CARE`. The written list of examples is `tests/child-messages.json`, and `npm test` holds the rules to it.

## Daddy's letters

| File | Job |
|---|---|
| `server/public/send/` | Daddy's page on his phone. An unsent letter is kept there until it has gone out |
| `server/lib/mail.js`, `mail-store.js` | The post office: two codes, the limits, the locked storage (`server/README.md`, Daddy's letters) |
| `game/data/mail.js` | Collects letters and keeps them on the device |
| `game/ui/letters.js` | The mailbox: what Daddy sent, then the letter of the day |

The game looks for letters when it starts, when it is opened again, when the internet comes back, every five minutes, and when the mailbox is opened. Without the family code, or with the switch in the parent corner off, it never asks. A letter counts as arrived only when all of it, recording too, is stored on the device. A letter leaves the device only when the server says that Daddy took it back. One that is merely missing from the server stays.

A letter can be for one child (`to`, matched with the name of who is playing) or for all. The device keeps all of them, `mine()` picks what the child who is playing may see, and `by` remembers which children have opened it.

His recordings are shown as his and played as they are. A written letter has no sound unless he adds his voice, because the made voice only has the lines that were recorded for the game.

An iPhone records AAC in an MP4 file, which an iPad plays. The page asks for that first and falls back to WebM on browsers that have nothing else.

## Sending to Daddy

| File | Job |
|---|---|
| `game/ui/send.js`, `send-words.js` | The window in the mailbox, the question before something goes, the switch in the parent corner, and the words |
| `game/data/outbox.js` | The switch, the queue on the device and the posting |
| `game/data/hearts.js` | The eight hearts, drawn the same in the game and on his page |
| `server/lib/mail.js` | `may` and `give` for the game, `given`, `look` and `drop` for his page (`server/README.md`) |
| `server/public/send/` | From them, the third tab of his page |

A child picks a heart, or one picture from the clubhouse wall: in the mailbox, in My art, or right after hanging a painting up. It is shown once more before it goes.

What is sent: the color of the heart or the picture itself, drawn afresh as a JPEG of 1024 by 1024 at most, the name of the child it is from, an id made up for it, and the device's made-up id. No other picture. The game says that it is there only when the server has said so. Until then it stays in the queue and goes by itself: when the internet comes back, when the game is opened, and now and then while it is played. The id stays the same, so a lost answer never makes two.

The switch (`S.ai.send`) holds the id of the device it was thrown on. It is in `DEVICE`, like the family code: one switch for all children, and never in a copy of the game. So is `S.ai.sent`, how many went today by child and in all. The family code alone does not switch sending on. Switching it off stops at once, also what is on its way. What was waiting stays until it is switched on again or a parent throws it away.

The words never promise that Daddy answers or comes (`npm test` checks that).

## The iPad check

`game/check.js` measures and judges, `game/ui/check.js` shows it. It is started from the parent corner.

- The check saves once, and then `freeze(true)` in `save.js` blocks every write until the page is loaded again. It looks at the game of the child who is playing. The check always ends in a reload, so whatever happened on the island meanwhile is thrown away.
- `borrow()` puts an empty activity in `g.act`. While an activity owns the island, no star, friend, present or stretch break can come up.
- Speed is judged on the worst pictures as well as the average (`paces`, `judgePace`), against what the screen does with nothing drawn. A device held to 30 by Low Power Mode is told so. Only pictures the game really made are counted (`A.time` moves), because with `A.half` it draws every other one.
- The other children's games are only checked for being readable, and the game's own stores are only read. Tests write to `cuddle-club-check`, a key and a database of their own, and take it away again. A store that does not exist is not opened, because an empty one would stop the game from making its own.
- The offline part reads the file list out of `sw.js` (`readList`), so keep `CACHE`, `VOICES`, `PACKS` and one file to a line there.
- `tests/check.mjs` and the part `check` in `tests/play.mjs` break each thing on purpose. A new line in the result needs a test that makes it fail.

The figures for each region: pictures a second, then milliseconds between pictures (middle, 95%, 99%, longest), the share that came late, the longest wait on arrival, milliseconds of game work, draw calls, triangles, picture quality.

## Offline

`sw.js` keeps every file and answers from there first. When it replaces one of the first game's versions it moves open windows on to the new one. Raise `CACHE` on every release.

## Rules

- Never punish. No lives, no streaks, nothing lost by staying away.
- Nothing leaves the device unless a parent saves a copy of the game somewhere, or has typed the family code, and then only what is listed under The AI friends, which of Daddy's letters arrived and were opened, and, with a switch of its own, what a child picks to send to Daddy. No links out. The parent corner is behind a multiplication question.
- What a child must know is spoken as well as shown.
- Buttons are at least 44 px. Every window must fit a phone and an iPad both ways up.
- No emoji, no assets from elsewhere. See `licenses.md`.

`npm test` checks several of these.
