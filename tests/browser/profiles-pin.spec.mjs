import { test, expect } from '@playwright/test';
import { seed, createParentPin, enterParentPin } from './support.mjs';

test('a parent can add a child and replace the shared PIN without losing profiles', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await seed(page, { age: 4 });
  const oldCode = await createParentPin(page);
  const button = (name) => page.getByRole('button', { name, exact: true });
  await page.goto('/');
  await button('Профили и PIN').click();
  await expect(page.getByRole('textbox')).toHaveCount(0);
  await enterParentPin(page);
  await page.getByRole('textbox').fill('Лили');
  await button('Добави').click();
  await expect(page.getByRole('tabpanel')).toContainText('Лили');
  await button('Смени PIN').click();
  await expect(page.getByRole('heading', { name: 'Нов PIN' })).toBeVisible();
  await enterParentPin(page, '5826');
  await page.getByRole('heading', { name: 'Повтори PIN' }).waitFor();
  await enterParentPin(page, '5826');
  expect(await page.locator('output').innerText()).not.toBe(oldCode);
  await button('Записах го').click();
  await page.reload();
  await enterParentPin(page);
  await expect(page.getByText('Неверен PIN')).toBeVisible();
  await enterParentPin(page, '5826');
  const panel = page.getByRole('tabpanel');
  await expect(panel).toContainText('Лили');
  await expect(panel).toContainText('Мими');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
    320,
  );
  await page.goto('/');
  await expect(button('Продължи като Лили')).toBeVisible();
});

for (const lang of ['en', 'bg'])
  test('visual help without spoken prompts in ' + lang, async ({ page }) => {
    const guides = [];
    page.on('request', (req) => {
      if (req.url().includes('/guides/')) guides.push(req.url());
    });
    await page.addInitScript(() => {
      window.readAloud = 0;
      window.speechSynthesis.speak = () => {
        window.readAloud++;
      };
    });
    await seed(page, { age: 4, sound: true });
    await page.goto('/?lang=' + lang + '#/play/food-origin-quiz');
    await page.getByRole('button', { name: /Show how to play|Покажи как се играе/ }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByRole('button')).toHaveCount(1);
    await dialog.getByRole('button').click();
    await page.locator('.playful-game [data-guide=true]').first().click();
    await expect(page.locator('.playful-game [aria-live=polite]').first()).toContainText(
      /carrot|морков/i,
    );
    expect(await page.evaluate(() => window.readAloud)).toBe(0);
    expect(guides).toEqual([]);
  });
