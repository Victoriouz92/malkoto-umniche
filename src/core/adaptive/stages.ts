import type { Activity } from '../../content/schema/activity';
import type { ChildProfile } from '../store/types';

export const stages = ['Откривател', 'Изследовател', 'Малък гений'] as const;

// Relative demands within one age and subject. Counts are task sizes, not developmental norms.
function demand(game: Activity, age: number) {
  const p = game.params;
  const length = (v: unknown) => (Array.isArray(v) ? v.length : 0);
  const rounds = Array.isArray(p.rounds) ? p.rounds : [];
  const base = game.difficulty * 0.25;
  switch (game.engine) {
    case 'semantic-choice':
    case 'words':
    case 'route-program':
    case 'shopping':
    case 'math':
      return 20 + base;
    case 'letters':
      return p.mode === 'initial' ? 20 : length(p.grid) / age + base;
    case 'memory':
      return p.mode === 'reverse' ? 20 : Number(p.length ?? length(p.items)) + base;
    case 'counting':
      return (
        Math.max(...rounds.map((r) => Number((r as { count: number }).count))) / age +
        (p.guided === false ? 6 : 1)
      );
    case 'rhythm':
      return length(rounds[0]) + base;
    case 'discovery':
      return p.mode === 'match' ? 0 : p.mode === 'recall' ? 2 : 4;
    case 'matching':
      return length(p.pairs) + (p.rightMode === 'same' ? 0 : 2);
    case 'sequencing':
      return length(p.items) + 2;
    case 'puzzle':
      return length(p.pieces);
    case 'adventure':
      return 4 + base;
    case 'drawing':
      return 0;
    case 'maze':
      return Number(p.rows) + base;
    default:
      return base + length(p.items) + length(p.sequence) + Number(game.a11y.requiresAudio) * 3;
  }
}
export function stageMap(games: readonly Activity[], age: number) {
  const sorted = [...games].sort(
    (a, b) => demand(a, age) - demand(b, age) || a.id.localeCompare(b.id),
  );
  return new Map(
    sorted.map((g, i) => [g.id, Math.min(2, Math.floor((i * 3) / sorted.length))]),
  );
}
// Require two observations. Never penalise slow play or lower the age filter.
export function needsSupport(profile: ChildProfile | null, game: Activity) {
  const attempts = profile?.practice
    ?.filter((p) => p.skills.some((skill) => game.skills.includes(skill)))
    .slice(0, 2);
  return attempts?.length === 2 && attempts.every((p) => p.score < 0.6);
}

export function suggestedStage(profile: ChildProfile | null, games: readonly Activity[]) {
  if (!profile) return 0;
  const skills = new Set(games.flatMap((g) => g.skills));
  const ids = new Set(games.map((g) => g.id));
  const recent =
    profile.practice?.filter((p) => p.skills.length > 0 && ids.has(p.id)).slice(0, 5) ?? [];
  if (recent.length >= 2) {
    if (recent.slice(0, 2).every((p) => p.score < 0.6)) return 0;
    if (
      recent.length === 5 &&
      new Set(recent.map((p) => p.id)).size >= 3 &&
      recent.every((p) => p.score >= 0.85)
    )
      return 2;
    if (recent.slice(0, 2).every((p) => p.score >= 0.7)) return 1;
  }
  const scores = [...skills].flatMap((skill) => profile.skillRatings[skill] ?? []);
  const played = games.reduce((sum, g) => sum + (profile.completed[g.id] ?? 0), 0);
  if (!scores.length || played < 2) return 0;
  const mean = scores.reduce((a, b) => a + b, 0) / scores.length;
  return mean < 0.4 ? 0 : mean >= 0.75 && played >= 5 ? 2 : 1;
}

// Work on a copy so replays and siblings never inherit another child's hints.
export function supportedParams(game: Activity, age: number, guided: boolean) {
  const p = game.params;
  if (game.engine === 'counting' && (guided || age <= 4))
    return { ...p, guided: true, choices: age <= 3 ? 2 : p.choices };
  if (game.engine === 'rhythm' && (guided || age <= 4)) return { ...p, guided: true };
  if (
    game.engine === 'letters' &&
    p.mode === 'find' &&
    Array.isArray(p.grid) &&
    (guided || age <= 4)
  ) {
    const limit = age <= 3 ? 4 : 9;
    const grid = p.grid as string[];
    // Retain every target and at least one distractor.
    const remaining = Math.max(1, limit - grid.filter((c) => c === p.target).length);
    let kept = 0;
    return { ...p, grid: grid.filter((c) => c === p.target || kept++ < remaining) };
  }
  if (
    guided &&
    game.engine === 'memory' &&
    (!p.mode || p.mode === 'pairs') &&
    Array.isArray(p.items)
  ) {
    return { ...p, items: p.items.slice(0, Math.max(2, age - 1)) };
  }
  return p;
}
