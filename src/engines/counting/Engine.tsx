import { english } from '@/i18n/language';
import { playStyle } from '@/content/playStyle';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Asset } from '@/assets/Asset';
import { assetLabel } from '@/i18n';
import { cx } from '@/design-system';
import { shuffle } from '../shared/random';
import { variantRandom } from '../shared/variant';
import { countingVariant } from './variants';
import type { EngineProps } from '../types';
import type { CountingParams } from './schema';
import shared from '../shared/engine.module.css';
import s from './Engine.module.css';

/**
 * „Преброй и посочи“.
 *
 * Правила от каталога (m039):
 *   • тапнатият предмет се ОТБЕЛЯЗВА, за да не се брои два пъти
 *   • преброеното не изчезва — детето трябва да вижда цялата група
 *   • всяко броене вдига тона с една стъпка: слухът помага на редицата
 *   • няма ограничение във времето
 */
export function CountingEngine({
  params: authored,
  activity,
  variant,
  api,
  onComplete,
  onProgress,
}: EngineProps<CountingParams>) {
  // Вариантът се строи ТУК, а не в обвивката: само двигателят знае кое в
  // неговите параметри може да се смени, без задачата да стане друга.
  const params = useMemo(
    () =>
      variant === 0 ? authored : countingVariant(authored, variantRandom(activity.id, variant)),
    [authored, activity.id, variant],
  );

  const makeSet = playStyle(activity) === 'collect';
  const [roundIndex, setRoundIndex] = useState(0);
  const [counted, setCounted] = useState<number[]>([]);
  const [answered, setAnswered] = useState<number | null>(null);

  const [hint, setHint] = useState('');
  const pending = useRef<number>();
  useEffect(() => () => window.clearTimeout(pending.current), []);
  const startedAt = useRef(Date.now());
  const attempts = useRef(0);
  const correct = useRef(0);
  const finished = useRef(false);

  const round = params.rounds[roundIndex];

  /** Вариантите се строят около верния отговор, не произволно. */
  const choices = useMemo(() => {
    if (!round) return [];
    const options = new Set<number>([round.count]);
    let spread = 1;
    while (options.size < params.choices) {
      if (round.count - spread >= 1) options.add(round.count - spread);
      if (options.size < params.choices) options.add(round.count + spread);
      spread += 1;
    }
    return shuffle([...options]);
  }, [round, params.choices]);

  useEffect(() => {
    onProgress(roundIndex / params.rounds.length);
  }, [roundIndex, params.rounds.length, onProgress]);

  if (!round) return null;

  const tapObject = (index: number) => {
    if (counted.includes(index)) return;
    const next = [...counted, index];
    setCounted(next);

    // Височината расте с всяко броене — редицата се чува, не само се вижда.
    api.sfx('tap');
    api.announce(String(next.length));
  };

  const answer = (value: number) => {
    if (answered !== null || (!makeSet && params.guided && counted.length < round.count))
      return;
    attempts.current += 1;

    if (value !== round.count) {
      if (makeSet) setHint(value < round.count ? (english ? "Add more." : 'Добави още.') : (english ? "Take one away" : 'Върни един.'));
      api.sfx('soften');
      return;
    }

    correct.current += 1;
    setAnswered(value);
    api.sfx('correct');
    api.haptic('success');

    pending.current = window.setTimeout(() => {
      const nextIndex = roundIndex + 1;

      if (nextIndex >= params.rounds.length) {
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

      setRoundIndex(nextIndex);
      setCounted([]);
      setAnswered(null);
      setHint('');
    }, 900);
  };

  if (makeSet) {
    const food = activity.themes[0] === 'food';
    return (
      <section className={cx(shared.stage, s.collect)} data-bin={food ? 'basket' : 'barn'}>
        <h2>{food ? (english ? "Fill the basket." : 'Напълни кошницата') : (english ? "Gather on the lawn" : 'Събери на поляната')}</h2>
        <div className={s.request}>
          <Asset id={round.asset} size={62} />
          <strong>× {round.count}</strong>
        </div>
        <div className={s.bin} aria-live="polite">
          {Array.from(
            { length: Math.max(counted.length, params.guided ? round.count : 0) },
            (_, i) => (
              <span key={i}>
                {i < counted.length ? <Asset id={round.asset} size={46} /> : null}
              </span>
            ),
          )}
        </div>
        <div className={s.adjust}>
          <button
            type="button"
            data-guide={counted.length>round.count||undefined}
            aria-label={(english ? "Take one away" : "Върни един")}
            disabled={!counted.length || answered !== null}
            onClick={() => {
              setCounted(counted.slice(1));
              setHint('');
              api.sfx('drop');
            }}
          >
            −
          </button>
          <output>{counted.length}</output>
          <button
            type="button"
            data-guide={counted.length<round.count||undefined}
            aria-label={(english ? "Add one." : "Добави един")}
            disabled={counted.length >= round.count + 1 || answered !== null}
            onClick={() => {
              setCounted([...counted, 1]);
              setHint('');
              api.sfx('pick');
            }}
          >
            ＋
          </button>
        </div>
        <button
          type="button"
          className={s.check}
          disabled={answered !== null}
          onClick={() => answer(counted.length)}
        >
          {english ? "Check" : "Провери"}
        </button>
        <div role="status">{answered !== null ? (english ? "That’s right!" : 'Точно толкова!') : hint}</div>
      </section>
    );
  }
  return (
    <div className={shared.stage}>
      <div className={s.objects} data-place={activity.themes[0]}>
        {Array.from({ length: round.count }, (_, i) => (
          <button
            key={i}
            type="button"
            className={cx(s.object, counted.includes(i) && s.counted)}
            aria-label={`${assetLabel(round.asset)} ${i + 1}`}
            data-guide={!counted.includes(i)||undefined}
            aria-pressed={counted.includes(i)}
            onClick={() => tapObject(i)}
          >
            <Asset id={round.asset} size="100%" />
          </button>
        ))}
      </div>

      {params.guided && (
        <output className={s.tally} aria-live="polite">
          {counted.length > 0 ? counted.length : ''}
        </output>
      )}

      <div className={s.choices}>
        {choices.map((value) => (
          <button
            key={value}
            type="button"
            className={cx(
              s.numeral,
              params.guided && counted.length < round.count && s.numeralLocked,
              answered === value && s.numeralRight,
            )}
            disabled={params.guided && counted.length < round.count}
            data-counted={counted.length===round.count&&value===round.count||undefined}
            data-guide={value===round.count||undefined}
            onClick={() => answer(value)}
          >
            {value}
          </button>
        ))}
      </div>
      {params.guided && counted.length < round.count ? (
        <p className={s.countHint}>{english ? "Touch every item while you count." : "Докосни всеки предмет, докато броиш."}</p>
      ) : (
        <p className={s.countHint}>
          {english ? "How many are there?" : "Колко са общо? Можеш да отбелязваш предметите, докато броиш."}
        </p>
      )}
    </div>
  );
}
