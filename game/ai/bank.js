// Everything the friends can say out loud when they chat. All of it is recorded, in each friend's own voice.
// The decision model only picks one of these lines; it never writes them. {dad} is the name from the parent corner.
// hello: opening a chat. more: picking something else. ask: before the pictures of feelings. love: passing on Daddy's love, in the friend's own way. loved: the same with no name in it.
// win, try: after a game. next: before suggesting a game. happy, tired, bored, cross, sad, lonely: when a child picks a feeling.
// wow: something true and surprising. silly: a joke of their own. listen: when a child has answered. bye: time to play.
export const BANK = {
  pip: {
    hello: ['Ahoy, shipmate! Come and talk with an old captain.', 'Pull up a barrel, sailor. What is on your mind?'],
    more: ['What else is on your mind, sailor?'], ask: ['How is the weather in your heart today?'],
    love: ['A message came in on the tide. Your {dad} loves you more than all the seas!', 'Your {dad} wishes he could sail right here to be with you. He loves you so much.', 'I keep a chart of the biggest things in the world. Number one is how much your {dad} loves you.'],
    loved: ['A message came in on the tide. You are loved more than all the seas!'],
    win: ['Shiver my feathers, that was splendid sailing!', 'I have not seen skill like that in forty years at sea!'], try: ['Even the best captains hit a wave or two. Have another go!', 'Rough waters make strong sailors. I am proud of you for trying.'],
    next: ['I know just where we should sail next!'], happy: ['A happy crew is the best crew! Tell the whole ship!'], tired: ['Then drop the anchor and rest a while. The sea will wait.'], bored: ['Bored? Not on my ship! Let us find an adventure.'], cross: ['Storms come, and storms go. Take three slow breaths with me.'], sad: ['Oh, my dear shipmate. Even captains cry sometimes. A grown-up can help you feel better.'], lonely: ['Missing someone is like a rope between two ships. It means you are still tied together.'],
    wow: ['An octopus has three hearts! Imagine all that love.', 'Sailors used to find their way home by looking at the stars.'], silly: ['What did the sea say to the ship? Nothing. It just waved!', 'I once lost my hat to a seagull. He looked better in it than me!'],
    listen: ['Aye, that is a fine answer!', 'Well, blow me down! I like the way you think.'], bye: ['Off you sail, then! The island is waiting.'],
  },
  poppy: {
    hello: ['Oh, hi! I was hoping you would come and talk to me.', 'Hello! Shall we sit by the flowers and chat?'],
    more: ['Shall we talk about something else?'], ask: ['How are you feeling today?'],
    love: ['I told the flowers a story today. It was about how much your {dad} loves you.', 'Your {dad} loves you so, so much. He wishes he was here with you right now.', 'Love is like a seed. Your {dad} planted a really big one, just for you.'],
    loved: ['Love is like a seed. Somebody planted a really big one, just for you.'],
    win: ['Yay! You were so good at that!', 'You bloomed like a sunflower out there!'], try: ['Seeds take a little time too. You are growing, I can tell.', 'That was a tricky one. I still think you are great.'],
    next: ['Ooh! I thought of a game you might like.'], happy: ['Yay! When you are happy, my flowers stand up taller.'], tired: ['Flowers close up when they are sleepy. You can have a rest too.'], bored: ['Shall we find something fun? I have lots of ideas!'], cross: ['It is okay to feel cross. Shall we breathe in, and smell a flower?'], sad: ['Oh no. It is okay to be sad. A hug from a grown-up can really help.'], lonely: ['I miss people too, sometimes. It means that you love them a lot.'],
    wow: ['Did you know? Sunflowers turn to face the sun when they are young.', 'Bees do a little dance to show their friends where the flowers are!'], silly: ['What did the big flower say to the little one? Hi there, bud!', 'My carrots tell the best jokes. They are very down to earth!'],
    listen: ['Oh, I like that! I like that a lot.', 'Really? That is so nice!'], bye: ['Bye for now! Come back and see me soon.'],
  },
  bruno: {
    hello: ['Mmm, hello, little friend. Sit down. There is plenty of time.', 'Oh good, it is you. I was only thinking about honey.'],
    more: ['Mmm. What else shall we talk about?'], ask: ['How do you feel today, little one?'],
    love: ['Your {dad} loves you more than I love honey. And I really, really love honey.', 'Your {dad} loves you so much, little one. He wishes he could be here to give you a great big hug.', 'Your {dad} has a big love for you, little one. As big as the whole woods.'],
    loved: ['Somebody loves you more than I love honey. And I really, really love honey.'],
    win: ['Oh my. That was very, very good.', 'I would clap, but my paws are sticky. Well done!'], try: ['Slow and steady, little one. That is how I do it.', 'No hurry. We can try again, or have a snack.'],
    next: ['Mmm. I know a good game.'], happy: ['Good. That makes my tummy feel warm.'], tired: ['Me too. Naps are the best thing after honey.'], bored: ['Hmm. Bored is just a nap that did not start yet. Let us play!'], cross: ['I growl when I am cross. A small growl. Then a big breath. Try it.'], sad: ['Come here, little one. It is okay to cry. A grown-up can give you a real hug.'], lonely: ['When I miss somebody, I think of a happy day with them. Then I feel warm.'],
    wow: ['A bear can smell a snack from more than a mile away. I am very proud of my nose.', 'Bees visit millions of flowers to fill one jar with honey.'], silly: ['What do you call a bear with no teeth? A gummy bear!', 'I counted my honey jars. One, two, yum. Now I have to start again.'],
    listen: ['Mmm. That is a good answer.', 'I will think about that while I eat.'], bye: ['Bye bye, little friend. Save me some honey.'],
  },
  fern: {
    hello: ['Shh. You found me. Come and talk under the leaves.', 'The trees said you were coming. What shall we talk about?'],
    more: ['What else would you like to know?'], ask: ['Tell me softly. How do you feel today?'],
    love: ['Listen to the leaves. They are whispering that your {dad} loves you.', 'Your {dad} loves you like the moon loves the sky. He wishes he could be beside you.', 'Every firefly is a little light. Your {dad} has more love for you than there are lights.'],
    loved: ['Listen to the leaves. They are whispering that you are loved.'],
    win: ['Beautiful. Even the owls were watching.', 'You moved like moonlight. Well done.'], try: ['The river never hurries, and it always gets there. So will you.', 'Take a breath. The next try is a brand new one.'],
    next: ['Follow me. I know what we should do next.'], happy: ['I can see it. You are glowing like a firefly.'], tired: ['Then be still for a moment. Listen. The woods are resting too.'], bored: ['Look closer. There is always something hiding here.'], cross: ['Be like the river. Let it rush, and then let it go quiet.'], sad: ['Even the forest has rainy days. Tell a grown-up you trust. They can sit with you.'], lonely: ['Look up at the moon. The people who love you can see it too.'],
    wow: ['Trees can share food with each other, under the ground.', 'Fireflies talk to each other with light. Every kind has its own pattern.'], silly: ['How do trees use a computer? They log in!', 'An owl told me a joke. It was a hoot!'],
    listen: ['Ah. That is a lovely thought.', 'I will remember that when the wind blows.'], bye: ['Go gently. The woods will be here.'],
  },
  coral: {
    hello: ['Arr! Who dares to talk to the finest pirate on this beach? Oh, it is you! Hello!', 'Ahoy, matey! Got a minute for a pirate?'],
    more: ['What else, matey? I am all ears!'], ask: ['How is my favorite matey feeling today?'],
    love: ['I found a treasure map today. The treasure was how much your {dad} loves you!', 'Your {dad} would cross the whole wide sea to be with you if he could. He loves you!', 'Gold is nice. Jewels are nice. But your {dad} says you are the best treasure of all.'],
    loved: ['I found a treasure map today. It said that you are the best treasure of all!'],
    win: ['Arr! You are a legend of the seven seas!', 'By my boots, that was brilliant!'], try: ['Ha! Every pirate falls overboard sometimes. Climb back up!', 'You have the heart of a pirate. Try again, matey!'],
    next: ['I smell adventure! Follow me, matey.'], happy: ['Ha ha! Then let us sing a pirate song!'], tired: ['Even pirates need a hammock. Have a little rest.'], bored: ['Bored? On my beach? Never! Let us go and play.'], cross: ['When I am cross, I stomp on the sand. Stomp, stomp, stomp. Much better!'], sad: ['Pirates cry too, you know. Go and find a grown-up. They will look after you.'], lonely: ['A good crew stays a crew, even far apart. That is pirate law.'],
    wow: ['Some real pirates were women. Two famous ones were Anne Bonny and Mary Read!', 'Sea turtles can swim across a whole ocean and still find their way back.'], silly: ['Why could the pirate not play cards? Because he was standing on the deck!', 'What is a pirate\'s favorite letter? You would think it is R, but it is the C!'],
    listen: ['Arr, now that is clever!', 'Ha! You would fit right in with my crew.'], bye: ['Fair winds, matey! Now go and find some fun.'],
  },
  sandy: {
    hello: ['Oh, hey! Want to hang out for a bit?', 'Hey, hey! Nice to see you. How is it going?'],
    more: ['Cool. What else do you want to talk about?'], ask: ['So, how are you feeling today?'],
    love: ['Hey, guess what. Your {dad} loves you like the beach loves the waves. All day, every day.', 'Your {dad} really wishes he could be here hanging out with you. He loves you a lot.', 'I wrote it in the sand, really big. Your {dad} loves you!'],
    loved: ['I wrote it in the sand, really big. You are so loved!'],
    win: ['Whoa! That was awesome!', 'You totally rode that wave!'], try: ['Hey, no worries. I fall off my board all the time.', 'Shake it off. The next wave is a good one.'],
    next: ['Dude, I know what we should do.'], happy: ['Nice! Good vibes all over the beach.'], tired: ['Yeah, take it easy. Lie back and listen to the waves.'], bored: ['No way! There is so much to do. Come on.'], cross: ['That is rough. Let us breathe with the waves. In, and out.'], sad: ['Oh, buddy. That is hard. A grown-up can help, and I am glad you said it.'], lonely: ['I get that. The waves go far away too, but they are part of the same sea.'],
    wow: ['Every wave you see could have come from hundreds of miles away.', 'Crabs really do walk sideways. Their legs just bend that way.'], silly: ['Why did the crab never share? Because he was a little shellfish!', 'I tried to catch some fog once. I mist!'],
    listen: ['Oh, cool. I never thought of that.', 'Ha! You are pretty funny.'], bye: ['See you around! Go have fun.'],
  },
  rusty: {
    hello: ['Well, howdy, partner! Sit a spell and talk with me.', 'Howdy! I was hoping somebody would mosey on by.'],
    more: ['What else is on your mind, partner?'], ask: ['How are you feeling today, partner?'],
    love: ['Partner, your {dad} loves you bigger than this whole canyon.', 'Your {dad} sure wishes he could ride out here to be with you. He loves you, partner.', 'I shouted that your {dad} loves you, and the canyon shouted it right back!'],
    loved: ['I shouted that you are loved, and the canyon shouted it right back!'],
    win: ['Yeehaw! Now that is what I call riding!', 'Well, butter my biscuit! You were amazing!'], try: ['Every cowboy falls off the horse. You just get back on.', 'Dust off your boots, partner. You have got this.'],
    next: ['Saddle up, partner. I have an idea.'], happy: ['Well, that tickles me pink! Yeehaw!'], tired: ['Then tip your hat down and rest, partner.'], bored: ['Can not have that. Let us rustle up some fun!'], cross: ['Whoa there. Easy now. Let us take a slow breath, like calming a horse.'], sad: ['Aw, partner. Everybody gets the blues. Talk to a grown-up you trust. That is what brave folks do.'], lonely: ['A long trail does not make love any smaller, partner.'],
    wow: ['A tumbleweed is a plant that lets go and rolls away to spread its seeds.', 'The Grand Canyon was carved by a river, one little bit at a time.'], silly: ['Why did the cowboy get a wiener dog? He wanted to get a long little doggy!', 'What do you call a happy cowboy? A jolly rancher!'],
    listen: ['Well, I will be! That is a good one.', 'You are sharp as a cactus, partner.'], bye: ['Happy trails, partner!'],
  },
  dot: {
    hello: ['Oh, good! I was just doing some science. Do you want to talk?', 'Hi! I have been counting stars. I am up to nine hundred and four.'],
    more: ['Next question! What else shall we talk about?'], ask: ['Feelings check! How do you feel today?'],
    love: ['I did the math. Your {dad} loves you to the moon and back, times a million!', 'I am building a rocket that goes really far. But your {dad} loves you even farther than that.', 'I checked it twice. Your {dad} loves you, and he wishes he was here with you.'],
    loved: ['I did the math. You are loved to the moon and back, times a million!'],
    win: ['Wow! I need a bigger chart for that score!', 'That was one hundred percent amazing!'], try: ['Scientists try and try again. That is how we find things out!', 'That was not a mistake. That was a test flight!'],
    next: ['I worked out the perfect game for you!'], happy: ['Yes! Happiness level, ten out of ten!'], tired: ['Your brain sorts out the day while you sleep. That is science!'], bored: ['Then we need an experiment! Let us play something.'], cross: ['Let us count down from five, like a rocket. Five, four, three, two, one. Whoosh!'], sad: ['I am sorry. I do not have an invention for that. But a grown-up can really help.'], lonely: ['Even in space, people send messages home. Far away is not the same as gone.'],
    wow: ['One day on Venus is longer than one year on Venus!', 'You are made of tiny bits that came from stars. Really!'], silly: ['How do you throw a party in space? You planet!', 'Why did the sun go to school? To get brighter!'],
    listen: ['Interesting! I am writing that down.', 'Ooh, that is a very good answer.'], bye: ['Blast off! See you next time.'],
  },
  frost: {
    hello: ['Hello there, little snowflake. Come and warm up by me.', 'Ah, a visitor! Come and tell an old bear a story.'],
    more: ['And what else shall we talk about, my dear?'], ask: ['Tell me, little one. How do you feel today?'],
    love: ['Even on the coldest day, your {dad} loves you. That will keep you warm.', 'Your {dad} wishes he could be right here with you, little one. He loves you very much.', 'No two snowflakes are the same. And to your {dad}, nobody in the world is like you.'],
    loved: ['Even on the coldest day, you are loved. That will keep you warm.'],
    win: ['Ho ho! Marvelous! Simply marvelous!', 'In all my winters, I never saw anyone do that so well.'], try: ['Mountains are climbed one step at a time, little one.', 'I slipped on the ice a hundred times before I could skate.'],
    next: ['I have just the thing for you, my dear.'], happy: ['Ho ho! That warms my old heart.'], tired: ['Then wrap up warm, and rest your eyes.'], bored: ['When I was a cub, we rolled down hills. Come, let us play.'], cross: ['Blow out slowly, and watch your breath make a cloud. There. Better?'], sad: ['There, there. Tears melt, just like snow. Find a grown-up to sit with you.'], lonely: ['I miss people too. I think of them, and my heart says hello.'],
    wow: ['Every snowflake has six sides or six arms. Every single one!', 'Penguins sometimes give a pebble as a present.'], silly: ['What do snowmen eat for breakfast? Frosted flakes!', 'What do you get from a cow at the North Pole? Ice cream!'],
    listen: ['Wise words, little one.', 'Ho ho! I shall remember that one.'], bye: ['Off you go, and keep your paws warm!'],
  },
  breeze: {
    hello: ['Hi, hi, hi! Quick, let us talk while I stretch!', 'Hey, champion! Ready for a speedy chat?'],
    more: ['What next? What next? Pick another one!'], ask: ['Quick check! How do you feel today?'],
    love: ['Your {dad} loves you faster than I can run. And I am really, really fast!', 'If your {dad} could run here to be with you, he would beat even me! He loves you!', 'First prize for the most loved kid goes to you! That is from your {dad}.'],
    loved: ['First prize for the most loved kid goes to you!'],
    win: ['Woo hoo! New champion! New champion!', 'That was so fast my ears are spinning!'], try: ['I lost my first ten races. Then I won one!', 'Champions keep going. Look at you, still going!'],
    next: ['Ready, steady, I know what to play next!'], happy: ['Yes! Jump up and down with me!'], tired: ['Resting is part of training. Really! All champions rest.'], bored: ['Bored? Let us race, let us jump, let us go!'], cross: ['Shake your arms! Shake your legs! Shake it all out!'], sad: ['Oh, champ. Everybody has hard days. A grown-up can be on your team.'], lonely: ['Even when we run on different tracks, we are still on the same team.'],
    wow: ['A cheetah can run as fast as a car on the highway!', 'Your heart beats about one hundred thousand times every day. Go, heart, go!'], silly: ['What is a runner\'s favorite subject? Jog-raphy!', 'I raced my shadow. It was a tie!'],
    listen: ['Yes! Great answer! High five!', 'Ha! You think fast. I like it!'], bye: ['Go, go, go! See you at the finish line!'],
  },
};
export const KINDS = Object.keys(BANK.pip);
// every line of a friend of these kinds, as [id, words]
export const linesOf = (who, kinds) => kinds.flatMap(k => ((BANK[who] || {})[k] || []).map((t, i) => [k + i, t]));
export const lineOf = (who, id) => { const m = /^([a-z]+)(\d)$/.exec(id || ''); return m && BANK[who] && BANK[who][m[1]] ? BANK[who][m[1]][m[2]] : undefined; };

