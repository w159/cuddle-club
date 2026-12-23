# The friends' server

Three jobs: the AI friends (`/api/friend`), Daddy's letters, and what the children send back to him (both `/api/mail`, further down).

For the AI friends it is a small server between the game and Ollama. The game is a public web page, so the Ollama key cannot be in it. This server holds the key, and it is the only thing that calls Ollama.

It runs on Vercel as the project `cuddle-club-friends`.

## Settings

Set these in Vercel, under Environment Variables of the project. A change counts from the next deployment.

| Name | What it is |
|---|---|
| `OLLAMA_API_KEY` | The key from ollama.com. Never put it in a file here |
| `FAMILY_CODE` | 12 or more characters. The same code is typed once in the parent corner of the game |
| `TYPED_CHAT` | Leave it out. `on` allows a child's own typed words, if the parent corner allows them too |
| `TALK_MODEL`, `DECIDE_MODEL` | Leave them out for `deepseek-v4.1-flash:1214` and `clef-2` |

The day's count of calls is kept in Vercel's Runtime Cache, which is free and needs no setting up. A cache may forget, so treat the limits as a guard against runaway use. The credit on the Ollama account is the hard stop.

## What it does

- `hello` checks the code.
- `pick` asks the decision model for a recorded line to say, whether to pass on Daddy's love, the next game and how hard it should be.
- `say` picks a recorded line, then has the talk model add a sentence or two.
- `riddle` has the talk model write a clue in three parts. The decision model must then solve it from four pictures.
- `story` turns three pictures into four short pages.

## What keeps it safe

- Every instruction to a model is in `lib/prompts.js`. The game can only send names from fixed lists and a few numbers.
- Every new sentence passes the word rules in `lib/guard.js`, then a second check by the decision model. Without a clear yes, the child hears only the recorded line.
- Sad, scared, unsafe or private words never reach a model. They get a fixed answer that sends the child to a grown-up.
- A talk has five turns at most. Its earlier words travel in a signed note, so they cannot be changed on the way.
- Limits: 20 calls a minute and 200 a day for each device, 400 a day for the family. When the counter fails, nothing is let through.
- It answers only the live site and the copy beside it, and only with the family code. Ten wrong codes close the door for an hour.
- Nothing a child does with the friends is stored or logged.

`lib/guard.js` and `lib/bank.js` are exact copies of the files in `game/ai/`. `npm test` in the main folder checks that, and tests this server against a stand-in for Ollama.

## Daddy's letters

Daddy writes or records on his phone at https://cuddle-club-friends.vercel.app/send/, to one child or to all. The game on their iPad collects it, keeps it there and plays it from then on without internet.

### Setting it up

1. In Vercel, open the project, then Storage, and create a Neon Postgres database on the free plan. Connect it to this project for Production. That sets `DATABASE_URL` by itself. The tables make themselves.
2. Under Environment Variables add `DADDY_CODE` for Production: 12 or more characters, and not the family code.
3. Deploy again. Open `/send/` on the phone and type `DADDY_CODE` once.
4. On their iPad the family code has to be typed once in the parent corner. The same code switches on the AI friends.
5. With more than one child: type their names once on Daddy's page, spelled as in the parent corner.

Until then `/api/mail` answers 503 and says which step is missing, and the game carries on as before.

### Two codes

| Code | Where it is typed | What it can do |
|---|---|---|
| `FAMILY_CODE` | Their iPad | Collect letters, say which ones arrived and were opened, and give Daddy a heart or a picture |
| `DADDY_CODE` | Daddy's phone, never their iPad | Write, look back, take back, and see or delete what they sent |

So a person who has their iPad and the family code cannot write to them as Daddy, and cannot see what was sent to him. They could send him something. The server also refuses `DADDY_CODE` from any page but `/send/` on its own address. Ten wrong codes shut the door to that internet address for an hour, and a restart does not reset the count.

### The calls

All are `POST /api/mail` with JSON, except `send`, which is a form with the parts `letter` (JSON) and `clip` (the recording). `clip` and `play` answer with the recording itself.

