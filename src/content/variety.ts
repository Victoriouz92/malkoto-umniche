import { variantRandom } from '../engines/shared/variant';
import type { Activity } from './schema/activity';
import { playStyle } from './playStyle';

export function rule(game: Activity) {
  const mode = game.params.mode ?? game.params.op ?? game.params.kind;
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
  const result: Activity[] = [];
  const last = new Map<string, number>();
  let previous = recent;
  while (result.length < list.length) {
    const remaining = list.length - result.length;
    const choices = [...groups].map(([key, games]) => {
      const rank = (a: Activity) =>
        (completed[a.id] ?? 0) * 10 +
        Number(previous?.themes[0] === a.themes[0]) * 2 +
        Number(previous?.assets[0] === a.assets[0]);
      games.sort((a, b) => rank(a) - rank(b));
      const game = games[0]!;
      return {
        key,
        games,
        game,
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
        a.last - b.last ||
        a.rank - b.rank ||
        b.games.length - a.games.length,
    );
    const { key, games, game } = choices[0]!;
    result.push(game);
    last.set(key, result.length);
    previous = game;
    games.shift();
    if (!games.length) groups.delete(key);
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
