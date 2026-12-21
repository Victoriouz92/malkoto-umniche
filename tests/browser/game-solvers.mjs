import { expect } from '@playwright/test';
import { bg } from '../../src/i18n/bg.ts';
import { schemaFor } from '../../src/engines/schemas.ts';
import { variantRandom } from '../../src/engines/shared/variant.ts';
import { shuffle } from '../../src/engines/shared/random.ts';
import { countingVariant } from '../../src/engines/counting/variants.ts';
import { compareVariant } from '../../src/engines/compare/variants.ts';
import { lettersVariant } from '../../src/engines/letters/variants.ts';
import { patternVariant } from '../../src/engines/pattern/variants.ts';
import { sequencingVariant } from '../../src/engines/sequencing/variants.ts';
import { sortingVariant } from '../../src/engines/sorting/variants.ts';
import { soundMatchVariant } from '../../src/engines/sound-match/variants.ts';
import { generateMaze, canMove } from '../../src/engines/shared/generators/maze.ts';
import { routeSolution } from '../../src/engines/route-program/schema.ts';
import { BLUEPRINTS } from '../../src/engines/shape-builder/blueprints.ts';
import { shapeLabel } from '../../src/engines/shared/shapeNames.ts';

export const label = (id) => bg['asset.' + id];
const tokenName = (token) =>
  token.kind === 'asset' ? label(token.id) : shapeLabel(token.shape, token.color);
const variants = {
  counting: countingVariant,
  compare: compareVariant,
  letters: lettersVariant,
  pattern: patternVariant,
  sorting: sortingVariant,
  'sound-match': soundMatchVariant,
};

function parameters(activity, variant) {
  const parsed = schemaFor(activity.engine).paramsSchema.parse(activity.params);
  if (activity.engine === 'sequencing') return sequencingVariant(parsed, variant);
  return variant && variants[activity.engine]
    ? variants[activity.engine](parsed, variantRandom(activity.id, variant))
    : parsed;
}

