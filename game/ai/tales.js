// Story Spinner. A child picks a hero, a place and a thing, and hears seven pages, every one of them recorded: who, where, what they
// find, something silly that happens there, how this hero solves this problem, what comes of it, and an ending. The fifth page is
// written for each hero with each thing, so the pictures a child picks change what happens and not only the names.
import { STORY } from './bank.js';
// the first four of each are also known to the server, which can write a new story about them
export const PICTURES = {
  hero: [...STORY.hero, { id: 'dino', icon: 'dino', label: 'a dancing dinosaur' }, { id: 'bear', icon: 'bear', label: 'a sleepy bear' }],
  place: [...STORY.place, { id: 'cloud', icon: 'cloud', label: 'up in the clouds' }, { id: 'desert', icon: 'cactus', label: 'in the desert' }],
  thing: [...STORY.thing, { id: 'umbrella', icon: 'umbrella', label: 'a grumpy umbrella' }, { id: 'bell', icon: 'bell', label: 'a silent bell' }],
};
export const serverKnows = (k, id) => STORY[k].some(o => o.id === id);
export const TALES = {
  hero: {
    dragon: ['Once upon a time there was a small dragon who could only breathe bubbles.', 'Far away, in a cave full of pillows, lived a small dragon. It could not breathe fire at all. Only bubbles, big shiny ones.'],
    robot: ['Once upon a time there was a shy robot who beeped when it was happy.', 'There was once a robot made of teapots and tin cans. It was very shy, and it only went beep when it was happy.'],
    pirate: ['Once upon a time there was a funny pirate who wore a pancake for a hat.', 'Have you heard of the funniest pirate on the seven seas? The one with a pancake for a hat, and syrup behind both ears?'],
    unicorn: ['Once upon a time there was a brave unicorn with a very wobbly horn.', 'In a field of purple clover lived a unicorn. It was as brave as a lion, but its horn went wobble, wobble, wobble.'],
    dino: ['Once upon a time there was a dinosaur who danced everywhere, even in the line for lunch.', 'Long, long ago, when everyone else was stomping and roaring, one big dinosaur was learning to tap dance.'],
    bear: ['Once upon a time there was a sleepy bear who snored as loud as a trumpet.', 'There was once a bear who could fall asleep anywhere. In a wheelbarrow. In the middle of a word. And the snore! It sounded just like a trumpet.'],
  },
  place: {
    moon: ['One night, our hero went all the way to the moon, where every jump takes a whole minute.', 'One evening, our hero rode a very tall elevator to the moon. It was quiet up there, and it smelled a little bit like toast.'],
    sea: ['One morning, our hero went deep under the sea, where the fish were having a parade.', 'One day, our hero sailed to the bottom of the sea in a giant teacup. The octopus waved with all eight arms.'],
    mountain: ['One day, our hero climbed a snowy mountain, where the snowmen were telling jokes.', 'One winter morning, our hero rode a goat up a snowy mountain. It was so cold that every sneeze froze and fell on the ground. Clink!'],
    candy: ['One afternoon, our hero walked into a land made of cakes, where the rain was pink lemonade.', 'One morning, our hero found a door in a hollow tree. Behind it was a land made of cakes, with jelly bean roads and gingerbread bridges.'],
    cloud: ['One windy day, our hero floated up to a town in the clouds, where the beds are bouncy and everybody wears slippers.', 'One afternoon, our hero climbed a rope that hung down from the sky. At the top was a town made of clouds, and the mayor was a very small duck.'],
    desert: ['One bright day, our hero walked into the desert, where the sand sings when you step on it.', 'One hot day, our hero rode into the desert on a camel. The camel knew two hundred songs, and it sang them all.'],
  },
  thing: {
    kite: 'And there, stuck up high, was a magic kite. It whispered, help me down, and I will take you flying!',
    crown: 'And there, under a big leaf, was a lost crown. A tiny mouse queen was looking for it everywhere!',
    egg: 'And there, right in the middle, was a mystery present. It was wiggling, and it was giggling!',
    map: 'And there, rolled up tight, was an old map. It had a big red X, and a picture of a sandwich!',
    umbrella: 'And there, all by itself, stood a grumpy umbrella. "I will not open," it said. "Not for rain, not for sun, and not for you!"',
    bell: 'And there, hanging very still, was a golden bell. Our hero rang it, but nothing happened. The bell had lost its ding and its dong!',
  },
  oops: {
    moon: 'Just then, some moon dust went up our hero\'s nose. Ah, ah, ah, choo! That sneeze went three times around the moon and tickled everybody on the way.',
    sea: 'Just then, the grand parade came swimming past. Trumpet fish, drumming crabs, and one very proud snail. Our hero had to march along, all the way to the end and back.',
    mountain: 'Just then, a snowman told a joke. Everybody laughed so hard that a heap of snow slid off a tree, whump, right onto our hero. Shake, shake, shake, and off it came!',
    candy: 'Just then, it began to rain pink lemonade. The ground turned into frosting, and our hero sank in up to the knees. Slurp, slurp, and out again!',
    cloud: 'Just then, the whole town got the hiccups. Hic! Every cloud jumped, and our hero bounced from roof to roof to roof, nine in a row.',
    desert: 'Just then, a sandy little whirlwind came along. It spun our hero round and round like a top, said sorry, and wandered off.',
  },
  solve: {
    kite: {
      dragon: 'The dragon blew the biggest bubble of its life. It floated up, closed around the kite, and carried it down as gently as a feather. Pop!',
      robot: 'The robot had an idea, and that made it happy. Beep! Out came one long, springy arm. Boing! It picked the kite like an apple.',
      pirate: 'The pirate took off the pancake and threw it like a flying plate. Whizz! It knocked the kite loose. The kite came down, and so did the syrup.',
      unicorn: 'The unicorn stretched up tall. Its wobbly horn went left, and right, and left again, and wiggled the kite loose. A straight horn could never do that!',
      dino: 'The dinosaur did a tap dance. Thump, thump, bumpity thump! Everything shook so much that the kite let go, and it landed right on the dinosaur\'s nose.',
      bear: 'The bear sat down to think, and fell asleep. The snore blew like the wind. The kite shook, and slipped, and sailed down onto the bear\'s tummy.',
    },
    crown: {
      dragon: 'The dragon put the crown inside a bubble and blew. Over everybody\'s heads it sailed, and down it came. Pop! It landed right on the head of the mouse queen.',
      robot: 'The robot was too shy to shout. So it made its light blink, pink and blue, pink and blue. The mouse queen saw it from far away and came running.',
      pirate: 'The pirate put the crown on top of the pancake and walked up and down. "That is mine!" squeaked a tiny voice. The mouse queen had seen it shine.',
      unicorn: 'The unicorn hung the crown on its horn and galloped. Wobble, jingle, wobble, jingle! The mouse queen heard it coming and jumped up and down for joy.',
      dino: 'The dinosaur danced on the very tips of its toes, so that nobody got squashed. Tippy, tappy, tip! And there was the mouse queen, dancing along behind a teacup.',
      bear: 'The bear looked and looked, and then took a little nap. The mouse queen heard the snore and thought it was the royal trumpet. She came at once, and there was her crown!',
    },
    egg: {
      dragon: 'The dragon blew one tiny bubble under the lid. "That tickles!" said the present. Up flew the lid, and out rolled a baby penguin, laughing and laughing.',
      robot: 'The robot put its ear on the lid and beeped, very quietly. The present beeped back! Out climbed a baby robot, no bigger than a spoon.',
      pirate: '"Knock, knock!" said the pirate. "Who is there?" said the present. And out jumped a parrot who knew a hundred jokes, all of them about pancakes.',
      unicorn: 'The unicorn hooked the string with its horn. Wobble to the left, wobble to the right, and the ribbon came undone. Out flew forty butterflies, all giggling.',
      dino: 'The dinosaur danced around the present, and the present began to hop along! Faster and faster they went, until the lid flew off. Inside were two frogs in dancing shoes.',
      bear: 'The bear leaned on the present and fell asleep. The snore tickled so much that the lid popped open. Inside was a whole family of hamsters, all in their pajamas.',
    },
    map: {
      dragon: 'The X was on the far side of a very wide hole. So the dragon blew a row of bubbles, like stepping stones. Bounce, bounce, bounce, all the way across!',
      robot: 'The robot held the map up to its big round eyes. Beep! Twelve steps forward, four steps left, one step back. Beep, beep, beep! It was standing on the X.',
      pirate: 'Nobody reads a map better than a pirate. "Past the wet bit, around the lumpy bit, and stop when you smell pickles!" And there was the big red X.',
      unicorn: 'The unicorn\'s horn began to wobble. On the wrong path it wobbled less, and on the right path it wobbled more. So on it went, until the horn spun like a propeller. And there was the X!',
      dino: 'The dinosaur saw that the path on the map was really a dance. Two steps, a hop, a twirl and a slide. And with the very last stomp, it landed on the X.',
      bear: 'The bear sniffed the map, closed its eyes, and walked in its sleep. Nobody follows a smell like a hungry, sleepy bear. When it woke up, it was sitting on the X.',
    },
    umbrella: {
      dragon: 'The dragon did not argue. It just blew bubbles, hundreds of them. The umbrella tried not to look. Then one popped on its handle, and it laughed so hard that it flew wide open.',
      robot: 'The robot sat down next to it and said nothing at all. It was good at that. After a while the umbrella said, "Nobody ever sits with me." And slowly, it opened.',
      pirate: '"I have a pancake to keep me dry," said the pirate. And the syrup ran down, drip, drip, drip, over both ears. "Oh, for goodness sake," said the umbrella, and it opened at once.',
      unicorn: '"My horn is wobbly," said the unicorn, "and I used to be grumpy about it too." The umbrella thought about that. "I squeak when I open," it whispered. Squeak! It was a lovely squeak.',
      dino: 'The dinosaur held out one claw. "May I have this dance?" Nobody had ever asked the umbrella to dance. They twirled once, twice, and on the third twirl it opened like a flower.',
      bear: 'The bear yawned. A yawn is very catching, you know. The umbrella tried to keep its mouth shut. It shook, and it shivered, and then it yawned too, wide, wide open.',
    },
    bell: {
      dragon: 'The dragon heard a hum inside one of its bubbles. It was the lost ding and dong! Carefully, carefully, the dragon popped it right next to the bell. Ding, dong!',
      robot: 'The robot gave the bell one of its own beeps. "Beep," said the bell. "Beep, bing. Bing, ding. Ding, dong!" All it needed was somebody to help it start.',
      pirate: 'The pirate looked under the pancake. "So that is what was humming in my hat!" Out rolled a ding, and out rolled a dong, just a little bit sticky. Ding, dong, ding!',
      unicorn: 'The unicorn tapped the bell, but its horn wobbled. So it did not go tap. It went tap, tappity, tap, tap. The bell giggled, and the giggle turned into a ding, and then a dong!',
      dino: '"Swing your hips," said the dinosaur. "I do not have hips," said the bell. "Then swing everything!" So the bell swung, and the dinosaur danced. Ding, dong, ding, dong!',
      bear: 'The bear curled up under the bell and snored. Now, nobody can sleep through that, not even a bell. "Wake up!" it shouted. "Ding, dong, wake up!" And there they were again, loud and clear.',
    },
  },
  after: {
    kite: 'The kite kept its word. "Hold on tight!" it said. Up they flew, so high that they could see tomorrow morning coming over the hill.',
    crown: 'The mouse queen straightened her crown and made a speech. It was a very short speech, because she was a very short queen. Then everybody got a thimble of hot chocolate.',
    egg: 'At the bottom of the present was a little card. It said, "To whoever was kind enough to stop." Our hero read it three times.',
    map: 'And there, on a silver plate, was the biggest sandwich in the world. It was as long as a train. So our hero called everybody to come and sit down.',
    umbrella: 'And what do you think was painted inside? The whole night sky, with every star in the right place. They sat down under it together and looked up.',
    bell: 'That sound went over the hills and far away. Everyone who heard it stopped, and smiled, and came to see. There had not been so much company in years.',
  },
  end: [
    'Everybody said it was the best adventure yet. Then they all lay down in a heap and had a nap. The end!',
    'Then it was time to go home. Our hero told this story to everyone on the way, and it got a little bit bigger every time. The end!',
    'And if you listen on a quiet night, you might still hear them laughing. The end!',
    'That night, our hero fell asleep with a great big smile, and one sock on the wrong foot. The end!',
    'Did it really happen? Our hero says yes. And our hero still has the giggles to prove it. The end!',
    'And the very next morning, there was a knock at the door. But that is another story. The end!',
  ],
};
// Three endings of the first, shorter stories. They are not told any more, but they stay in the list of lines so that fern.bin does not
// change: every device that has the voices would otherwise have to fetch all of them again.
export const RETIRED = ['So our hero asked a friend to help, and they did it together. Everyone cheered, and there was cake. The end!', 'It took three tries, and one very big sneeze, but it worked! They laughed all the way home. The end!', 'Our hero shared it with everybody, and that made it even better. Then they all had a nap. The end!'];
