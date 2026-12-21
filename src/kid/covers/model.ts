import { english } from '@/i18n/language';
import { BLUEPRINTS } from '@/engines/shape-builder/blueprints';
import type { BlueprintId, BuildingPiece } from '@/engines/shape-builder/blueprints';
/** Pure cover descriptions: reusable by the UI and the catalogue checker. */
export type CoverSource = { id: string; engine: string; assets: readonly string[]; params: unknown };
export type Picture = { kind: 'player'; value: 'drum' | 'bell' | 'rest' } | { kind: 'asset'; value: string } | { kind: 'text'; value: string } |
  { kind: 'shape'; value: string; color: string };
export type CoverItem = { picture: Picture; x: number; y: number; size: number; muted?: boolean; rotation?: number };
export type CoverModel = {
  layout: string;
  items: CoverItem[];
  caption: string;
  path: string;
  palette: number;
};
export const record = (value: unknown): Record<string, unknown> =>
  value !== null && typeof value === 'object' ? value as Record<string, unknown> : {};
const array = (value: unknown): unknown[] => Array.isArray(value) ? value : [];
const str = (value: unknown, fallback = ''): string => typeof value === 'string' ? value : fallback;
const num = (value: unknown, fallback = 1): number => typeof value === 'number' ? value : fallback;
const text = (value: string): Picture => ({ kind: 'text', value });
const asset = (value: string): Picture => ({ kind: 'asset', value });
function picture(value: unknown): Picture {
  if (typeof value === 'string') return value.includes('.') ? asset(value) : text(value);
  const token = record(value);
  if (token.kind === 'shape') return { kind: 'shape', value: str(token.shape), color: str(token.color, 'teal') };
  return asset(str(token.id ?? token.asset));
}

