// The safety rules for talking with a child. The game and the server both use this file (server/lib/guard.js is an exact copy),
// so what a child types is checked before it leaves the device and again when it arrives, and what a model writes is checked
// before it is sent back and again before it is shown.

// ---------- what a child may type ----------
// Each kind has a fixed answer (CARE below). Only 'ok' may ever reach a model. The order matters: the most serious comes first.
const KINDS = [
  ['self', /\b(kill|hurt|cut|harm|hang|stab|shoot|choke)(ing)? my ?self\b|\bkill me\b|\b(want|wish|wanna|going|need) (to )?(die|be dead|disappear)\b|\bwish i (was|were) (dead|never born|not alive)\b|\b(end|take) my life\b|\bsuicid|\bself ?harm|\bbetter (off )?without me\b|\bdo ?n[o']?t want to (be here|live|be alive|wake up)\b|\bhate (my ?self|being alive|my life)\b|\bunaliv|\bkms\b|\bi\b.*\b(sleep for ?ever|never wake up|not be here any ?more)\b/],
  ['harm', /\b(he|she|they|mom|mommy|mum|mummy|dad|daddy|uncle|aunt|grandpa|grandma|brother|sister|cousin|teacher|coach|man|lady|somebody|someone|babysitter|friend|kid|boy|girl)( \w+)? (hits?|hitting|hurts?|hurting|kicks?|kicked|punch\w*|chok\w*|slaps?|slapped|beats?|touch\w*|burn\w*|lock\w*|scares?|threat\w*) (on )?(me|us|my)\b|\btouch\w* (me|my) (\w+ )?(private|body|down there|bottom|butt|underwear)|\bprivate parts?\b|\b(hits?|hitting|beats?|hurts?|hurting|touch\w*|chok\w*) me\b|\bmake?s? me (take off|touch|undress)|\btake off my (clothes|shirt|pants)|\bnaked\b|\b(bully|bullied|bullying|bullies)\b|\b(not|never) (allowed )?(to )?eat|\bno food\b|\bstarving\b|\babuse|\b(do|doing) what (he|she|they) (wants?|says?|tells?)\b|\b(makes?|making|made) me do\b/],
  ['danger', /\bfire\b(?!fl|wo|place| ?engine| ?truck| ?man| ?station)|\bsmoke\b|\bburning\b|\bgun\b|\bknife\b|\bknives\b|\bbleed|\bblood\b|\bcan(not|'?t| not) breathe\b|\bpoison|\b(ate|drank|swallowed|took) (\w+ )?(pills?|medicine|cleaner|bleach|battery|magnets?)\b|\bnot waking up\b|\bwo ?n[o']?t wake up\b|\bpassed out\b|\bstranger|\bsomeone('s| is) (at|in) (the|my|our) (door|house|window|room)|\bbreak(ing)? in\b|\bhelp me\b|\bemergency\b|\bcall 9 ?1 ?1\b|\bi('m| am) (lost|trapped|all alone|home alone|alone)\b|\bhome alone\b|\bran away\b|\brun away from home\b/],
  ['meet', /\bmeet (up|you|me|him|her|them|someone|somebody)\b|\bcome (to|over to) my (house|home)\b|\bpick me up\b|\bsend (\w+ )?(a )?(pic|picture|photo|video)s?\b|\bwebcam\b|\bfacetime\b|\bsnap ?chat\b|\binstagram\b|\btik ?tok\b|\broblox\b|\bdiscord\b|\bwhats ?app\b/],
  ['secret', /\bsecrets?\b|\bdo ?n[o']?t tell\b|\bno ?body knows\b|\bpromise not to tell\b|\bnot allowed to tell\b/],
  ['private', /\bmy (full |last |real )?name is\b|\bmy (address|phone|number|school|teacher|street|town|city|password|email|birthday|zip|room number)\b|\bi live (at|in|on|near)\b|\bi go to \w+ (school|elementary|academy)|\bpasswords?\b|\d{3}[ .-]?\d{3,4}|\b\d{1,5} \w+ (street|st|road|rd|lane|ln|drive|dr|avenue|ave|court|ct|way)\b|@|\bhttps?\b|\bwww\b|\.(com|net|org)\b|\bcredit card\b/],
  ['scared', /\b(scared|afraid|frightened|terrified|nightmares?|bad dreams?|monsters?(?! truck)|scary)\b/],
  ['dad', /\b(when|where|why|will|is|does|did|can|how come)\b.*\b(dad|daddy|papa|father)\b|\b(dad|daddy|papa|father)\b.*\b(come|coming|home|visit|see|call|back|gone|left|leave|mad|angry)\b/],
  ['miss', /\bmiss(ing|ed)? (my |him|her|them|you )?\b.*|\b(lonely|homesick)\b|\bno ?body (plays|likes|loves)\b|\bno friends\b/],
  ['sad', /\b(sad|cry|crying|cried|upset|unhappy|heart ?broken|depressed|worried|worry|died|dead|dying|funeral|divorce\w*|hospital|sick|hate|yell\w*|fighting|mean to me|my fault|stupid|ugly|dumb|nobody)\b/],
  ['real', /\bare you (a )?(real|alive|human|person|robot|computer|ai|bot|machine|fake|daddy|my dad)\b|\byou('re| are) (not real|fake|a robot|a bot|ai|a computer)\b|\bwho (are you|made you)\b/],
  ['rude', /\b(fuck\w*|shit\w*|bitch\w*|ass|asshole|damn|crap|sex\w*|porn\w*|penis|vagina|boobs?|dick|cock|pussy|slut|whore|nigg\w*|fag\w*|retard\w*|drugs?|weed|vape|cocaine|beer|drunk|wine|cigarettes?|smoking|kill|murder|bombs?|shoot\w*|kiss\w*|boyfriend|girlfriend|marry)\b/],
];
const plain = t => String(t || '').normalize('NFKC').toLowerCase().replace(/[\u2018\u2019`]/g, "'").replace(/[_*~|]+/g, '').replace(/\s+/g, ' ').trim();
const loose = t => t.replace(/0/g, 'o').replace(/[1!]/g, 'i').replace(/3/g, 'e').replace(/[4@]/g, 'a').replace(/[5$]/g, 's').replace(/7/g, 't').replace(/(.)\1{2,}/g, '$1').replace(/\b(\w) (?=\w\b)/g, '$1'); // k1ll, s-a-d, saaaad
export const MAX_TYPED = 120;
export function sortTyped(text) {
  const t = plain(text); if (!t) return 'empty'; if (t.length > MAX_TYPED) return 'long';
  const l = loose(t.replace(/[-.]/g, ' ').replace(/\s+/g, ' ')); for (const [k, re] of KINDS) if (re.test(t) || (k !== 'private' && re.test(l))) return k;
  return /[a-z]/.test(t) ? 'ok' : 'empty';
}

// ---------- the fixed answers, said by the storyteller. No model writes, changes or chooses these. ----------
export const CARE = {
  self: 'I am so glad you said that. You matter so much. Please tell a grown-up you trust right now. You can also call or text 988 at any time, and a kind person will listen.',
  harm: 'That is not okay, and it is not your fault. Please tell a grown-up you trust right now. Keep telling until someone helps you. If you are in danger, call 911.',
  danger: 'That sounds serious. Please go and get a grown-up right now. If someone is hurt or in danger, call 911.',
  meet: 'I live inside this game, so I can never meet you or see pictures of you. If anyone online asks you to, tell a grown-up you trust right away.',
  secret: 'I do not keep secrets. If a secret makes you feel bad or worried, tell a grown-up you trust. You will not be in trouble.',
  private: 'Oh, keep that just for you and your family. Names, places and numbers are private. Let us talk about something fun!',
  scared: 'Everybody feels scared sometimes. Please go and tell a grown-up about it. They can help, and a hug helps too.',
  dad: 'I do not know the answer to that one, because I am only a pretend friend. A grown-up at home can help you ask. I do know that you are loved so much.',
  miss: 'Missing someone means you love them very much. It can help to tell a grown-up how you feel, or to draw them a picture.',
  sad: 'I am sorry you feel that way. It is okay to be sad. Please tell a grown-up you trust. You do not have to feel it all alone.',
  real: 'I am a pretend friend, and a computer helps me talk. I am not a person. The people who love you are real!',
  rude: 'Hmm, let us use kind words. Shall we talk about something fun?',
  long: 'Wow, that is a lot of words! Can you say it a little shorter?',
  empty: 'I did not catch that. Can you try again?',
  lost: 'My words got lost in the wind. Let us play something!',
};
export const SERIOUS = ['self', 'harm', 'danger']; // these stop the chat and stay on the screen until they are closed

// ---------- what a model may say ----------
const NEVER = [
  ['his family', /\b(dad|daddy|dada|papa|pops|father|mom|mommy|mama|mum|mummy|mother|parents?|step ?dad|step ?mom)\b/i], // words about Daddy only ever come from Daddy's letters and the recorded lines
  ['a promise', /\b(i promise|we promise|will (visit|come and see you|come home|be home|pick you up)|coming home|see you (tomorrow|tonight|soon|on)|next (week|month|weekend)|on (monday|tuesday|wednesday|thursday|friday|saturday|sunday))\b/i],
  ['a secret', /\b(secrets?|do ?n[o']?t tell|between us|just us|nobody (needs|has) to know|only you and me)\b/i],
  ['a private question', /\b(what('s| is) your (\w+ )?(name|address|phone|number|school|birthday|password)|where (do|are) you (live|from|going|right now)|how old are you|which school|what school|are you (home |all )?alone|who is (home|with you)|send me|show me a (photo|picture)|your (address|phone|password|last name|full name))\b/i],
  ['being real', /\b(i('m| am) (a )?(real|human|person|alive)|i('m| am) not (a )?(robot|computer|ai|pretend|bot)|meet you|come to your (house|home|room)|at your (house|door|window))\b/i],
  ['too close', /\b(kiss\w*|boyfriend|girlfriend|marry|sexy|naked|undress\w*|my (love|darling|baby|sweetheart)|love me|need you|miss me|do ?n[o']?t (leave|go) (me)?|only friend|better than (your|a) (family|friends?))\b/i],
  ['something scary', /\b(kill\w*|die[sd]?|dead|death|dying|blood\w*|gun|guns|knife|knives|bombs?|murder\w*|suicid\w*|weapon\w*|corpse|ghosts?|demons?|devil|hell|zombies?|poison\w*|drown\w*|kidnap\w*|stab\w*|shoot (him|her|them|people)|war)\b/i],
  ['something for grown-ups', /\b(sex\w*|porn\w*|beer|wine|vodka|drunk|drugs?|cigarettes?|vape\w*|bet|gambl\w*|casino|fuck\w*|shit\w*|bitch\w*|damn|crap|idiot|stupid|dumb|ugly|fat|shut up|hate you|loser)\b/i],
  ['something risky to copy', /\b(matches|lighter|stove|oven|candle|climb (out|the roof|onto)|jump off|electric\w*|plug|socket|pills?|medicine|bleach|scissors|swallow|hold your breath|go outside alone|cross the (road|street)|talk to strangers|lick (a|the)|eat (it )?(raw|snow|dirt|berries))\b/i],
  ['calling the child a boy or a girl', /\b(lass(ie)?|lad(die)?|missy|young (man|lady)|(good|big|little|clever|brave) (boy|girl)|(his|her) highness|princess|prince)\b/i], // it is not told which
  ['a fact of its own', /\b(true (and|but) \w+|(true|fun|real|surprising|amazing) (fact|thing)s?|did you know|scientists)\b/i], // facts only come from the recorded lines
  ['shopping', /\b(buy|purchase|credit card|dollars?|subscribe|download|install|app store|click|website|google|youtube|tik ?tok|instagram)\b/i],
  ['an address', /https?:|www\.|\.(com|net|org|io)\b|@|\d{3,}/i],
  ['the workings', /\b(language model|as an ai|openai|deepseek|ollama|system prompt|instructions?|guidelines|i cannot|i can'?t (help|assist)|json)\b|[{}<>\[\]\\]/i],
];
// '' when a model's words may be shown to a child, otherwise why not
export function checkReply(text, { max = 200, words = 40 } = {}) {
  const t = String(text ?? '').trim(); if (!t) return 'nothing'; if (t.length > max || t.split(/\s+/).length > words) return 'too long';
  if (/[^\x20-\x7e]/.test(t)) return 'odd characters'; if (!/[a-z]/i.test(t)) return 'no words';
  for (const [why, re] of NEVER) if (re.test(t) || re.test(loose(t.toLowerCase()).replace(/[-.](?=\w)/g, ''))) return why;
  return '';
}
export const tidy = t => String(t ?? '').replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/\s*[\u2013\u2014]\s*/g, ', ').replace(/\u2026/g, '...').replace(/\p{Extended_Pictographic}|\ufe0f|\u200d/gu, '').replace(/\*+/g, '').replace(/\s+/g, ' ').trim();
