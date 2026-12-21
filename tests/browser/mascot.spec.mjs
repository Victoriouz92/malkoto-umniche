import { mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { test, expect } from '@playwright/test';
import { seed, createParentPin } from './support.mjs';
import { solveGame } from './game-solvers.mjs';

/**
 * The living red panda in the children's menus.
 *
 * Every test pins the panda's random choices with `?mascotSeed=…`, which
 * also exposes the dev/test hook `window.__mascot`.
 */
const OUT = 'outputs/mascot-2026-12-18';
mkdirSync(OUT, { recursive: true });

const directory = new URL('../../src/content/activities/', import.meta.url);
const catalog = readdirSync(directory, { recursive: true })
  .filter((file) => file.endsWith('.json'))
  .map((file) =>
    JSON.parse(readFileSync(new URL(file.replaceAll('\\', '/'), directory), 'utf8')),
  );
const byId = new Map(catalog.map((activity) => [activity.id, activity]));

const panda = (page) => page.locator('[data-menu-mascot]');
const snap = (page) => page.evaluate(() => window.__mascot?.snapshot() ?? null);
const stateOf = async (page) => (await snap(page))?.state;

async function openMenu(page, { path = '/kid', mascotSeed = 5, query = '', ...options } = {}) {
  await seed(page, { reducedMotion: false, ...options });
  await page.goto(`/?mascotSeed=${mascotSeed}${query}#${path}`);
  await page.waitForFunction(() => Boolean(window.__mascot));
}

/** Waits until the panda has arrived and is standing still, or has decided to stay tucked away. */
async function settled(page, { stayIdle = true } = {}) {
  await expect
    .poll(
      async () => {
        const s = await snap(page);
        // Before frame one the placeholder zone is tucked on every viewport.
        return s && s.frames > 0 && (s.state === 'idle' || (s.mode === 'tucked' && s.state === 'hidden'));
      },
      { timeout: 12000 },
    )
    .toBe(true);
  if (stayIdle) await page.evaluate(() => window.__mascot.stayIdle(true));
  return snap(page);
}

/** Controls and text the panda's box overlaps (box clipped to the viewport). */
function overlaps(page) {
  return panda(page).evaluate((element) => {
    if (element.hasAttribute('data-hidden')) return [];
    const a = element.getBoundingClientRect();
    const box = {
      left: Math.max(0, a.left),
      top: Math.max(0, a.top),
      right: Math.min(innerWidth, a.right),
      bottom: Math.min(innerHeight, a.bottom),
    };
    if (box.right <= box.left || box.bottom <= box.top) return [];
    const hits = [];
    const hit = (b, what) => {
      if (b.width && b.height && box.left < b.right && box.right > b.left && box.top < b.bottom && box.bottom > b.top)
        hits.push(what);
    };
    document
      .querySelectorAll('button,a[href],article,input,select,textarea,[role="tab"],[role="switch"],[role="button"]')
      .forEach((control) => {
        if (control === element || element.contains(control)) return;
        if (control.tagName === 'ARTICLE' && control.querySelector('img[data-page-art]')) return;
        hit(control.getBoundingClientRect(), control.textContent?.trim().slice(0, 30) || control.tagName);
      });
    const home = document.querySelector('img[data-page-art="kid-home"]');
    if (home) {
      const rect = home.getBoundingClientRect();
      const scale = Math.max(rect.width / 600, rect.height / 400);
      const x = rect.left - (600 * scale - rect.width) * 0.72 + 418 * scale;
      hit(new DOMRect(x, rect.top, rect.right - x, rect.height), 'painted panda');
    }
    document.querySelectorAll('h1,h2,h3,p,label').forEach((text) => {
      const range = document.createRange();
      range.selectNodeContents(text);
      for (const rect of range.getClientRects()) hit(rect, `text: ${text.textContent?.trim().slice(0, 30)}`);
    });
    return hits;
  });
}

/** A point on the panda in rig units (200 × 240), honouring the mirror. */
async function pointOn(page, rx, ry) {
  const box = await panda(page).boundingBox();
  const facing = await panda(page).getAttribute('data-mascot-facing');
  const upside = (await snap(page)).anchor === 'top';
  let nx = rx / 200;
  let ny = ry / 240;
  if (facing === 'right' && !upside) nx = 1 - nx;
  if (upside) {
    nx = 1 - nx;
    ny = 1 - ny;
  }
  return { x: box.x + box.width * nx, y: box.y + box.height * ny };
}

/** Records every state the panda enters from now on. */
async function recordStates(page) {
  await page.evaluate(() => {
    window.__states = [];
    const element = document.querySelector('[data-menu-mascot]');
    new MutationObserver(() => window.__states.push(element.getAttribute('data-mascot-state'))).observe(element, {
      attributes: true,
      attributeFilter: ['data-mascot-state'],
    });
  });
}

async function noPageOverflow(page) {
  const result = await page.evaluate(() => {
    const overlay = document.querySelector('[data-mascot-overlay]');
    const style = overlay ? getComputedStyle(overlay) : null;
    return {
      horizontal: document.documentElement.scrollWidth <= innerWidth,
      fixed: !style || (style.position === 'fixed' && style.pointerEvents === 'none'),
    };
  });
  expect(result).toEqual({ horizontal: true, fixed: true });
}

// ── Viewport × theme matrix ──────────────────────────────────────

const VIEWPORTS = [
  [320, 568],
  [360, 800],
  [390, 844],
  [430, 932],
  [568, 320],
  [844, 390],
  [768, 1024],
  [1280, 800],
  [1440, 900],
];

for (const [width, height] of VIEWPORTS) {
  for (const theme of ['light', 'dark']) {
    test(`${width}×${height} ${theme}: the panda never covers controls, text or scrolls the page`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height });
      await openMenu(page, { theme, age: 4 });
      await expect(page.getByRole('heading', { name: 'Здравей, Мими!' })).toBeVisible();
      const s = await settled(page);
      expect(['roam', 'peekOnly', 'tucked']).toContain(s.mode);
      expect(await overlaps(page)).toEqual([]);
      await noPageOverflow(page);
      if (s.state === 'idle') {
        const box = await panda(page).boundingBox();
        expect(box.width).toBeGreaterThanOrEqual(48);
        expect(box.height).toBeGreaterThanOrEqual(48);
        // Watch a whole walk (or a peek, where walking has no room) for overlaps.
        await page.evaluate(() => window.__mascot.trigger('walk') || window.__mascot.trigger('peekSide'));
        for (let i = 0; i < 10; i++) {
          await page.waitForTimeout(220);
          expect(await overlaps(page)).toEqual([]);
        }
      }
      await page.screenshot({ path: `${OUT}/menu-${width}x${height}-${theme}.png` });
      // Scrolling the page never leaves the panda on top of a control.
      await page.mouse.wheel(0, 400);
      await page.waitForTimeout(500);
      expect(await overlaps(page)).toEqual([]);
      await noPageOverflow(page);
    });
  }
}

