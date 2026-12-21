import { english } from '@/i18n/language';
export const missions = [
  [
    '💛',
    english ? 'Friends' : 'Приятели',
    '😢',
    english ? "Who's sad?" : 'Кой е тъжен?',
    '😢',
    '😄',
    english ? 'Show me how you comfort a teddy bear.' : 'Покажи как утешаваш плюшено мече.',
  ],
  [
    '🫧',
    english ? 'Clean hands' : 'Чисти ръчички',
    '👐',
    english ? 'What do we wash our hands with?' : 'С какво мием ръце?',
    '🧼',
    '🧸',
    english
      ? 'Show together how you make soap bubbles.'
      : 'Покажете заедно как правите сапунени мехурчета.',
  ],
  [
    '🌱',
    english ? 'Little scientist.' : 'Малък учен',
    '🌱',
    english ? 'What shall we give the flower?' : 'Какво да дадем на цветето?',
    '💧',
    '🧦',
    english
      ? 'Find a leaf and look at its veins.'
      : 'Открийте листенце и разгледайте жилките му.',
  ],
  [
    '🤖',
    english ? 'Robot' : 'Роботче',
    '🐾 ➡️ 🏠',
    english ? 'Which way is the house?' : 'Накъде е къщичката?',
    '➡️',
    '⬅️',
    english
      ? "One's a robot, the other gives directions, then you switch."
      : 'Единият е робот, другият дава посоки. После се сменете.',
  ],
  [
    '🚦',
    english ? 'On the street.' : 'На улицата',
    '🔴',
    english ? 'What do we do at a red light?' : 'Какво правим на червено?',
    '✋',
    '🏃',
    english
      ? 'Draw a crosswalk with an adult and practice at home.'
      : 'С възрастен нарисувайте пешеходна пътека и потренирайте вкъщи.',
  ],
  [
    '🎨',
    english ? 'Atelier' : 'Ателие',
    '🍓',
    english ? 'What color is the strawberry?' : 'Кой цвят има ягодката?',
    '🔴',
    '🔵',
    english
      ? 'Draw fruit with your finger in the air.'
      : 'Нарисувайте плод с пръст във въздуха. Познайте кой е.',
  ],
  [
    '🤝',
    english ? 'Two by two.' : 'По двама',
    '👏',
    english ? 'Which hands are clapping?' : 'Кои ръчички пляскат?',
    '👏',
    '👋',
    english
      ? 'Clap slowly, let the other one repeat.'
      : 'Пляскай бавно. Нека другият повтори. Разменете ролите.',
  ],
  [
    '🐸',
    english ? 'Movement' : 'Раздвижване',
    '🐸',
    english ? 'Who jumps like a frog?' : 'Кой скача като жабка?',
    '🐇',
    '🐌',
    english
      ? 'Show me with your fingers how a bunny jumps on the table.'
      : 'Покажи с пръсти как зайче подскача по масата.',
  ],
] as const;
export const harder = [
  [
    '😢 🧸',
    english ? 'A friend is crying. How can we help?' : 'Приятел плаче. Как да помогнем?',
    '🤗',
    '😝',
  ],
  [
    '🪥',
    english ? 'What do we put on the toothbrush?' : 'Какво слагаме на четката за зъби?',
    english ? 'Toothpaste' : 'Паста',
    english ? 'Sugar' : 'Захар',
  ],
  [
    '❄️ ☀️',
    english ? 'What happens when snow gets warm?' : 'Какво става със снега на топло?',
    '💧',
    '🪨',
  ],
  [
    '🏠 ⬜ 🤖',
    english ? 'What two steps lead home?' : 'Кои две стъпки водят у дома?',
    '⬅️⬅️',
    '➡️⬅️',
  ],
  [
    '🚗 ⚽',
    english
      ? 'The ball is in the street. Who should we call?'
      : 'Топката е на улицата. Кого викаме?',
    english ? 'Adult' : 'Възрастен',
    english ? 'The dog' : 'Кучето',
  ],
  [
    '🔵 🟡',
    english
      ? 'What color do blue and yellow paint make?'
      : 'Какъв цвят правят синята и жълтата боя?',
    '🟢',
    '🟣',
  ],
  ['👏 👋 👏', english ? 'Which rhythm matches?' : 'Кой е същият ритъм?', '👏👋👏', '👋👏👋'],
  [
    '🦋',
    english
      ? 'What can we use to pretend we have wings?'
      : 'С коя част на тялото имитираме крила?',
    '🙌',
    '👃',
  ],
] as const;

