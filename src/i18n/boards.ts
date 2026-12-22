import { english } from './language';
import labels from './en.json';
import prompts from './prompts.json';
import type { Activity } from '../content/schema/activity';

const phrases: Record<string, string> = prompts;
export function translatePrompt(value: string) {
  return english ? (phrases[value] ?? value) : value;
}

// Picture examples need the initial of the English word, independent of board mappings.
export function lessonSteps(key: string, lines: readonly string[]) {
  const result = lines.map(translatePrompt);
  if (english && key === 'initial') result[2] = 'A'; // apple
  if (english && key === 'mailbox') result[1] = 'P'; // pineapple
  return result;
}

const parts: Record<string, string[]> = {
  БАНАН: ['BA', 'NA', 'NA'],
  КОТЕ: ['KIT', 'TEN'],
  ЗАЙЧЕ: ['RAB', 'BIT'],
  КОТКА: ['C', 'AT'],
  ЯГОДА: ['STRAW', 'BER', 'RY'],
  МОРКОВ: ['CAR', 'ROT'],
  ЛИСИЦА: ['F', 'OX'],
  КАМИОН: ['TR', 'UCK'],
  ТАРАЛЕЖ: ['HEDGE', 'HOG'],
  КУЧЕ: ['D', 'OG'],
  ДОМАТ: ['TO', 'MA', 'TO'],
  КОЗА: ['G', 'OAT'],
  ДЪРВО: ['TR', 'EE'],
};
const names: Record<string, string> = labels;
const first = (asset: string) => names['asset.' + asset]!.charAt(0).toUpperCase();

// Keep the answer in its original slot, replacing ambiguous distractors.
function choices(items: string[], answer: string, initial: string, pictures: boolean) {
  const options = pictures
    ? [
        'animal.bear',
        'animal.cat',
        'animal.dog',
        'nature.sun',
        'food.apple',
        'animal.fox',
        'animal.pig',
      ]
    : [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'];
  return items.map((item) => {
    if (item === answer) return pictures ? item : initial;
    const candidate = pictures ? item : phrases[item]!;
    if (
      (pictures ? first(candidate) : candidate) !== initial &&
      !items.some((other) => other !== item && !pictures && phrases[other] === candidate)
    )
      return candidate;
    const i = options.findIndex(
      (x) =>
        (pictures ? first(x) : x) !== initial &&
        !items.some((y) => (pictures ? y : phrases[y]) === x),
    );
    if (i < 0) throw new Error('No unique distractor for ' + answer);
    return options.splice(i, 1)[0]!;
  });
}
export function englishBoard(game: Activity): Activity {
  const p = { ...game.params };
  if (game.engine === 'words') {
    const syllables = parts[String(p.word)]!;
    p.syllables = syllables;
    p.word = syllables.join('');
  }
  if (game.engine === 'letters' && p.mode === 'find') {
    const target = String(p.target);
    const grid = p.grid as string[];
    const unique = [...new Set(grid)];
    const mapped = choices(unique, target, phrases[target]!, false);
    p.grid = grid.map((x) => mapped[unique.indexOf(x)]);
    p.target = phrases[target];
  }
  if (typeof p.prompt === 'string') p.prompt = translatePrompt(p.prompt);
  if (Array.isArray(p.orders))
    p.orders = (p.orders as { title: string }[]).map((o) => ({
      ...o,
      title: translatePrompt(o.title),
    }));
  if (
    Array.isArray(p.rounds) &&
    ['letters', 'semantic-choice', 'discovery'].includes(game.engine)
  )
    p.rounds = (
      p.rounds as {
        prompt?: string;
        clue?: string;
        explanation?: string;
        letter?: string;
        sign?: string;
        choices: string[];
        asset: string;
        answer: string;
      }[]
    ).map((round) => {
      if (typeof round !== 'object' || Array.isArray(round)) return round;
      const r = { ...round };
      for (const key of ['prompt', 'clue', 'explanation'] as const)
        if (typeof r[key] === 'string') r[key] = translatePrompt(r[key]);
      if (r.letter) {
        const letter = first(r.asset);
        r.choices = choices(r.choices, r.letter, letter, false);
        r.letter = letter;
      }
      if (r.sign) {
        r.sign = first(r.answer);
        r.choices = choices(r.choices, r.answer, r.sign, true);
      }
      return r;
    });
  return { ...game, params: p };
}
