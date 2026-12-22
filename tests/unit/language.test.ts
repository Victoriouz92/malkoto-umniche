import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { bg } from '../../src/i18n/bg';
import lessons from '../../src/kid/lessons.json';
import en from '../../src/i18n/en.json';
import type { Activity } from '../../src/content/schema/activity';

test('English text covers every key and preserves interpolation', () => {
  const keys = (text: string) => text.match(/\{\w+\}/g)?.sort() ?? [];
  for (const key of Object.keys(bg) as (keyof typeof bg)[]) {
    assert.ok(en[key].trim(), key);
    assert.doesNotMatch(en[key], /[а-я]|undefined/i, key);
    assert.deepEqual(keys(en[key]), keys(bg[key]), key);
    const numbers = (text: string) => text.match(/\d+%?/g)?.sort() ?? [];
    assert.deepEqual(numbers(en[key]), numbers(bg[key]), key);
  }
});
test('all English boards are valid and first-letter answers are unique', async () => {
  Object.defineProperty(globalThis, 'location', {
    value: { search: '?lang=en' },
    configurable: true,
  });
  try {
    const { englishBoard, lessonSteps } = await import('../../src/i18n/boards');
    for (const [key, lines] of Object.entries(lessons)) {
      const steps = lessonSteps(key, lines);
      assert.doesNotMatch(steps.join(' '), /[а-я]/i, key);
      if (key === 'initial') assert.deepEqual(steps.slice(1), ['🍎', 'A']);
      if (key === 'mailbox') assert.deepEqual(steps.slice(1), ['P', '🍍', '📮']);
    }
    const { schemaFor } = await import('../../src/engines/schemas');
    const dir = new URL('../../src/content/activities/', import.meta.url);
    const names: Record<string, string> = en;
    for (const f of readdirSync(dir, { recursive: true, encoding: 'utf8' }).filter((f) =>
      f.endsWith('.json'),
    )) {
      const game = JSON.parse(
        readFileSync(new URL(f.replaceAll('\\', '/'), dir), 'utf8'),
      ) as Activity;
      const { id, engine, params } = englishBoard(game);
      assert.ok(schemaFor(engine)?.paramsSchema.safeParse(params).success, id);
      assert.doesNotMatch(JSON.stringify(params), /[а-я]/i, id);
      if (engine === 'semantic-choice') {
        for (const round of params.rounds as {
          prompt: string;
          answer: string;
          explanation: string;
        }[]) {
          assert.match(round.prompt, /\?$/, id);
          const answer = names['asset.' + round.answer]!;
          assert.ok(
            round.explanation
              .toLowerCase()
              .split(/[^a-z]+/)
              .includes(answer.toLowerCase()),
            id + ': ' + answer + ' / ' + round.explanation,
          );
        }
      }
      if (engine === 'rhythm') assert.deepEqual(params, game.params);
      if (engine === 'letters' && params.mode === 'find') {
        assert.ok((params.grid as string[]).includes(String(params.target)), id);
        const mentioned = names[game.titleKey]!.match(/\b[A-Z]\b/g) ?? [];
        assert.deepEqual(new Set(mentioned), new Set(params.grid as string[]), id);
      }
      if (engine === 'words') {
        assert.ok(names[game.titleKey]!.toUpperCase().includes(String(params.word)), id);
      }
      if (engine === 'letters' || engine === 'discovery') {
        const first = (x: string) => names['asset.' + x]![0]!.toUpperCase();
        for (const r of (params.rounds ?? []) as {
          letter?: string;
          sign?: string;
          asset: string;
          answer: string;
          choices: string[];
        }[]) {
          if (r.letter) {
            assert.equal(first(r.asset), r.letter, id);
            assert.equal(r.choices.filter((x) => x === r.letter).length, 1, id);
          }
          if (r.sign)
            assert.deepEqual(
              r.choices.filter((x) => first(x) === r.sign),
              [r.answer],
              id,
            );
        }
      }
    }
  } finally {
    Reflect.deleteProperty(globalThis, 'location');
  }
});
