# Letters from Daddy

The thirty letters in `game/data/words.js` are his own and never change. The ones in `game/data/letters.js` were written for him, and he has read and kept each of them in exactly those words. That is the rule: **nothing in his name is in this repository, or reaches a child, that he has not read.** So letters he has not read yet are kept somewhere else.

1. Write new letters in a file of their own, outside the repository, as `export const LETTERS = { storm: ['...', '...'] }`. The groups are in `game/data/mailbag.js` (`WHEN`, `special`). The number of a letter never changes, so new ones go at the end of a list.
2. `node tools/letters/check.mjs <that file>` looks for promises, reasons, burdens, farewells, secrets, made-up memories, risky ideas, long sentences and letters that are too much alike. It cannot judge warmth. Read every letter as well.
3. He reads them and keeps, changes or skips each one.
4. `node tools/letters/keep.mjs <that file> <his choices>` puts the ones he kept in the game. Run `check.mjs` with no file on the result, and `npm test`.
5. They come as text. Once he has approved a voice, add them to `ALOUD` in `tools/voice/lines.mjs`, a whole group or one letter like `winter.4`, and record them (`tools/voice/README` part of `docs/architecture.md`). `{child}` only stands in the first sentence, so that only that sentence is recorded once for each name.
