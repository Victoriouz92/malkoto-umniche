import { english } from '@/i18n/language';
import { playStyle } from '@/content/playStyle';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Asset } from '@/assets/Asset';
import { assetLabel } from '@/i18n';
import { cx } from '@/design-system';
import { variantRandom } from '../shared/variant';
import { lettersVariant } from './variants';
import type { EngineProps } from '../types';
import type { LettersParams } from './schema';
import s from '../shared/engine.module.css';
import l from './Engine.module.css';

/**
 * „Намери буквата“ и „С какво започва“.
 *
 * Буквите идват от шрифта, не от графика. Заради това всяка буква от
 * азбуката е налична още от днес, без никой да рисува трийсет файла.
 *
 * Правило от каталога (m051): думата се ИЗПИСВА при верен отговор.
 * Активността звучи, но не зависи от звука — работи и заглушена.
 */
export function LettersEngine(props: EngineProps<LettersParams>) {
  const { params: authored, activity, variant } = props;

  // Вариантът мени само подредбата — самите букви са подбрани от автора.
  const params = useMemo(
    () =>
      variant === 0 && authored.mode !== 'find'
        ? authored
        : lettersVariant(authored, variantRandom(activity.id, variant)),
    [authored, activity.id, variant],
  );

  // Двата режима са различни игри с общ речник от букви. Разделянето им на
  // два компонента ги държи прости; тук само се избира кой да се покаже.
  return params.mode === 'find' ? (
    <FindLetter {...props} params={params} />
  ) : (
    <InitialSound {...props} params={params} />
  );
}

type Props<M extends LettersParams['mode']> = EngineProps<Extract<LettersParams, { mode: M }>>;

