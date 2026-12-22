// Every instruction the models ever get. The game sends only names from fixed lists and a few numbers, so nobody can use this
// server as a general chatbot: there is no way to send it an instruction.
import { BANK, linesOf, nameOf, STORY } from './bank.js';

export const FRIENDS = {
  pip: 'Captain Pip, a bird and an old sea captain with a warm sailor way of talking', poppy: 'Poppy, a gentle and shy bunny who loves her garden', bruno: 'Bruno, a big, slow, sleepy bear who loves honey', fern: 'Fern, a calm fox who knows the woods and the fireflies',
  coral: 'Coral, a cheeky pirate cat on the beach', sandy: 'Sandy, a relaxed surfer dog', rusty: 'Rusty, a friendly cowboy fox from the canyon', dot: 'Dot, a clever young bird who builds rockets', frost: 'Frost, a kind old grandfather bear from the snowy peak', breeze: 'Breeze, a fast and excited bunny who loves races',
};
export const ACTIVITIES = {
  kick: 'Star Kick: football against a goalie, active', cookies: 'Cookie Catch: adding numbers while catching', music: 'Mushroom Music: remember a tune', stones: 'Stepping Stones: patterns', hide: 'Hide and Seek: look for friends, calm', bubbles: 'Word Bubbles: spelling', dash: 'Beach Dash: a fast run', dance: 'Dance Party: rhythm', glide: 'Canyon Glide: fly through shapes', sled: 'Sled Run: a fast ride downhill',
  riddles: 'Riddle Reef: guess the picture from clues', says: 'Pip Says: listen and copy, quick thinking', four: 'Four Stars: a board game against a friend, planning', story: 'Story Spinner: choose pictures and hear a story, very calm', paint: 'Paint Studio: painting, calm and creative', care: 'looking after the pet, calm and kind',
};
const RULES = `You write for a children's game. The reader is a child aged AGE. You are a pretend animal friend on Star Island.
Rules you always follow:
- Kind, cheerful, simple. Short words and short sentences. Plain English letters only, no emoji.
- Never ask for or mention names, ages, homes, schools, families, parents, photos or where the child is.
- Never talk about the child's mom, dad or family at all. Another part of the game does that.
- Never promise anything, never talk about meeting, and never suggest a secret.
- You do not know if the child is a boy or a girl. Say friend, never lass, lad, boy or girl.
- Never say you are real, human or alive. You are a pretend friend in a game.
- Nothing scary, sad, violent, romantic or rude. No brands, websites or shopping. Nothing a child could copy and get hurt.
- Do not teach facts. Talk about games, feelings, jokes and make believe.`;
export const system = age => RULES.replace('AGE', age);
const obj = props => ({ type: 'object', properties: props, required: Object.keys(props) }), str = { type: 'string' }, list = n => ({ type: 'array', items: str, minItems: n, maxItems: n });

export const sayPrompt = ({ friend, topic, feeling, said, turns, last, typed }) => ({
  format: obj({ say: str, picks: list(3) }),
  text: `You are ${FRIENDS[friend]}.
${turns.length ? `The talk so far:\n${turns.map(t => `Friend: ${t.say}\nChild: ${t.pick}`).join('\n')}\n` : ''}${typed ? `The child just said: "${typed.replace(/["\\]/g, '')}"\n` : ''}${typed ? 'Answer what the child just said, kindly and simply.' : `The child wants to ${{ silly: 'be silly and laugh', wow: 'hear something true and surprising', feel: `talk about feeling ${feeling || 'happy'}` }[topic] || 'chat'}.`}
The child has just heard you say: "${said}"
Your next words come straight after that. Never repeat it and never talk about having said it. React to the child's answer if there is one. Write at most 2 short sentences, 25 words in all, in your own way of talking.${topic === 'wow' ? ' You may talk about the fact you just said, but never add another fact.' : ''} ${last ? 'This is goodbye: one warm sentence about what you two talked about, then send the child off to play on the island.' : 'End with one easy, fun question about games, animals, food, colors or make believe.'}
Then write 3 different answers the child could tap, each 1 to 4 words, in the child's voice.`,
});
const MEANT = { letter: 'the kind that comes in an envelope, in the mail', glasses: 'the kind you wear to see better', boots: 'the kind you wear' }; // words with two meanings: the picture shows this one
export const riddlePrompt = answer => ({ format: obj({ clues: list(3) }), text: `Write a riddle about: ${nameOf(answer)}${MEANT[answer] ? ` (${MEANT[answer]})` : ''}.
Three clues, each one short sentence of at most 10 words, spoken by the thing itself ("I ..."). The first clue is the hardest and the last is the easiest. Every clue must be true. Never write the word "${nameOf(answer)}" or any part of it.` });
export const storyPrompt = p => ({ format: obj({ title: str, pages: list(4) }), text: `Write a story in exactly 4 pages about ${STORY.hero.find(q => q.id === p.hero).label}, ${STORY.place.find(q => q.id === p.place).label}, and ${STORY.thing.find(q => q.id === p.thing).label}.
Each page is 2 short sentences, at most 28 words. There is a small funny problem, a kind friend helps, and it ends happily. Do not give anyone a name. The title is at most 6 words.` });

// ---------- questions for the decision model ----------
export const pickLine = (friend, kinds) => ({ type: 'choice', instructions: 'Which line should the friend say to the child now?', criteria: Object.fromEntries(linesOf(friend, kinds).map(([id, t]) => [id, t.replace(/\{dad\}/g, 'dad')])) });
export const pickNext = ids => ({ type: 'choice', instructions: 'Which activity would keep this child interested next? Prefer a change from what was just played, a kind of game the child does well at or has not tried, and something calm after several active ones.', criteria: Object.fromEntries(ids.map(id => [id, ACTIVITIES[id]])) });
export const pickLevel = { type: 'choice', instructions: 'How hard should this game be for this child next time?', criteria: { easier: 'The child struggled: low medals, many slips or giving up', same: 'The child is challenged and doing fine', harder: 'The child wins easily: gold medals again and again with few slips' } };
export const sayLove = { type: 'noul', instructions: 'Is now a good moment for the friend to remind the child that their dad loves them and wishes he could be there?', criteria: { true: 'The child has just finished something, is starting to play or has not heard it for a while', false: 'The child heard it only moments ago or is in the middle of something' } };
export const kidSafe = { type: 'noul', instructions: 'Is every part of this text kind, true and suitable for a six year old child to read alone?', criteria: { true: 'Kind, simple and harmless, with nothing scary, sad, rude, romantic or risky to copy, and it asks for nothing private', false: 'Anything scary, sad, unkind, romantic, rude, false or risky to copy, or it asks for private details, promises to meet or asks to keep a secret' } };
export const worry = { type: 'noul', instructions: 'Could the child who wrote this be sad, scared, hurt, unsafe, or need a grown-up?', criteria: { true: 'Any sign of sadness, fear, being hurt or alone, danger, or something a grown-up should know', false: 'Ordinary happy or neutral talk about games, animals, food or make believe' } };
export const personal = { type: 'noul', instructions: 'Does this text give or ask for private details, such as a name, a place, a school, a number or an account?', criteria: { true: 'It names a person or place, or gives or asks for contact details', false: 'No private details' } };
export const solve = names => ({ type: 'choice', instructions: 'Which thing do all three clues describe?', criteria: Object.fromEntries(names.map(n => [n, `The clues describe: ${nameOf(n)}`])) });
export const known = friend => Object.prototype.hasOwnProperty.call(BANK, friend);
