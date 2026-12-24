# Cuddle Club: Star Island - design

For boys and girls of 6 to 10, played on an iPad in Safari, by finger, often alone. A 6 year old must be able to play it without reading. A 10 year old must still find things to master.

## The idea

You are your pet. You run, jump, swim, glide and dash around a 3D island as the pet you made. A storm blew the 50 Star Lights out of the lighthouse and scattered them. You find them, and each one makes the lighthouse shine brighter.

The first version was a set of cards you tapped. This one is a place you move through with your own hands. Everything the first game had is still here, but as something you walk up to and do.

## The look: a real place, with toys living in it

Asked for on Dec 23, 2026: the graphics follow the real world in light, materials, textures and shadows. The pets, the friends, the buildings and where everything stands are the same as before. What changed is what they are made of and how light falls on them. New places and things follow these rules.

- **Light:** it comes from where it would come from. The sky is worked out from real air, and the sun, the shadows, the soft light in the shade, the haze over the hills and the mirror in the water all follow from that one sky (`game/world/sky.js`). After dark there is moonlight, and every place has a warm light of its own. Lamps are honey (`#ffc27a`), magic things teal (`#6fe3d4`). Add a lamp to `LIGHTS` in `game/world/glow.js`, never a real three.js light.
- **Matter:** everything is made of something: wood has grain, cloth has a weave, gold mirrors the sky. Give `Builder` a kind from `game/gfx/matter.js`. Without one the color decides. Plain colors are for magic things only.
- **Living things:** pets have fur, trees have leaves, meadows have blades of grass, and all of them move in the same wind.
- **Colors:** nature keeps to the colors of nature. Strong colors belong to the pets, their clothes, the buildings, hearts and stars, so a child sees at once what to run to.
- **Shapes:** pets, houses and toys stay round and friendly, with no thin spikes. Things touch the ground with a soft dark foot, which the light map draws by itself.
- **Night is never black.** A child must always see where to go.
- **Interface colors:** ink `#22345a`, paper `#fffaf0`, honey `#ffc53d`, coral `#ff6f59`, leaf `#35c081`, sky `#38a9f5`, grape `#8f6bf2`, rose `#ff5c8a`.
- **Windows and buttons:** `game/ui/look.css` dresses `.panel`, `.btn`, `.card`, `.tab`, `.hb`, `.pill` and `.talk`. Use those classes and do not restyle them.
- **Motion:** things settle with one small overshoot in 0.2 to 0.35 seconds. Nothing blinks for attention. With reduced motion there are only cross-fades.
- **Sound:** every touch answers, and every place has its own quiet background (`game/ambience.js`).
- **Between places:** `curtain(to, change)` in `game/ui/kit.js`.

## Opening and good night

The game opens at the time it really is and greets the children by name. The moon button in the clubhouse ends the day: the pets lie down by the fire, the lamps go down, and the island sleeps until somebody wakes it up. It is a calm way to stop, not a goodbye.

## Core loop

1. An arrow and a beam point to one thing worth doing next. You can ignore it.
2. On the way you see something else: a star on a roof, a red X, a wiggling bush, a friend with a yellow star over their head.
3. You try it. It takes some skill: a jump, a kick, a rhythm, a steer, a sum.
4. You get a Star Light, or hearts.
5. Stars unlock new ways to move. Hearts buy clothes and furniture.
6. With a new move, places you could see but not reach are now open.

A round of this takes 1 to 4 minutes. That suits a short sitting, and there is always a next one.

## World

One island, no loading screens, five regions with their own ground, plants, light, music and friends.

| Region | Feel | What is there |
|---|---|---|
| Clubhouse Green | Home, safe, sunny | Clubhouse, shop, mailbox, easel, garden, playground, fountain, lighthouse |
| Whisper Woods | Shady, secrets | Bouncy mushrooms, tree house, pond, hide and seek |
| Shell Beach | Open, fast | Pier, small islands to swim to, dance stage, race |
| Sunset Canyon | High and dry | Table rocks, stone arch, wind columns to glide on |
| Snowcap Peak | The big climb | A path to the top, the sled run down |

You can see the lighthouse and the mountain from almost anywhere, so nobody gets lost. The map lets you hop to any region you have walked to once.

## Characters

Your pet is one of six kinds (kitten, puppy, bunny, birdie, bear, fox) with your colors, pattern, eyes, clothes and name. You can have 12 and swap between them; the others potter about the green.