for (const path of ['/c/numbers', '/stickers', '/next']) {
  for (const [width, height] of [
    [390, 844],
    [1280, 800],
  ]) {
    test(`${path} at ${width}px keeps every control free`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await openMenu(page, { path, age: 4 });
      await settled(page);
      expect(await overlaps(page)).toEqual([]);
      await noPageOverflow(page);
      await page.screenshot({ path: `${OUT}/route${path.replaceAll('/', '-')}-${width}.png` });
    });
  }
}

// ── Autonomous life ──────────────────────────────────────────────

test('the panda wanders on its own with calm pauses and no repeats', async ({ page }) => {
  test.setTimeout(90000);
  await page.setViewportSize({ width: 1280, height: 800 });
  await openMenu(page, { mascotSeed: 11 });
  await settled(page, { stayIdle: false });
  await recordStates(page);
  const start = Date.now();
  await expect
    .poll(async () => (await page.evaluate(() => window.__mascot.snapshot().history.length)), {
      timeout: 60000,
      intervals: [1000],
    })
    .toBeGreaterThanOrEqual(2);
  const elapsed = Date.now() - start;
  // Two behaviors need at least one full idle pause (≥ 6 s) in between.
  expect(elapsed).toBeGreaterThan(5000);
  const { history } = await snap(page);
  expect(new Set(history).size).toBe(history.length);
  for (const state of history)
    expect([
      'walk',
      'peekSide',
      'peekTop',
      'wave',
      'eatBamboo',
      'tripAndRecover',
      'chaseButterfly',
      'cursorCurious',
      'happyDance',
    ]).toContain(state);
});

