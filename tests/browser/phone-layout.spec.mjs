import { test, expect } from '@playwright/test';
import { seed } from './support.mjs';

test.use({ hasTouch: true, isMobile: process.env.QA_BROWSER !== 'firefox' });

// Dense boards, long prompts and multi-step controls exercise different layout limits.
const games = [
  'sorting-three-groups',
  'train-program-6',
  'shopping-party',
  'drawing-free-big',
  'coloring-apple',
  'puzzle-forest-6',
  'expedition-memory-6-41',
  'rhythm-studio-6',
  'adventure-balance-6',
  'vehicle-rescue-plans',
  'expedition-memory-2-18',
  'memory-reverse-friends',
];

for (const [width, height] of [
  [320, 568],
  [360, 640],
  [360, 800],
  [430, 932],
  [568, 320],
  [844, 390],
]) {
  test('phone layout ' + width + 'x' + height, async ({ page }) => {
    test.setTimeout(90000);
    await page.setViewportSize({ width, height });
    await seed(page, { ageOverride: { min: 2, max: 6 } });
    for (const id of games) {
      await page.goto('/#/play/' + id);
      await page
        .locator('[data-activity="' + id + '"] svg[data-world]')
        .waitFor({ state: 'attached' });
      // Exercise states that add content after the initial render.
      if (id === 'shopping-party') {
        const products = page
          .getByRole('group', { name: 'Продукти на пазара' })
          .getByRole('button');
        const count = await products.count();
        for (let i = 0; i < 18; i++) await products.nth(i % count).tap();
      } else if (id === 'train-program-6' || id === 'coloring-apple') {
        await page.locator('.playful-game summary').tap();
      }
      const overflow = await page.locator('main[data-category]').evaluate(async (main) => {
        await document.fonts.ready;
        return Math.max(
          main.scrollHeight - main.clientHeight,
          main.scrollWidth - main.clientWidth,
        );
      });
      expect.soft(overflow, id).toBeLessThanOrEqual(1);
    }
  });
}
