import type { Activity } from './schema/activity';

export const styleNames = {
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
    case 'memory':
      return expedition && (!params.mode || params.mode === 'pairs') ? 'hunt' : undefined;
    case 'sequencing':
      return expedition && ageMin >= 5 ? 'swap' : undefined;
    case 'letters':
      if (params.mode !== 'find') return;
      return ageMin === 2 ? 'balloon' : ageMin === 3 && expedition ? 'train' : undefined;
    case 'coloring':
      return expedition ? 'print' : undefined;
    case 'counting':
      return expedition && ['food', 'farm'].includes(themes[0]!) ? 'collect' : undefined;
    case 'matching':
      return params.rightMode === 'silhouette' ? 'shadow' : expedition ? 'halves' : undefined;
    case 'discovery':
      if (category === 'memory' && ['vehicles', 'food'].includes(themes[0]!)) return 'locate';
      if (category === 'vehicles') return 'garage';
      if (category === 'food') return 'serve';
  }
}