// These drivers use visible controls. Expected answers come from authored tasks,
// but completion, progress and saved results must be produced by real UI actions.
export async function solveGame(page, activity, variant, evidence) {
  const p = parameters(activity, variant);
  const game = page.locator('.playful-game');
  let action = 0;
  const activate = async (button) => {
    await expect(button).toBeEnabled();
    if (action++ % 2) await button.press('Enter');
    else await button.tap();
    evidence.actions++;
  };
  const button = (name) => game.getByRole('button', { name, exact: true });
  const tick = async (ms = 2000) => {
    await page.clock.runFor(ms);
  };
  const wrong = async (target) => {
    await activate(target);
    evidence.wrongAttempts++;
  };
  const tokenButton = async (token) => {
    const candidates = button(tokenName(token));
    for (let i = 0; i < (await candidates.count()); i++) {
      const candidate = candidates.nth(i);
      const scale = await candidate.evaluate((node) => {
        const scaled = node.querySelector('[style*="scale("]');
        return scaled ? Number(/scale\(([\d.]+)\)/.exec(scaled.style.transform)?.[1]) : 1;
      });
      if (Math.abs(scale - (token.scale ?? 1)) < 0.001) return candidate;
    }
    throw new Error('No visible token ' + JSON.stringify(token));
  };

  switch (activity.engine) {
    case 'puzzle': {
      const pieces = game.getByRole('group', { name: 'Картинки', exact: true });
      const holes = game.getByRole('group', { name: 'Сенки', exact: true });
      await activate(button('Подсказка'));
      evidence.hints++;
      if (await holes.locator('[aria-label^="Сянка: "][role=img]').count()) {
        for (let i = 0; i < p.pieces.length; i++) {
          const shadow = await holes
            .locator('[aria-label^="Сянка: "][role=img]')
            .getAttribute('aria-label');
          const answer = shadow.slice('Сянка: '.length);
          if (!i) await wrong(button(label(p.pieces.find((id) => label(id) !== answer))));
          await activate(button(answer));
        }
        break;
      }
      const first = p.pieces[0],
        other = p.pieces[1];
      await activate(pieces.getByRole('button', { name: label(first), exact: true }));
      await wrong(holes.getByRole('button', { name: 'Сянка: ' + label(other), exact: true }));
      await expect(
        pieces.getByRole('button', { name: label(first), exact: true }),
      ).toBeVisible();
      for (const [index, id] of p.pieces.entries()) {
        const piece = pieces.getByRole('button', { name: label(id), exact: true });
        const hole = holes.getByRole('button', { name: 'Сянка: ' + label(id), exact: true });
        await activate(index % 2 ? hole : piece);
        await activate(index % 2 ? piece : hole);
      }
      break;
    }
    case 'matching': {
      const columns = game.locator('div[class*="_column_"]');
      const left = columns.nth(0),
        right = columns.nth(1);
      const rightName = (id) => (p.rightMode === 'silhouette' ? 'сянка: ' : '') + label(id);
      await activate(left.getByRole('button', { name: label(p.pairs[0].left), exact: true }));
      await wrong(
        right.getByRole('button', { name: rightName(p.pairs[1].right), exact: true }),
      );
      for (const [index, pair] of p.pairs.entries()) {
        const a = left.getByRole('button', { name: label(pair.left), exact: true });
        const b = right.getByRole('button', { name: rightName(pair.right), exact: true });
        await activate(index % 2 ? b : a);
        await activate(index % 2 ? a : b);
      }
      break;
    }
    case 'sorting': {
      const bin = (id) =>
        button('кошница: ' + label(p.bins.find((item) => item.id === id).asset));
      const items = () => game.locator('button[data-draggable]');
      const first = p.items[0];
      await activate(
        items()
          .and(button(label(first.asset)))
          .first(),
      );
      await wrong(bin(p.bins.find((item) => item.id !== first.bin).id));
      for (const [index, item] of p.items.entries()) {
        const piece = items()
          .and(button(label(item.asset)))
          .first();
        await activate(index % 2 ? bin(item.bin) : piece);
        await activate(index % 2 ? piece : bin(item.bin));
      }
      break;
    }
    case 'counting':
      for (const round of p.rounds) {
        if (await button('Добави един').count()) {
          await wrong(button('Провери'));
          await expect(game.getByText('Добави още.')).toBeVisible();
          for (let i = 0; i <= round.count; i++) await activate(button('Добави един'));
          await wrong(button('Провери'));
          await activate(button('Върни един'));
          await activate(button('Провери'));
          await tick(1000);
          continue;
        }
        for (let i = 0; i < round.count; i++)
          await activate(button(label(round.asset) + ' ' + (i + 1)));
        await wrong(
          game
            .getByRole('button')
            .filter({ hasText: /^\d+$/ })
            .filter({
              hasNotText: new RegExp('^' + round.count + '$'),
            })
            .first(),
        );
        await activate(button(String(round.count)));
        await tick(1000);
      }
      break;
    case 'compare':
      for (const round of p.rounds) {
        const left = p.mode === 'size' ? round.left.token.scale : round.left.count;
        const right = p.mode === 'size' ? round.right.token.scale : round.right.count;
        const winner = p.ask === 'more' ? left > right : left < right;
        await wrong(button(winner ? 'дясната страна' : 'лявата страна'));
        await activate(button(winner ? 'лявата страна' : 'дясната страна'));
        await tick(1500);
      }
      break;
    case 'math':
      for (const round of p.rounds) {
        const result = p.op === 'add' ? round.a + round.b : round.a - round.b;
        if (await button('Добави мънисто').count()) {
          await activate(button('Добави мънисто'));
          await activate(button('Върни мънисто'));
          if (result) await wrong(button('Провери'));
          for (let i = 0; i < result; i++) await activate(button('Добави мънисто'));
          await activate(button('Провери'));
          await tick(1400);
          continue;
        }
        const answers = game.getByRole('button');
        const correct = button(result + ' ' + label(round.asset));
        await wrong(answers.filter({ hasNotText: new RegExp('^' + result + '$') }).first());
        await activate(correct);
        await tick(1400);
      }
      break;
    case 'letters':
      if (p.mode === 'find') {
        if (activity.ageMin === 3 && activity.id.startsWith('expedition-')) {
          let remaining = p.grid.filter((c) => c === p.target).length;
          const wagons = game.locator('[aria-current]');
          for (let i = 0; i < p.grid.length; i++) {
            const letter = await wagons.nth(i).innerText();
            if (letter === p.target) {
              await activate(button('Спри'));
              if (--remaining === 0) break;
            } else await wrong(button('Спри'));
            if (i + 1 < p.grid.length) await activate(button('Напред →'));
          }
          break;
        }
        const magnet=game.getByRole('button',{name:/Включи магнита/});
        if(await magnet.count()){
          await activate(magnet);
          await wrong(button(p.grid.find(c=>c!==p.target)).first());
          for(const target of await button(p.target).all()){await activate(magnet);await activate(target)}
          break;
        }
        const other = p.grid.find((letter) => letter !== p.target);
        if (other) await wrong(button(other).first());
        if (await game.getByText('Скочи на листото с', { exact: false }).count()) {
          for (const _ of p.grid.filter((c) => c === p.target))
            await activate(button(p.target));
        } else for (const target of await button(p.target).all()) await activate(target);
      } else
        for (const round of p.rounds) {
          await wrong(button(round.choices.find((letter) => letter !== round.letter)));
          await activate(button(round.letter));
          await tick(1700);
        }
      break;
    case 'pattern': {
      const answer = p.sequence[p.gapIndex];
      const alternatives = game.getByRole('button');
      const correct = await tokenButton(answer);
      if ((await alternatives.count()) > 1) {
        for (const candidate of await alternatives.all()) {
          if (
            await candidate.evaluate(
              (node, answer) => node.getAttribute('aria-label') !== answer,
              tokenName(answer),
            )
          ) {
            await wrong(candidate);
            break;
          }
        }
      }
      await activate(correct);
      if (activity.ageMin >= 5 && p.sequence[p.gapIndex + 1])
        await activate(await tokenButton(p.sequence[p.gapIndex + 1]));
      await tick(1600);
      break;
    }
    case 'odd-one-out':
      await wrong(await tokenButton(p.items.find((_, index) => index !== p.oddIndex)));
      await activate(await tokenButton(p.items[p.oddIndex]));
      if (await game.getByText('Събери останалите в отбор!').count()) {
        for (const [i, item] of p.items.entries())
          if (i !== p.oddIndex) await activate(await tokenButton(item));
      }
      await tick(1800);
      break;
    case 'sequencing':
      if (activity.id.startsWith('expedition-') && activity.ageMin >= 5) {
        for (let i = 0; i < p.items.length - 1; i++) {
          const tiles = game.getByRole('button');
          const sizes = await tiles.evaluateAll((nodes) =>
            nodes.map((node) =>
              Number(
                /scale\(([^)]+)\)/.exec(
                  node.querySelector('[style*="scale("]')?.style.transform ?? '',
                )?.[1] ?? 1,
              ),
            ),
          );
          const from = sizes.indexOf(p.items[i].scale);
          if (from === i) continue;
          await activate(tiles.nth(from));
          await activate(tiles.nth(i));
          [sizes[i], sizes[from]] = [sizes[from], sizes[i]];
          if (sizes.every((n, j) => n === p.items[j].scale)) break;
        }
        break;
      }
      await wrong(await tokenButton(p.items[p.items.length - 1]));
      for (const item of p.items) await activate(await tokenButton(item));
      break;
    case 'memory':
      if (p.mode === 'pairs') {
        const cards = game.locator('button[aria-pressed]');
        if (activity.id.startsWith('expedition-')) {
          const names = await cards.evaluateAll((nodes) =>
            nodes.map((n) => n.getAttribute('aria-label')),
          );
          await activate(button('Скрий картите'));
          await activate(button('Погледни пак'));
          await activate(button('Скрий картите'));
          await wrong(cards.nth(names.findIndex((n) => n !== label(p.items[0]))));
          await tick(1100);
          for (const item of p.items)
            for (const [i, name] of names.entries())
              if (name === label(item)) await activate(cards.nth(i));
          break;
        }
        const remembered = new Map();
        let pairsSolved = 0;
        for (let i = 0; i < p.items.length * 2; i += 2) {
          await activate(cards.nth(i));
          await expect(cards.nth(i)).toHaveAttribute('aria-pressed', 'true');
          const first = await cards.nth(i).getAttribute('aria-label');
          await activate(cards.nth(i + 1));
          if (pairsSolved === p.items.length - 1) return;
          await expect(cards.nth(i + 1)).toHaveAttribute('aria-pressed', 'true');
          const second = await cards.nth(i + 1).getAttribute('aria-label');
          for (const [name, index] of [
            [first, i],
            [second, i + 1],
          ]) {
            remembered.set(name, [...(remembered.get(name) ?? []), index]);
          }
          if (first !== second) {
            evidence.wrongAttempts++;
            await tick(1500);
            await expect(cards.nth(i)).toHaveAttribute('aria-pressed', 'false');
            await expect(cards.nth(i + 1)).toHaveAttribute('aria-pressed', 'false');
          } else pairsSolved++;
        }
        for (const indices of remembered.values()) {
          if ((await cards.nth(indices[0]).getAttribute('aria-pressed')) === 'true') continue;
          await activate(cards.nth(indices[0]));
          await activate(cards.nth(indices[1]));
          pairsSolved++;
          if (pairsSolved === p.items.length) return;
        }
      } else {
        for (let task = 0; task < 3; task++) {
          const random = variantRandom(activity.id, variant * 3 + task);
          const sequence = shuffle(p.items, random).slice(0, p.length);
          const missing = Math.floor(random() * sequence.length);
          const expected =
            p.mode === 'missing'
              ? [sequence[missing]]
              : p.mode === 'reverse'
                ? [...sequence].reverse()
                : sequence;
          await activate(button('Запомних →'));
          await activate(button('Покажи отново'));
          evidence.hints++;
          await activate(button('Запомних →'));
          await wrong(button(label(p.items.find((item) => item !== expected[0]))));
          for (const item of expected) await activate(button(label(item)));
          await tick(1200);
        }
      }
      break;
    case 'discovery':
      for (const round of p.rounds) {
        if (p.mode === 'recall') {
          await activate(button('Продължи'));
          await activate(button('Покажи пак'));
          evidence.hints++;
          await activate(button('Продължи'));
        }
        if (activity.category === 'vehicles') {
          if (round.choices[0] === round.answer) await activate(button('Следващо'));
          await wrong(button('Потегли'));
          await expect(game.getByText('Смени със стрелките.')).toBeVisible();
          const track = game
            .getByRole('button', { name: 'Следващо', exact: true })
            .locator('..');
          for (
            let i = 0;
            i < round.choices.length &&
            !(await track.getByRole('img', { name: label(round.answer), exact: true }).count());
            i++
          )
            await activate(button('Следващо'));
          await activate(button('Потегли'));
        } else if (p.mode === 'recall' && ['food', 'vehicles'].includes(activity.themes[0])) {
          const index = p.rounds.indexOf(round);
          const right = (index + variant + round.answer.length) % 2;
          await wrong(button(right ? 'Вляво' : 'Вдясно'));
          await activate(button(right ? 'Вдясно' : 'Вляво'));
        } else {
          await wrong(button(label(round.choices.find((item) => item !== round.answer))));
          const submit=game.getByRole('button',{name:/^(Изпрати|Провери|Сервирай)$/});
          if(await submit.count())await activate(submit);
          await activate(button(label(round.answer)));
          if(await submit.count())await activate(submit);
        }
        await activate(game.getByRole('button', { name: /^(Продължи|Готово)$/ }));
      }
      break;
    case 'semantic-choice':
      for (const round of p.rounds) {
        await wrong(button(label(round.choices.find((item) => item !== round.answer))));
        await activate(button(label(round.answer)));
        await expect(game.getByText(round.explanation, { exact: true })).toBeVisible();
        await activate(game.getByRole('button', { name: /^(Следваща задача|Готово!)$/ }));
      }
      break;
    case 'sound-match':
      for (const round of p.rounds) {
        await activate(button('Чуй'));
        if (await button('Смени станцията').count()) {
          const correct = game.getByRole('img', { name: label(round.sound), exact: true });
          if (await correct.count()) await activate(button('Смени станцията'));
          await wrong(button('Това е!'));
          for (let i = 0; i < round.choices.length && !(await correct.count()); i++)
            await activate(button('Смени станцията'));
          await activate(button('Това е!'));
          await tick(1600);
          continue;
        }
        await wrong(button(label(round.choices.find((item) => item !== round.sound))));
        await tick(350);
        await activate(button(label(round.sound)));
        await tick(1600);
      }
      break;
    case 'words': {
      const parts = (await button('Подсказка за думата').count()) ? [...p.word] : p.syllables;
      if (await button('Подсказка за думата').count()) {
        await activate(button('Подсказка за думата'));
        evidence.hints++;
        await expect(button('Подсказка за думата')).toHaveAttribute('aria-pressed', 'true');
      }
      for (const [index, part] of parts.entries()) {
        if (!index) {
          const other = parts.find((value) => value !== part);
          if (other) await wrong(button(other).first());
        }
        await activate(button(part).and(game.locator('button:not(:disabled)')).first());
      }
      await tick(750);
      break;
    }
    case 'shape-builder': {
      const model = p.blueprint
        ? BLUEPRINTS[p.blueprint].pieces.map(({ shape }) => 'shape.' + shape)
        : p.model;
      for (const id of model) {
        const target = button('Постави ' + label(id).toLowerCase());
        const outline = (await target.getAttribute('aria-pressed')) !== null;
        if (outline) await activate(target);
        else await wrong(target);
        await activate(
          game
            .getByRole('group', { name: 'Избери форма' })
            .getByRole('button', { name: label(id), exact: true }),
        );
        if (!outline) await activate(target);
      }
      await tick(1900);
      break;
    }
    case 'tracing':
    case 'connect-dots':
      await wrong(button('точка 2'));
      for (let i = 0; i < p.points.length; i++) await activate(button('точка ' + (i + 1)));
      await tick(800);
      break;
    case 'spot-difference':
      for (const [index, target] of p.targets.entries()) {
        const count = p.targets.slice(0, index).filter((item) => item.id === target.id).length;
        await activate(button('Намери: ' + label(target.id)).nth(count));
      }
      await tick(1000);
      break;
    case 'coloring': {
      await expect(game.locator('canvas')).toHaveAttribute(
        'aria-label',
        /Рисунка за оцветяване/,
      );
      if (activity.id.startsWith('expedition-')) await activate(button('Вълни'));
      await game.getByText('Оцветяване с клавиатура', { exact: true }).click();
      const regions = game.getByRole('combobox');
      const count = await regions.locator('option').count();
      expect(count).toBeGreaterThan(0);
      for (let region = 1; region <= count; region++) {
        await regions.selectOption(String(region));
        await activate(button('Оцвети избраната зона'));
      }
      await activate(button('Върни последния цвят'));
      await activate(button('Оцвети избраната зона'));
      await activate(button('Готово!'));
      evidence.coloredRegions = (evidence.coloredRegions ?? 0) + count;
      break;
    }
    case 'drawing': {
      const canvas = game.locator('canvas');
      const box = await canvas.boundingBox();
      expect(box).not.toBeNull();
      await page.mouse.move(box.x + 30, box.y + 30);
      await page.mouse.down();
      await page.mouse.move(box.x + 90, box.y + 90, { steps: 8 });
      await page.mouse.up();
      await activate(button('Изтрий'));
      await canvas.tap({ position: { x: 55, y: 55 } });
      await activate(button('Готово'));
      break;
    }
    case 'maze': {
      const maze = generateMaze(p.cols, p.rows, p.seed);
      const keyIcon = game.getByRole('img', { name: /Ключ на ред/ });
      const stops = [maze.goal];
      if (await keyIcon.count()) {
        const [row, col] = (await keyIcon.getAttribute('aria-label')).match(/\d+/g).map(Number);
        stops.unshift({ x: col - 1, y: row - 1 });
      }
      let start = maze.start;
      const board = game.getByRole('application');
      await board.press('ArrowUp');
      for (const stop of stops) {
        const queue = [{ point: start, path: [] }],
          seen = new Set([start.x + ',' + start.y]);
        const directions = [
          ['ArrowUp', 0, -1],
          ['ArrowRight', 1, 0],
          ['ArrowDown', 0, 1],
          ['ArrowLeft', -1, 0],
        ];
        let solution;
        for (let i = 0; i < queue.length; i++) {
          const { point, path } = queue[i];
          if (point.x === stop.x && point.y === stop.y) {
            solution = path;
            break;
          }
          for (const [key, dx, dy] of directions) {
            const next = { x: point.x + dx, y: point.y + dy },
              token = next.x + ',' + next.y;
            if (stop !== maze.goal && next.x === maze.goal.x && next.y === maze.goal.y)
              continue;
            if (seen.has(token) || !canMove(maze, point, next)) continue;
            seen.add(token);
            queue.push({ point: next, path: [...path, key] });
          }
        }
        expect(solution?.length).toBeGreaterThan(0);
        for (const key of solution) {
          await board.press(key);
          evidence.actions++;
        }
        start = stop;
        await expect(keyIcon).toHaveCount(0);
      }
      break;
    }
    case 'road-builder':
      for (const path of p.paths) {
        // Every authored road starts rotated once. A half-turn solves straight
        // pieces, and a full turn solves all pieces, including corners.
        for (const cell of path) {
          const tile = button('Завърти отсечка ' + (cell + 1));
          for (let i = 0; i < 3; i++) {
            if (await tile.isDisabled()) break;
            await activate(tile);
          }
        }
        await tick(1700);
      }
      break;
    case 'route-program': {
      const names = { up: 'Нагоре', down: 'Надолу', left: 'Наляво', right: 'Надясно' };
      for (const mission of p.missions) {
        await activate(button('Покажи пример'));
        evidence.hints++;
        const solution = routeSolution(mission);
        expect(solution?.length).toBeGreaterThan(0);
        for (const step of solution) await activate(button(names[step]));
        if (solution.length > 5 && (await button('Промени стъпка').isVisible())) {
          await activate(button('Промени стъпка'));
          await activate(
            game.getByRole('button', { name: new RegExp('^Стъпка ' + solution.length + ':') }),
          );
          if (await button('Към картата').isVisible()) await activate(button('Към картата'));
          await activate(button(names[solution.at(-1)]));
        }
        await activate(button('Пусни влакчето'));
        await tick((solution.length + 2) * 650);
        await activate(game.getByRole('button', { name: /^(Към следващата гара|Готово!)$/ }));
      }
      break;
    }
    case 'rhythm': {
      const names = { drum: 'Лиси', bell: 'Пип', rest: 'Пауза' };
      for (const target of p.rounds) {
        await activate(button('Чуй примера'));
        await tick(target.length * p.beatMs + 300);
        const show = button('Покажи картинките');
        if (await show.count()) {
          await activate(show);
          evidence.hints++;
        }
        if (activity.id.startsWith('expedition-')) {
          const slots = game.getByRole('button', { name: /^Място / });
          const differences = [];
          for (const [i, beat] of target.entries()) {
            if (!(await slots.nth(i).getAttribute('aria-label')).endsWith(names[beat]))
              differences.push(i);
          }
          expect(differences).toHaveLength(1);
          await activate(slots.nth(differences[0]));
          await activate(button(names[target[differences[0]]]));
        } else for (const beat of target) await activate(button(names[beat]));
        await activate(button('Провери'));
        await activate(game.getByRole('button', { name: /^(Следващ ритъм|Готово!)$/ }));
      }
      break;
    }
    case 'adventure': {
      const n = p.level;
      const assets = activity.assets;
      if (p.mode === 'turn') {
        for (let i = 0; i < n; i++) {
          const tile = game.getByRole('button', {
            name: new RegExp('^' + label(assets[i]) + ' ·'),
          });
          for (let j = 0; j < 3 && (await tile.isEnabled()); j++) await activate(tile);
          await expect(tile).toBeDisabled();
        }
      } else if (p.mode === 'glow' || p.mode === 'mirror') {
        const places = await game
          .locator('[aria-label$=" свети"]')
          .evaluateAll((nodes) =>
            nodes.map((node) => node.getAttribute('aria-label').split(' ')[1]),
          );
        expect(places).toHaveLength(n);
        if (p.mode === 'glow') await activate(button('Скрий звездите'));
        for (const place of places) await activate(button('Място ' + place));
      } else if (p.mode === 'ride') {
        await wrong(button('Тръгни'));
        await expect(game.getByText('Виж дланта. Нека спрем.')).toBeVisible();
        for (let i = 0; i < n; i++) {
          if (i % 3 !== 1) await activate(button('Спри'));
          await activate(button('Тръгни'));
        }
      } else if (p.mode === 'balance') {
        if (n === 5) {
          await activate(button('Добави 4'));
          await activate(button('Добави 4'));
          await wrong(button('Добави 2'));
          await activate(button('Върни ход'));
          await activate(button('Върни ход'));
        }
        for (const step of [[1], [1, 2], [2, 2], [3, 3], [4, 2, 3]][n - 1])
          await activate(button('Добави ' + step));
      } else if (p.mode === 'bloom') {
        for (let i = 0; i < n; i++) await activate(button(label(assets[i])));
      } else if (p.mode === 'share') {
        for (let qty = 0; qty < [1, 2, 2, 3, 4][n - 1]; qty++)
          for (let i = 1; i <= (n < 3 ? 2 : 3); i++)
            await activate(button('Чиния ' + i + ' · ' + qty));
      } else {
        for (let i = 0; i <= n; i++) {
          const clue = await game.getByRole('img').getAttribute('aria-label');
          await activate(button(p.mode === 'post' ? clue.toUpperCase() : clue));
        }
      }
      await activate(button('Готово'));
      break;
    }
    case 'garden':
      if (p.mode === 'grow') {
        if (!p.waterAtStart) await activate(button('Без вода'));
        if (!p.lightAtStart) await activate(button('На тъмно'));
      } else
        await activate(
          game.getByRole('group', { name: 'Избери саксия' }).getByRole('button').first(),
        );
      await activate(button('Виж какво ще стане'));
      await activate(button('Готово'));
      break;
    case 'shopping':
      for (const order of p.orders) {
        if (p.rememberList) {
          await activate(button('Запомних — скрий списъка'));
          await activate(button('Покажи списъка отново'));
          evidence.hints++;
          await activate(button('Запомних — скрий списъка'));
        }
        const extra =
          p.shelf.find((item) => !order.items.some(({ asset }) => asset === item)) ??
          order.items[0].asset;
        await activate(button('Добави ' + label(extra)));
        await wrong(button('Провери кошницата'));
        await expect(game.getByRole('status')).toContainText('Сравни кошницата');
        await activate(button('Върни ' + label(extra)));
        for (const item of order.items) {
          for (let count = 0; count < item.count; count++)
            await activate(button('Добави ' + label(item.asset)));
        }
        await activate(button('Провери кошницата'));
        await tick(1500);
      }
      break;
    default:
      throw new Error('No UI solver for ' + activity.engine);
  }
}
