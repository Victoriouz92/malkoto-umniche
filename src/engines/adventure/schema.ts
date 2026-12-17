import { z } from 'zod';
import type { EngineSchema } from '../types';
export const worlds = {
  turn: {
    category: 'puzzles',
    name: 'Завърти картината',
    goal: 'Завърти всяка картинка, за да застане изправена.',
  },
  glow: {
    category: 'memory',
    name: 'Светулки',
    goal: 'Запомни къде светят звездичките.',
  },
  balance: {
    category: 'numbers',
    name: 'Везна',
    goal: 'Изравни двете страни на везната.',
  },
  post: {
    category: 'letters',
    name: 'Буквена поща',
    goal: 'Пусни писмото в кутията със същата буква.',
  },
  bloom: {
    category: 'colors',
    name: 'Калейдоскоп',
    goal: 'Избери печат и украси цветето.',
  },
  mirror: {
    category: 'shapes',
    name: 'Огледало',
    goal: 'Направи другото крило като в огледало.',
  },
  safari: {
    category: 'animals',
    name: 'Фото сафари',
    goal: 'Намери животното по сянката му.',
  },
  ride: {
    category: 'vehicles',
    name: 'Точна спирка',
    goal: 'Следвай светофара до знамето.',
  },
  share: {
    category: 'food',
    name: 'Пикник',
    goal: 'Подели храната поравно.',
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
