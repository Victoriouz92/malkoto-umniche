import type { Activity } from './schema/activity';

export const styleNames = {
  mailbox:'Поща за букви',
  torch:'С фенерче',
  magnet:'Буквен магнит',
  remix: 'Поправи ритъма',
  pond: 'Скокове по листата',
  wheel: 'Цветна въртележка',
  radio: 'Звуково радио',
  outline: 'Първо мястото',
  lantern: 'Светлинен кръг',
  crew: 'Събери отбора',
  spell: 'Буква по буква',
  beads: 'Сметало',
  keys: 'Търси ключове',
  hunt: 'Търси по памет',
  swap: 'Размени местата',
  balloon: 'Буквени балони',
  print: 'Шарки и цветове',
  collect: 'Събери точния брой',
  shadow: 'Театър на сенките',
  halves: 'Половинки',
  train: 'Буквен влак',
  locate: 'Къде се скри?',
  garage: 'Гараж',
  serve: 'Сервирай',
} as const;

// Keep the cover, filter and actual rules in sync without changing saved activity IDs.
export function playStyle(activity: Activity): keyof typeof styleNames | undefined {
  const { engine, params, ageMin, category, themes, id } = activity;
  const expedition = id.startsWith('expedition-');
  switch (engine) {
    case 'rhythm':
      return expedition ? 'remix' : undefined;
    case 'sound-match':
      return expedition ? 'radio' : undefined;
    case 'shape-builder':
      return expedition && ageMin === 6 ? 'outline' : undefined;
    case 'puzzle':
      return expedition && !['garden', 'farm'].includes(themes[0]!) ? 'lantern' : undefined;
    case 'odd-one-out':
      return expedition ? 'crew' : undefined;
    case 'words':
      return expedition && ageMin === 6 && String(params.word).length <= 6
        ? 'spell'
        : undefined;
    case 'math':
      return expedition ? 'beads' : undefined;
    case 'maze':
      return expedition && ageMin >= 5 ? 'keys' : undefined;
    case 'memory':
      return expedition && (!params.mode || params.mode === 'pairs') ? 'hunt' : undefined;
    case 'sequencing':
      return expedition && ageMin >= 5 ? 'swap' : undefined;
    case 'letters':
      if(['letters-find-r','expedition-letters-5-43','letters-find-d'].includes(id)&&params.mode==='find')return 'magnet';
      if (
        id.startsWith('early-letters') &&
        ['А', 'В', 'Д', 'К', 'О', 'С'].includes(String(params.target))
      )
        return 'pond';
      if (params.mode !== 'find') return;
      return ageMin === 2 ? 'balloon' : ageMin === 3 && expedition ? 'train' : undefined;
    case 'coloring':
      if (
        [
          'coloring-apple',
          'coloring-car',
          'coloring-frog',
          'coloring-cat',
          'coloring-bus',
          'coloring-duck',
        ].includes(id)
      )
        return 'wheel';
      return expedition ? 'print' : undefined;
    case 'counting':
      if (['early-numbers-01', 'early-numbers-03', 'early-numbers-04'].includes(id))
        return 'collect';
      return expedition && ['food', 'farm'].includes(themes[0]!) ? 'collect' : undefined;
    case 'matching':
      return params.rightMode === 'silhouette' ? 'shadow' : expedition ? 'halves' : undefined;
    case 'discovery':
      if(category==='letters'&&['garden','forest'].includes(themes[0]!)&&params.mode==='match')return 'mailbox';
      if(category==='memory'&&themes[0]==='forest'&&params.mode==='recall')return 'torch';
      if (category === 'memory' && ['vehicles', 'food'].includes(themes[0]!)) return 'locate';
      if (category === 'vehicles') return 'garage';
      if (
        category === 'food' &&
        !['expedition-food-2-01', 'expedition-food-2-07', 'expedition-food-2-12'].includes(id)
      )
        return 'serve';
  }
}
