import { test, expect } from '@playwright/test';
import { seed } from './support.mjs';
import { bg } from '../../src/i18n/bg.ts';
import { readdirSync, readFileSync } from 'node:fs';
const dir = new URL('../../src/content/activities/', import.meta.url);
const games = readdirSync(dir, { recursive: true })
  .filter((f) => f.endsWith('.json'))
  .map((f) => JSON.parse(readFileSync(new URL(f.replaceAll('\\', '/'), dir), 'utf8')));
for (const age of [2, 3, 4, 5, 6]) {
  test('age catalogue ' + age, async ({ page }) => {
    test.setTimeout(180000);
    await seed(page, { age });
    const eligible = games.filter((g) => g.ageMin <= age && age <= g.ageMax);
    const categories = [...new Set(games.map((g) => g.category))];
    const seen = [];
    for (const category of categories) {
      const expected = eligible
        .filter((g) => g.category === category)
        .map((g) => g.id)
        .sort();
      await page.goto('/#/kid');
      const tile = page.getByText(bg['cat.' + category], { exact: true }).locator('..');
      await expect(tile).toContainText(expected.length + ' игри');
      await tile.click();
      await expect(page).toHaveURL(new RegExp('/c/' + category + '$'));
      const cards = page.locator('button[data-activity]');
      await cards.first().waitFor();
      const more = page.getByRole('button', { name: 'Покажи още игри' });
      while (await more.count()) await more.click();
      const ids = await cards.evaluateAll((nodes) =>
        nodes.map((n) => n.dataset.activity).sort(),
      );
      expect(ids, category).toEqual(expected);
      seen.push(...ids);
      const grouped = [];
      const filters = page.getByRole('group', { name: 'Степен на трудност' });
      for (const name of ['Откривател', 'Изследовател', 'Малък гений']) {
        await filters.getByRole('button', { name }).click();
        while (await more.count()) await more.click();
        const subset = await cards.evaluateAll((nodes) => nodes.map((n) => n.dataset.activity));
        expect(subset.length).toBeGreaterThan(0);
        grouped.push(...subset);
      }
      expect(grouped.sort()).toEqual(expected);
    }
    expect(seen.sort()).toEqual(eligible.map((g) => g.id).sort());
    for (const other of [age - 1, age + 1].filter((n) => n >= 2 && n <= 6)) {
      const locked = games.find((g) => g.ageMin === other && g.ageMax === other);
      await page.goto('/#/play/' + locked.id);
      await expect(page.getByText(bg['kid.activity.locked'])).toBeVisible();
    }
    console.log(age, seen.length, categories.length);
  });
}

test('Bulgarian guide plays and points to a step without scoring', async ({ page }) => {
  await seed(page, { age: 2 });
  await page.goto('/#/play/expedition-letters-2-02');
  await page.locator('.playful-game [data-guide]').first().waitFor();
  await page.getByRole('button', { name: 'Покажи как се играе' }).click();
  const dialog = page.getByRole('dialog', { name: 'Как се играе' });
  await expect(dialog).toBeVisible();
  await expect
    .poll(() =>
      page
        .locator('audio[preload=none]')
        .first()
        .evaluate((a) => a.currentTime),
    )
    .toBeGreaterThan(0);
  await dialog.getByText('Играй').click();
  await expect(page.locator('[data-example=true]')).toBeVisible();
  await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '0');
});
