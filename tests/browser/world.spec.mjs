import { test, expect } from '@playwright/test';
import { seed } from './support.mjs';
for (const age of [2, 3, 4, 5, 6]) {
  test('adventure map and companion age ' + age, async ({ page }) => {
    test.setTimeout(60000);
    await page.setViewportSize({
      width: age === 6 ? 1024 : 320,
      height: age === 6 ? 768 : 568,
    });
    await seed(page, { age, theme: age % 2 ? 'dark' : 'light' });
    await page.goto('/#/kid');
    const dialog = page.getByRole('dialog', { name: 'Приключения' });
    const button = (name) => page.getByRole('button', { name });
    const fits = async () =>
      expect(await dialog.evaluate((d) => d.scrollWidth <= d.clientWidth + 1)).toBe(true);
    await button('🗺️ Карта').click();
    await expect(dialog.locator('img')).toHaveCount(9);
    await fits();
    await dialog.locator('button').nth(1).click();
    await expect(page).toHaveURL(/#\/c\//);
    await page.goto('/#/kid');
    await button('🐾 Рони').click();
    await button('Корона').click();
    await button('Малина').click();
    await button('Фенери').click();
    await fits();
    await dialog.locator('input').fill('Лили');
    await button('Запази име').click();
    await expect(button('🐾 Лили')).toBeVisible();
    await page.reload();
    await button('🐾 Лили').click();
    await expect(button('Малина')).toHaveAttribute('aria-pressed', 'true');
    await expect(button('Корона')).toHaveAttribute('aria-pressed', 'true');
    await expect(button('Фенери')).toHaveAttribute('aria-pressed', 'true');
    await page.keyboard.press('Escape');
    await button('Мисии').click();
    await button('Приятели').click();
    await dialog.getByText(age >= 5 ? '😝' : '😄', { exact: true }).click();
    await expect(dialog.getByRole('status')).toContainText('Опитай');
    await dialog.getByRole('button', { name: age >= 5 ? '🤗' : '😢' }).click();
    await button('Към градината').click();
    await expect(button('Приятели')).toContainText('🌷');
    await fits();
  });
}
for (const age of [2, 6]) {
  test('all family missions ' + age, async ({ page }) => {
    test.setTimeout(120000);
    await seed(page, { age });
    await page.goto('/#/kid');
    const dialog = page.getByRole('dialog', { name: 'Приключения' });
    const button = (name) => dialog.getByRole('button', { name, exact: true });
    await page.getByRole('button', { name: 'Мисии' }).click();
    const solutions =
      age === 2
        ? ['😢', '🧼', '💧', '➡️', '✋', '🔴', '👏', '🐇']
        : ['🤗', 'Паста', '💧', '⬅️⬅️', 'Възрастен', '🟢', '👏👋👏', '🙌'];
    for (const [i, answer] of solutions.entries()) {
      await dialog
        .locator('button')
        .nth(i + 1)
        .click();
      await button('🔊 Чуй').click();
      await expect
        .poll(() => dialog.locator('audio').evaluate((a) => a.currentTime))
        .toBeGreaterThan(0);
      const wrong = dialog
        .locator('button')
        .nth((await dialog.locator('button').nth(2).innerText()) === answer ? 3 : 2);
      await wrong.click();
      await expect(dialog.getByRole('status')).toContainText('Опитай');
      await button(answer).click();
      await button('🔊 Чуй').click();
      await expect
        .poll(() =>
          dialog
            .locator('audio')
            .evaluate((a) => a.currentSrc.includes('family') && a.currentTime > 0),
        )
        .toBe(true);
      await button('← Към градината').click();
    }
    await page.reload();
    await page.getByRole('button', { name: 'Мисии' }).click();
    await expect(dialog.locator('button').filter({ hasText: '🌷' })).toHaveCount(8);
  });
}
test('family missions respect sound and parent limits', async ({ page }) => {
  await seed(page, { age: 4, sound: false });
  await page.goto('/#/kid');
  await page.getByRole('button', { name: 'Мисии' }).click();
  await page.getByRole('button', { name: 'Приятели' }).click();
  await expect(page.getByRole('button', { name: '🔊 Чуй' })).toHaveCount(0);
  await page.keyboard.press('Escape');
  await seed(page, { age: 4, ageOverride: { min: 3, max: 4 } });
  await page.goto('/#/kid');
  await expect(page.getByRole('button', { name: 'Карта' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Мисии' })).toHaveCount(0);
  await seed(page, { age: 4, dailyMin: 10 });
  await page.goto('/#/kid');
  await expect(page.getByRole('heading', { name: 'Здравей, Мими!' })).toBeAttached();
  await expect(page.getByRole('button', { name: 'Карта' })).toHaveCount(0);
});

for (const age of [2, 3, 4, 5, 6]) {
  test('all mission controls fit before scrolling at age ' + age, async ({ page }) => {
    test.setTimeout(150000);
    await seed(page, { age });
    await page.goto('/#/kid');
    await page.getByRole('button', { name: 'Мисии' }).click();
    const d = page.getByRole('dialog', { name: 'Приключения' });
    for (const [width, height] of [
      [320, 568],
      [568, 320],
      [390, 844],
      [844, 390],
      [768, 1024],
    ]) {
      await page.setViewportSize({ width, height });
      for (let i = 1; i <= 8; i++) {
        await d.locator('button').nth(i).click();
        await expect(d.locator('[data-answer]')).toHaveCount(2);
        await expect
          .poll(
            () =>
              d.evaluate((dialog) => {
                const top = dialog.querySelector('header').getBoundingClientRect().bottom;
                const bottom = dialog.getBoundingClientRect().bottom;
                return (
                  dialog.scrollHeight <= dialog.clientHeight + 1 &&
                  dialog.scrollWidth <= dialog.clientWidth + 1 &&
                  [...dialog.querySelectorAll('h2,button')]
                    .filter((el) => !el.closest('header'))
                    .every((el) => {
                      const r = el.getBoundingClientRect();
                      return r.top >= top - 1 && r.bottom <= bottom + 1;
                    })
                );
              }),
            { message: age + ' years, mission ' + i + ' at ' + width },
          )
          .toBe(true);
        await d.getByRole('button', { name: 'Към градината' }).click();
      }
    }
  });
}
test('map shows per-age count and secrets and the category agrees', async ({ page }) => {
  await seed(page, { age: 4, ageOverride: { min: 2, max: 6 } });
  await page.goto('/#/kid');
  await page.getByRole('button', { name: 'Карта' }).click();
  const dialog = page.getByRole('dialog', { name: 'Приключения' });
  for (const secret of await dialog.getByRole('button', { name: /Горски приятел/ }).all())
    await secret.click();
  await expect(dialog.getByText('Откри всички приятели!')).toBeVisible();
  await dialog.getByRole('button', { name: /Замъкът на числата.*17 за 4 г.*68 общо/ }).click();
  await expect(page.getByText('17 игри', { exact: true }).first()).toBeVisible();
});

test('wardrobe choices stay aligned across screen sizes', async ({ page }) => {
  await seed(page, { age: 4 });
  await page.goto('/#/kid');
  await page.getByRole('button', { name: '🐾 Рони' }).click();
  const groups = page.getByRole('dialog').getByRole('group');
  await expect(groups).toHaveCount(4);
  await page.evaluate(() => document.fonts.ready);
  for (const width of [320, 360, 390, 430, 768, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    const aligned = await groups.evaluateAll((rows) =>
      rows.every((row) => {
        const buttons = [...row.querySelectorAll('button')];
        return (
          buttons.length >= 2 &&
          buttons.every(
            (button) =>
              Math.abs(button.offsetWidth - buttons[0].offsetWidth) <= 1 &&
              button.offsetHeight === buttons[0].offsetHeight &&
              button.offsetHeight >= 48 &&
              button.scrollWidth <= button.clientWidth + 1,
          )
        );
      }),
    );
    expect(aligned, 'wardrobe at ' + width).toBe(true);
  }
});