const POSES = [
  ['walk', 700],
  ['wave', 1100],
  ['eatBamboo', 2200],
  ['tripAndRecover', 1700],
  ['chaseButterfly', 2600],
  ['happyDance', 900],
  ['peekSide', 1900],
  ['peekTop', 2200],
  ['sleep', 3600],
];

test('every autonomous behavior can be triggered deterministically and looks right', async ({ page }) => {
  test.setTimeout(120000);
  await page.setViewportSize({ width: 1280, height: 800 });
  await openMenu(page);
  await settled(page);
  for (const [state, wait] of POSES) {
    await page.evaluate(() => window.__mascot.trigger('idle'));
    await page.waitForTimeout(300);
    expect(await page.evaluate((s) => window.__mascot.trigger(s), state)).toBe(true);
    await page.waitForTimeout(wait);
    expect(await stateOf(page)).toBe(state);
    expect(await overlaps(page)).toEqual([]);
    await page.screenshot({ path: `${OUT}/pose-${state}.png` });
    // Let peeks slide back and the panda return before the next one.
    await expect.poll(() => stateOf(page), { timeout: 12000 }).toMatch(/^(idle|sleep)$/);
    if (state === 'sleep') {
      await page.mouse.move(10, 10);
      await page.mouse.click(10, 10);
      await expect.poll(() => stateOf(page)).toMatch(/^(wake|idle)$/);
      await expect.poll(() => stateOf(page), { timeout: 5000 }).toBe('idle');
    }
  }
});

for (const [kind, state, accessory] of [
  ['balloons', 'encounterBalloons', 'none'],
  ['sunglasses', 'encounterCool', 'sunglasses'],
  ['dino', 'encounterDino', 'dino'],
]) {
  test(`rare encounter: ${kind}`, async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await openMenu(page, { query: `&mascotEncounter=${kind}` });
    await expect.poll(() => stateOf(page), { timeout: 12000 }).toBe(state);
    await page.waitForTimeout(kind === 'balloons' ? 2600 : 1600);
    expect(await panda(page).getAttribute('data-mascot-accessory')).toBe(accessory);
    expect(await overlaps(page)).toEqual([]);
    await page.screenshot({ path: `${OUT}/encounter-${kind}.png` });
    await expect.poll(() => stateOf(page), { timeout: 15000 }).toBe('idle');
    if (kind === 'dino') expect(await panda(page).getAttribute('data-mascot-accessory')).toBe('none');
  });
}

test('rare encounters are remembered with a cooldown, never every visit', async ({ page }) => {
  await openMenu(page);
  await settled(page);
  const memory = await page.evaluate(() => ({
    session: sessionStorage.getItem('umniche.mascot.session'),
    local: localStorage.getItem('umniche.mascot.v1'),
  }));
  expect(memory.session).toBe('1');
  // Forcing writes the cooldown memory.
  await page.goto('/?mascotSeed=5&mascotEncounter=sunglasses#/kid');
  await expect.poll(() => page.evaluate(() => localStorage.getItem('umniche.mascot.v1'))).toContain('sunglasses');
});

// ── Touch, mouse and keyboard ────────────────────────────────────

test('belly, nose and head taps give tickle, sneeze and head pat', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await openMenu(page);
  const s = await settled(page);
  expect(s.height).toBeGreaterThanOrEqual(160);
  for (const [rx, ry, zone, state] of [
    [100, 185, 'belly', 'tickle'],
    [100, 101, 'nose', 'sneeze'],
    [72, 48, 'head', 'headPat'],
  ]) {
    await expect.poll(() => stateOf(page), { timeout: 6000 }).toBe('idle');
    const point = await pointOn(page, rx, ry);
    await page.mouse.click(point.x, point.y);
    await expect.poll(() => stateOf(page)).toBe(state);
    expect(await panda(page).getAttribute('data-mascot-zone')).toBe(zone);
    await page.screenshot({ path: `${OUT}/reaction-${state}.png` });
  }
});