| `do` | Header | Sends | Gets |
|---|---|---|---|
| `sync` | `x-family-code` | `device`, `have`, and what is new in `got`, `opened`, `cant` (lists of ids) | `letters` it does not have (20 at most, newest first): `id`, `t`, `to`, `text`, `secs`, `type`, `has` (a recording). `gone`: ids that were taken back |
| `clip` | `x-family-code` | `id` | the recording |
| `hello` | `x-daddy-code` | | `ok` |
| `send` | `x-daddy-code` | `id` (12 to 32 of a-z, 0-9), `to` (a child's name, or empty for all), `text`, `secs`, and the clip | `ok`. The same id twice is kept once |
| `sent` | `x-daddy-code` | | `letters`, each with `seen`: where (`live` or `copy`), what (`got`, `opened`, `cant`) and when |
| `play` | `x-daddy-code` | `id` | the recording |
| `back` | `x-daddy-code` | `id` | `ok` |

### Hearts and pictures from the children

Off until a parent switches on Send to Daddy in the parent corner. The same page, storage and codes are used, and nothing has to be set up besides the letters.

| `do` | Header | Sends | Gets |
|---|---|---|---|
| `may` | `x-family-code` | | `ok`: the server is ready and the code is right |
| `give` | `x-family-code` | `device`, `id`, `from` (the child's name), and either `heart` (a name from `lib/hearts.js`) or `data` (a JPEG in base64, 750 KB at most) | `ok`. The same id twice is kept once |
| `given` | `x-daddy-code` | | `gifts`: `id`, `t`, `place` (`live` or `copy`), `from`, `heart` or `has` (a picture). `full`: how full the shelf is, 0 to 1 |
| `look` | `x-daddy-code` | `id` | the picture |
| `drop` | `x-daddy-code` | `id` | `ok` |

- `cuddle_back` holds one row for each, locked like the letters. Which kind it is and the picture cannot be read in the database.
- `from` is the name of the child it is from, at most 14 letters, locked away with the heart. `device` is checked by nobody and not kept.
- Limits: 60 a day here and 20 a day for each child on a device, and 200 MB in all. When the shelf is full, new ones wait on the iPad. Nothing is let go by itself: Daddy deletes what he does not want to keep.
- Deleting wipes the picture at once. Only its id stays, so that an iPad that missed the answer cannot bring it back.

`lib/hearts.js` is an exact copy of `game/data/hearts.js`; `npm test` checks that.

### What is kept

- `cuddle_letters`: one row for each letter. The words, the name and the recording are locked with AES-256-GCM, with a key made from `DADDY_CODE`, before they go into the database. If `DADDY_CODE` is changed, older letters can no longer be opened here. Those already on their iPad are not touched.
- `cuddle_seen`: which device got or opened which letter, and when.
- `cuddle_counts`: the day's limits and wrong codes, kept for a week.
- Taking a letter back wipes its words and recording at once. Only its id stays, so that their iPad knows to take it out.
- Limits: 2,000 letters of text, 4 MB for a recording (Vercel takes 4.5 MB in one request), 60 letters a day. Neon's free plan holds 1 GB. At 700 MB the oldest recordings that are already on their iPad are let go here. One that has not arrived yet is never let go.
- The log gets an error's code and nothing of a letter.

`npm test` checks all of this against a store in memory. With `TEST_DATABASE_URL` set and `pg` installed it runs the same checks on a real Postgres, as GitHub Actions does.

## Hearing the real models

`live-check.mjs` sends the real models the same requests the game would, and prints what they answer: every friend on every subject, a written set of children's messages, choices after games, riddles and stories. It prints no key and no code.

It runs inside Vercel, where the key is. Deploy once with the build command `node live-check.mjs`, then read the lines that start with `LIVE` in the build log. It makes a few hundred calls, which cost a few cents of Ollama credit. Deploy again with `npm run build` straight after, because a redeploy repeats the last build command.

## A copy to try

`npm run build` puts a copy of the game beside the server, at https://cuddle-club-friends.vercel.app. The AI friends and Daddy's letters work there and on the live site, and nowhere else. The copy has a mailbox of its own on that device, but reads the same letters: one sent to try things out also reaches their iPad unless it is taken back. A page at any other address is refused. Shared preview hosts are left out on purpose: every page on them has the same address, so another page there could read the saved family code.
