import { test, expect } from '@playwright/test';
import { seed, enterParentPin } from './support.mjs';

test('language switch persists, updates landing and keeps profiles', async ({ page }) => {
  await seed(page, { age: 4 });
  await page.getByRole('button', { name: 'Switch to English' }).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.locator('h1')).toContainText('Little games.');
  await page.goto('/#/kid');
  await expect(page.locator('h1')).toContainText('Hi, Мими!');
  await page.goto('/#/parent');
  await enterParentPin(page);
  await page.getByRole('heading', { name: 'Repeat PIN' }).waitFor();
  await enterParentPin(page);
  await page.getByRole('button', { name: 'I wrote it down.' }).click();
  await expect(page.getByRole('tab')).toHaveCount(6);
  for (const tab of await page.getByRole('tab').all()) {
    await tab.click();
    await expect(page.getByRole('tabpanel')).toBeVisible();
  }
  await page.getByRole('tab', { name: 'Settings' }).click();
  await page.getByRole('button', { name: 'На български' }).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'bg');
  await page.goto('/#/kid');
  await expect(page.locator('h1')).toContainText('Здравей, Мими!');
});

for (const [width, height] of [
  [320, 568],
  [360, 800],
  [390, 844],
  [430, 932],
  [768, 1024],
  [1280, 800],
]) {
  test('English menus and game boards ' + width, async ({ page }) => {
    test.setTimeout(90000);
    await page.setViewportSize({ width, height });
    await page.addInitScript(() => localStorage.setItem('umniche.language', 'en'));
    await seed(page, { age: 4 });
    const fits = async () =>
      expect(
        await page.evaluate(async () => {
          await document.fonts.ready;
          return document.documentElement.scrollWidth - innerWidth;
        }),
      ).toBeLessThanOrEqual(1);
    await fits();
    await page.goto('/#/kid');
    await page.getByRole('button', { name: /Roni/ }).click();
    await page.getByRole('button', { name: 'Raspberry' }).click();
    for (const group of await page.getByRole('dialog').getByRole('group').all()) {
      const sizes = await group
        .locator('button')
        .evaluateAll((nodes) =>
          nodes.map((b) => [b.offsetWidth, b.offsetHeight, b.scrollWidth - b.clientWidth]),
        );
      for (const [w, h, overflow] of sizes) {
        expect(Math.abs(w - sizes[0][0])).toBeLessThanOrEqual(1);
        expect(h).toBe(sizes[0][1]);
        expect(overflow).toBeLessThanOrEqual(1);
      }
    }
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: /🗺/ }).click();
    await page.getByRole('button', { name: /Letter Forest/ }).click();
    await page.locator('button[data-activity]').first().waitFor();
    await fits();
    for (const id of [
      'early-letters-01',
      'rhythm-studio-4',
      'garden-two-needs',
      'coloring-bear',
      'adventure-bloom-4',
      'train-program-4',
    ]) {
      await page.goto('/#/play/' + id);
      await page
        .locator('[data-activity="' + id + '"] svg[data-world]')
        .waitFor({ state: 'attached' });
      const main = page.locator('main[data-category]');
      await expect(main).not.toContainText(/[а-я]/i);
      expect(
        await main.evaluate((el) =>
          Math.max(el.scrollWidth - el.clientWidth, el.scrollHeight - el.clientHeight),
        ),
        id,
      ).toBeLessThanOrEqual(1);
    }
  });
}