/** Each scene uses the actual rules/objects; no unrelated fallback animals. */
export function describeCover(source: CoverSource, palette: number): CoverModel {
  const p = record(source.params);
  const rounds = array(p.rounds).map(record);
  const first = rounds[0] ?? {};
  const model: CoverModel = { layout: source.engine, items: [], caption: '', path: '', palette };
  const put = (pic: Picture, x: number, y: number, size: number, muted = false) =>
    model.items.push({ picture: pic, x, y, size, muted });
  const row = (values: unknown[], y = 77, size = 48) => values.forEach((v, i) =>
    put(picture(v), 150 + (i - (values.length - 1) / 2) * (size + 10), y, size));

  switch (source.engine) {
    case 'discovery': {
      const examples = array(first.examples);
      row(examples, 59, 56);
      row(array(first.choices).slice(0, 4), 127, 30);
      if (first.sign) put(text(str(first.sign)), 245, 47, 50);
      model.caption = p.mode === 'recall' ? (english ? "Look, hide and remember." : 'Виж, скрий и си спомни')
        : p.mode === 'group' ? str(first.clue) : (english ? "Find the same picture" : 'Открий същата картинка');
      break;
    }
    case 'adventure': {
      const level = num(p.level);
      const marks = ['↻', '✦', '⚖', '✉', '✿', '◀▶', '◉', '⚑', '●●'];
      const modes = ['turn','glow','balance','post','bloom','mirror','safari','ride','share'];
      const images = source.assets;
      put(asset(images[(level-1)%images.length]!), 105, 78, 92);
      put(text(marks[modes.indexOf(str(p.mode))]!), 207, 78, 57);
      model.caption = (english ? "Adventure · " : 'Приключение · ') + level;
      break;
    }
    case 'garden': {
      put(asset(str(p.crop)), 144, 77, 78);
      put(text('☀'), 230, 47, 44);
      put(text('💧'), 62, 105, 42);
      model.caption = p.mode === 'grow' ? (english ? "Water and watch" : 'Полей и наблюдавай') :
        p.factor === 'light' ? (english ? "Compare the sun and the shadow" : 'Сравни слънце и сянка') : (english ? "Compare with and without water" : 'Сравни със и без вода');
      break;
    }
    case 'rhythm': {
      const beats = array(array(p.rounds)[0]);
      put({ kind: 'player', value: 'drum' }, 93, 46, 74);
      put(text('♫'), 150, 42, 34);
      put({ kind: 'player', value: 'bell' }, 207, 46, 74);
      beats.forEach((beat, i) => {
        if (beat === 'drum' || beat === 'bell' || beat === 'rest')
          put({ kind: 'player', value: beat }, 150 + (i - (beats.length - 1) / 2) * 32, 111, 30);
      });
      model.caption = (english ? `${beats.length} steps · sounds${array(p.choices).includes('rest') ? (english ? " and pauses" : ' и паузи') : ''}` : `${beats.length} стъпки · звуци${array(p.choices).includes('rest') ? ' и паузи' : ''}`);
      break;
    }
    case 'route-program': {
      const mission = record(array(p.missions)[0]);
      const size = num(mission.size, 3);
      const cell = (position: unknown): [number, number] => [
        98 + (num(position, 0) % size) * (104 / (size - 1)),
        33 + Math.floor(num(position, 0) / size) * (104 / (size - 1)),
      ];
      for (const blocked of array(mission.blocks)) put(text('◆'), ...cell(blocked), 20, true);
      if (mission.stop !== undefined) put(text('★'), ...cell(mission.stop), 26);
      put(asset('vehicle.train'), ...cell(mission.start), 42);
      put(text('⚑'), ...cell(mission.goal), 34);
      model.caption = (english ? `Plan route · ${num(mission.size)} × ${num(mission.size)}` : `Планирай маршрут · ${num(mission.size)} × ${num(mission.size)}`);
      break;
    }
    case 'shopping': {
      const order = record(array(p.orders)[0]);
      const items = array(order.items).map(record);
      items.forEach((item, i) => {
        put(asset(str(item.asset)), 90 + i * 110, 70, 63);
        put(text(`×${num(item.count)}`), 90 + i * 110, 124, 29);
      });
      model.caption = (english ? "Shop from the list" : 'Напълни кошницата по списък');
      break;
    }
    case 'road-builder':
      model.path = array(array(p.paths)[0]).map((cell, i) =>
        (i ? 'L' : 'M') + (75 + (Number(cell) % 3) * 75) + ' ' + (42 + Math.floor(Number(cell) / 3) * 35)).join(' ');
      put(asset(str(p.vehicle)), 51, 106, 47);
      put(text('⚑'), 251, 93, 36);
      model.caption = (english ? "Rotate and connect the road" : 'Завърти и свържи пътя');
      break;
    case 'counting': {
      const n = num(first.count);
      const columns = Math.min(5, n);
      for (let i = 0; i < n; i++) put(asset(str(first.asset)),
        113 + ((i % columns) - (columns - 1) / 2) * 33, n > 5 ? 57 + Math.floor(i / columns) * 38 : 78, 31);
      put(text(String(n)), 248, 78, 52);
      model.caption = (english ? "Count and choose" : 'Преброй и избери');
      break;
    }
    case 'memory': {
      const items = array(p.items).map(String);
      if (p.mode && p.mode !== 'pairs') {
        row([items[0], p.mode === 'missing' ? '?' : items[1], items[2]], 70, 48);
        put(text(p.mode === 'reverse' ? '←' : p.mode === 'missing' ? '?' : '→'), 150, 126, 30);
        model.caption = (english ? `${p.mode === 'missing' ? (english ? "Who's hiding?" : 'Кой се скри?') : p.mode === 'reverse' ? (english ? "Backwards" : 'Отзад напред') : (english ? "Remember the order." : 'Запомни реда')} · ${num(p.length)} pictures` : `${p.mode === 'missing' ? 'Кой се скри?' : p.mode === 'reverse' ? 'Отзад напред' : 'Запомни реда'} · ${num(p.length)} картинки`);
        break;
      }
      const sample = items[0] ?? '';
      [70, 150, 230].forEach((x, i) => put(i === 2 ? text('?') : asset(sample), x, 77, 54));
      model.caption = (english ? `${items.length} pairs` : `${items.length} двойки`);
      // Show another real card to distinguish themed sets with the same first card.
      if (items[1]) put(asset(items[1]), 246, 128, 24);
      break;
    }
    case 'letters':
      if (p.mode === 'find') {
        const target = str(p.target);
        const others = [...new Set(array(p.grid).map(String))].filter(v => v !== target).slice(0, 2);
        row([others[0] ?? target, target, others[1] ?? target], 77, 48);
        model.caption = (english ? `Discover ${target}` : `Открий ${target}`);
      } else {
        put(asset(str(first.asset)), 99, 76, 79);
        put(text(str(first.letter)), 217, 76, 60);
        model.caption = (english ? "Which letter does it start with?" : 'С коя буква започва?');
      }
      break;
    case 'math':
      row([String(first.a), p.op === 'sub' ? '−' : '+', String(first.b)], 75, 45);
      if (first.asset) put(asset(str(first.asset)), 150, 126, 29);
      model.caption = p.op === 'sub' ? (english ? "How many to go?" : 'Колко остават?') : (english ? "How many are there?" : 'Колко са общо?');
      break;
    case 'words':
      put(asset(str(p.picture)), 150, 56, 68);
      row(array(p.syllables), 120, 38);
      model.caption = (english ? "Put the word together." : 'Сглоби думата');
      break;
    case 'matching': {
      const pair = record(array(p.pairs)[0]);
      put(asset(str(pair.left)), 77, 77, 62);
      put(text('↔'), 150, 77, 30);
      put(asset(str(pair.right)), 224, 77, 62, p.rightMode === 'silhouette');
      model.caption = (english ? `${p.rightMode === 'silhouette' ? (english ? "Discover the Shadow" : 'Открий сянката') : (english ? "Connect." : 'Свържи')} · ${array(p.pairs).length} pairs` : `${p.rightMode === 'silhouette' ? 'Открий сянката' : 'Свържи'} · ${array(p.pairs).length} двойки`);
      break;
    }
    case 'compare': {
      const left = record(first.left), right = record(first.right);
      if (p.mode === 'count') {
        for (const [side, cx] of [[left, 77], [right, 222]] as const) {
          const n = num(side.count);
          for (let i = 0; i < n; i++) put(picture(side.token), cx + ((i % 3) - 1) * 27,
            54 + Math.floor(i / 3) * 27, 26);
        }
      } else {
        put(picture(left.token), 80, 78, 80 * num(record(left.token).scale));
        put(picture(right.token), 219, 78, 80 * num(record(right.token).scale));
      }
      put(text('?'), 150, 76, 25);
      model.caption = p.mode === 'count'
        ? (p.ask === 'less' ? (english ? "Which side has fewer?" : 'Къде са по-малко?') : (english ? "Which side has more?" : 'Къде са повече?'))
        : (p.ask === 'less' ? (english ? "Which is smaller?" : 'Кое е по-малко?') : (english ? "What's bigger?" : 'Кое е по-голямо?'));
      break;
    }
    case 'pattern': {
      const seq = array(p.sequence);
      row(seq.slice(0, 4).map((v, i) => i === Math.min(num(p.gapIndex, seq.length - 1), 3) ? '?' : v), 80, 44);
      model.caption = (english ? "Continue the sequence" : 'Продължи редицата');
      break;
    }
    case 'sequencing': {
      const items = array(p.items).slice(0, 4);
      items.forEach((v, i) => put(picture(v), 63 + i * 58, 80, 62 * num(record(v).scale)));
      model.caption = p.kind === 'size-desc' ? (english ? "From big to small" : 'От голямо към малко') : (english ? "From small to large" : 'От малко към голямо');
      break;
    }
    case 'odd-one-out': {
      const items = array(p.items);
      const oddIndex = num(p.oddIndex, 0);
      // Always include the outlier, even when it is beyond the preview limit.
      const shown = items.slice(0, 4);
      if (oddIndex >= 4) shown[3] = items[oddIndex];
      shown.forEach((v, i) => put(picture(v), 150 + (i - (shown.length - 1) / 2) * 54, 80, 44 * num(record(v).scale)));
      model.caption = (english ? "Odd one out" : 'Открий различното');
      break;
    }
    case 'coloring':
      put(asset(str(p.lineart)), 150, 75, 104);
      array(p.palette).slice(0, 6).forEach((color, i) =>
        put({ kind: 'shape', value: 'circle', color: str(color) }, 78 + i * 29, 148, 15));
      model.caption = (english ? "Color in your own way" : 'Оцвети по свой начин');
      break;
    case 'drawing':
      model.path = 'M55 104 Q75 22 113 88 T182 70 T245 53';
      if (p.reference) put(asset(str(p.reference)), 155, 60, 72);
      model.caption = str(p.prompt, (english ? "Your little studio." : 'Твоето малко ателие'));
      break;
    case 'maze':
      model.path = 'M65 104 H105 V' + (40 + num(p.seed) % 22) + ' H165 V108 H231 V63';
      put(asset(str(p.travellerAsset)), 57, 111, 42);
      put(asset(str(p.goalAsset)), 232, 47, 44);
      model.caption = (english ? `Find the way · ${num(p.cols)} × ${num(p.rows)}` : `Намери пътя · ${num(p.cols)} × ${num(p.rows)}`);
      break;
    case 'tracing':
    case 'connect-dots': {
      const pts = array(p.points).map(record);
      model.path = pts.map((v, i) => `${i ? 'L' : 'M'}${45 + num(v.x) * 2.1} ${20 + num(v.y) * 1.12}`).join(' ');
      if (source.engine === 'tracing') put(text(str(p.guide)), 259, 115, 28);
      model.caption = source.engine === 'tracing' ? (english ? "Trace" : 'Следвай линията') : (english ? `Connect ${pts.length} dots` : `Свържи ${pts.length} точки`);
      break;
    }
    case 'sorting':
      row(array(p.bins).map(v => record(v).asset), 77, 52);
      model.caption = (english ? "Everything in place." : 'Всяко нещо на мястото си');
      break;
    case 'sound-match':
      row(array(first.choices).slice(0, 3), 78, 60);
      put(text('♪'), 252, 42, 32);
      model.caption = (english ? `Listen and guess · ${array(first.choices).length} choice` : `Чуй и познай · ${array(first.choices).length} избора`);
      break;
    case 'shape-builder': {
      const key = str(p.blueprint,source.id);
      const blueprint = Object.hasOwn(BLUEPRINTS,key) ? BLUEPRINTS[key as BlueprintId] : undefined;
      if (blueprint) {
        if (p.blueprint === 'flower') model.path = 'M150 69V135';
        blueprint.pieces.forEach((piece: BuildingPiece) => model.items.push({
          picture: { kind: 'shape', value: piece.shape, color: piece.color },
          x: 85 + piece.x * 1.3, y: 14 + piece.y * 1.3, size: piece.size * 1.3,
          rotation: piece.rotation ?? 0,
        }));
      } else row(array(p.model), 79, 48);
      model.caption = blueprint ? (english ? "Build " : 'Построй ') + blueprint.label : (english ? "Build with shapes" : 'Построй от форми');
      break;
    }
    case 'semantic-choice':
      row(array(first.choices).slice(0, 3), 77, 62);
      model.caption = str(first.prompt);
      break;
    case 'spot-difference':
      row(array(p.targets).slice(0, 3).map(v => record(v).id), 77, 58);
      model.caption = (english ? "Discover Hidden Treasures" : 'Открий скритите съкровища');
      break;
    default:
      row(source.assets.slice(0, 3), 78, 60);
      model.caption = (english ? "Arrange the image" : 'Подреди картинката');
  }
  return model;
}