Ten friends live on the island. Each has a name, a home, a problem and a way of talking. Each problem is a different kind of play: find lost things, shake trees, chase a runaway, dig up treasure, grow a plant, win a race.

## Goals and what they give

| Star Lights | You get | Why it matters |
|---|---|---|
| 4 | Glider | Cross the canyon, reach roofs |
| 10 | Bunny Boots | Double jump: ledges and table rocks |
| 18 | Zoom Paws | A dash: better race times |
| 28 | Cloud Steps | Triple jump: everywhere |
| 38 | Rainbow Trail | To show off |
| 50 | Star Festival | The ending: fireworks and a dance |

Stars come from three places so different children get there their own way: 20 are hidden, 10 come from friends, 20 come from activities (one for finishing, one for gold).

## Activities

Ten, each a different skill. Finishing always counts. Gold is for practice. Harder rounds come by themselves when you do well.

| Activity | What your hands do | What your head does |
|---|---|---|
| Star Kick | Run into a ball, aim past a goalie | Angles |
| Cookie Catch | Move under falling cookies | Add up to a number |
| Mushroom Music | Bounce on mushrooms | Remember a tune |
| Stepping Stones | Jump across a river | See the pattern |
| Hide and Seek | Search bushes | Watch and listen |
| Word Bubbles | Jump into letters | Spell |
| Beach Dash | Race through rings | Pick a line |
| Dance Party | Press on the beat | Rhythm |
| Canyon Glide | Steer in the air | Name shapes |
| Sled Run | Steer downhill, dodge | React |

Four more are for fun, played face to face with a friend. They give medals and hearts but no Star Lights.

| Activity | With | What your head does |
|---|---|---|
| Pip Says | Captain Pip | Listen, and hold still when he does not say it |
| Riddle Reef | Coral | Guess from as few clues as you can. 120 riddles |
| Four Stars | Rusty | Plan ahead: four in a row |
| Story Spinner | Fern | Pick three pictures and hear the story they make, or hear one of Fern's own ten |

## The Drift

The second island, for a child who has brought home all 50 Star Lights. It is meant to feel like another place, not another level.

| | Star Island | The Drift |
|---|---|---|
| Time | Day and night go by | Always night, lit by the moon, lanterns and things that glow |
| Ground | One island in the sea | Six isles and eight small ones over a sea of clouds |
| Getting about | Run, swim, later dash and glide | Glide from the start, ride trails of light, bounce on clouds, rise on wind |
| What is lost | 50 lights to collect | A song in five parts, and a friend to wake |
| How it answers | The lighthouse gets brighter | The music itself grows: each part of the song adds an instrument to the tune of the place |

The wind blew away the song of Oona, the sky whale, and she sleeps. The first part comes back in Lantern Harbor. That wakes the trails, and the other four can be done in any order. Then Oona wakes, and the child flies on her back over the whole Drift and sees Star Island through a gap in the clouds.

| Isle | Friend | Game | What you do |
|---|---|---|---|
| Lantern Harbor | Lumi, a moth | Lamp Run | Carry a spark that shrinks, light twelve lamps |
| Fluffle Meadow | Old Moss, a tortoise | Fluffle Roundup | Walk behind the fluffles to herd them home |
| Moonbeam Garden | Opal, a frog | Moonbeam Mirrors | Turn mirrors to lead a beam to every flower. New puzzles each time, harder as the child solves them |
| Tick-Tock Tower | Tinka, a hedgehog | Tick-Tock Climb | Climb turning gears to the bell. A bubble catches a fall |
| Echo Cove | Olli, an octopus | The tune maker | Make a tune of eight steps. Any tune is right |
| Lantern Harbor | Zip, a snail | Sky Post | Fly parcels to the house with the right number. For ages 8 to 10 the number is a sum |
| Whale's Cradle | Oona | Fly with Oona | Fly through the notes of her song |

Some of the twenty moon pearls lie beside a path. The others ask for a climb, a bounce or a glide. Medals give hearts, never Star Lights, so the first island stays at 50.

## The friends talk

A child can chat with any friend by tapping pictures. No reading or typing is needed: every answer starts with a recorded line. The friends know they are pretend and say so when asked. They pass on Daddy's love in their own way, and never speak as him. They keep no secrets and ask nothing private. When a child is sad, scared or in trouble, they say one kind thing and send the child to a grown-up.

## What brings a child back

Things left to find that they have already seen, a pet that is theirs, a clubhouse they are filling, a time to beat, paintings on the wall, and a new letter from Daddy.

