import { english } from '@/i18n/language';
import type { Category } from './schema/constants';

/** Ownership follows the learning task, never the decorative animal or object. */
export const CATEGORY_IDENTITY: Record<Category, { name: string; purpose: string }> = {
  puzzles: { name: (english ? "Explorers’ Club" : 'Клуб на откривателите'), purpose: (english ? "We search, connect and solve logical riddles." : 'Търсим, свързваме и разгадаваме логически загадки.') },
  memory: { name: (english ? "Memory Masters" : 'Малки майстори на паметта'), purpose: (english ? "Match pairs, remember patterns and find hidden surprises." : 'Откриваме двойки, помним редици и разгадаваме какво се е скрило.') },
  numbers: { name: (english ? "Number Lab" : 'Лаборатория за числа'), purpose: (english ? "Count, compare and try your first sums." : 'Броим, сравняваме количества и откриваме как се събират.') },
  letters: { name: (english ? "Letter Adventures" : 'Приключения с буквите'), purpose: (english ? "We recognize letters, we connect them to sound, and we build words." : 'Разпознаваме букви, свързваме ги със звукове и строим думи.') },
  colors: { name: (english ? "Art Studio" : 'Ателие на въображението'), purpose: (english ? "Draw, color and make your mark." : 'Рисуваме, оцветяваме и оставяме своя цветна следа.') },
  shapes: { name: (english ? "Little Builders" : 'Работилница за малки строители'), purpose: (english ? "Compare sizes and build pictures from shapes." : 'Сравняваме размери и строим картинки от геометрични части.') },
  animals: { name: (english ? "Nature Detectives" : 'Изследователи на природата'), purpose: (english ? "Discover animal sounds and habitats." : 'Откриваме кой как звучи и къде живее.') },
  vehicles: { name: (english ? "Little Travelers" : 'Малки пътешественици'), purpose: (english ? "Build roads and explore ways to travel." : 'Свързваме пътища и откриваме кой с какво пътува.') },
  food: { name: (english ? "Market Helpers" : 'Малки помощници на пазара'), purpose: (english ? "Shop with a list and learn where food comes from." : 'Пазаруваме по списък и научаваме откъде идва храната.') },
};

const OWNERS: Readonly<Record<string, Category>> = {
  garden: 'food',
  rhythm: 'memory',
  'route-program': 'vehicles',
  puzzle: 'puzzles', matching: 'puzzles', maze: 'puzzles', pattern: 'puzzles',
  'odd-one-out': 'puzzles', 'spot-difference': 'puzzles', 'connect-dots': 'puzzles',
  memory: 'memory', counting: 'numbers', math: 'numbers',
  letters: 'letters', words: 'letters', coloring: 'colors', drawing: 'colors',
  'shape-builder': 'shapes', sequencing: 'shapes', shopping: 'food', 'road-builder': 'vehicles',
};

export function categoryOwner(engine: string, params: unknown): Category | undefined {
  if (engine === 'compare') {
    const mode = params && typeof params === 'object' && 'mode' in params ? params.mode : undefined;
    return mode === 'count' ? 'numbers' : 'shapes';
  }
  return OWNERS[engine];
}

export function sameSessionFamily(
  first: { category: string; engine: string; params?: Record<string, unknown> },
  next: { category: string; engine: string; params?: Record<string, unknown> },
): boolean {
  return first.category === next.category && first.engine === next.engine &&
    first.params?.mode === next.params?.mode;
}
