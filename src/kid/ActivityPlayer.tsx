import { english } from '@/i18n/language';
import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useShallow } from 'zustand/react/shallow';

import { Button, Confetti, ProgressRing, Stack, cx } from '@/design-system';
import { Asset } from '@/assets/Asset';
import { ACTIVITIES, activityById } from '@/content/registry';
import { bonusRound } from '@/content/variety';
import type { Activity } from '@/content/schema/activity';
import {
  ageLabel,
  allowedAgeRange,
  isActivityAllowed,
  matchesContentFilter,
} from '@/content/ageAccess';
import { engineModule } from '@/engines/registry';
import { schemaFor } from '@/engines/schemas';
import type { ActivityResult } from '@/engines/types';
import { useEngineApi } from '@/core/engineApi';
import { activeProfile, useApp } from '@/core/store/app';
import { scoreFromResult, targetFor } from '@/core/adaptive/difficulty';
import { playEffect } from '@/core/audio';
import { useSessionClock } from '@/core/time/session';
import { praise, t } from '@/i18n';
import { playStyle } from '@/content/playStyle';
import { LevelScene } from './LevelScene';
import { SoftStop } from './SoftStop';
import { needsSupport, supportedParams } from '@/core/adaptive/stages';
import { Guide } from './Guide';
import { GameMusic } from './GameMusic';
import { PandaCelebration } from '@/mascot/PandaCelebration';
import s from './ActivityPlayer.module.css';
import '@/engines/shared/playful.css';

/**
 * Обвивката около всяка активност — T4.4.
 *
 * Двигателят се занимава само с играта. Всичко останало живее тук:
 * зареждане, валидация на параметрите, прогрес, изход, празнуване, стикер,
 * записване на резултата и бележката за родителя.
 *
 * Така двайсетте двигателя остават прости, а промяна в края на активността
 * се прави на едно място, не двайсет пъти.
 */
/**
 * Различна активност е РАЗЛИЧНО нещо, не същото с нови параметри.
 *
 * Без този ключ React Router преизползва същия компонент при смяна на
 * `:activityId` — и екранът „готово“ от предишната активност остава да
 * виси върху новата.
 */
export function ActivityPlayer() {
  const { activityId } = useParams<{ activityId: string }>();
  return <ActivityScreen key={activityId} />;
}

