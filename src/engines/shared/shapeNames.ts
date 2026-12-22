import { english } from '@/i18n/language';
/**
 * Имената на формите и цветовете — БЕЗ React.
 *
 * Схемите на двигателите ги внасят, а те се четат от Node във валидатора.
 * Рисуването на самата форма живее в `Shape.tsx`.
 */

export const SHAPES = [
  'circle',
  'square',
  'triangle',
  'rectangle',
  'oval',
  'diamond',
  'star',
  'heart',
  'pentagon',
  'hexagon',
] as const;

export type ShapeName = (typeof SHAPES)[number];

/** Цветовете идват от палитрата на моливите — същите, които детето познава. */
export const SHAPE_COLORS = [
  'red',
  'orange',
  'yellow',
  'green',
  'teal',
  'blue',
  'purple',
  'pink',
  'brown',
  'grey',
] as const;

export type ShapeColor = (typeof SHAPE_COLORS)[number];

export const SHAPE_LABEL: Record<ShapeName, string> = {
  circle: (english ? "circle" : 'кръг'),
  square: (english ? "square" : 'квадрат'),
  triangle: (english ? "triangle" : 'триъгълник'),
  rectangle: (english ? "rectangle" : 'правоъгълник'),
  oval: (english ? "oval" : 'овал'),
  diamond: (english ? "diamond" : 'ромб'),
  star: (english ? "star" : 'звезда'),
  heart: (english ? "heart" : 'сърце'),
  pentagon: (english ? "pentagon" : 'петоъгълник'),
  hexagon: (english ? "hexagon" : 'шестоъгълник'),
};

export const COLOR_LABEL: Record<ShapeColor, string> = {
  red: (english ? "red" : 'червено'),
  orange: (english ? "orange" : 'оранжево'),
  yellow: (english ? "yellow" : 'жълто'),
  green: (english ? "green" : 'зелено'),
  teal: (english ? "blue-green" : 'синьо-зелено'),
  blue: (english ? "blue" : 'синьо'),
  purple: (english ? "purple" : 'лилаво'),
  pink: (english ? "pink" : 'розово'),
  brown: (english ? "brown" : 'кафяво'),
  grey: (english ? "gray" : 'сиво'),
};

export function shapeLabel(shape: ShapeName, color: ShapeColor): string {
  return `${SHAPE_LABEL[shape]}, ${COLOR_LABEL[color]}`;
}
