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

`watch()` in `main.js` measures the frame rate every 2 seconds and moves between five quality tiers (pixel density, shadow size, grass distance). A parent can fix the tier.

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

## The island

| Module | Job |
|---|---|
| `world/layout.js` | Every position: regions, paths, buildings, the sled track |
| `world/terrain.js` | Height and ground color at any point, and the ground mesh |
| `world/props.js` | Scatters plants, puts up buildings, collects the solid shapes |
| `world/collide.js` | Solid boxes and cylinders in a grid |
| `world/world.js` | Joins these. `spot()` adds something you can use when near; `nearest()` finds it |
| `world/glow.js` | The light map: one 1024 x 1024 picture of the island with lamplight, shade, ground height and magic light. Every material reads it (`CC_WORLD` in `gfx/core.js`), so a hundred lamps cost the same as one. Also the painter's tile for the ground |
| `world/strings.js` | Strings of small lights, one mesh for all beads |
| `world/season.js` | Snow (`U.snow`) and the Christmas tree by date. `?day=12-25` shows another day |
| `world/water.js`, `world/life.js` | The fountain; birds, butterflies, gulls, crabs, fireflies |
| `play/body.js` | Walking, jumping, swimming, gliding against ground and solids. `tick()` always runs in steps of about 1/120 s. On the ground the pet runs the way it faces, and turning and speed are springs that do not overshoot (`spring()` in `gfx/core.js`) |
| `play/camera.js` | The follow camera and fixed shots. `steer()` hands out the camera's way, which is always "up" for the stick and the keys. `follow()` lets it trail behind on its lead. An activity with `calm: true` holds the view still |
| `play/input.js` | Touch, keys, mouse and gamepad turned into one set of values |
| `play/act.js` | Runs an activity: how to play, countdown, medals, prizes. The activities are in `acts-move.js`, `acts-think.js` and `acts-more.js` |

Trees and buildings between the camera and the pet are drawn as a dot pattern that melts away (`fade` in `gfx/core.js`).

All models are built by `Builder` in `gfx/core.js` from simple shapes with colors in the vertices. Plants are instanced by area, so parts off the screen cost nothing.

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

`U.isle` is the light map in use and `U.lamp` says how strongly the lamps shine. The island follows its own night. A stage may bring its own map: set `isle`, `isleSize` (metres) and `lamp` on it, as `home/home.js` does. Without them a stage has no lamplight.

`home/room.js` builds the clubhouse. `opening.js` holds the title, the sweep down to the pet and the good night. `ambience.js` makes the sounds of a place; it plays through the music's bus, so it steps back while someone talks, and it is silent when sounds are off.

## Pets

`pet/model.js` builds one from its description, `pet/items.js` dresses it, `pet/anim.js` moves it. `play/actor.js` wraps these for use in a scene.

## The save

`localStorage['cuddle-club-v3']`, written by `game/save.js`.

- The first game's keys, `cuddle-club-v2` and `kitty-cuddle-club`, are read once and never written or removed. If something goes wrong they are still whole.
- Paintings: small pictures in the save (`art`), full size in IndexedDB `cuddle-club-paint`, store `kv`, under `src:` and a hash of the small picture. The same place and names as before. The unfinished painting is `draft3`; the old `draft` is read and kept.
- Photos and voice clips: IndexedDB `cuddle-club-media`, unchanged.
- Letters from Daddy's phone: IndexedDB `cuddle-club-mail`, store `letters`, one record for each (`id`, `t`, `to`, `text`, `secs`, `type`, `data`, `by`, `opened`, `told`). A store of its own, so an older version of the game still opens the photos and clips.
- A damaged save is copied to `<key>-bad` and the game starts from the next older one.

## Voices

All speech is recorded. `speak(text, { who, key, alt })` in `game/audio.js` looks a line up by speaker and words (`lineKey` in `game/voice.js`), plays it, lowers the music meanwhile and returns its length, which paces the words on screen. `alt` is said when the line itself was not recorded, for example with a typed-in name. With neither, it stays silent. The device's own voice is never used.

`game/voice/` holds one file for each speaker, with its clips one after the other, and `index.json`, which says where each starts. The storyteller's file is fetched at the start and the rest once the child is playing.

To add or change a spoken line:

1. Change the words in the game, then run `node tools/voice/lines.mjs`. It lists every line with its speaker and mood in `tools/voice/lines.json`. `npm test` names each line that has no recording.
2. Put the ids of the new lines in `only` in `tools/voice/job.json` and push to a feature branch. The `voices` workflow says them with VoxCPM2 in the voices of `tools/voice/refs/` (`<who>.flac`, or `<who>-<mood>.flac` where a feeling has a reference of its own), writes each take down again with a speech recognizer, checks that it still sounds like the same character, keeps the best one and prints the clips. Daddy is said with Qwen3-TTS (`"program": "qwen"` in `cast.json`): every take is also measured for its rhythm and melody (`tools/voice/rhythm.py`) and the one closest to people reading to children is kept, so give it 6 `tries`. `job.json`: `{ "mode": "record", "tries": 4, "cfg": 2, "only": [ids], "who": [0, 1] }`, with one number in `who` for each machine. With `"rhythm": true` in the job, or on a voice in `cast.json`, every take is also judged by the rhythm of natural talk, as Daddy's are; the Drift's friends are.
3. Run `python3 tools/voice/pack.py <run id>`. It reads the clips from the workflow's log and writes `game/voice/`.
4. Put `job.json` back to `{ "mode": "check", "who": [0, 1, 2, 3] }` and push: the workflow then listens to the finished files and prints what it hears next to each line.
5. Change the name of `VOICES` and raise `CACHE` in `sw.js`.

## The AI friends

| File | Job |
|---|---|
| `game/play/chat.js` | The chats, the friend who pops up, what comes after a game, Story Spinner |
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

## Offline

`sw.js` keeps every file and answers from there first. When it replaces one of the first game's versions it moves open windows on to the new one. Raise `CACHE` on every release.

## Rules

- Never punish. No lives, no streaks, nothing lost by staying away.
- Nothing leaves the device until a parent has typed the family code. Then only what is listed under The AI friends, and which of Daddy's letters arrived and were opened. No links out. The parent corner is behind a multiplication question.
- What a child must know is spoken as well as shown.
- Buttons are at least 44 px. Every window must fit a phone and an iPad both ways up.
- No emoji, no assets from elsewhere. See `licenses.md`.

`npm test` checks several of these.
