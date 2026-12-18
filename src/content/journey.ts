import { variantRandom } from '../engines/shared/variant';
import type { Activity } from './schema/activity';

const worlds = {
  reef: ['animal.fish', 'animal.whale', 'animal.octopus', 'animal.crab', 'animal.duck'],
  orchard: [
    'food.apple',
    'food.pear',
    'food.strawberry',
    'food.carrot',
    'food.grapes',
    'food.banana',
  ],
  meadow: [
    'animal.cow',
    'animal.horse',
    'animal.pig',
    'animal.goat',
    'animal.sheep',
    'animal.duck',
  ],
  peaks: [
    'animal.fox',
    'animal.rabbit',
    'animal.hedgehog',
    'animal.squirrel',
    'animal.bear',
    'animal.owl',
  ],
  pond: ['animal.frog', 'animal.duck', 'nature.flower', 'nature.leaf', 'nature.mushroom'],
  town: [
    'vehicle.car',
    'vehicle.truck',
    'vehicle.tractor',
    'vehicle.bus',
    'vehicle.train',
    'vehicle.airplane',
  ],
  night: ['shape.star', 'shape.heart', 'nature.cloud', 'animal.owl', 'vehicle.airplane'],
  parade: [
    'animal.cat',
    'animal.dog',
    'animal.rabbit',
    'animal.bear',
    'animal.duck',
    'animal.fox',
  ],
};
const themes: Record<string, keyof typeof worlds> = {
  farm: 'meadow',
  forest: 'peaks',
  ocean: 'reef',
  food: 'orchard',
  vehicles: 'town',
  city: 'town',
  garden: 'pond',
  space: 'night',
  music: 'night',
  home: 'parade',
  pets: 'parade',
  toys: 'parade',
};

export function journey(game: Activity) {
  const random = variantRandom(JSON.stringify([game.engine, game.params, game.assets]), 0);
  const pick = <T>(items: T[]) => items[Math.floor(random() * items.length)]!;
  const subject = game.assets[0]?.replace('lineart.', '');
  const guessed =
    game.engine === 'letters' && game.params.mode === 'find'
      ? 'pond'
      : subject && ['car', 'bus'].includes(subject)
        ? 'town'
        : subject === 'fish'
          ? 'reef'
          : subject === 'flower' || subject === 'frog'
            ? 'pond'
            : subject === 'strawberry' || subject === 'apple'
              ? 'orchard'
              : undefined;
  const world =
    guessed ?? themes[game.themes[0]!] ?? pick(Object.keys(worlds) as (keyof typeof worlds)[]);
  const cast = worlds[world];
  const hero = pick(cast);
  const friend = pick(cast.filter((id) => id !== hero));
  const destination = pick(
    [
      'nature.sun',
      'nature.flower',
      'nature.tree',
      'nature.mushroom',
      'shape.heart',
      'shape.star',
    ].filter((id) => id !== hero && id !== friend),
  );
  return {
    world,
    hero,
    friend,
    destination,
    rise: pick([8, 13, 18, 23]),
    stops: pick([3, 4, 5, 6]),
    reverse: random() < 0.5,
    landmark: pick([80, 114, 148, 185, 220, 254]),
  };
}