function ActivityScreen() {
  const navigation: unknown = useLocation().state;
  const requestedGuide =
    !!navigation &&
    typeof navigation === 'object' &&
    'guided' in navigation &&
    navigation.guided === true;
  const navigate = useNavigate();
  const { activityId } = useParams<{ activityId: string }>();
  const activity = activityId ? activityById(activityId) : null;

  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<ActivityResult | null>(null);
  const [shots, setShots] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const [message, setMessage] = useState('');
  const [round, setRound] = useState(1);
  /** Номерът на кръга, който предстои, докато тече преходът между кръговете. */
  const [pendingRound, setPendingRound] = useState<number | null>(null);
  // Keep the selected game’s score separate from the optional second task.
  const accumulated = useRef<ActivityResult>({
    completed: true,
    durationMs: 0,
    correct: 0,
    attempts: 0,
    hintsUsed: 0,
  });

  const soundOn = useApp((st) => st.settings.sound);
  const reducedMotion = useApp((st) => st.settings.reducedMotion);
  const profile = useApp(
    useShallow((state) => {
      const child = activeProfile(state);
      // Saving elapsed time must not rebuild a running series or its timers.
      return child ? { ...child, totalMs: 0 } : null;
    }),
  );
  const [pass, setPass] = useState(() =>
    activity ? (profile?.completed[activity.id] ?? 0) : 0,
  );
  const filter = useApp((st) => st.settings.filter);
  const updateSettings = useApp((st) => st.updateSettings);
  const recordCompletion = useApp((st) => st.recordCompletion);
  const awardSticker = useApp((st) => st.awardSticker);
  const settledAttempt = useRef(-1);
  const transitionFocus = useRef<HTMLHeadingElement>(null);

  useSessionClock();

  const celebrate = useCallback(() => {
    setShots((n) => n + 1);
    setMessage(praise());
  }, []);

  /**
   * Двигателят празнува в края на СВОЯ кръг, без да знае за серията.
   * Обвивката знае — и затова тя решава кога празнуването е истинско.
   */
  const finalRound = useRef(true);
  const isFinalRound = useCallback(() => finalRound.current, []);

  const ageRange = allowedAgeRange(profile, filter);
  const { min: allowedMin, max: allowedMax } = ageRange;
  // Saving progress must not switch the second task while the child is playing.
  const [history, setHistory] = useState(profile);
  const guided = requestedGuide || (!!activity && needsSupport(history, activity));
  const bonus = useMemo(() => {
    if (!activity) return;
    const target = history ? targetFor(history, activity.skills) : activity.difficulty;
    const ceiling = Math.max(activity.difficulty, Math.min(activity.difficulty + 1, target));
    return bonusRound(
      activity,
      ACTIVITIES.filter(
        (candidate) =>
          (soundOn || !candidate.a11y.requiresAudio) &&
          (!guided || candidate.difficulty <= activity.difficulty) &&
          matchesContentFilter(candidate, filter) &&
          isActivityAllowed(candidate, { min: allowedMin, max: allowedMax }),
      ),
      ceiling,
      pass,
      history?.recentGames,
    );
  }, [activity, allowedMin, allowedMax, filter, history, pass, guided,soundOn]);
  const totalRounds = bonus ? 2 : 1;
  const roundActivity = round === 2 && bonus && !result ? bonus : activity;
  const roundVariant = pass;
  const api = useEngineApi({
    noFail: roundActivity?.noFail ?? true,
    onCelebrate: celebrate,
    isFinalRound,
  });

  useEffect(() => {
    finalRound.current = round >= totalRounds;
  }, [round, totalRounds]);

  useEffect(() => {
    transitionFocus.current?.focus();
  }, [pendingRound, result, attempt]);

  const [helpNeeded, setHelpNeeded] = useState(false);
  const errors = useRef(0);
  // A quiet invitation to ask for help, never a timed failure.
  useEffect(()=>{
    if(result||pendingRound||!roundActivity)return;
    const timer=window.setTimeout(()=>{if(!document.hidden)setHelpNeeded(true)},35000);
    return ()=>window.clearTimeout(timer);
  },[roundActivity,result,pendingRound,attempt,progress]);
  const guidedApi = useMemo(
    () => ({
      ...api,
      sfx: (name: Parameters<typeof api.sfx>[0]) => {
        if (name === 'soften' && ++errors.current >= 2) setHelpNeeded(true);
        if (name === 'correct') {
          errors.current = 0;
          setHelpNeeded(false);
        }
        api.sfx(name);
      },
    }),
    [api],
  );
  useEffect(() => {
    errors.current = 0;
    setHelpNeeded(false);
  }, [attempt]);
  const progressRound = useCallback(
    (fraction: number) => {
      if (!Number.isFinite(fraction) || settledAttempt.current === attempt) return;
      const next = (round - 1 + Math.max(0, Math.min(1, fraction))) / totalRounds;
      setProgress((previous) => Math.max(previous, next));
    },
    [attempt, round, totalRounds],
  );

  /** Мързеливият компонент се решава веднъж, по id на двигателя. */
  const Engine = useMemo(() => {
    if (!roundActivity) return null;
    const mod = engineModule(roundActivity.engine);
    if (!mod) return null;
    return lazy(() => mod.load().then((component) => ({ default: component })));
  }, [roundActivity]);

  /**
   * Параметрите се валидират ТУК, преди да стигнат до двигателя.
   *
   * Това е мястото, което оправдава приведението на типа в регистъра:
   * двигателят получава точно това, което схемата му е приела.
   */
  const params = useMemo(() => {
    if (!roundActivity) return null;
    const schema = schemaFor(roundActivity.engine);
    if (!schema) return null;
    const parsed = schema.paramsSchema.safeParse(
      supportedParams(roundActivity, profile?.age ?? roundActivity.ageMin, guided),
    );
    return parsed.success ? parsed.data : null;
  }, [roundActivity, profile?.age, guided]);

  const finish = useCallback(
    (r: ActivityResult, assessment: ActivityResult) => {
      if (!activity) return;
      setResult(r);
      setProgress(1);

      // Art and open experiments earn discoveries without a skill rating.
      const assessedSkills =
        ['coloring', 'drawing', 'garden'].includes(activity.engine) ||
        activity.params.mode === 'bloom'
          ? []
          : activity.skills;
      recordCompletion(activity.id, assessedSkills, scoreFromResult(assessment), bonus?.id);

      /**
       * Стикерът се дава по АКТИВНОСТ, не по картинка.
       *
       * Много активности започват с една и съща картинка (кравата се среща
       * в пет), а стикер по картинка значеше пет завършени игри да дадат
       * един стикер. Албумът трябва да показва какво е НАПРАВИЛО детето,
       * не кои картинки е видяло.
       *
       * Албумът само расте — оттам нищо не се маха (правило 3).
       */
      if (profile && !profile.stickers.includes(activity.id)) {
        awardSticker(activity.id);
        playEffect('sticker');
      }
    },
    [activity, bonus, profile, recordCompletion, awardSticker],
  );

  const finishRound = useCallback(
    (roundResult: ActivityResult) => {
      if (settledAttempt.current >= attempt) return;
      settledAttempt.current = attempt;
      const combined = {
        completed: accumulated.current.completed && roundResult.completed,
        durationMs: accumulated.current.durationMs + roundResult.durationMs,
        correct: accumulated.current.correct + roundResult.correct,
        attempts: accumulated.current.attempts + roundResult.attempts,
        hintsUsed: accumulated.current.hintsUsed + roundResult.hintsUsed,
      };

      if (round < totalRounds) {
        accumulated.current = combined;
        setProgress(round / totalRounds);
        setPendingRound(round + 1);
        return;
      }

      finish(combined, round === 1 ? roundResult : accumulated.current);
    },
    [attempt, finish, round, totalRounds],
  );

  const again = () => {
    setResult(null);
    setProgress(0);
    setMessage('');
    setRound(1);
    setPendingRound(null);
    setHistory(profile);
    setPass((value) => value + 1);
    accumulated.current = {
      completed: true,
      durationMs: 0,
      correct: 0,
      attempts: 0,
      hintsUsed: 0,
    };
    setAttempt((n) => n + 1);
  };

  if (!profile) return <Navigate to="/kid" replace />;

  if (!activity) {
    return (
      <Stack gap={4} center className={s.shell}>
        <p>{t('sys.error.body')}</p>
        <Button variant="primary" size="kid" onClick={() => void navigate('/kid')}>
          {t('action.back')}
        </Button>
      </Stack>
    );
  }

  if (!Engine || !params) {
    return (
      <Stack gap={4} center className={s.shell}>
        <p>{t('sys.error.title')}</p>
        <Button variant="primary" size="kid" onClick={() => void navigate('/kid')}>
          {t('action.back')}
        </Button>
      </Stack>
    );
  }

  const allowedAge = isActivityAllowed(activity, ageRange);
  if (!allowedAge || !matchesContentFilter(activity, filter)) {
    return (
      <Stack gap={4} center className={s.shell}>
        <p>{t(allowedAge ? 'kid.activity.filtered' : 'kid.activity.locked')}</p>
        <Button variant="primary" size="kid" onClick={() => void navigate('/kid')}>
          {t('action.back')}
        </Button>
      </Stack>
    );
  }

  /**
   * Правило 5 от DESIGN-BIBLE.md: приложението работи без звук.
   *
   * „Кой издава този звук“ е единственото изключение по същността си —
   * без звук няма задача. Затова не се показва счупено, а се обяснява
   * и се предлага изход. Проверката е ТУК, а не в двигателя: обвивката
   * се грижи за общите неща.
   */
  if (roundActivity?.a11y.requiresAudio && !soundOn) {
    return (
      <div className={s.shell}>
        <Stack gap={5} center className={s.play}>
          <h2>{t('sys.needsSound.title')}</h2>
          <p style={{ color: 'var(--c-ink-soft)', maxWidth: '28rem', textAlign: 'center' }}>
            {t('sys.needsSound.body')}
          </p>
          <Button variant="primary" size="kid" onClick={() => updateSettings({ sound: true })}>
            {t('action.enableSound')}
          </Button>
          <Button variant="quiet" onClick={() => void navigate('/kid')}>
            {t('action.back')}
          </Button>
        </Stack>
      </div>
    );
  }

  // След проверките по-горе активността е налична, значи и кръгът е валиден.
  const playedActivity: Activity = roundActivity ?? activity;
  const sticker = activity.assets[0];
  const listening = playedActivity.a11y.requiresAudio || playedActivity.engine === 'rhythm';

  return (
    <main
      className={s.shell}
      data-category={activity.category}
      style={
        {
          '--activity-bg': `var(--cat-${activity.category}-bg)`,
          '--activity-ink': `var(--cat-${activity.category}-ink)`,
          '--activity-accent': `var(--cat-${activity.category}-accent)`,
        } as React.CSSProperties
      }
    >
      <Confetti trigger={reducedMotion ? 0 : shots} />
      <SoftStop />

      <div className={s.bar}>
        <Button
          variant="quiet"
          size="sm"
          iconOnly
          glyph="✕"
          className={s.exit}
          aria-label={t('action.exit')}
          onClick={() => void navigate('/kid')}
        />
        <div className={s.titleWrap}>
          {!result && !pendingRound && (
            <Guide
              key={playedActivity.id + attempt}
              game={playedActivity}
              sound={soundOn}
              prompt={helpNeeded || guided}
            />
          )}
          <img className={s.guideMascot} src="/icons/icon-192.webp" alt="" aria-hidden="true" />
          <h1 className={s.title}>
            {playStyle(playedActivity) === 'spell' && !result
              ? (english ? "The Secret Word" : 'Тайната дума')
              : t(playedActivity.titleKey as never)}
            <small>
              {t(`cat.${activity.category}`)} ·{' '}
              {ageLabel(playedActivity.ageMin, playedActivity.ageMax)}
            </small>
          </h1>
        </div>
        <div className={s.tools}>
          <ProgressRing
            value={progress}
            size={44}
            thickness={6}
            label={t('kid.activity.progress')}
          />
          {!listening ? (
            <GameMusic category={activity.category} paused={Boolean(result || pendingRound)} />
          ) : null}
        </div>
      </div>

      <div className={s.play}>
        {result ? (
          <div className={s.done}>
            <h2 ref={transitionFocus} tabIndex={-1} className={s.praise}>
              {message || t('complete.title')}
            </h2>

            <div className={s.celebrationRow}>
              <PandaCelebration />
              {sticker ? (
                <div className={s.sticker}>
                  <Asset id={sticker} size="100%" />
                </div>
              ) : null}
            </div>

            <span style={{ color: 'var(--c-ink-soft)' }}>{t('kid.activity.album')}</span>

            <div className={s.actions}>
              <Button variant="primary" size="kid" onClick={() => void navigate('/kid')}>
                {t('action.done')}
              </Button>
              <Button variant="soft" size="kid" onClick={again}>
                {t('action.again')}
              </Button>
              <Button
                variant="soft"
                size="kid"
                onClick={() => void navigate('/next', { state: { exclude: activity.id } })}
              >
                {t('kid.next.action')}
              </Button>
            </div>

            {/* Бележката е за родителя, който минава покрай екрана.
                Задължително поле — виж правило 10 в DESIGN-BIBLE.md. */}
            <details className={s.parentNote}>
              <summary className={s.parentNoteLabel}>{t('kid.offscreen.title')}</summary>
              <p>{t(`kid.offscreen.${activity.engine}`)}</p>
              <p>{t(activity.parentNoteKey as never)}</p>
            </details>
          </div>
        ) : pendingRound !== null ? (
          /* Преходът между кръговете: цвят, номер и точки — без награда.
             Точките само се пълнят, никога не се изпразват (правило 3). */
          <div className={s.break}>
            <PandaCelebration small />
            <h2 ref={transitionFocus} tabIndex={-1} className={s.breakLabel}>
              {t('kid.activity.roundDone', { round, total: totalRounds })}
            </h2>
            {bonus && (
              <p>
                {english ? "Next up “" : "Следва „"}
                {playStyle(bonus) === 'spell' ? (english ? "The Secret Word" : 'Тайната дума') : t(bonus.titleKey as never)}{english ? "”" : "“"}
              </p>
            )}
            <span className={s.breakDots} aria-hidden="true">
              {Array.from({ length: totalRounds }, (_, i) => (
                <span
                  key={i}
                  className={cx(s.breakDot, i < pendingRound - 1 && s.breakDotDone)}
                />
              ))}
            </span>
            <Button
              variant="primary"
              size="kid"
              onClick={() => {
                setRound(pendingRound);
                setAttempt((value) => value + 1);
                setPendingRound(null);
              }}
            >
              {t('action.continue')}
            </Button>
          </div>
        ) : (
          <Suspense fallback={<p>{t('sys.loading')}</p>}>
            <div
              className={cx(s.roundShell, 'playful-game')}
              data-activity={playedActivity.id}
              data-game={playedActivity.engine}
              data-scaffold={
                helpNeeded ? 'retry' : guided || profile.age <= 3 ? 'early' : undefined
              }
              onClickCapture={(event) => {
                if (
                  reducedMotion ||
                  window.matchMedia('(prefers-reduced-motion: reduce)').matches
                )
                  return;
                if (!(event.target instanceof Element)) return;
                const button = event.target.closest(
                  'button:not(:disabled):not([aria-disabled="true"])',
                );
                button?.animate?.([{ scale: '1' }, { scale: '0.95' }, { scale: '1' }], {
                  duration: 190,
                  easing: 'ease-out',
                });
              }}
            >
              <div className={s.trail} data-engine={playedActivity.engine}>
                <LevelScene
                  game={playedActivity}
                  progress={Math.max(0, Math.min(1, progress * totalRounds - round + 1))}
                />
                {totalRounds > 1 ? (
                  <h2 ref={transitionFocus} tabIndex={-1} className={s.roundBadge}>
                    {t('kid.activity.round', { round, total: totalRounds })}
                  </h2>
                ) : null}
              </div>
              <Engine
                key={attempt}
                params={params as never}
                activity={playedActivity}
                variant={roundVariant}
                api={guidedApi}
                onProgress={progressRound}
                onComplete={finishRound}
              />
            </div>
          </Suspense>
        )}
      </div>
    </main>
  );
}
