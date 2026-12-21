import { stageMap, availableStage } from '@/core/adaptive/stages';
import { useMemo } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useLocation, useNavigate } from 'react-router-dom';
import { Asset } from '@/assets/Asset';
import { ACTIVITIES } from '@/content/registry';
import { allowedAgeRange, isActivityAllowed, matchesContentFilter } from '@/content/ageAccess';
import { SKILLS } from '@/content/schema/constants';
import { pickNext, weakestSkills } from '@/core/adaptive/difficulty';
import { activeProfile, useApp } from '@/core/store/app';
import { Button, Page, Stack } from '@/design-system';
import { skillLabel, t } from '@/i18n';
import { useSessionClock } from '@/core/time/session';
import { SoftStop } from './SoftStop';
import { PageArtwork } from '@/artwork/PageArtwork';
import s from './kid.module.css';

export function NextActivity() {
  const navigate = useNavigate();
  const state: unknown = useLocation().state;
  const excluded =
    state &&
    typeof state === 'object' &&
    'exclude' in state &&
    typeof state.exclude === 'string'
      ? state.exclude
      : undefined;
  const profile = useApp(
    useShallow((store) => {
      const active = activeProfile(store);
      // Elapsed time updates each second; it should not redraw the suggestion.
      return active ? { ...active, totalMs: 0 } : null;
    }),
  );
  const filter = useApp((state) => state.settings.filter);
  const sound = useApp((state) => state.settings.sound);
  const { min, max } = allowedAgeRange(profile, filter);
  useSessionClock();
  const weak = useMemo(() => (profile ? weakestSkills(profile, SKILLS, 3) : []), [profile]);
  const selection = useMemo(() => {
    if (!profile) return null;
    const ageRange = { min, max };
    const eligible = ACTIVITIES.filter(
      (activity) =>
        isActivityAllowed(activity, ageRange) &&
        (sound || !activity.a11y.requiresAudio) &&
        matchesContentFilter(activity, filter),
    );
    const preferred = new Set<string>();
    const guidedIds = new Set<string>();
    const ages = Array.from({ length: max - min + 1 }, (_, i) => min + i).sort(
      (a, b) => Math.abs(a - profile.age) - Math.abs(b - profile.age),
    );
    const seen = new Set<string>();
    for (const age of ages)
      for (const category of new Set(eligible.map((g) => g.category))) {
        const fits = (g: (typeof ACTIVITIES)[number]) =>
          g.category === category && g.ageMin <= age && g.ageMax >= age;
        const group = eligible.filter(fits);
        const levels = stageMap(ACTIVITIES.filter(fits), age);
        const target = availableStage(profile, group, levels);
        for (const game of group) {
          if (seen.has(game.id)) continue;
          seen.add(game.id);
          if (levels.get(game.id) === target) preferred.add(game.id);
          if (levels.get(game.id) === 0) guidedIds.add(game.id);
        }
      }
    const available = eligible.filter((g) => g.id !== excluded);
    const fresh = available.filter((g) => !profile.completed[g.id]);
    const pool = fresh.length ? fresh : available;
    const matched = pool.filter((g) => preferred.has(g.id));
    const game = pickNext(matched.length ? matched : pool, profile, {
      preferSkills: weak,
      ageRange,
      exclude: excluded ? [excluded] : [],
    });
    return game ? { game, guided: guidedIds.has(game.id) } : null;
  }, [excluded, filter, max, min, profile, sound, weak]);

  const recommendation = selection?.game;
  if (!profile || !recommendation)
    return (
      <Page centered>
        <Stack center gap={4}>
          <p>{t('kid.next.empty')}</p>
          <Button variant="primary" size="kid" onClick={() => void navigate('/kid')}>
            {t('action.back')}
          </Button>
        </Stack>
      </Page>
    );
  const mainAsset = recommendation.assets[0];
  return (
    <Page centered className={s.nextPage}>
      <Stack gap={6} className={s.nextContent}>
        <SoftStop />
        <button type="button" className={s.miniBrand} onClick={() => void navigate('/kid')}>
          <img src="/icons/icon-192.webp" alt="" />
          {t('app.name')}
        </button>
        <div className={s.nextCard}>
          <span className={s.nextEyebrow}>{t('kid.next.eyebrow', { name: profile.name })}</span>
          <h1>{t('kid.next.title')}</h1>
          <div className={s.nextScene}>
            <PageArtwork scene="next" />
            <span className={s.nextBadge}>
              {mainAsset ? <Asset id={mainAsset} size="100%" /> : <span>★</span>}
            </span>
          </div>
          <h2>{t(recommendation.titleKey as never)}</h2>
          <p>
            {t('kid.next.skills', { skills: recommendation.skills.map(skillLabel).join(', ') })}
          </p>
          <Button
            variant="primary"
            size="kid"
            onClick={() =>
              void navigate(`/play/${recommendation.id}`, {
                state: {
                  guided: selection.guided,
                },
              })
            }
          >
            {t('kid.next.start')}
          </Button>
          <button type="button" className={s.nextAgain} onClick={() => void navigate('/kid')}>
            {t('kid.next.choose')}
          </button>
        </div>
      </Stack>
    </Page>
  );
}
