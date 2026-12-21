import test from 'node:test';
import assert from 'node:assert/strict';
import { suggestedStage, needsSupport } from '../../src/core/adaptive/stages';
import type { ChildProfile } from '../../src/core/store/types';
import type { Activity } from '../../src/content/schema/activity';
import { SKILLS } from '../../src/content/schema/constants';
const games = ['a', 'b', 'c'].map((id) => ({ id, skills: [SKILLS[0]] }) as Activity);
function child(scores: number[]) {
  return {
    completed: {},
    skillRatings: {},
    practice: scores.map((score, i) => ({
      score,
      id: games[i % 3]!.id,
      at: i,
      skills: [SKILLS[0]],
    })),
  } as unknown as ChildProfile;
}
test('assistance follows two struggles in a related skill only', () => {
  assert.equal(needsSupport(child([0]), games[0]!), false);
  assert.equal(needsSupport(child([0, 0.5]), games[0]!), true);
  assert.equal(needsSupport(child([0, 0.5]), { ...games[0]!, skills: [SKILLS[1]] }), false);
});
test('successful work across games moves the suggested stage up, recent difficulty lowers it', () => {
  assert.equal(suggestedStage(child([1, 1]), games), 1);
  assert.equal(suggestedStage(child([1, 1, 1, 1, 1]), games), 2);
  assert.equal(suggestedStage(child([0, 0, 1, 1, 1]), games), 0);
  assert.equal(suggestedStage(child([1, 1, 1, 1, 1]), games.slice(0, 1)), 1);
});
