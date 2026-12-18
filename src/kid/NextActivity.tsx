import { stageMap, suggestedStage } from '@/core/adaptive/stages';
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
  const recommendation = useMemo(() => {
    if (!profile) return null;
    const ageRange = { min, max };
    const eligible = ACTIVITIES.filter(
      (activity) =>
        isActivityAllowed(activity, ageRange) &&
        (sound || !activity.a11y.requiresAudio) &&
        matchesContentFilter(activity, filter),
    );
    const preferred = new Set<string>();
    for (const category of new Set(eligible.map((g) => g.category))) {
      const group = eligible.filter((g) => g.category === category);
      const levels = stageMap(group, profile.age);
      const target = suggestedStage(profile, group);
      for (const game of group) if (levels.get(game.id) === target) preferred.add(game.id);
    }
    const available = eligible.filter((g) => g.id !== excluded);
    const fresh = available.filter((g) => !profile.completed[g.id]);
    const pool = fresh.length ? fresh : available;
    const matched = pool.filter((g) => preferred.has(g.id));
    return pickNext(matched.length ? matched : pool, profile, {
      preferSkills: weak,
      ageRange,
      exclude: excluded ? [excluded] : [],
    });
  }, [excluded, filter, max, min, profile, sound, weak]);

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
                  guided:
                    suggestedStage(
                      profile,
                      ACTIVITIES.filter(
                        (g) =>
                          g.category === recommendation.category &&
                          isActivityAllowed(g, { min, max }),
                      ),
                    ) === 0,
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
