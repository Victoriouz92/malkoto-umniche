import { rule } from '../../content/variety';
import type { ActivityResult } from '@/engines/types';
import type { Activity } from '@/content/schema/activity';
import type { ChildProfile } from '@/core/store/types';
import type { Skill } from '@/content/schema/constants';

/**
 * Адаптивна трудност.
 *
 * Flow theory в най-приложимия си вид: твърде лесно е скучно, твърде
 * трудно е тревожно, а между двете има тесен коридор, в който детето играе,
 * без да усеща времето. Целта е да го държим в него.
 *
 * Настройката е БАВНА нарочно. Детето има лоши дни и разсеяни следобеди;
 * трудността не бива да подскача заради една активност.
 */

/** Стойност при първа среща с умение — среда на скалата. */
const UNKNOWN_LEVEL = 0.5;

/**
 * Превръща резултата в оценка 0–1.
 *
 * Оценяваме точност и необходима помощ, никога скоростта.
 */
export function scoreFromResult(result: ActivityResult): number {
  if (!result.completed) return 0;

  const accuracy = result.attempts > 0 ? result.correct / result.attempts : 0;

  // Подсказките не са провал, но показват, че задачата е била на ръба.
  const hintPenalty = Math.min(0.3, result.hintsUsed * 0.1);

  return Math.max(0, Math.min(1, accuracy - hintPenalty));
}

/** Средното ниво на детето по дадените умения, 0–1. */
export function levelFor(profile: ChildProfile, skills: readonly Skill[]): number {
  if (skills.length === 0) return UNKNOWN_LEVEL;
  const startingLevel = Math.max(0, Math.min(1, (profile.age - 2) / 4));
  const sum = skills.reduce((acc, s) => acc + (profile.skillRatings[s] ?? startingLevel), 0);
  return sum / skills.length;
}

/**
 * Трудността, която търсим при това ниво.
 *
 * Целим малко НАД текущото ниво, не точно на него: коридорът на потока е
 * там, където е нужно леко усилие.
 */
export function targetDifficulty(level: number): 1 | 2 | 3 | 4 | 5 {
  const stretched = Math.min(1, level + 0.1);
  const value = Math.round(1 + stretched * 4);
  return Math.min(5, Math.max(1, value)) as 1 | 2 | 3 | 4 | 5;
}

/** Съкратен път: нивото на профила по уменията на активността. */
export function targetFor(profile: ChildProfile, skills: readonly Skill[]): number {
  return targetDifficulty(levelFor(profile, skills));
}

// ── Подбор на следваща активност ─────────────────────────────────

export type PickOptions = {
  /** Умения, върху които да се наблегне. Празно = без предпочитание. */
  preferSkills?: readonly Skill[];
  /** Изключва точно тези id-та — обикновено току-що изиграното. */
  exclude?: readonly string[];
  /** Позволява подбор извън възрастта на профила (родителска настройка). */
  ageRange?: { min: number; max: number } | undefined;
};

/**
 * Избира следващата активност.
 *
 * Ред на предпочитание:
 *   1. подходяща по възраст и филтри
 *   2. най-рядко играна, по възможност от друг свят и тип
 *   3. трудност близо до целевата
 *   4. случайност, за да не е всеки ден един и същ ред
 */
export function pickNext(
  activities: readonly Activity[],
  profile: ChildProfile,
  options: PickOptions = {},
): Activity | null {
  const { preferSkills = [], exclude = [], ageRange } = options;

  const min = ageRange?.min ?? profile.age;
  const max = ageRange?.max ?? profile.age;

  const eligible = activities.filter(
    (a) => a.ageMin <= max && a.ageMax >= min && !exclude.includes(a.id),
  );
  if (eligible.length === 0) return null;

  // Cycle through all eligible games before recommending a repeat.
  const minimum = Math.min(...eligible.map((a) => profile.completed[a.id] ?? 0));
  const fresh = eligible.filter((a) => (profile.completed[a.id] ?? 0) === minimum);
  const recent = [...new Set([...(profile.recentGames ?? []), ...exclude])];
  const previous = recent
    .slice(0, 2)
    .map((id) => activities.find((a) => a.id === id))
    .filter((a): a is Activity => !!a);
  const remaining = new Map<string, number>();
  for (const game of fresh) remaining.set(rule(game), (remaining.get(rule(game)) ?? 0) + 1);
  // Keep enough contrasting games for the end of the recommendation cycle.
  const urgent = [...remaining].find(([, count]) => count * 2 > fresh.length)?.[0];
  const variety = (game: Activity) =>
    Number(!!previous[0] && rule(previous[0]) === rule(game)) * 64 +
    Number(urgent !== undefined && rule(game) !== urgent) * 32 +
    Number(recent.includes(game.id)) * 16 +
    Number(previous.some((a) => rule(a) === rule(game))) * 4 +
    Number(previous.some((a) => a.engine === game.engine)) * 2 +
    Number(previous.some((a) => a.category === game.category));
  const best = Math.min(...fresh.map(variety));
  // Revisit skills after a break through a different game of the same kind.
  const now = Date.now();
  const due = new Set<Skill>();
  const seen = new Set<Skill>();
  for (const sample of profile.practice ?? []) {
    for (const skill of sample.skills) {
      if (seen.has(skill)) continue;
      seen.add(skill);
      if (now - sample.at >= (sample.score < 0.7 ? 1 : 4) * 86400000) due.add(skill);
    }
  }
  const scored = fresh
    .filter((game) => variety(game) === best)
    .map((activity) => {
      const skills = preferSkills.length > 0 ? preferSkills : activity.skills;
      const target = targetFor(profile, skills);

      // Колкото по-далеч е трудността от целевата, толкова по-нежелана.
      const distance = Math.abs(activity.difficulty - target);
      const fit = Math.max(0, 3 - distance) / 3;

      const overlap =
        preferSkills.length === 0
          ? 0.5
          : activity.skills.filter((s) => preferSkills.includes(s)).length /
            preferSkills.length;

      const jitter = Math.random() * 0.15;

      return {
        activity,
        weight:
          Number(activity.skills.some((s) => due.has(s))) * 0.32 +
          fit * 0.5 +
          overlap * 0.2 +
          jitter,
      };
    });

  scored.sort((a, b) => b.weight - a.weight);
  return scored[0]?.activity ?? null;
}

/**
 * Уменията, които изостават най-много — за препоръките в родителския панел.
 * Умение, което още не е пробвано, се брои за изоставащо: то е празнина.
 */
export function weakestSkills(
  profile: ChildProfile,
  all: readonly Skill[],
  count = 3,
): Skill[] {
  return [...all]
    .sort((a, b) => (profile.skillRatings[a] ?? 0) - (profile.skillRatings[b] ?? 0))
    .slice(0, count);
}
