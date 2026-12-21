import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { rule, mixGames } from '../../src/content/variety';
import { availableStage, stageMap } from '../../src/core/adaptive/stages';
import { THEMES, SKILLS, CATEGORIES } from '../../src/content/schema/constants';
import type { Activity } from '../../src/content/schema/activity';

const directory = 'src/content/activities/';
const games = readdirSync(directory, { recursive: true, encoding: 'utf8' })
  .filter((f) => f.endsWith('.json'))
  .map((f) => JSON.parse(readFileSync(directory + f, 'utf8')) as Activity);

test('all age tiers alternate actions and single filters keep a valid recommendation', () => {
  let checked = 0;
  for (let age = 2; age <= 6; age++)
    for (const category of CATEGORIES) {
      const pool = games.filter(
        (g) => g.category === category && g.ageMin <= age && g.ageMax >= age,
      );
      const levels = stageMap(pool, age);
      for (const tier of [0, 1, 2]) {
        const group = mixGames(pool.filter((g) => levels.get(g.id) === tier));
        assert.ok(group.length >= 2);
        group.slice(1).forEach((g, i) => assert.notEqual(rule(g), rule(group[i]!), g.id));
      }
      for (const filtered of [
        ...THEMES.map((theme) => pool.filter((g) => g.themes.includes(theme))),
        ...SKILLS.map((skill) => pool.filter((g) => g.skills.includes(skill))),
      ]) {
        if (!filtered.length) continue;
        const suggested = availableStage(null, filtered, levels);
        assert.ok(filtered.some((g) => levels.get(g.id) === suggested));
        checked++;
      }
    }
  assert.ok(checked >= 515);
});
