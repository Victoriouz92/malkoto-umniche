import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { mixGames, rule, bonusRound } from '../src/content/variety';
import type { Activity } from '../src/content/schema/activity';
const dir = 'src/content/activities/';
const all: Activity[] = readdirSync(dir, { recursive: true })
  .filter((p): p is string => typeof p === 'string' && p.endsWith('.json'))
  .map((p) => JSON.parse(readFileSync(dir + p, 'utf8')) as Activity)
  .sort((a, b) => a.difficulty - b.difficulty || a.id.localeCompare(b.id));
import { journey } from '../src/content/journey';
import { BLUEPRINTS } from '../src/engines/shape-builder/blueprints';
import { playStyle } from '../src/content/playStyle';
const scenes = new Set<string>();
let pairs = 0,
  menus = 0;
for (const game of all) {
  const scene = JSON.stringify(journey(game));
  assert(!scenes.has(scene), game.id);
  scenes.add(scene);
  if (game.engine === 'shape-builder' && !game.params.blueprint) {
    const plan = BLUEPRINTS[game.id as keyof typeof BLUEPRINTS];
    assert.deepEqual(
      plan.pieces.map((p) => 'shape.' + p.shape),
      game.params.model,
    );
  }
  assert.equal(bonusRound(game, [game], game.difficulty, 0), undefined);
  const bonus = bonusRound(game, all, game.difficulty, 0);
  if (!bonus) continue;
  pairs++;
  assert.notEqual(rule(game), rule(bonus));
  assert.equal(bonus.category, game.category);
  assert(bonus.ageMin <= game.ageMin && bonus.ageMax >= game.ageMin);
  assert(bonus.difficulty <= game.difficulty);
}
for (const category of new Set(all.map((a) => a.category)))
  for (let age = 2; age <= 6; age++) {
    const group = all.filter(
      (a) => a.category === category && a.ageMin <= age && a.ageMax >= age,
    );
    for (const list of [
      group,
      ...Array.from(new Set(group.flatMap((game) => game.themes)), (theme) =>
        group.filter((game) => game.themes.includes(theme)),
      ),
    ]) {
      const counts = list.map((a) => list.filter((b) => rule(b) === rule(a)).length);
      const unavoidable = Math.max(0, 2 * Math.max(...counts) - list.length - 1);
      if (list === group) assert.equal(unavoidable, 0, category + age);
      for (const history of [false, true]) {
        const completed = history
          ? Object.fromEntries(list.map((game, i) => [game.id, i % 3]))
          : {};
        const games = mixGames(list, completed, history ? list[0] : undefined);
        const same = games.filter((a, i) => i > 0 && rule(a) === rule(games[i - 1]!));
        if (list === group && !history) {
          for (let i = 1; i < games.length; i++) {
            const subject = games[i]!.assets[0];
            if (subject) assert.notEqual(subject, games[i - 1]!.assets[0], category + age);
          }
        }
        assert.equal(same.length, unavoidable, category + age);
        assert.equal(new Set(games).size, list.length);
        menus++;
      }
    }
  }
console.log(
  scenes.size,
  'distinct journeys,',
  new Set(all.map(rule)).size,
  'rules,',
  all.filter(playStyle).length,
  'special modes,',
  menus,
  'menu checks,',
  pairs,
  'mixed sessions',
);