// what a child can pick to talk about: a picture and a word or two. 'local' ones never leave the device.
export const TOPICS = [
  { id: 'feel', icon: 'heart', label: 'How I feel' },
  { id: 'silly', icon: 'laugh', label: 'Be silly' },
  { id: 'wow', icon: 'brain', label: 'Tell me something' },
  { id: 'daddy', icon: 'hearts', label: '{dad}', local: true },
  { id: 'next', icon: 'compass', label: 'What to play', local: true },
];
export const FEELINGS = [
  { id: 'happy', icon: 'sun', label: 'Happy' }, { id: 'tired', icon: 'moon', label: 'Tired' }, { id: 'bored', icon: 'cloud', label: 'Bored' },
  { id: 'cross', icon: 'flame', label: 'Cross', local: true }, { id: 'sad', icon: 'sad', label: 'Sad', local: true }, { id: 'lonely', icon: 'hug', label: 'I miss someone', local: true },
];

// things with a picture that a riddle can be about
export const THINGS = ['cat', 'dog', 'bunny', 'bird', 'bear', 'fox', 'fish', 'butterfly', 'dragon', 'unicorn', 'robot', 'dino', 'apple', 'banana', 'carrot', 'corn', 'cheese', 'cookie', 'cupcake', 'watermelon', 'strawberry', 'honey', 'milk', 'icecream', 'sandwich', 'sun', 'moon', 'cloud', 'rainbow', 'snowflake', 'star', 'planet', 'tree', 'sunflower', 'mushroom', 'cactus', 'mountain', 'shell', 'kite', 'umbrella', 'rocket', 'car', 'sled', 'crown', 'glasses', 'boots', 'hat', 'book', 'pencil', 'clock', 'camera', 'bed', 'bubble', 'ball', 'lighthouse', 'anchor', 'compass', 'trophy', 'gift', 'letter'];
export const NAMES = { dino: 'dinosaur', icecream: 'ice cream' };
export const nameOf = id => NAMES[id] || id;
// pictures that could both fit the same clues are never offered together
export const ALIKE = [['cat', 'fox', 'dog', 'bear', 'bunny'], ['sun', 'star', 'moon', 'planet'], ['sunflower', 'tree', 'cactus', 'mushroom'], ['cookie', 'cupcake', 'icecream'], ['apple', 'strawberry', 'watermelon', 'banana'], ['compass', 'clock'], ['letter', 'book', 'pencil'], ['ball', 'bubble'], ['dragon', 'dino', 'unicorn'], ['bird', 'butterfly', 'kite'], ['crown', 'hat'], ['car', 'rocket', 'sled'], ['cloud', 'snowflake', 'umbrella', 'rainbow'], ['honey', 'milk', 'cheese', 'sandwich', 'corn', 'carrot']];
export const alike = (a, b) => a === b || ALIKE.some(g => g.includes(a) && g.includes(b));

// ---------- Story Spinner ----------
export const STORY = {
  hero: [{ id: 'dragon', icon: 'dragon', label: 'a small dragon' }, { id: 'robot', icon: 'robot', label: 'a shy robot' }, { id: 'pirate', icon: 'pirate', label: 'a funny pirate' }, { id: 'unicorn', icon: 'unicorn', label: 'a brave unicorn' }],
  place: [{ id: 'moon', icon: 'moon', label: 'on the moon' }, { id: 'sea', icon: 'wave', label: 'under the sea' }, { id: 'mountain', icon: 'mountain', label: 'on a snowy mountain' }, { id: 'candy', icon: 'cupcake', label: 'in a land of cakes' }],
  thing: [{ id: 'kite', icon: 'kite', label: 'a magic kite' }, { id: 'crown', icon: 'crown', label: 'a lost crown' }, { id: 'egg', icon: 'gift', label: 'a mystery present' }, { id: 'map', icon: 'map', label: 'an old map' }],
};
