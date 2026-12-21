import { english } from '@/i18n/language';
import { playStyle } from '@/content/playStyle';
import { useEffect, useRef, useState } from 'react';
import { Asset } from '@/assets/Asset';
import { Button } from '@/design-system';
import { assetLabel, t } from '@/i18n';
import type { EngineProps } from '../types';
import type { DiscoveryParams } from './schema';
import s from './Engine.module.css';

export function DiscoveryEngine({
  params,
  activity,
  variant,
  api,
  onComplete,
  onProgress,
}: EngineProps<DiscoveryParams>) {
  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState<'look' | 'choose' | 'found'>(
    params.mode === 'recall' ? 'look' : 'choose',
  );
  const [cursor, setCursor] = useState(0);
  const [picked, setPicked] = useState('');
  const [wrong, setWrong] = useState(false);
  const stats = useRef({ started: Date.now(), attempts: 0, hints: 0, finished: false });
  const heading = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);
  const recall = params.mode === 'recall';
  const round = params.rounds[index]!;
  const { category, themes } = activity;
  const theme = themes[0]!;
  const style = playStyle(activity);
  const locate = style === 'locate';
  const position = (index + variant + round.answer.length) % 2;
  const garage = style === 'garage';
  const post = style === 'mailbox';
  const torch = style === 'torch';
  const kitchen = style === 'serve';
  const letters = category === 'letters';
  const habitat =
    theme === 'ocean' ? 'nature.cloud' : theme === 'farm' ? 'nature.sun' : 'nature.tree';
  const choices = round.choices.map((_, i, arr) => arr[(i + variant) % arr.length]!);
  const current = choices[cursor]!;
  const last = index === params.rounds.length - 1;

  useEffect(() => {
    if (moved.current) heading.current?.focus();
  }, [index, phase]);

  function choose(item: string) {
    stats.current.attempts++;
    if (item !== round.answer) {
      api.sfx('soften');
      setWrong(true);
      return;
    }
    if (letters) api.speak(assetLabel(item));
    setWrong(false);
    moved.current = true;
    api.sfx('correct');
    api.haptic('success');
    onProgress((index + 1) / params.rounds.length);
    setPhase('found');
  }

  function advance() {
    if (!last) {
      setCursor(0);
      setPicked('');
      setIndex(index + 1);
      setPhase(recall ? 'look' : 'choose');
      return;
    }
    if (stats.current.finished) return;
    stats.current.finished = true;
    api.sfx('complete');
    api.celebrate();
    onComplete({
      completed: true,
      correct: params.rounds.length,
      attempts: stats.current.attempts,
      hintsUsed: stats.current.hints,
      durationMs: Date.now() - stats.current.started,
    });
  }

  const example = phase !== 'choose' || !recall;
  return (
    <section
      className={s.scene}
      data-mode={params.mode}
      data-place={category}
      data-tool={style}
      data-theme={theme}
    >
      <h2
        data-question={!post && !torch && phase === 'choose' && round.clue ? index : undefined}
        ref={heading}
        tabIndex={-1}
      >
        {phase === 'found'
          ? t('discovery.found', { item: assetLabel(round.answer) })
          : post
            ? (english ? "Pick a picture and send it." : 'Избери картинка и я изпрати.')
            : torch && phase === 'choose'
              ? (english ? "Shine a light on the picture and check." : 'Освети картинката и я провери.')
              : locate
                ? phase === 'look'
                  ? (english ? "Remember where it is." : 'Запомни къде е.')
                  : (english ? "Where is it hiding?" : 'Къде се скри?')
                : phase === 'look'
                  ? t('discovery.look')
                  : recall
                    ? t('discovery.remember')
                    : (round.clue ??
                      (garage
                        ? (english ? "Which one goes next?" : 'Кой да потегли?')
                        : kitchen
                          ? (english ? "Put the matching food on the plate." : 'Сложи същото в чинията.')
                          : letters
                            ? (english ? "Which picture starts with this letter?" : 'Коя картинка е за буквата?')
                            : (english ? "Find the friend." : 'Намери приятеля.')))}
      </h2>
      {locate && phase !== 'found' ? (
        <div className={s.doors}>
          {[0, 1].map((side) => (
            <button
              type="button"
              key={side}
              disabled={phase === 'look'}
              aria-label={
                (side ? (english ? "Right" : 'Вдясно') : (english ? "Left" : 'Вляво')) +
                (phase === 'look' && side === position ? ' · ' + assetLabel(round.answer) : '')
              }
              onClick={() => choose(side === position ? round.answer : '')}
            >
              {phase === 'look' ? (
                side === position ? (
                  <Asset id={round.answer} size={72} />
                ) : null
              ) : (
                '?'
              )}
            </button>
          ))}
        </div>
      ) : (
        <div
          className={s.example}
          data-crop={category === 'animals' && phase === 'choose' && params.mode === 'match'}
        >
          {(category === 'animals' || recall) && (
            <span className={s.scenery} aria-hidden>
              <Asset
                id={
                  theme === 'food'
                    ? 'nature.flower'
                    : theme === 'vehicles'
                      ? 'nature.cloud'
                      : habitat
                }
                size={62}
              />
            </span>
          )}
          {round.sign ? (
            <button
              type="button"
              className={s.sign}
              aria-label={(english ? "Letter " : 'Буква ') + round.sign + (english ? " · Listen to the word" : ' · чуй думата')}
              onClick={() => {
                api.sfx('tap');
                api.speak(assetLabel(round.answer));
              }}
            >
              {round.sign}
            </button>
          ) : null}
          {phase === 'found' ? (
            <Asset id={round.answer} label={assetLabel(round.answer)} size={106} />
          ) : example ? (
            round.examples.map((item) => (
              <Asset id={item} label={assetLabel(item)} size={84} key={item} />
            ))
          ) : (
            <span className={s.hidden} aria-hidden="true">
              ?
            </span>
          )}
        </div>
      )}
      {phase === 'choose' ? (
        <>
          {locate ? null : garage ? (
            <>
              <div className={s.track}>
                <button
                  type="button"
                  aria-label={(english ? "Previous" : "Предишно")}
                  onClick={() => {
                    setWrong(false);
                    setCursor((cursor + choices.length - 1) % choices.length);
                    api.sfx('tap');
                  }}
                >
                  ←
                </button>
                <span aria-live="polite" key={current}>
                  <Asset id={current} label={assetLabel(current)} size={86} />
                </span>
                <button
                  type="button"
                  aria-label={(english ? "Next" : "Следващо")}
                  onClick={() => {
                    setWrong(false);
                    setCursor((cursor + 1) % choices.length);
                    api.sfx('tap');
                  }}
                >
                  →
                </button>
              </div>
              <Button variant="primary" size="kid" onClick={() => choose(current)}>
                {english ? "Go!" : "Потегли"}
              </Button>
            </>
          ) : (
            <>
              <div className={s.choices}>
                {choices.map((item) => (
                  <button
                    key={item}
                    className={s.choice}
                    type="button"
                    data-guide={item === round.answer || undefined}
                    aria-label={assetLabel(item)}
                    aria-pressed={kitchen || post || torch ? picked === item : undefined}
                    onClick={() => {
                      if (kitchen || post || torch) {
                        setPicked(item);
                        setWrong(false);
                        api.sfx('pick');
                      } else choose(item);
                    }}
                  >
                    <Asset id={item} size="100%" />
                  </button>
                ))}
              </div>
              {(kitchen || post || torch) && (
                <button
                  type="button"
                  className={s.plate}
                  disabled={!picked}
                  onClick={() => choose(picked)}
                  aria-label={post ? (english ? "Send" : 'Изпрати') : torch ? (english ? "Check" : 'Провери') : (english ? "Serve" : 'Сервирай')}
                >
                  {post ? (
                    (english ? "📮 Send" : '📮 Изпрати')
                  ) : torch ? (
                    (english ? "🔦 Check" : '🔦 Провери')
                  ) : (
                    <>{picked ? <Asset id={picked} size={54} /> : <span>＋</span>} {english ? "Serve" : "Сервирай"}</>
                  )}
                </button>
              )}
            </>
          )}
          <span className={s.feedback} role="status">
            {wrong
              ? garage
                ? (english ? "Use the arrows to change your choice." : 'Смени със стрелките.')
                : kitchen
                  ? (english ? "Try another meal." : 'Опитай с друга храна.')
                  : t('discovery.retry')
              : ''}
          </span>
          {recall ? (
            <Button
              size="sm"
              onClick={() => {
                stats.current.hints++;
                moved.current = true;
                setWrong(false);
                setPhase('look');
              }}
            >
              {t('discovery.peek')}
            </Button>
          ) : null}
        </>
      ) : (
        <Button
          variant="primary"
          size="kid"
          onClick={
            phase === 'found'
              ? advance
              : () => {
                  moved.current = true;
                  setPhase('choose');
                }
          }
        >
          {t(phase === 'found' && last ? 'action.done' : 'action.continue')}
        </Button>
      )}
    </section>
  );
}