function FindLetter({ params, activity, api, onComplete, onProgress }: Props<'find'>) {
  const [found, setFound] = useState<number[]>([]);
  const startedAt = useRef(Date.now());
  const attempts = useRef(0);
  const finished = useRef(false);

  const style = playStyle(activity);
  const magnet = style === 'magnet';
  const [armed, setArmed] = useState(false);
  const balloon = style === 'balloon';
  const pond = style === 'pond';
  const leaves = [...new Set(params.grid)];
  const train = style === 'train';
  const [car, setCar] = useState(0);
  const [retry, setRetry] = useState(false);
  const total = params.grid.filter((c) => c === params.target).length;
  const columns = params.grid.length <= 9 ? 3 : params.grid.length <= 16 ? 4 : 6;

  useEffect(() => {
    onProgress(found.length / Math.max(1, total));
  }, [found.length, total, onProgress]);

  useEffect(() => {
    if (finished.current || found.length === 0 || found.length !== total) return;
    finished.current = true;
    api.sfx('complete');
    api.celebrate();
    onComplete({
      completed: true,
      durationMs: Date.now() - startedAt.current,
      correct: total,
      attempts: attempts.current,
      hintsUsed: 0,
    });
  }, [found.length, total, api, onComplete]);

  const tap = (index: number, char: string) => {
    if (found.includes(index)) return;
    attempts.current += 1;

    setRetry(char !== params.target);
    if (char === params.target) {
      api.sfx('correct');
      api.haptic('success');
      setFound((f) => [...f, index]);
      return;
    }
    api.sfx('soften');
  };

  return (
    <div className={cx(s.stage, balloon && l.sky, pond && l.marsh)}>
      {/* Търсената буква стои видима през цялото време — не се разчита на памет. */}
      <div className={l.target} aria-label={(english ? `Look for the letter ${params.target}` : `търси буквата ${params.target}`)}>
        {params.target}
      </div>

      <p className={l.instruction}>
        {pond
          ? (english ? "Jump on the leaf with" : 'Скочи на листото с')
          : balloon
            ? (english ? "Pop the balloon with" : 'Спукай балона с')
            : train
              ? (english ? "Stop the wagon with" : 'Спри вагончето с')
              : (english ? "Find every" : 'Намери всички букви')}{' '}
        <strong>{params.target}</strong>
      </p>

      {magnet && (
        <button
          className={l.magnet}
          aria-pressed={armed}
          onClick={() => {
            api.sfx('pick');
            setArmed(true);
          }}
        >
          🧲 {armed ? (english ? "Choose a Letter" : 'Избери буква') : (english ? "Turn on the magnet." : 'Включи магнита')}
        </button>
      )}
      <output className={l.tally} aria-live="polite">
        {retry ? (english ? "Try again with " : 'Потърси пак ') + params.target : found.length + ' / ' + total}
      </output>

      {pond ? (
        <div className={l.pond}>
          <div className={l.jumps} aria-hidden="true">
            {Array.from({ length: total + 1 }, (_, i) => (
              <span key={i}>
                {i === found.length ? (
                  <Asset id="animal.frog" size={52} />
                ) : i < found.length ? (
                  '✓'
                ) : (
                  '·'
                )}
              </span>
            ))}
          </div>
          <div className={s.row}>
            {leaves.map((_, i) => {
              const char =
                leaves[(i + found.length + params.target.charCodeAt(0)) % leaves.length]!;
              return (
                <button
                  type="button"
                  key={i}
                  data-guide={char === params.target || undefined}
                  onClick={() => tap(found.length, char)}
                >
                  {char}
                </button>
              );
            })}
          </div>
        </div>
      ) : train ? (
        <div className={l.train}>
          <Asset id="vehicle.train" size={80} />
          <div className={l.cars}>
            {params.grid.map((char, i) => (
              <span key={i} aria-current={car === i} data-found={found.includes(i)}>
                {found.includes(i) ? '✓' : char}
              </span>
            ))}
          </div>
          <div className={s.row}>
            <button
              type="button"
              onClick={() => {
                api.sfx('tap');
                setRetry(false);
                setCar((car + 1) % params.grid.length);
              }}
            >
              {english ? "Forward →" : "Напред →"}
            </button>
            <button
              type="button"
              disabled={found.includes(car)}
              onClick={() => tap(car, params.grid[car]!)}
            >
              {english ? "Stop." : "Спри"}
            </button>
          </div>
        </div>
      ) : (
        <div className={l.grid} style={{ '--letter-columns': columns } as React.CSSProperties}>
          {params.grid.map((char, index) => (
            <button
              key={index}
              type="button"
              className={cx(l.letter, found.includes(index) && l.found)}
              data-guide={(char === params.target && !found.includes(index)) || undefined}
              aria-label={char}
              disabled={magnet && (!armed || found.includes(index))}
              onClick={() => {
                tap(index, char);
                if (magnet) setArmed(false);
              }}
            >
              {char}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function InitialSound({ params, api, onComplete, onProgress }: Props<'initial'>) {
  const [roundIndex, setRoundIndex] = useState(0);
  const [answered, setAnswered] = useState<string | null>(null);

  const startedAt = useRef(Date.now());
  const attempts = useRef(0);
  const correct = useRef(0);
  const finished = useRef(false);

  const round = params.rounds[roundIndex];

  useEffect(() => {
    onProgress(roundIndex / params.rounds.length);
  }, [roundIndex, params.rounds.length, onProgress]);

  if (!round) return null;

  const word = assetLabel(round.asset);

  const pick = (char: string) => {
    if (answered) return;
    attempts.current += 1;

    if (char !== round.letter) {
      api.sfx('soften');
      return;
    }

    correct.current += 1;
    setAnswered(char);
    api.sfx('correct');
    api.haptic('success');
    api.speak(word);

    window.setTimeout(() => {
      const next = roundIndex + 1;
      if (next >= params.rounds.length) {
        if (finished.current) return;
        finished.current = true;
        api.sfx('complete');
        api.celebrate();
        onComplete({
          completed: true,
          durationMs: Date.now() - startedAt.current,
          correct: correct.current,
          attempts: attempts.current,
          hintsUsed: 0,
        });
        return;
      }
      setRoundIndex(next);
      setAnswered(null);
    }, 1600);
  };

  return (
    <div className={s.stage}>
      <p className={l.instruction}>{english ? "Which letter does the word start with?" : "С коя буква започва думата?"}</p>
      <div className={l.picture}>
        <Asset id={round.asset} size="100%" label={word} />
      </div>

      {/* Изписва се чак след верния отговор — иначе задачата се решава с четене. */}
      <p className={l.word}>
        {answered ? (
          <>
            <span className={l.wordFirst}>{word.charAt(0)}</span>
            {word.slice(1)}
          </>
        ) : null}
      </p>

      <div className={s.row}>
        {round.choices.map((char) => (
          <button
            key={char}
            type="button"
            className={cx(l.letter, answered === char && l.choiceRight)}
            data-guide={char === round.letter || undefined}
            aria-label={char}
            onClick={() => pick(char)}
          >
            {char}
          </button>
        ))}
      </div>
    </div>
  );
}
