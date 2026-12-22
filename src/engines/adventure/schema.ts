import { english } from '../../i18n/language';
import { z } from 'zod';
import type { EngineSchema } from '../types';
export const worlds = {
  turn: {
    category: 'puzzles',
    name: english ? 'Turn it around' : 'Завърти картината',
    goal: english
      ? 'Turn each picture until it stands upright.'
      : 'Завърти всяка картинка, за да застане изправена.',
  },
  glow: {
    category: 'memory',
    name: english ? 'Fireflies' : 'Светулки',
    goal: english ? 'Remember where the stars shine.' : 'Запомни къде светят звездичките.',
  },
  balance: {
    category: 'numbers',
    name: english ? 'Scales' : 'Везна',
    goal: english ? 'Balance both sides of the scale.' : 'Изравни двете страни на везната.',
  },
  post: {
    category: 'letters',
    name: english ? 'Letter delivery' : 'Буквена поща',
    goal: english
      ? 'Post the letter in the box with the same letter.'
      : 'Пусни писмото в кутията със същата буква.',
  },
  bloom: {
    category: 'colors',
    name: english ? 'Kaleidoscope' : 'Калейдоскоп',
    goal: english ? 'Choose a stamp to decorate the flower.' : 'Избери печат и украси цветето.',
  },
  mirror: {
    category: 'shapes',
    name: english ? 'Mirror' : 'Огледало',
    goal: english ? 'Make the wings match.' : 'Направи другото крило като в огледало.',
  },
  safari: {
    category: 'animals',
    name: english ? 'Photo safari' : 'Фото сафари',
    goal: english ? 'Match the animal to its shadow.' : 'Намери животното по сянката му.',
  },
  ride: {
    category: 'vehicles',
    name: english ? 'Traffic lights' : 'Точна спирка',
    goal: english ? 'Follow the lights to the flag.' : 'Следвай светофара до знамето.',
  },
  share: {
    category: 'food',
    name: english ? 'Picnic' : 'Пикник',
    goal: english ? 'Share the food equally.' : 'Подели храната поравно.',
  },
} as const;
const paramsSchema = z.object({
  mode: z.enum([
    'turn',
    'glow',
    'balance',
    'post',
    'bloom',
    'mirror',
    'safari',
    'ride',
    'share',
  ]),
  level: z.number().int().min(1).max(5),
});
export type Adventure = z.infer<typeof paramsSchema>;
export const adventureSchema: EngineSchema<Adventure> = { id: 'adventure', paramsSchema };