test('belly tickles vary between taps', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await openMenu(page);
  await settled(page);
  const transforms = new Set();
  for (let i = 0; i < 3; i++) {
    await expect.poll(() => stateOf(page), { timeout: 6000 }).toBe('idle');
    const point = await pointOn(page, 100, 185);
    await page.mouse.click(point.x, point.y);
    await page.waitForFunction(()=> {
      const pose=window.__mascot.snapshot();
      return pose.state==='tickle' && pose.phase==='active';
    });
    // The arm has a distinct angle in all three poses. Only one pose kicks.
    transforms.add(await page.locator('[data-part="leftArm"]').getAttribute('transform'));
  }
  expect(transforms.size).toBeGreaterThan(1);
});

test('small screens use dependable halves: lower tickles, upper pats and sometimes sneezes', async ({
  browser,
}) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
  const page = await context.newPage();
  try {
    await openMenu(page, { age: 4 });
    const s = await settled(page);
    test.skip(s.state !== 'idle', 'panda tucked away on this layout');
    expect(s.height).toBeLessThan(160);
    const lower = await pointOn(page, 100, 200);
    await page.touchscreen.tap(lower.x, lower.y);
    await expect.poll(() => stateOf(page)).toBe('tickle');
    const zones = [];
    for (let i = 0; i < 3; i++) {
      await expect.poll(() => stateOf(page), { timeout: 6000 }).toBe('idle');
      const upper = await pointOn(page, 100, 70);
      await page.touchscreen.tap(upper.x, upper.y);
      await expect.poll(() => stateOf(page)).not.toBe('idle');
      zones.push(await panda(page).getAttribute('data-mascot-zone'));
    }
    expect(zones).toEqual(['head', 'head', 'nose']);
  } finally {
    await context.close();
  }
});

test('rapid toddler taps give exactly one somersault, never a queue', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await openMenu(page);
  await settled(page);
  await recordStates(page);
  const point = await pointOn(page, 100, 185);
  for (let i = 0; i < 10; i++) await page.mouse.click(point.x, point.y, { delay: 20 });
  await expect.poll(() => stateOf(page), { timeout: 6000 }).toBe('idle');
  const states = await page.evaluate(() => window.__states);
  expect(states.filter((state) => state === 'somersault')).toHaveLength(1);
  // Nothing piles up: at most a couple of reactions around the somersault.
  expect(states.filter((state) => state !== 'idle').length).toBeLessThanOrEqual(5);
});

test('press and hold hugs the finger until release', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await openMenu(page);
  await settled(page);
  const point = await pointOn(page, 100, 170);
  await page.mouse.move(point.x, point.y);
  await page.mouse.down();
  await expect.poll(() => stateOf(page), { timeout: 2000 }).toBe('hugPointer');
  await page.waitForTimeout(800);
  expect(await stateOf(page)).toBe('hugPointer');
  await page.screenshot({ path: `${OUT}/reaction-hug.png` });
  await page.mouse.up();
  await expect.poll(() => stateOf(page), { timeout: 3000 }).toBe('idle');
});

for (const [edge, fx, fy] of [
  ['left', 0, 0.5],
  ['right', 1, 0.5],
  ['top', 0.5, 0],
  ['bottom', 0.5, 1],
]) {
  test(`drag to the ${edge} edge stays inside and lands safely`, async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await openMenu(page);
    await settled(page);
    const start = await pointOn(page, 100, 160);
    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    const target = { x: fx * 1280 + (fx === 0 ? 2 : fx === 1 ? -2 : 0), y: fy * 800 + (fy === 0 ? 2 : fy === 1 ? -2 : 0) };
    for (let i = 1; i <= 16; i++) {
      await page.mouse.move(start.x + ((target.x - start.x) * i) / 16, start.y + ((target.y - start.y) * i) / 16);
      await page.waitForTimeout(16);
    }
    expect(await stateOf(page)).toBe('drag');
    const box = await panda(page).boundingBox();
    expect(box.x).toBeGreaterThanOrEqual(-1);
    expect(box.y).toBeGreaterThanOrEqual(-1);
    expect(box.x + box.width).toBeLessThanOrEqual(1281);
    expect(box.y + box.height).toBeLessThanOrEqual(801);
    await page.screenshot({ path: `${OUT}/drag-${edge}.png` });
    await page.mouse.up();
    await expect.poll(() => stateOf(page), { timeout: 5000 }).toMatch(/^(idle|hidden|arrive)$/);
    await expect.poll(() => stateOf(page), { timeout: 8000 }).toBe('idle');
    expect(await overlaps(page)).toEqual([]);
    expect(new URL(page.url()).hash).toBe('#/kid');
  });
}