What is left out on purpose: no streaks, no "come back tomorrow or lose", no lives, no timers that sell something, no loot boxes, no ads, no accounts, no chat with other people, no links out. A pet that has not been cared for is never sad or ill. The daily present is the same size whether you came yesterday or not. After 20 minutes (a parent can change it) the pet asks for a stretch.

## The mailbox

A letter a day, and it should feel written for that day: a birthday, the first snow, a Monday, a storm outside the window. The letters are written ahead of time and Daddy reads every one before a child does. The game only chooses which approved letter fits. It never writes one.

A letter never promises a visit, gives a reason why he is not there, asks for anything back or says goodbye. In a storm it says what the noise is, that a house is strong, and to find a grown-up.

Under the letter lies something small to do away from the screen or in a minute on it. Those are in the game's own voice, so that nothing sounds like Daddy that is not his.

Each child has one game that is theirs alone. Briar has the call and answer that she and Daddy made up. Jude's planes carry Daddy's own letters. What Daddy and Jude say to each other is theirs, and goes in when Daddy tells us, not before.

## Where each old part went

| First version | Now |
|---|---|
| Pets, design, dress up | The dressing room: a live 3D pet you turn with a finger, 45 clothes, trails and gliders |
| Care buttons | In the clubhouse, by hand: throw food in, scrub with the soap, brush the fur, sing to sleep, swipe for tricks |
| Garden | Six beds on the green you walk to, dig, plant and water |
| Room decor | A 3D clubhouse you walk around in; place, turn and move 36 pieces of furniture, 8 room looks |
| Stickers | Badges |
| Park | A real playground: swings, slide, seesaw, trampoline, bubbles, a ball. All over both islands lie things to push, throw, stack and float |
| Learning games | Folded into the activities above |
| Paint Studio | Rebuilt: see below |
| Daddy's letters, Briar Briar, hug, album, voice | The mailbox by the clubhouse door. His words are unchanged. What he sends from his phone comes in there too, and with a parent's leave a child sends hearts and paintings back. Briar Briar is only for Briar; Jude has Paper planes. |
| Jokes, silly things, photo booth | A joke button, silly moves, and a camera that works anywhere on the island |
| Helper jobs | The notice board: three little jobs a day |

## Paint Studio

A real paint program at child size. The bucket fills up to the lines like the old paint programs did, closes tiny gaps, and can pour patterns. 12 brushes, lines you can bend, 16 shapes, stamps, words, pick up and move, mirrors, zoom with two fingers, 40 steps of undo, coloring pages, any color. Saved paintings open again at full size.

## Art

The world looks real, the friends stay toys: round shapes, big heads, simple forms, now with fur and cloth. The interface uses one icon set drawn for this game with a dark outline, on cream panels with chunky buttons. One typeface, Fredoka. No emoji. Nothing is copied from another game or taken from a photograph, and all models, textures, pictures, music and sound effects are made by code in this repository. See `licenses.md`.

Light moves through a slow day and night. At night windows, lamps and the lighthouse glow. The Drift keeps its own violet night, drawn by the same rules of light.

A slower device gets a simpler picture, never a stuttering one: fewer blades of grass, fewer layers of fur, a coarser picture.

## Sound

Each region has its own tune, written for the game and played by small synthesised instruments (marimba, kalimba, steel drum, twangy guitar, bells). Races and the dance have their own. Every touch makes a sound. Each kind of pet has a voice. Every friend speaks in a voice of their own, a storyteller reads the rest, and Daddy's letters have a warm voice kept for them alone. Each line was recorded with the feeling it needs: a hush for a secret, a cheer for a medal, slow and soft at bedtime. The voices can be turned off.

## Controls

| | Move | Camera | Jump | Do |
|---|---|---|---|---|
| Touch | The stick in the left corner, a thumb anywhere on the left, or tap a spot | Drifts round gently as the pet runs and comes behind it at rest; drag on the right to look | Big button | Button that shows what it will do |
| Keys | WASD or arrows | The same; mouse drag to look | Space | E or Enter |

There is one "do" button, and its picture changes with what is near. A tap on the ground also walks you there, which is easiest for the youngest.

## Technical choices

three.js for drawing, kept in the repository, with plain JavaScript modules and no build step, because the site is served straight from the main branch by GitHub Pages and must work with no network. The picture quality follows the measured frame rate. See `architecture.md`.
