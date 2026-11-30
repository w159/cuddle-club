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

## v3 additions

| Area | What kids do | What they learn |
|---|---|---|
| Daddy (💌 in the header) | Daily love letter from Daddy, the Briar Briar call-and-response game, Daddy's Hug, photo album, Daddy's recorded voice | Feeling loved, reading, "too" and "two" |
| Park | Swings, slide, seesaw, bubbles, picnic sharing, hide and seek, dance party | Sharing equally, counting |
| Giggles | Jokes, silly actions, photo booth | Reading, humor |
| Helper jobs | Three small jobs a day for bonus hearts | Following a plan |

Add new love notes by appending to `PP.LOVE_NOTES` at the top of `js/love.js`, then bump the cache version in `sw.js`. Photos and voice clips are added in the parent corner on the iPad and never leave it.

## v4 additions: Paint Studio

Paint Studio is now a full-screen studio with every tool in reach on an iPad (the tab bar hides and the page does not scroll while painting).

| Tool | What kids do |
|---|---|
| Brushes | Marker, crayon, rainbow, glitter and spray paint, each in 4 sizes (tiny, small, medium, big) |
| Fill bucket | Tap a space to fill it with color |
| Shapes | Circle, square, heart, star and triangle, filled or outline; drag to size one, or tap for a ready-sized shape |
| Stamps | The current pet or one of 18 emoji, in 4 sizes |
| Eraser | Rub out, in 4 sizes |
| Colors | 16 colors, a custom color of their own, and a picker that takes a color from the painting |
| Mirror | Both sides of the page paint the same |
| Undo and redo | Buttons, plus Ctrl/Cmd+Z, Shift+Ctrl/Cmd+Z and Ctrl+Y (40 steps) |
| Coloring pages | 6 pages (flower garden, little house, under the sea, butterfly, rainbow, ice cream) plus the current pet, made for the fill bucket |

- My paintings (in Paint Studio) and the fridge "Paint on it" button open a saved painting to keep painting. "Save it" replaces that painting in place on the fridge.
- A painting that was not hung up comes back the next time Paint Studio opens.
- If a save does not fit in storage, Paint Studio puts the fridge back as it was and tells the child.

## Healthy by design

- Instructions are read aloud. Difficulty adapts per skill (3 right in a row moves up, 2 misses move down).
- No losing, no lives, no pressure timers in learning games, no streaks. Rewards come from doing things, not from waiting.
- A stretch break led by the pet after 20 minutes (adjustable).
- Parent corner: the gear in the header, behind a multiplication question. Sound, music, read-aloud, age band, break reminder, play time today, reset.
