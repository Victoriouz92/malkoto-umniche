import { english } from '@/i18n/language';
import { useEffect, useMemo, useRef, useState } from 'react';
import { playStyle } from '@/content/playStyle';
import { cx } from '@/design-system';
import { shuffle } from '../shared/random';
import { TokenView } from '../shared/TokenView';
import { tokenLabel } from '../shared/tokenLabel';
import { tokenKey } from '../shared/token';
import type { EngineProps } from '../types';
import type { OddOneOutParams } from './schema';
import s from '../shared/engine.module.css';
import o from './Engine.module.css';

/**
 * „Кое не си прилича“.
 *
 * След верния избор изключението се ОТДЕЛЯ настрани, а останалите се
 * събират в група. Така детето вижда защо са едно — правилото се показва,
 * не се обявява (m008, m025).
 */
export function OddOneOutEngine({
  activity,
  params,
  api,
  onComplete,
  onProgress,
}: EngineProps<OddOneOutParams>) {
  /** Разбъркваме, но помним кой беше изключението. */
  const items = useMemo(
    () =>
      shuffle(
        params.items.map((token, index) => ({
          token,
          key: tokenKey(token, index),
          odd: index === params.oddIndex,
        })),
      ),
    [params.items, params.oddIndex],
  );

  const crew = playStyle(activity) === 'crew';
  const [team, setTeam] = useState<string[]>([]);
  const [outside, setOutside] = useState(false);
  const target = crew ? items.length : 1;
  const [solved, setSolved] = useState(false);
  const [nudging, setNudging] = useState<string | null>(null);

  const startedAt = useRef(Date.now());
  const attempts = useRef(0);
  const finished = useRef(false);

  useEffect(() => {
    onProgress(solved ? 1 : (team.length + Number(outside)) / target);
  }, [solved, outside, team.length, target, onProgress]);

  useEffect(() => {
    if (!solved || finished.current) return;

    const id = window.setTimeout(
      () => {
        if (finished.current) return;
        finished.current = true;
        api.sfx('complete');
        api.celebrate();
        onComplete({
          completed: true,
          durationMs: Date.now() - startedAt.current,
          correct: target,
          attempts: attempts.current,
          hintsUsed: 0,
        });
      },
      params.showGrouping ? 1600 : 800,
    );

    return () => window.clearTimeout(id);
  }, [solved, api, onComplete, target, params.showGrouping]);

  const pick = (key: string, isOdd: boolean) => {
    if (solved || team.includes(key)) return;
    attempts.current += 1;

    if (crew && !outside && isOdd) {
      setOutside(true);
      api.sfx('correct');
      api.announce((english ? "Now pick the pictures that belong together." : 'Сега събери останалите в отбор.'));
      return;
    }
    if (crew ? outside && !isOdd : isOdd) {
      api.sfx('correct');
      api.haptic('success');
      if (crew) setTeam([...team, key]);
      if (team.length + 1 + Number(outside) === target) setSolved(true);
      return;
    }

    api.sfx('soften');
    setNudging(key);
    window.setTimeout(() => setNudging(null), 440);
  };

  return (
    <div className={s.stage}>
      <h2>{outside ? (english ? "Get the rest of the team together!" : 'Събери останалите в отбор!') : (english ? "What's different?" : 'Кое е различното?')}</h2>
      {outside && (
        <div
          className={o.podium}
          aria-live="polite"
          aria-label={team.length + (english ? " from " : ' от ') + (target - 1)}
        >
          {Array.from({ length: target - 1 }, (_, i) => {
            const player = items.find((item) => item.key === team[i]);
            return (
              <span key={i}>
                {player ? <TokenView token={player.token} size="100%" /> : '★'}
              </span>
            );
          })}
        </div>
      )}
      <div className={cx(s.row, solved && params.showGrouping && o.grouped)}>
        {items.map((item) => (
          <button
            key={item.key}
            type="button"
            className={cx(
              s.item,
              nudging === item.key && s.nudge,
              solved && item.odd && o.odd,
              solved && !item.odd && o.same,
            )}
            disabled={team.includes(item.key) || (outside && item.odd)}
            aria-label={tokenLabel(item.token)}
            onClick={() => pick(item.key, item.odd)}
          >
            <TokenView token={item.token} size="100%" />
          </button>
        ))}
      </div>
    </div>
  );
}
