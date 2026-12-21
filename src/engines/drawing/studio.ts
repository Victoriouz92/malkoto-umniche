import { english } from '@/i18n/language';
export const studios: Record<
  string,
  { backdrop: string; prop: string; x: number; y: number; tool: string }
> = {
  'nature.mushroom': { backdrop: 'wood', prop: 'nature.leaf', x: 16, y: 77, tool: (english ? "Hats" : 'Шапки') },
  'animal.owl': { backdrop: 'night', prop: 'animal.owl', x: 70, y: 76, tool: (english ? "Stars" : 'Звездички') },
  'vehicle.airplane': {
    backdrop: 'sky',
    prop: 'nature.cloud',
    x: 24,
    y: 22,
    tool: (english ? "Air trace" : 'Въздушна следа'),
  },
  'food.apple': { backdrop: 'orchard', prop: 'nature.tree', x: 50, y: 50, tool: (english ? "Apples" : 'Ябълки') },
  'nature.tree': { backdrop: 'orchard', prop: 'nature.tree', x: 50, y: 54, tool: (english ? "Leaves" : 'Листа') },
  'animal.fox': { backdrop: 'wood', prop: 'animal.fox', x: 17, y: 22, tool: (english ? "Paws" : 'Лапички') },
  'nature.flower': { backdrop: 'meadow', prop: 'nature.leaf', x: 46, y: 82, tool: (english ? "Spirals" : 'Спирали') },
  'vehicle.tractor': {
    backdrop: 'field',
    prop: 'nature.sun',
    x: 80,
    y: 20,
    tool: (english ? "Double track" : 'Двойна следа'),
  },
  'animal.duck': { backdrop: 'pond', prop: 'animal.duck', x: 20, y: 60, tool: (english ? "Ducks" : 'Патета') },
  'nature.cloud': { backdrop: 'sky', prop: 'nature.cloud', x: 50, y: 20, tool: (english ? "Drops" : 'Капки') },
  'nature.leaf': {
    backdrop: 'mirror',
    prop: 'nature.leaf',
    x: 50,
    y: 15,
    tool: (english ? "Mirror brush" : 'Огледална четка'),
  },
  'animal.whale': { backdrop: 'sea', prop: 'animal.whale', x: 53, y: 75, tool: (english ? "Fountain" : 'Фонтан') },
  'food.grapes': { backdrop: 'vine', prop: 'nature.leaf', x: 52, y: 20, tool: (english ? "Grains" : 'Зрънца') },
  'animal.hedgehog': {
    backdrop: 'wood',
    prop: 'animal.hedgehog',
    x: 50,
    y: 65,
    tool: (english ? "Spikes" : 'Бодлички'),
  },
};

// Each stamp lives in local coordinates so changing brush size preserves its shape.
export function stamp(
  ctx: CanvasRenderingContext2D,
  id: string,
  x: number,
  y: number,
  width: number,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(0.7 + width / 28, 0.7 + width / 28);
  ctx.lineWidth = 2.5;
  const dot = (a: number, b: number, r: number) => {
    ctx.beginPath();
    ctx.arc(a, b, r, 0, Math.PI * 2);
    ctx.fill();
  };
  const curve = (d: string, fill = false) => {
    const path = new Path2D(d);
    if (fill) ctx.fill(path);
    else ctx.stroke(path);
  };
  switch (id) {
    case 'animal.owl':
      curve('M0 -12L3 -3L12 0L3 3L0 12L-3 3L-12 0L-3 -3Z', true);
      break;
    case 'animal.fox':
      dot(0, 4, 5);
      dot(-7, -2, 2.4);
      dot(0, -6, 2.7);
      dot(7, -2, 2.4);
      break;
    case 'food.apple':
      dot(-3, 1, 7);
      dot(3, 1, 7);
      curve('M0 -5Q0 -12 6 -12');
      break;
    case 'nature.tree':
      curve('M-9 7Q-12 -7 10 -9Q8 10 -9 7Z', true);
      curve('M-10 9L0 0');
      break;
    case 'nature.cloud':
      curve('M0 -10Q-12 8 0 9Q12 8 0 -10Z', true);
      break;
    case 'animal.hedgehog':
      curve('M-5 5L-2 -10L5 5Z', true);
      break;
    case 'nature.mushroom':
      curve('M-14 3C-14 -14 14 -14 14 3Z', true);
      curve('M0 3V11');
      break;
    case 'animal.duck':
      dot(-5, -5, 5);
      curve('M-8 -5L-15 -3L-8 -1ZM-9 0Q-5 17 12 -2Q5 1 -9 0', true);
      break;
    case 'nature.flower':
      curve('M0 0C4 -4 6 6 0 6C-11 6 -10 -10 1 -10C12 -10 14 9 2 12');
      break;
    case 'animal.whale':
      curve('M0 9Q0 -14 -11 -5M0 9Q1 -12 12 -7');
      break;
    case 'vehicle.airplane':
      dot(0, 0, 4);
      dot(-8, 2, 2);
      dot(7, -2, 2);
      break;
    default:
      dot(0, 0, 8);
  }
  ctx.restore();
}