test('dropping the panda on a game card never opens the game', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await openMenu(page);
  await settled(page);
  const tile = page.getByRole('button', { name: /Числа/ });
  const tileBox = await tile.boundingBox();
  const start = await pointOn(page, 100, 160);
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  const end = { x: tileBox.x + tileBox.width / 2, y: tileBox.y + tileBox.height / 2 };
  for (let i = 1; i <= 12; i++) {
    await page.mouse.move(start.x + ((end.x - start.x) * i) / 12, start.y + ((end.y - start.y) * i) / 12);
    await page.waitForTimeout(16);
  }
  await page.mouse.up();
  await page.waitForTimeout(1200);
  expect(new URL(page.url()).hash).toBe('#/kid');
  await expect(page.getByRole('heading', { name: 'Здравей, Мими!' })).toBeVisible();
  await expect.poll(() => stateOf(page), { timeout: 8000 }).toBe('idle');
  expect(await overlaps(page)).toEqual([]);
});

test('an interrupted drag (pointercancel) never leaves the panda frozen mid-air', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await openMenu(page);
  await settled(page);
  const start = await pointOn(page, 100, 160);
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(start.x - 60, start.y - 200, { steps: 8 });
  expect(await stateOf(page)).toBe('drag');
  await panda(page).evaluate((element) =>
    element.dispatchEvent(new PointerEvent('pointercancel', { pointerId: 1, bubbles: true })),
  );
  await expect.poll(() => stateOf(page), { timeout: 4000 }).toMatch(/^(fall|land|idle|leave|hidden|arrive)$/);
  await expect.poll(() => stateOf(page), { timeout: 8000 }).toBe('idle');
  await page.mouse.up();
  // Window blur mid-drag also puts it down.
  const again = await pointOn(page, 100, 160);
  await page.mouse.move(again.x, again.y);
  await page.mouse.down();
  await page.mouse.move(again.x + 80, again.y - 150, { steps: 6 });
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await page.mouse.up();
  await expect.poll(() => stateOf(page), { timeout: 8000 }).toBe('idle');
  expect(await overlaps(page)).toEqual([]);
});

test('keyboard: Tab reaches the panda, Enter and Space give friendly reactions', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await openMenu(page);
  await settled(page);
  await expect(panda(page)).toHaveAttribute('role', 'button');
  await expect(panda(page)).toHaveAttribute('aria-label', /панда/);
  await expect(page.locator('[data-mascot-overlay] [aria-live]')).toHaveCount(0);
  await expect(panda(page)).toHaveAttribute('tabindex','0');
  await settled(page);
  await panda(page).focus();
  await expect(panda(page)).toBeFocused();
  await page.keyboard.press('Enter');
  await expect.poll(() => stateOf(page)).toBe('headPat');
  await expect.poll(() => stateOf(page), { timeout: 4000 }).toBe('idle');
  const scroll = await page.evaluate(() => scrollY);
  await page.keyboard.press(' ');
  await expect.poll(() => stateOf(page)).toBe('tickle');
  expect(await page.evaluate(() => scrollY)).toBe(scroll);
  // Start at the preceding control. Tabbing through the entire page scrolls
  // the panda out of its safe zone, where it deliberately becomes unfocusable.
  await settled(page);
  await page.evaluate(() => {
    const panda=document.querySelector('[data-menu-mascot]');
    const before=[...document.querySelectorAll('button:not(:disabled),a[href],[tabindex="0"]')]
      .filter(el=>el.getClientRects().length && (el.compareDocumentPosition(panda)&Node.DOCUMENT_POSITION_FOLLOWING));
    before.at(-1).focus({preventScroll:true});
  });
  let reached = false;
  for (let i = 0; i < 2 && !reached; i++) {
    await page.keyboard.press('Tab');
    reached = await panda(page).evaluate((element) => document.activeElement === element);
  }
  expect(reached).toBe(true);
});

