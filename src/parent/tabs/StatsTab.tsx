import { english } from '@/i18n/language';
import { Card, Stack } from '@/design-system';
import { useApp, activeProfile } from '@/core/store/app';
import type { Skill } from '@/content/schema/constants';
import { skillLabel, t, tp } from '@/i18n';
import s from '../parent.module.css';

/**
 * Статистика.
 *
 * Показва се на РОДИТЕЛЯ, не на детето — затова тук има числа и сравнения,
 * каквито в детския режим са забранени. И тук обаче няма сравнение с други
 * деца: единственият ориентир е самото дете отпреди седмица.
 */

const DAY_NAMES = english
  ? ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
  : ['нд', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];

function dayKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Последните седем дни, най-старият пръв. */
function lastSevenDays(): { key: string; label: string; isToday: boolean }[] {
  const out = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    out.push({
      key: dayKey(d),
      label: DAY_NAMES[d.getDay()] ?? '',
      isToday: i === 0,
    });
  }
  return out;
}

export function StatsTab() {
  const profile = useApp(activeProfile);
  const gameCount = Object.keys(profile?.completed ?? {}).length;
  const usage = useApp((st) => st.usage);

  if (!profile) {
    return (
      <div className={s.section}>
        <p className={s.muted}>{t('parent.profiles.none')}</p>
      </div>
    );
  }

  const byDay = usage[profile.id] ?? {};
  const days = lastSevenDays().map((d) => ({ ...d, ms: byDay[d.key] ?? 0 }));
  const peak = Math.max(1, ...days.map((d) => d.ms));
  const weekMs = days.reduce((sum, d) => sum + d.ms, 0);
  const todayMs = days.at(-1)?.ms ?? 0;

  const completedCount = Object.values(profile.completed).reduce((a, b) => a + b, 0);

  const rated = Object.entries(profile.skillRatings) as [Skill, number][];
  const sorted = [...rated].sort((a, b) => b[1] - a[1]);
  const split = Math.min(3, Math.floor(sorted.length / 2));
  const compare =
    split > 0 &&
    Math.round(sorted[split - 1]![1] * 100) >
      Math.round(sorted[sorted.length - split]![1] * 100);
  const strongest = compare ? sorted.slice(0, split) : sorted;
  const weakest = compare ? sorted.slice(-split).reverse() : [];
  const week =
    profile.practice?.filter((p) => days.some((d) => d.key === dayKey(new Date(p.at)))) ?? [];
  const minutes = (ms: number) => Math.round(ms / 60_000);

  if (completedCount === 0 && weekMs === 0) {
    return (
      <div className={s.section}>
        <p className={s.muted}>{t('parent.stats.empty')}</p>
      </div>
    );
  }

  return (
    <div className={s.section}>
      {profile.practice?.length ? (
        <Card>
          <Stack gap={2}>
            <strong>{english ? 'Last 7 days' : 'Последните 7 дни'}</strong>
            <p>
              {english
                ? 'Completed games among the last 80 attempts:'
                : 'Завършени игри сред последните 80 опита:'}{' '}
              {week.length}
            </p>
            <p>
              {english ? 'Different games played:' : 'Различни игри сред тези опити:'}{' '}
              {new Set(week.map((p) => p.id)).size}
            </p>
            {week.slice(0, 3).some((p) => p.skills.length && p.score < 0.6) ? (
              <p>
                {english
                  ? 'Try again together. Show the first step and let the child continue.'
                  : 'Опитайте отново заедно. Покажете първата стъпка и оставете детето да продължи.'}
              </p>
            ) : (
              <p>
                {english
                  ? 'Ask your child to show you how to play their favorite game with things you have at home.'
                  : 'Нека детето ви покаже как се играе любимата му игра с предмети от дома.'}
              </p>
            )}
            <p>
              {english
                ? 'These results show play on this device. They do not measure child development.'
                : 'Резултатите описват играта на това устройство. Те не са оценка на развитието.'}
            </p>
            <button onClick={() => window.print()}>
              {english ? 'Print report and certificate' : 'Печат на отчет и грамота'}
            </button>
            <div className={s.diploma}>
              <h2>{english ? 'Certificate of Curiosity' : 'Грамота за любопитство'}</h2>
              <strong>{profile.name}</strong>
              <p>
                {english ? 'For exploring' : 'За'} {gameCount}{' '}
                {english
                  ? gameCount === 1
                    ? 'game and making bold discoveries!'
                    : 'games and making bold discoveries!'
                  : gameCount === 1
                    ? 'изследвана игра и смели открития!'
                    : 'изследвани игри и смели открития!'}
              </p>
            </div>
          </Stack>
        </Card>
      ) : null}
      <div className={s.stats}>
        <div className={s.stat}>
          <span className={s.statValue}>{minutes(todayMs)}</span>
          <span className={s.statLabel}>
            {t('parent.stats.today')} {english ? '(min)' : '(мин)'}
          </span>
        </div>
        <div className={s.stat}>
          <span className={s.statValue}>{minutes(weekMs)}</span>
          <span className={s.statLabel}>
            {t('parent.stats.week')} {english ? '(min)' : '(мин)'}
          </span>
        </div>
        <div className={s.stat}>
          <span className={s.statValue}>{completedCount}</span>
          <span className={s.statLabel}>{t('parent.stats.completed')}</span>
        </div>
        <div className={s.stat}>
          <span className={s.statValue}>{profile.stickers.length}</span>
          <span className={s.statLabel}>{t('parent.stats.stickers')}</span>
        </div>
      </div>

      <Card variant="flat">
        <Stack gap={3}>
          <strong>{t('parent.stats.week')}</strong>
          <div className={s.bars}>
            {days.map((d) => (
              <div key={d.key} className={s.barCol}>
                <div className={s.barTrack}>
                  <div
                    className={`${s.bar} ${d.isToday ? s.barToday : ''}`}
                    style={{ height: `${(d.ms / peak) * 100}%` }}
                    // Стойността се чете и от екранен четец, не само се вижда.
                    role="img"
                    aria-label={`${d.label}: ${tp('time.minute', minutes(d.ms))}`}
                  />
                </div>
                <span className={s.barLabel}>{d.label}</span>
              </div>
            ))}
          </div>
        </Stack>
      </Card>

      {rated.length > 0 ? (
        <Card variant="flat">
          <Stack gap={4}>
            <strong>{t('parent.stats.bySkill')}</strong>

            <Stack gap={1}>
              {compare && <span className={s.muted}>{t('parent.stats.strongest')}</span>}
              {strongest.map(([skill, value]) => (
                <SkillBar key={skill} skill={skill} value={value} />
              ))}
            </Stack>

            {compare && (
              <Stack gap={1}>
                <span className={s.muted}>{t('parent.stats.weakest')}</span>
                {weakest.map(([skill, value]) => (
                  <SkillBar key={skill} skill={skill} value={value} />
                ))}
              </Stack>
            )}
          </Stack>
        </Card>
      ) : null}
    </div>
  );
}

function SkillBar({ skill, value }: { skill: Skill; value: number }) {
  const percent = Math.round(value * 100);
  return (
    <div className={s.skillRow}>
      <div>
        <div style={{ fontSize: 'var(--fs-sm)' }}>{skillLabel(skill)}</div>
        <div
          className={s.skillTrack}
          role="img"
          aria-label={`${skillLabel(skill)}: ${percent}%`}
        >
          <div className={s.skillFill} style={{ width: `${percent}%` }} />
        </div>
      </div>
      <span className={s.muted} style={{ textAlign: 'right' }}>
        {percent}%
      </span>
    </div>
  );
}