type Task = readonly [string, string, string, string];
const middle: Record<number, Task[]> = {
  3: [
    [
      '🧸💧',
      english ? 'Teddy is crying. How does Teddy feel?' : 'Мечо плаче. Кое лице показва това?',
      '😢',
      '😄',
    ],
    [
      '🧼💦',
      english ? 'What do we use to dry our hands?' : 'С какво подсушаваме ръцете?',
      '🧻',
      '👟',
    ],
    [
      '🌧️',
      english ? 'What falls from a rain cloud?' : 'Какво пада от дъждовен облак?',
      '💧',
      '🍓',
    ],
    ['🏠 🐾', english ? 'Which way do I go home?' : 'Накъде да тръгна към дома?', '⬅️', '➡️'],
    ['🚶', english ? 'Who are we crossing with?' : 'С кого пресичаме?', '🧑', '🐕'],
    ['🍋', english ? "What's the color of the lemon?" : 'Кой е цветът на лимона?', '🟡', '🟣'],
    ['👋', english ? 'Wave hello!' : 'Поздрави ме с ръка!', '👋', '👏'],
    ['🐦', english ? 'Who flies like a bird?' : 'Кой лети като птичката?', '🦋', '🐌'],
  ],
  4: [
    [
      '😢 🧸',
      english
        ? 'Teddy lost a toy. How does Teddy feel?'
        : 'Мечо изгуби играчка. Как се чувства?',
      '😢',
      '😄',
    ],
    [
      '👐 🧼',
      english ? 'After the soap, what do we rinse with?' : 'След сапуна с какво изплакваме?',
      '💧',
      '🧸',
    ],
    [
      '🌱 🌤️',
      english
        ? 'From what does the plant get light?'
        : 'От какво растението получава светлина?',
      '☀️',
      '🪨',
    ],
    ['🐾 ⬜ 🏠', english ? 'How do we get home?' : 'Как стигаме до дома?', '➡️➡️', '⬅️⬅️'],
    [
      '🚗 🚶',
      english ? 'Where do we walk?' : 'Къде вървим по улицата?',
      english ? 'Sidewalk' : 'Тротоар',
      english ? 'Road' : 'Платно',
    ],
    [
      '🍊',
      english
        ? 'Mix yellow and red. What color do you get?'
        : 'Смеси жълто с червено. Какво получи?',
      '🟠',
      '🟢',
    ],
    ['👏 👋', english ? 'Repeat the moves.' : 'Повтори движенията.', '👏👋', '👋👏'],
    [
      '🦘',
      english ? 'What does the kangaroo bounce off with?' : 'С какво отскача кенгуруто?',
      '🦶',
      '👃',
    ],
  ],
  5: [
    [
      '😢 💛',
      english
        ? 'Which person offers comfort to a friend?'
        : 'Кое лице предлага утеха на приятел?',
      '🤗',
      '😝',
    ],
    [
      '🍽️',
      english ? 'What do we do before we eat?' : 'Какво правим преди хранене?',
      '🧼',
      '🎨',
    ],
    [
      '💧 ❄️',
      english
        ? 'What does water turn into in the freezer?'
        : 'В какво се превръща водата във фризера?',
      '🧊',
      '🔥',
    ],
    [
      '🤖 ⬜ 🏠',
      english ? 'Which program leads to home?' : 'Коя програма води до дома?',
      '➡️➡️',
      '➡️⬅️',
    ],
    [
      '🚦 🔴',
      english
        ? 'What do we do together at a red light?'
        : 'Какво правим на червено с възрастния?',
      '✋',
      '🏃',
    ],
    [
      '🔴 🔵',
      english
        ? 'What do we get from red and blue paint?'
        : 'Какво получаваме от червена и синя боя?',
      '🟣',
      '🟡',
    ],
    [
      '👋 👏 👋',
      english
        ? 'Which movement follows if they take turns?'
        : 'Кое движение следва, ако се редуват?',
      '👏',
      '👋',
    ],
    [
      '🐘',
      english ? 'What can we stretch out like a trunk?' : 'Кое можем да протегнем като хобот?',
      '💪',
      '👃',
    ],
  ],
};
export function taskFor(age: number, index: number): Task {
  const m = missions[index]!;
  if (age === 2) return [m[2], m[3], m[4], m[5]];
  return middle[age]?.[index] ?? harder[index]!;
}
export const pictures: Record<string, string> = {
  Toothpaste: '🪥',
  Sugar: '🍬',
  Adult: '🧑',
  'The dog': '🐕',
  Sidewalk: '🚶',
  Road: '🚗',
  Паста: '🪥',
  Захар: '🍬',
  Възрастен: '🧑',
  Кучето: '🐕',
  Тротоар: '🚶',
  Платно: '🚗',
};
export const spoken: Record<string, string> = {
  '😢': english ? 'Sad Face' : 'Тъжно лице',
  '😄': english ? 'Happy face.' : 'Весело лице',
  '🧼': english ? 'Soap' : 'Сапун',
  '🧸': english ? 'Bear' : 'Мече',
  '💧': english ? 'Water' : 'Вода',
  '🧦': english ? 'Socks' : 'Чорапи',
  '➡️': english ? 'Right' : 'Надясно',
  '⬅️': english ? 'Left' : 'Наляво',
  '✋': english ? "We're stopping." : 'Спираме',
  '🏃': english ? 'We run.' : 'Тичаме',
  '🔴': english ? 'Red' : 'Червено',
  '🔵': english ? 'Blue' : 'Синьо',
  '👏': english ? 'Clap' : 'Пляскане',
  '👋': english ? 'Wave' : 'Махане',
  '🐇': english ? 'Bunny.' : 'Зайче',
  '🐌': english ? 'Snail' : 'Охлюв',
  '🤗': english ? 'Hug' : 'Прегръдка',
  '😝': english ? 'Stick out your tongue' : 'Изплезване',
  '🪨': english ? 'Stone' : 'Камък',
  '⬅️⬅️': english ? 'Two to the left.' : 'Два пъти наляво',
  '➡️⬅️': english ? 'Right and Left' : 'Надясно и наляво',
  '🟢': english ? 'Green' : 'Зелено',
  '🟣': english ? 'Purple' : 'Лилаво',
  '👏👋👏': english ? 'Clap, wave, clap' : 'Плесни, махни, плесни',
  '👋👏👋': english ? 'Wave, clap, wave' : 'Махни, плесни, махни',
  '🙌': english ? 'Hands' : 'Ръце',
  '👃': english ? 'Nose' : 'Нос',
  '🧻': english ? 'Paper' : 'Хартия',
  '👟': english ? 'Shoe' : 'Обувка',
  '🍓': english ? 'Strawberry' : 'Ягодка',
  '🧑': english ? 'Adult' : 'Възрастен',
  '🐕': english ? 'Dog' : 'Куче',
  '🟡': english ? 'Yellow' : 'Жълто',
  '🦋': english ? 'Butterfly' : 'Пеперуда',
  '☀️': english ? 'Sun' : 'Слънце',
  '➡️➡️': english ? 'Twice right.' : 'Два пъти надясно',
  '🟠': english ? 'Orange' : 'Оранжево',
  '👏👋': english ? 'Clap and wave' : 'Плесни и махни',
  '👋👏': english ? 'Wave and clap' : 'Махни и плесни',
  '🦶': english ? 'Feet' : 'Крака',
  '🎨': english ? "We're drawing" : 'Рисуваме',
  '🧊': english ? 'Ice' : 'Лед',
  '🔥': english ? 'Fire.' : 'Огън',
  '💪': english ? 'Hand' : 'Ръка',
};
export const clipFor = (age: number) =>
  age === 2 ? 'first' : age === 6 ? 'advanced' : String(age);
export const answerWords = [
  ...new Set(
    Array.from({ length: 5 }, (_, i) =>
      missions.flatMap((_, j) => taskFor(i + 2, j).slice(2)),
    ).flat(),
  ),
].sort();
