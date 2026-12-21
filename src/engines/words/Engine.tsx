import { english } from '@/i18n/language';
import { useEffect, useRef, useState } from 'react';
import { playStyle } from '@/content/playStyle';
import { Asset } from '@/assets/Asset';
import { t } from '@/i18n';
import { shuffle } from '../shared/random';
import type { EngineProps } from '../types';
import type { WordsParams } from './schema';
import shared from '../shared/engine.module.css';
import c from '../shared/creative.module.css';

export function WordsEngine({
  activity,
  params,
  api,
  onComplete,
  onProgress,
}: EngineProps<WordsParams>) {
  const spell = playStyle(activity) === 'spell';
  const parts = spell ? [...params.word] : params.syllables;
  const [choices] = useState(() => shuffle(parts.map((part, id) => ({ part, id }))));
  const [built, setBuilt] = useState<number[]>([]);
  const [retry, setRetry] = useState(false);
  const [peek, setPeek] = useState(false);
  const hints = useRef(0);
  const started = useRef(Date.now());
  const attempts = useRef(0);
  const finishTimer = useRef<number>();

  useEffect(() => () => window.clearTimeout(finishTimer.current), []);

  function pick(part: string, id: number) {
    if (built.includes(id) || finishTimer.current !== undefined) return;
    setPeek(false);
    setRetry(part !== parts[built.length]);
    attempts.current++;
    if (part !== parts[built.length]) {
      api.sfx('soften');
      api.announce(t('words.retry'));
      return;
    }
    const count = built.length + 1;
    setBuilt([...built, id]);
    onProgress(count / parts.length);
    api.sfx('correct');
    if (count !== parts.length) return;
    api.celebrate();
    finishTimer.current = window.setTimeout(
      () =>
        onComplete({
          completed: true,
          durationMs: Date.now() - started.current,
          correct: count,
          attempts: attempts.current,
          hintsUsed: hints.current,
        }),
      650,
    );
  }

  return (
    <div className={shared.stage}>
      <p role="status">
        {retry
          ? spell
            ? (english ? "Look for another letter." : 'Потърси друга буква.')
            : (english ? "Try another part." : 'Потърси друга сричка.')
          : spell
            ? (english ? "Put the letters together, touch the picture for a clue." : 'Подреди буквите. Докосни картинката за подсказка.')
            : t('words.instruction')}
      </p>
      {spell ? (
        <button
          type="button"
          className={c.listen}
          aria-label={(english ? "Word hint" : "Подсказка за думата")}
          aria-pressed={peek}
          onClick={() => {
            if (!peek) hints.current++;
            setPeek(!peek);
            api.sfx('pick');
          }}
        >
          <Asset id={params.picture} size="100%" />✦
        </button>
      ) : (
        <div className={c.picture}>
          <Asset id={params.picture} size="100%" />
        </div>
      )}
      <div className={spell ? c.spelling : c.word}>
        {parts.map((part, index) => (
          <span
            key={index}
            className={c.syllable + (index < built.length ? ' ' + c.syllableDone : '')}
          >
            {index < built.length || peek ? part : '•'}
          </span>
        ))}
      </div>
      <div className={spell ? c.bank : shared.row}>
        {choices.map(({ part, id }) => (
          <button
            key={id}
            type="button"
            className={c.syllable}
            disabled={built.includes(id)}
            data-guide={part===parts[built.length]&&!built.includes(id)||undefined}
            onClick={() => pick(part, id)}
          >
            {part}
          </button>
        ))}
      </div>
    </div>
  );
}
