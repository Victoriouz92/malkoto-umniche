import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { bg } from '../../src/i18n/bg';
import en from '../../src/i18n/en.json';
import type { Activity } from '../../src/content/schema/activity';

test('English text covers every key and preserves interpolation', () => {
  const keys = (text: string) => text.match(/\{\w+\}/g)?.sort() ?? [];
  for (const key of Object.keys(bg) as (keyof typeof bg)[]) {
    assert.ok(en[key].trim(), key);
    assert.doesNotMatch(en[key], /[а-я]|undefined/i, key);
    assert.deepEqual(keys(en[key]), keys(bg[key]), key);
  }
});
test('all English boards are valid and first-letter answers are unique', async () => {
  Object.defineProperty(globalThis, 'location', {
    value: { search: '?lang=en' },
    configurable: true,
  });
  try {
    const { englishBoard } = await import('../../src/i18n/boards');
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
      if (engine === 'rhythm') assert.deepEqual(params, game.params);
      if (engine === 'letters' && params.mode === 'find') {
        assert.ok((params.grid as string[]).includes(String(params.target)), id);
        assert.ok(names[game.titleKey]!.includes(String(params.target)), id);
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
