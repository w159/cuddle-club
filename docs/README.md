# Cuddle Club

A browser pet game for young kids (ages 3-9, adapts by itself): adopt, design, dress, care for and play with kitties, puppies, bunnies, birdies, bear cubs and fox kits. Learning is built into the play.

- Open `index.html` in any browser. No install, no network, works on tablets and phones.
- Everything saves in the browser's localStorage (key `cuddle-club-v2`). Version 1 cats carry over automatically. Nothing leaves the device.
- `npm test` (or `node test.js`) renders every species, pattern, item, mood and age combination and checks the SVG output.
- Module contract and file ownership: `docs/architecture.md`.

## What there is to do

| Area | What kids do | What they learn |
|---|---|---|
| Pets | Up to 12 pets of 6 species, baby or grown, friend levels | Caring, responsibility |
| Design | Name, fur, pattern, eyes, "Surprise me" | Colors, letters (typing a name) |
| Dress Up | About 35 items in 4 slots, outfit colors | Creativity |
| Care | Feed (favorite foods, garden food), bath, brush, nap, petting, tricks unlocked by friend level, animal facts | What animals eat and need, feelings |
| Garden | Plant, water twice, watch it grow in real minutes, harvest | Plant life cycle, patience |
| Shop | Buy clothes, room decor and room themes with hearts; the game says the subtraction out loud | Money, taking away |
| Stickers | About 30 stickers for doing things | Goals |
| Games | Snack Count, Bubble Letters, Bakery Math, Pattern Beads, Shape and Color Sort, Memory Match, Sing Along, Paint Studio, Chase the Toy | Counting, letters to spelling, adding and taking away, patterns, shapes and colors, memory, music, art |

## Healthy by design

- Instructions are read aloud. Difficulty adapts per skill (3 right in a row moves up, 2 misses move down).
- No losing, no lives, no pressure timers in learning games, no streaks. Rewards come from doing things, not from waiting.
- A stretch break led by the pet after 20 minutes (adjustable).
- Parent corner: the gear in the header, behind a multiplication question. Sound, music, read-aloud, age band, break reminder, play time today, reset.
