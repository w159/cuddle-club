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

## The island

| Module | Job |
|---|---|
| `world/layout.js` | Every position: regions, paths, buildings, the sled track |
| `world/terrain.js` | Height and ground color at any point, and the ground mesh |
| `world/props.js` | Scatters plants, puts up buildings, collects the solid shapes |
| `world/collide.js` | Solid boxes and cylinders in a grid |
| `world/world.js` | Joins these. `spot()` adds something you can use when near; `nearest()` finds it |
| `play/body.js` | Walking, jumping, swimming, gliding against ground and solids |
| `play/camera.js` | The follow camera and fixed shots. `settle()` brings it behind the pet, `steer()` says which way "up" on the stick is while it swings. An activity with `calm: true` keeps a gentler camera |
| `play/input.js` | Touch, keys, mouse and gamepad turned into one set of values |
| `play/act.js` | Runs an activity: how to play, countdown, medals, prizes. The activities are in `acts-move.js`, `acts-think.js` and `acts-more.js` |

Trees and buildings between the camera and the pet are drawn as a dot pattern that melts away (`fade` in `gfx/core.js`).

All models are built by `Builder` in `gfx/core.js` from simple shapes with colors in the vertices. Plants are instanced by area, so parts off the screen cost nothing.

## Pets

`pet/model.js` builds one from its description, `pet/items.js` dresses it, `pet/anim.js` moves it. `play/actor.js` wraps these for use in a scene.

## The save

`localStorage['cuddle-club-v3']`, written by `game/save.js`.

- The first game's keys, `cuddle-club-v2` and `kitty-cuddle-club`, are read once and never written or removed. If something goes wrong they are still whole.
- Paintings: small pictures in the save (`art`), full size in IndexedDB `cuddle-club-paint`, store `kv`, under `src:` and a hash of the small picture. The same place and names as before. The unfinished painting is `draft3`; the old `draft` is read and kept.
- Photos and voice clips: IndexedDB `cuddle-club-media`, unchanged.
- Letters from Daddy's phone: IndexedDB `cuddle-club-mail`, store `letters`, one record for each (`id`, `t`, `to`, `text`, `secs`, `type`, `data`, `by`, `opened`, `told`). A store of its own, so an older version of the game still opens the photos and clips.
- Hearts and pictures that are waiting to go to Daddy: IndexedDB `cuddle-club-outbox`, store `items`. Empty except while something waits. A copy of the game leaves it out, so nothing is sent a second time from another device.
- A damaged save is copied to `<key>-bad` and the game starts from the next older one.

## Voices

All speech is recorded. `speak(text, { who, key, alt })` in `game/audio.js` looks a line up by speaker and words (`lineKey` in `game/voice.js`), plays it, lowers the music meanwhile and returns its length, which paces the words on screen. `alt` is said when the line itself was not recorded, for example with a typed-in name. With neither, it stays silent. The device's own voice is never used.

`game/voice/` holds one file for each speaker, with its clips one after the other, and `index.json`, which says where each starts. The storyteller's file is fetched at the start and the rest once the child is playing.

To add or change a spoken line:

1. Change the words in the game, then run `node tools/voice/lines.mjs`. It lists every line with its speaker and mood in `tools/voice/lines.json`. `npm test` names each line that has no recording.
2. Put the ids of the new lines in `only` in `tools/voice/job.json` and push to a feature branch. The `voices` workflow says them with VoxCPM2 in the voices of `tools/voice/refs/` (`<who>.flac`, or `<who>-<mood>.flac` where a feeling has a reference of its own), writes each take down again with a speech recognizer, checks that it still sounds like the same character, keeps the best one and prints the clips. `job.json`: `{ "mode": "record", "tries": 4, "cfg": 2, "only": [ids], "who": [0, 1] }`, with one number in `who` for each machine.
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

## Sending to Daddy

| File | Job |
|---|---|
| `game/ui/send.js`, `send-words.js` | The window in the mailbox, the question before something goes, the switch in the parent corner, and the words |
| `game/data/outbox.js` | The switch, the queue on the device and the posting |
| `game/data/hearts.js` | The eight hearts, drawn the same in the game and on his page |
| `server/lib/mail.js` | `may` and `give` for the game, `given`, `look` and `drop` for his page (`server/README.md`) |
| `server/public/send/` | From them, the third tab of his page |

A child picks a heart, or one picture from the clubhouse wall: in the mailbox, in My art, or right after hanging a painting up. It is shown once more before it goes.

What is sent: the color of the heart or the picture itself, drawn afresh as a JPEG of 1024 by 1024 at most, an id made up for it, and the device's made-up id. No name, no other picture. The game says that it is there only when the server has said so. Until then it stays in the queue and goes by itself: when the internet comes back, when the game is opened, and now and then while it is played. The id stays the same, so a lost answer never makes two.

The switch (`S.ai.send`) holds the id of the device it was thrown on. The family code alone does not switch sending on, and a copy of the game on another device starts with it off. Switching it off stops at once, also what is on its way. What was waiting stays until it is switched on again or a parent throws it away.

The words never promise that Daddy answers or comes (`npm test` checks that).

## Offline

`sw.js` keeps every file and answers from there first. When it replaces one of the first game's versions it moves open windows on to the new one. Raise `CACHE` on every release.

## Rules

- Never punish. No lives, no streaks, nothing lost by staying away.
- Nothing leaves the device until a parent has typed the family code. Then only what is listed under The AI friends, which of Daddy's letters arrived and were opened, and, with a switch of its own, what a child picks to send to Daddy. No links out. The parent corner is behind a multiplication question.
- What a child must know is spoken as well as shown.
- Buttons are at least 44 px. Every window must fit a phone and an iPad both ways up.
- No emoji, no assets from elsewhere. See `licenses.md`.

`npm test` checks several of these.
