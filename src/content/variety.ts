import { variantRandom } from '../engines/shared/variant';
import type { Activity } from './schema/activity';
import { playStyle } from './playStyle';

export function rule(game: Activity) {
  // Opposite directions and different sums still use the same controls.
  const mode = ['discovery', 'adventure', 'letters', 'memory'].includes(game.engine)
    ? game.params.mode
    : undefined;
  return playStyle(game) ?? game.engine + ':' + (typeof mode === 'string' ? mode : '');
}

// Reserve separators for the largest group. A simple round robin runs out of
// small groups early, leaving a row of near-identical games at the end.
export function mixGames(
  list: Activity[],
  completed: Record<string, number> = {},
  recent?: Activity,
) {
  const groups = new Map<string, Activity[]>();
  for (const game of list) {
    const key = rule(game);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(game);
  }
  const counts = new Map<string, number>();
  for (const {
    assets: [id],
  } of list)
    if (id) counts.set(id, (counts.get(id) ?? 0) + 1);
  const result: Activity[] = [];
  const last = new Map<string, number>();
  let previous = recent;
  while (result.length < list.length) {
    const remaining = list.length - result.length;
    const choices = [...groups].map(([key, games]) => {
      const rank = (a: Activity) =>
        (completed[a.id] ?? 0) * 10 +
        Number(previous?.themes[0] === a.themes[0]) +
        Number(!!previous?.assets[0] && previous.assets[0] === a.assets[0]) * 3;
      games.sort((a, b) => rank(a) - rank(b));
      const game = games[0]!;
      return {
        key,
        games,
        game,
        subjectCount: game.assets[0] ? (counts.get(game.assets[0]) ?? 0) : 0,
        urgent: games.length * 2 >= remaining,
        repeat: previous && rule(previous) === key,
        played: completed[game.id] ?? 0,
        last: last.get(key) ?? -1,
        rank: rank(game),
      };
    });
    choices.sort(
      (a, b) =>
        Number(b.games.length * 2 > remaining) - Number(a.games.length * 2 > remaining) ||
        Number(a.repeat ?? false) - Number(b.repeat ?? false) ||
        Number(b.urgent) - Number(a.urgent) ||
        a.played - b.played ||
        Number(previous?.engine === a.game.engine) -
          Number(previous?.engine === b.game.engine) ||
        Number(!!previous?.assets[0] && previous.assets[0] === a.game.assets[0]) -
          Number(!!previous?.assets[0] && previous.assets[0] === b.game.assets[0]) ||
        Number(b.subjectCount * 2 >= remaining) - Number(a.subjectCount * 2 >= remaining) ||
        a.last - b.last ||
        a.rank - b.rank ||
        b.games.length - a.games.length,
    );
    const { key, games, game } = choices[0]!;
    result.push(game);
    if (game.assets[0]) counts.set(game.assets[0], counts.get(game.assets[0])! - 1);
    last.set(key, result.length);
    previous = game;
    games.shift();
    if (!games.length) groups.delete(key);
  }
  // A greedy choice can strand the same illustration at the end. Swap two
  // entries only if all affected neighbours still have different rules.
  const penalty = (i: number) => {
    const a = result[i - 1],
      b = result[i];
    if (!a || !b) return 0;
    return (
      Number(rule(a) === rule(b)) * 100 + Number(!!a.assets[0] && a.assets[0] === b.assets[0])
    );
  };
  for (let i = 1; i < result.length; i++) {
    if (penalty(i) !== 1) continue;
    for (let j = 0; j < result.length; j++) {
      if (j === i || (completed[result[i]!.id] ?? 0) !== (completed[result[j]!.id] ?? 0))
        continue;
      const edges = [...new Set([i, i + 1, j, j + 1])];
      const cost = () => edges.reduce((sum, k) => sum + penalty(k), 0);
      const old = cost();
      const swap = () => {
        [result[i], result[j]] = [result[j]!, result[i]!];
      };
      swap();
      if (cost() < old && (!recent || rule(result[0]!) !== rule(recent))) break;
      swap();
    }
  }
  return result;
}

// Only pair short games. Keep the chosen skill and age, but change the action.
const quick = new Set([
  'puzzle',
  'matching',
  'counting',
  'letters',
  'pattern',
  'compare',
  'sequencing',
  'odd-one-out',
  'words',
]);
export function bonusRound(
  first: Activity,
  allowed: readonly Activity[],
  ceiling: number,
  pass: number,
  recent: string[] = [],
) {
  if (!quick.has(first.engine)) return;
  const pool = allowed.filter(
    (game) =>
      game.category === first.category &&
      quick.has(game.engine) &&
      game.ageMin <= first.ageMin &&
      game.ageMax >= first.ageMin &&
      game.difficulty <= ceiling &&
      rule(game) !== rule(first) &&
      !(game.engine === 'puzzle' && playStyle(first) === 'shadow') &&
      !(first.engine === 'puzzle' && playStyle(game) === 'shadow') &&
      game.skills.some((skill) => first.skills.includes(skill)),
  );
  const rank = (game: Activity) =>
    Number(recent.includes(game.id)) * 20 +
    (ceiling - game.difficulty) * 4 +
    Number(game.engine === first.engine) * 2 +
    Number(game.themes[0] === first.themes[0]);
  pool.sort((a, b) => rank(a) - rank(b));
  const best = pool.filter((game) => rank(game) === rank(pool[0]!));
  if (!best.length) return;
  const offset = Math.floor(variantRandom(first.id, 0)() * best.length);
  const candidate = best[(offset + pass) % best.length];
  return candidate?.id === recent[0] ? undefined : candidate;
}
