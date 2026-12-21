import { english } from '@/i18n/language';
import { playStyle } from '@/content/playStyle';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { Asset } from '@/assets/Asset';
import { assetLabel } from '@/i18n';
import { cx } from '@/design-system';
import { shuffle } from '../shared/random';
import type { EngineProps } from '../types';
import type { MemoryParams } from './schema';
import shared from '../shared/engine.module.css';
import s from './Engine.module.css';
import { RecallEngine } from './RecallEngine';

type Card = { key: string; asset: string };

/**
 * „Обърни двойките“.
 *
 * Правила от каталога (m009), които са задължителни, не украса:
 *   • несъвпадналите карти се обръщат обратно СЛЕД ПАУЗА, не веднага
 *   • съвпадналите остават отворени и избледняват — нищо не изчезва
 *   • няма брояч на ходовете и няма ограничение във времето
 */
export function MemoryEngine(props: EngineProps<MemoryParams>) {
  return props.params.mode === 'pairs' ? (
    <PairsEngine {...props} />
  ) : (
    <RecallEngine {...props} />
  );
}

function PairsEngine({
  params,
  activity,
  api,
  onComplete,
  onProgress,
}: EngineProps<MemoryParams>) {
  const cards = useMemo<Card[]>(
    () =>
      shuffle(
        params.items.flatMap((asset, i) => [
          { key: `${asset}-a-${i}`, asset },
          { key: `${asset}-b-${i}`, asset },
        ]),
      ),
    [params.items],
  );

  const hunt = playStyle(activity) === 'hunt';
  const [preview, setPreview] = useState(hunt);
  const [miss, setMiss] = useState<string | null>(null);
  const theme = activity.themes[0]!;
  const symbols: Record<string, string> = {
    forest: '☘',
    ocean: '◉',
    garden: '✿',
    farm: '☀',
    food: '♥',
    vehicles: '⚑',
    pets: '★',
  };
  const [open, setOpen] = useState<string[]>([]);
  const [matched, setMatched] = useState<string[]>([]);
  const [locked, setLocked] = useState(false);

  const startedAt = useRef(Date.now());
  const attempts = useRef(0);
  const hints = useRef(0);
  const finished = useRef(false);

  const columns = cards.length <= 4 ? 2 : 4;
  const pairsFound = Math.floor(matched.length / 2);
  const target = params.items[pairsFound];
  useEffect(() => {
    if (!miss) return;
    const timer = window.setTimeout(() => setMiss(null), 950);
    return () => window.clearTimeout(timer);
  }, [miss]);

  useEffect(() => {
    onProgress(pairsFound / params.items.length);
  }, [pairsFound, params.items.length, onProgress]);

  useEffect(() => {
    if (open.length !== 2) return;

    const [first, second] = open;
    const a = cards.find((c) => c.key === first);
    const b = cards.find((c) => c.key === second);
    attempts.current += 1;
    setLocked(true);

    if (a && b && a.asset === b.asset) {
      api.sfx('correct');
      api.haptic('success');
      api.announce(assetLabel(a.asset));
      setMatched((m) => [...m, a.key, b.key]);
      setOpen([]);
      setLocked(false);
      return;
    }

    // Пауза, за да успее детето да погледне, после меко обръщане назад.
    const flipDelay =
      api.ageBand === 'toddler'
        ? Math.min(params.flipBackMs, 1300)
        : Math.min(params.flipBackMs, 850);
    const id = window.setTimeout(() => {
      api.sfx('soften');
      setOpen([]);
      setLocked(false);
    }, flipDelay);

    return () => window.clearTimeout(id);
  }, [open, cards, api, params.flipBackMs]);

  useEffect(() => {
    if (finished.current || matched.length === 0 || matched.length !== cards.length) return;
    finished.current = true;

    api.sfx('complete');
    api.celebrate();
    onComplete({
      completed: true,
      durationMs: Date.now() - startedAt.current,
      correct: hunt ? cards.length : params.items.length,
      attempts: attempts.current,
      hintsUsed: hints.current,
    });
  }, [matched.length, cards.length, api, onComplete, params.items.length, hunt]);

  const flip = (card: Card) => {
    if (locked || open.includes(card.key) || matched.includes(card.key)) return;
    if (hunt) {
      if (preview || miss) return;
      attempts.current++;
      if (card.asset === target) {
        api.sfx('correct');
        setMatched((old) => [...old, card.key]);
      } else {
        api.sfx('soften');
        setMiss(card.key);
      }
      return;
    }
    api.sfx('tap');
    setOpen((current) => (current.length < 2 ? [...current, card.key] : current));
  };

  return (
    <div className={shared.stage} data-habitat={theme}>
      {hunt ? (
        <div className={s.quest}>
          <h2>{preview ? (english ? "Remember the positions." : 'Запомни местата') : (english ? "Find both." : 'Открий и двете')}</h2>
          {target && <Asset id={target} label={assetLabel(target)} size={70} />}
          <button
            type="button"
            onClick={() => {
              setMiss(null);
              if (!preview) hints.current++;
              setPreview(!preview);
              api.sfx('tap');
            }}
          >
            {preview ? (english ? "Hide the cards." : 'Скрий картите') : (english ? "Look again." : 'Погледни пак')}
          </button>
        </div>
      ) : (
        <>
          <h2>{english ? "Discover" : "Открий"} {params.items.length} {english ? "identical pairs" : "еднакви двойки"}</h2>
          <p>{english ? "Turn over two cards. Remember where they are." : "Обръщай по две карти и запомняй местата им."}</p>
        </>
      )}
      <div className={s.board} style={{ '--memory-columns': columns } as CSSProperties}>
        {cards.map((card) => {
          const isOpen =
            preview ||
            miss === card.key ||
            open.includes(card.key) ||
            matched.includes(card.key);
          const isMatched = matched.includes(card.key);

          return (
            <button
              key={card.key}
              type="button"
              className={cx(s.card, isOpen && s.cardOpen, isMatched && s.matched)}
              disabled={preview || isMatched}
              onClick={() => flip(card)}
              aria-label={isOpen ? assetLabel(card.asset) : (english ? "hidden card" : 'скрита карта')}
              aria-pressed={isOpen}
            >
              {isMatched ? (
                <span className={s.completedFace}>
                  <Asset id={card.asset} size="100%" />
                  <span className={s.check} aria-hidden="true">
                    ✓
                  </span>
                </span>
              ) : (
                <>
                  <span className={cx(s.face, s.back)} aria-hidden="true">
                    {symbols[theme] ?? '?'}
                  </span>
                  <span className={cx(s.face, s.front)}>
                    <Asset id={card.asset} size="100%" />
                  </span>
                </>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
