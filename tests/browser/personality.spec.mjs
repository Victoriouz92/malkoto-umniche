import { test, expect } from '@playwright/test';
import { seed } from './support.mjs';

test('drawing keeps its marks aligned after rotation and accepts keyboard stamps', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await seed(page, { age: 3 });
  await page.goto('/#/play/expedition-colors-3-17');
  const paper = page.locator('.playful-game canvas');
  await expect(page.getByRole('button', { name: 'Звездички' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  const mark = async (u, v) =>
    paper.evaluate(
      (c, [x, y]) =>
        c.getContext('2d').getImageData(Math.floor(x * c.width), Math.floor(y * c.height), 1, 1)
          .data[3],
      [u, v],
    );
  await paper.press('ArrowRight');
  await paper.press('Space');
  expect(await mark(0.55, 0.5)).toBeGreaterThan(0);
  await page.setViewportSize({ width: 844, height: 390 });
  await page.getByRole('button', { name: 'Молив', exact: true }).click();
  await paper.scrollIntoViewIfNeeded();
  const box = await paper.boundingBox();
  await paper.click({ position: { x: box.width * 0.72, y: box.height * 0.25 } });
  expect(await mark(0.72, 0.25)).toBeGreaterThan(0);
  expect(await mark(0.55, 0.5)).toBeGreaterThan(0);
  await page.getByRole('button', { name: 'Изтрий', exact: true }).click();
  expect(await mark(0.55, 0.5)).toBe(0);
  expect(await mark(0.72, 0.25)).toBe(0);
});

test('different colour patterns can be layered and undone on the same region', async ({
  page,
}) => {
  await seed(page, { age: 2 });
  await page.goto('/#/play/expedition-colors-2-01');
  const game = page.locator('.playful-game');
  const canvas = game.locator('canvas');
  await expect(canvas).toHaveAttribute('aria-label', /Рисунка за оцветяване/);
  const pixels = () => canvas.evaluate((c) => c.toDataURL());
  await game.getByText('Оцветяване с клавиатура').click();
  const paint = game.getByRole('button', { name: 'Оцвети избраната зона' });
  await paint.click();
  const dots = await pixels();
  await game.getByRole('button', { name: 'Каре' }).click();
  await paint.click();
  expect((await pixels()) !== dots).toBe(true);
  await game.getByRole('button', { name: 'Върни последния цвят' }).click();
  expect((await pixels()) === dots).toBe(true);
});