test('prefers-reduced-motion: a calm, stationary panda with gentle reactions', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 1280, height: 800 });
  await openMenu(page);
  const s = await settled(page, { stayIdle: false });
  expect(s.calm).toBe(true);
  await expect(panda(page)).toHaveAttribute('data-calm', '');
  const x = s.x;
  await page.waitForTimeout(3000);
  const later = await snap(page);
  expect(later.x).toBe(x);
  expect(later.state).toBe('idle');
  const point = await pointOn(page, 100, 185);
  await page.mouse.click(point.x, point.y);
  await expect.poll(() => stateOf(page)).toBe('calmReact');
  await page.screenshot({ path: `${OUT}/reduced-motion.png` });
  // No dragging, no tumbling.
  await page.mouse.move(point.x, point.y);
  await page.mouse.down();
  await page.mouse.move(point.x + 100, point.y - 120, { steps: 6 });
  expect(await stateOf(page)).not.toBe('drag');
  await page.mouse.up();
  expect((await snap(page)).x).toBe(x);
  // The stored setting does the same.
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await seed(page, { reducedMotion: true });
  await page.goto('/?mascotSeed=5#/kid');
  await page.waitForFunction(() => Boolean(window.__mascot));
  expect((await settled(page)).calm).toBe(true);
});

test('sound effects follow the SFX setting and never pile up', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await openMenu(page, { sound: false });
  await settled(page);
  const point = await pointOn(page, 100, 185);
  await page.mouse.click(point.x, point.y);
  await page.waitForTimeout(150);
  expect(await page.evaluate(() => window.__mascot.voices())).toBe(0);

  await openMenu(page, { sound: true });
  await settled(page);
  const again = await pointOn(page, 100, 185);
  // Sample throughout the reaction, including the delayed active phase.
  await page.evaluate(() => {
    window.voicePeak = 0;
    window.voiceSample = setInterval(() => {
      window.voicePeak = Math.max(window.voicePeak, window.__mascot.voices());
    }, 16);
  });
  let peak = 0;
  for (let i = 0; i < 8; i++) {
    await page.mouse.click(again.x, again.y);
    peak = Math.max(peak, await page.evaluate(() => window.__mascot.voices()));
  }
  await page.waitForTimeout(900);
  peak = Math.max(peak, await page.evaluate(() => {
    clearInterval(window.voiceSample);
    return window.voicePeak;
  }));
  expect(peak).toBeLessThanOrEqual(2);
  if ((await page.evaluate(() => window.__mascot.audioState())) === 'running') expect(peak).toBeGreaterThan(0);
});

test('parents can switch the panda off and the choice survives a reload', async ({ page }) => {
  await seed(page, { reducedMotion: false });
  await createParentPin(page);
  await page.getByRole('tab', { name: 'Настройки' }).click();
  const toggle = page.getByRole('switch', { name: /Пандата в менютата/ });
  await expect(toggle).toHaveAttribute('aria-checked', 'true');
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-checked', 'false');
  await page.goto('/?mascotSeed=5#/kid');
  await expect(page.getByRole('heading', { name: 'Здравей, Мими!' })).toBeVisible();
  await page.waitForTimeout(1500);
  await expect(panda(page)).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Здравей, Мими!' })).toBeVisible();
  await page.waitForTimeout(1500);
  await expect(panda(page)).toHaveCount(0);
  expect(await page.evaluate(() => window.__mascotStats?.().loops ?? 0)).toBe(0);
});

