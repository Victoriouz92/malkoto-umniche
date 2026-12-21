import { english } from '@/i18n/language';
import type { Activity } from './schema/activity';

export const styleNames = {
  mailbox:(english ? "Mail for letters" : 'Поща за букви'),
  torch:(english ? "With a flashlight" : 'С фенерче'),
  magnet:(english ? "Letter magnet" : 'Буквен магнит'),
  remix: (english ? "Fix the rhythm." : 'Поправи ритъма'),
  pond: (english ? "Jumping on the leaves" : 'Скокове по листата'),
  wheel: (english ? "Colorful carousel" : 'Цветна въртележка'),
  radio: (english ? "Sound Radio" : 'Звуково радио'),
  outline: (english ? "First place" : 'Първо мястото'),
  lantern: (english ? "Light Circle" : 'Светлинен кръг'),
  crew: (english ? "Gather the team." : 'Събери отбора'),
  spell: (english ? "Letter by letter" : 'Буква по буква'),
  beads: (english ? "Abacus" : 'Сметало'),
  keys: (english ? "Look for keys." : 'Търси ключове'),
  hunt: (english ? "Search by memory" : 'Търси по памет'),
  swap: (english ? "Exchange places" : 'Размени местата'),
  balloon: (english ? "Letter balloons" : 'Буквени балони'),
  print: (english ? "Patterns and colors" : 'Шарки и цветове'),
  collect: (english ? "Collect the right number" : 'Събери точния брой'),
  shadow: (english ? "Theatre of Shadows" : 'Театър на сенките'),
  halves: (english ? "Halves" : 'Половинки'),
  train: (english ? "Letter train" : 'Буквен влак'),
  locate: (english ? "Where is it hiding?" : 'Къде се скри?'),
  garage: (english ? "Garage" : 'Гараж'),
  serve: (english ? "Serve" : 'Сервирай'),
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
        [(english ? "A" : 'А'), (english ? "V" : 'В'), (english ? "D" : 'Д'), (english ? "K" : 'К'), (english ? "O" : 'О'), (english ? "S" : 'С')].includes(String(params.target))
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
