import { test, expect } from '@playwright/test';
import { seed } from './support.mjs';

async function observeNotes(page) {
  await page.addInitScript(() => {
    window.notes = [];
    const original = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function (at) {
      window.notes.push(at);
      return original.call(this, at);
    };
  });
}
test('menu music follows preference and leaves the duet quiet until play', async ({ page }) => {
  await observeNotes(page);
  await seed(page, { age: 4, music: true, sound: false });
  const count = () => page.evaluate(() => window.notes.length);
  for (const path of ['kid', 'c/memory', 'stickers']) {
    const before = await count();
    await page.goto('/#/' + path);
    await page.keyboard.press('Shift');
    await expect.poll(count).toBeGreaterThan(before + 8);
  }
  await page.goto('/#/play/expedition-memory-4-11');
  const example = page.getByRole('button', { name: 'Виж примера' });
  await expect(example).toBeVisible();
  const stopped = await count();
  await example.click();
  await expect(example).toBeEnabled({ timeout: 8000 });
  await expect(page.getByRole('img', { name: /Удар .*скрит/ })).toHaveCount(0);
  expect(await count()).toBe(stopped);
});

test('duet highlights a wrong step and previews the replacement', async ({ page }) => {
  await observeNotes(page);
  await seed(page, { age: 4 });
  await page.goto('/#/play/expedition-memory-4-11');
  const button = (name) => page.getByRole('button', { name, exact: true });
  await button('Чуй примера').click();
  await expect(button('Провери')).toBeEnabled({ timeout: 8500 });
  const notes = await page.evaluate(() => window.notes);
  expect(new Set(notes).size).toBeGreaterThanOrEqual(4);
  await button('Провери').click();
  const slot = page.getByRole('button', { name: /^Място/, pressed: true });
  await expect(slot).toHaveCount(1);
  const name = await slot.getAttribute('aria-label');
  const replacement = name.endsWith('Пип') ? 'Лиси' : 'Пип';
  const before = await page.evaluate(() => window.notes.length);
  await button(replacement).click();
  await expect.poll(() => page.evaluate(() => window.notes.length)).toBeGreaterThan(before);
  await expect(slot).toHaveAccessibleName(new RegExp(replacement + '$'));
  await button('Провери').click();
  await expect(button('Следващ ритъм')).toBeVisible();
});
