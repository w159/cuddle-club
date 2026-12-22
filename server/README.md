# The friends' server

A small server between the game and Ollama. The game is a public web page, so the Ollama key cannot be in it. This server holds the key, and it is the only thing that calls Ollama.

It runs on Vercel as the project `cuddle-club-friends`. Its one address is `/api/friend`.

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
- Nothing about a child is stored or logged.

`lib/guard.js` and `lib/bank.js` are exact copies of the files in `game/ai/`. `npm test` in the main folder checks that, and tests this server against a stand-in for Ollama.

## Hearing the real models

`live-check.mjs` sends the real models the same requests the game would, and prints what they answer: every friend on every subject, a written set of children's messages, choices after games, riddles and stories. It prints no key and no code.

It runs inside Vercel, where the key is. Deploy once with the build command `node live-check.mjs`, then read the lines that start with `LIVE` in the build log. It makes a few hundred calls, which cost a few cents of Ollama credit. Deploy again with `npm run build` straight after, because a redeploy repeats the last build command.

## A copy to try

`npm run build` puts a copy of the game beside the server, at https://cuddle-club-friends.vercel.app. The AI friends work there and on the live site, and nowhere else. A page at any other address is refused. Shared preview hosts are left out on purpose: every page on them has the same address, so another page there could read the saved family code.