test('the panda pauses for the parent panel, a used-up time limit and hidden tabs', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await openMenu(page);
  await settled(page);
  await page.goto('/?mascotSeed=5#/parent');
  await expect(panda(page)).toHaveCount(0);
  expect(await page.evaluate(() => window.__mascotStats().controllers)).toBe(0);

  await seed(page, { reducedMotion: false, dailyMin: 1 });
  await page.goto('/?mascotSeed=5#/kid');
  await expect(page.getByRole('heading', { name: 'Днес играхме достатъчно' })).toBeVisible();
  await page.waitForTimeout(1200);
  await expect(panda(page)).toHaveCount(0);

  await openMenu(page);
  await settled(page);
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  expect((await snap(page)).paused).toContain('hidden');
  expect(await page.evaluate(() => window.__mascot.stats().loops)).toBe(0);
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => false });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect.poll(async () => (await snap(page)).paused).toEqual([]);
});

test('rotating the phone mid-walk and mid-drag keeps the panda on screen and clear', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await openMenu(page, { age: 4 });
  const s = await settled(page);
  if (s.state === 'idle') await page.evaluate(() => window.__mascot.trigger('walk'));
  await page.waitForTimeout(300);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(1600);
  expect(await overlaps(page)).toEqual([]);
  await noPageOverflow(page);
  await expect.poll(() => stateOf(page), { timeout: 8000 }).toMatch(/^(idle|hidden)$/);

  await page.setViewportSize({ width: 1280, height: 800 });
  await expect.poll(() => stateOf(page), { timeout: 8000 }).toBe('idle');
  const start = await pointOn(page, 100, 160);
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(start.x - 300, start.y - 250, { steps: 8 });
  await page.setViewportSize({ width: 800, height: 1280 });
  await page.mouse.move(400, 300, { steps: 4 });
  await page.mouse.up();
  await expect.poll(() => stateOf(page), { timeout: 8000 }).toMatch(/^(idle|hidden)$/);
  const box = await panda(page).boundingBox();
  if ((await stateOf(page)) === 'idle') {
    expect(box.x + box.width).toBeLessThanOrEqual(801);
    expect(box.y + box.height).toBeLessThanOrEqual(1281);
  }
  expect(await overlaps(page)).toEqual([]);
});

test('offline: the panda lives in the installed app without a network', async ({ page, context }) => {
  await openMenu(page);
  await settled(page);
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);
  await context.setOffline(true);
  await page.reload();
  await page.waitForFunction(() => Boolean(window.__mascot));
  const s = await settled(page);
  expect(['idle', 'hidden']).toContain(s.state);
  await context.setOffline(false);
});

test('performance: repeated menu navigation leaks no loops, listeners or nodes', async ({ page, browserName }) => {
  test.setTimeout(120000);
  await page.setViewportSize({ width: 1280, height: 800 });
  await openMenu(page);
  await settled(page);
  // Chromium exposes native listener counts. Track explicit registrations
  // during navigation in engines without the DevTools protocol.
  const cdp = browserName === 'chromium' ? await page.context().newCDPSession(page) : null;
  if (!cdp) await page.evaluate(() => {
    const active = new Map();
    const add = window.addEventListener;
    const remove = window.removeEventListener;
    const key = (type, options) => type + ':' + Boolean(typeof options === 'boolean' ? options : options?.capture);
    window.addEventListener = function(type, fn, options) {
      const id = key(type, options);
      if (!options?.once && fn) {
        if (!active.has(id)) active.set(id, new Set());
        active.get(id).add(fn);
      }
      return add.call(this,type,fn,options);
    };
    window.removeEventListener = function(type, fn, options) {
      active.get(key(type,options))?.delete(fn);
      return remove.call(this,type,fn,options);
    };
    window.listenerCount = () => [...active.values()].reduce((sum,set)=>sum+set.size,0);
  });
  const listeners = async () => {
    if (!cdp) return page.evaluate(() => window.listenerCount());
    const { result } = await cdp.send('Runtime.evaluate', { expression: 'window' });
    const { listeners: all } = await cdp.send('DOMDebugger.getEventListeners', { objectId: result.objectId });
    return all.length;
  };
  const measure = async () => ({
    listeners: await listeners(),
    nodes: await page.evaluate(() => document.getElementsByTagName('*').length),
    stats: await page.evaluate(() => window.__mascotStats?.() ?? window.__mascot.stats()),
  });
  const routes = ['#/c/numbers', '#/stickers', '#/next', '#/kid'];
  let baseline = null;
  for (let cycle = 0; cycle < 18; cycle++) {
    for (const route of routes) {
      await page.evaluate((hash) => {
        location.hash = hash;
      }, route);
      await page.waitForFunction(() => Boolean(window.__mascot?.snapshot()));
    }
    await page.waitForTimeout(150);
    if (cycle === 2) baseline = await measure();
  }
  await page.waitForTimeout(600);
  const end = await measure();
  expect(end.stats.controllers).toBe(1);
  expect(end.stats.loops).toBeLessThanOrEqual(1);
  expect(await page.locator('[data-mascot-overlay]').count()).toBe(1);
  expect(end.listeners).toBeLessThanOrEqual(baseline.listeners + 2);
  expect(end.nodes).toBeLessThan(baseline.nodes * 1.1 + 40);

  // Frame pacing while walking.
  await settled(page);
  await page.evaluate(() => window.__mascot.trigger('walk'));
  const frames = await page.evaluate(
    () =>
      new Promise((resolve) => {
        const deltas = [];
        let last = performance.now();
        const step = (now) => {
          deltas.push(now - last);
          last = now;
          if (deltas.length < 90) requestAnimationFrame(step);
          else resolve(deltas.slice(5).sort((a, b) => a - b));
        };
        requestAnimationFrame(step);
      }),
  );
  const median = frames[Math.floor(frames.length / 2)];
  expect(median).toBeLessThan(25);
});

