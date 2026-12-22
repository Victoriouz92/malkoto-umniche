import { english } from '@/i18n/language';
/** The same assembly coordinates drive the game and its catalogue preview. */
export type BuildingPiece = {
  shape: 'square' | 'triangle' | 'circle' | 'heart' | 'star';
  color: string;
  x: number;
  y: number;
  size: number;
  rotation?: number;
};
export const BLUEPRINTS = {
  'expedition-shapes-4-22': {
    label: (english ? "hot-air balloon" : 'балон с кош'),
    pieces: [
      { shape: 'heart', color: 'pink', x: 50, y: 34, size: 66 },
      { shape: 'square', color: 'orange', x: 50, y: 75, size: 28 },
      { shape: 'circle', color: 'yellow', x: 50, y: 34, size: 24 },
    ],
  },
  'expedition-shapes-5-06': {
    label: (english ? "starfish" : 'звездна рибка'),
    pieces: [
      { shape: 'triangle', color: 'orange', x: 20, y: 53, size: 35, rotation: 90 },
      { shape: 'circle', color: 'teal', x: 56, y: 52, size: 60 },
      { shape: 'star', color: 'yellow', x: 61, y: 45, size: 23 },
      { shape: 'triangle', color: 'red', x: 46, y: 68, size: 26, rotation: 165 },
    ],
  },
  'expedition-shapes-5-18': {
    label: (english ? "wagon with a gift" : 'вагонче с подарък'),
    pieces: [
      { shape: 'heart', color: 'red', x: 50, y: 29, size: 49 },
      { shape: 'square', color: 'blue', x: 50, y: 56, size: 47 },
      { shape: 'circle', color: 'orange', x: 27, y: 78, size: 24 },
      { shape: 'circle', color: 'orange', x: 73, y: 78, size: 24 },
    ],
  },
  'expedition-shapes-6-02': {
    label: (english ? "heart castle" : 'замък на обичта'),
    pieces: [
      { shape: 'triangle', color: 'purple', x: 29, y: 23, size: 45 },
      { shape: 'square', color: 'pink', x: 29, y: 59, size: 39 },
      { shape: 'heart', color: 'red', x: 29, y: 57, size: 25 },
      { shape: 'triangle', color: 'red', x: 69, y: 34, size: 40 },
      { shape: 'square', color: 'orange', x: 69, y: 66, size: 35 },
    ],
  },
  'expedition-shapes-6-07': {
    label: (english ? "town at night" : 'нощен град'),
    pieces: [
      { shape: 'square', color: 'blue', x: 28, y: 64, size: 42 },
      { shape: 'square', color: 'teal', x: 70, y: 68, size: 34 },
      { shape: 'triangle', color: 'orange', x: 28, y: 28, size: 46 },
      { shape: 'triangle', color: 'purple', x: 70, y: 39, size: 39 },
      { shape: 'star', color: 'yellow', x: 70, y: 14, size: 22 },
    ],
  },
  'expedition-shapes-6-15': {
    label: (english ? "magic crown" : 'вълшебна корона'),
    pieces: [
      { shape: 'star', color: 'orange', x: 21, y: 36, size: 33 },
      { shape: 'star', color: 'yellow', x: 50, y: 21, size: 37 },
      { shape: 'star', color: 'orange', x: 79, y: 36, size: 33 },
      { shape: 'heart', color: 'pink', x: 50, y: 59, size: 67 },
      { shape: 'square', color: 'purple', x: 50, y: 58, size: 21, rotation: 45 },
    ],
  },
  house: {
    label: (english ? "house" : 'къщичка'),
    pieces: [
      { shape: 'square', color: 'yellow', x: 50, y: 59, size: 48 },
      { shape: 'triangle', color: 'red', x: 50, y: 30, size: 61 },
      { shape: 'square', color: 'teal', x: 50, y: 73, size: 18 },
      { shape: 'square', color: 'blue', x: 35, y: 52, size: 13 },
      { shape: 'square', color: 'blue', x: 65, y: 52, size: 13 },
    ],
  },
  rocket: {
    label: (english ? "rocket" : 'ракета'),
    pieces: [
      { shape: 'triangle', color: 'orange', x: 50, y: 82, size: 29, rotation: 180 },
      { shape: 'triangle', color: 'red', x: 32, y: 67, size: 33 },
      { shape: 'triangle', color: 'red', x: 68, y: 67, size: 33 },
      { shape: 'square', color: 'teal', x: 50, y: 53, size: 41 },
      { shape: 'triangle', color: 'red', x: 50, y: 24, size: 47 },
      { shape: 'circle', color: 'blue', x: 50, y: 48, size: 20 },
    ],
  },
  flower: {
    label: (english ? "flower" : 'цвете'),
    pieces: [
      { shape: 'heart', color: 'green', x: 64, y: 74, size: 31, rotation: 45 },
      { shape: 'heart', color: 'green', x: 36, y: 80, size: 31, rotation: -45 },
      { shape: 'circle', color: 'pink', x: 35, y: 31, size: 30 },
      { shape: 'circle', color: 'pink', x: 65, y: 31, size: 30 },
      { shape: 'circle', color: 'pink', x: 35, y: 53, size: 30 },
      { shape: 'circle', color: 'pink', x: 65, y: 53, size: 30 },
      { shape: 'circle', color: 'yellow', x: 50, y: 42, size: 32 },
    ],
  },
} satisfies Record<string, { label: string; pieces: BuildingPiece[] }>;
export type BlueprintId = keyof typeof BLUEPRINTS;