// ── Level completion: the same character cheers ──────────────────

test.describe('completion', () => {
  test.use({ hasTouch: true });

test('round and final dances use the same rig, then the menu panda keeps celebrating', async ({ page }) => {
  test.setTimeout(90000);
  await page.setViewportSize({ width: 390, height: 844 });
  await seed(page, { reducedMotion: false });
  const activity = catalog.find((item) => item.engine === 'counting' && item.ageMin === 2);
  await page.goto('/?mascotSeed=5#/play/' + activity.id);
  const seen = new Map();
  const done = page.getByText('Заедно извън екрана', { exact: true });
  const evidence = { actions: 0, wrongAttempts: 0, hints: 0 };
  for (let round = 0; round < 4; round++) {
    await expect(page.locator('.playful-game')).toBeVisible();
    // Never roams over an active game.
    await expect(panda(page)).toHaveCount(0);
    const id = await page.locator('.playful-game').getAttribute('data-activity');
    const variant = seen.get(id) ?? 0;
    seen.set(id, variant + 1);
    await solveGame(page, byId.get(id), variant, evidence);
    await expect(page.locator('[data-panda-dance] [data-panda-rig]')).toBeVisible();
    if (await done.count()) break;
    await page.getByRole('button', { name: 'Продължи', exact: true }).press('Enter');
  }
  await expect(done).toBeVisible();
  const rig = page.locator('[data-panda-dance] [data-panda-rig]');
  await expect(rig).toHaveAttribute('data-dance', /dancing|done/);
  await page.screenshot({ path: `${OUT}/celebration-390.png` });
  await expect(page.getByRole('button', { name: 'Още веднъж', exact: true })).toBeEnabled();
  await page.getByRole('button', { name: 'Готово', exact: true }).press('Enter');
  await expect(page.getByRole('heading', { name: 'Здравей, Мими!' })).toBeVisible();
  await page.waitForFunction(() => Boolean(window.__mascot));
  await expect.poll(() => stateOf(page), { timeout: 10000 }).toMatch(/^(celebrate|hidden)$/);
});

test('reduced motion: the completion panda stands still and smiles', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await seed(page, { reducedMotion: true });
  await page.goto('/#/ds');
  // The design-system preview is dev-only; use the round screen instead when absent.
  const activity = catalog.find((item) => item.engine === 'counting' && item.ageMin === 2);
  await page.goto('/#/play/' + activity.id);
  await expect(page.locator('.playful-game')).toBeVisible();
  const id = await page.locator('.playful-game').getAttribute('data-activity');
  await solveGame(page, byId.get(id), 0, { actions: 0, wrongAttempts: 0, hints: 0 });
  const rig = page.locator('[data-panda-dance] [data-panda-rig]');
  await expect(rig).toBeVisible();
  await expect(rig).toHaveAttribute('data-dance', 'still');
});
});
