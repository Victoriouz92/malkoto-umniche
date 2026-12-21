import { english } from '@/i18n/language';
import { useEffect, useRef, useState } from 'react';
import { playStyle } from '@/content/playStyle';
import { variantRandom } from '../shared/variant';
import { Player } from './Player';
import { playRhythm } from '@/core/audio/rhythm';
import { useApp } from '@/core/store/app';
import type { EngineProps } from '../types';
import { sameRhythm, type Beat, type RhythmParams } from './schema';
import s from './Engine.module.css';

const LABEL: Record<Beat, string> = { drum: (english ? "Lissy" : 'Лиси'), bell: (english ? "Pip" : 'Пип'), rest: (english ? "Pause" : 'Пауза') };
export function RhythmEngine({
  activity,
  params,
  api,
  onProgress,
  onComplete,
}: EngineProps<RhythmParams>) {
  const remix = playStyle(activity) === 'remix';
  function initial(index: number) {
    const beats = params.rounds[index]!;
    const changed = Math.floor(variantRandom(activity.id, index)() * beats.length);
    return beats.map((beat, i) =>
      !remix ? null : i === changed ? params.choices.find((value) => value !== beat)! : beat,
    );
  }
  const [round, setRound] = useState(0);
  const target = params.rounds[round]!;
  const [answer, setAnswer] = useState<(Beat | null)[]>(() => initial(0));
  const [selected, setSelected] = useState(remix ? -1 : 0);
  const [playing, setPlaying] = useState<'example' | 'answer' | null>(null);
  const [step, setStep] = useState(-1);
  const [heard, setHeard] = useState(false);
  const [solved, setSolved] = useState(false);
  const [show, setShow] = useState(params.guided);
  const [message, setMessage] = useState('');
  const phrase = Math.floor(variantRandom(activity.id, 1)() * 15) + round;
  const live = (playing === 'example' ? target : answer)[step];
  const sound = useApp((state) => state.settings.sound);
  const cancel = useRef<() => void>(() => {});
  const busy = useRef(false);
  const finished = useRef(false);
  const attempts = useRef(0);
  const hints = useRef(0);
  const started = useRef(Date.now());

  useEffect(
    () => onProgress(round / params.rounds.length),
    [round, params.rounds.length, onProgress],
  );
  useEffect(() => {
    const stop = () => {
      cancel.current();
      busy.current = false;
      setPlaying(null);
      setStep(-1);
    };
    window.addEventListener('blur', stop);
    document.addEventListener('visibilitychange', stop);
    return () => {
      cancel.current();
      window.removeEventListener('blur', stop);
      document.removeEventListener('visibilitychange', stop);
    };
  }, []);
  useEffect(() => {
    cancel.current();
    busy.current = false;
    setPlaying(null);
    setStep(-1);
  }, [sound]);

  const play = (kind: 'example' | 'answer') => {
    if (busy.current) return;
    const sequence = kind === 'example' ? target : answer;
    if (sequence.some((b) => b === null)) return;
    cancel.current();
    busy.current = true;
    setPlaying(kind);
    setStep(-1);
    cancel.current = playRhythm(
      sequence as Beat[],
      params.beatMs,
      setStep,
      () => {
        busy.current = false;
        setPlaying(null);
        setStep(-1);
        if (kind === 'example') setHeard(true);
      },
      phrase,
    );
  };
  const check = () => {
    if (busy.current || solved || answer.some((b) => b === null)) return;
    attempts.current++;
    const correct = sameRhythm(target, answer);
    setSolved(correct);
    if (!correct) {
      setSelected(answer.findIndex((v, i) => v !== target[i]));
      setMessage((english ? "Change the circled picture." : 'Смени оградената картинка.'));
    }
    api.sfx(correct ? 'correct' : 'soften');
  };
  const next = () => {
    if (!solved || busy.current || finished.current) return;
    if (round + 1 === params.rounds.length) {
      finished.current = true;
      api.celebrate();
      onProgress(1);
      onComplete({
        completed: true,
        durationMs: Date.now() - started.current,
        correct: params.rounds.length,
        attempts: attempts.current,
        hintsUsed: hints.current,
      });
    } else {
      setRound(round + 1);
      setAnswer(initial(round + 1));
      setSelected(remix ? -1 : 0);
      setHeard(false);
      setSolved(false);
      setShow(params.guided);
      setMessage('');
    }
  };
  const reveal = show || !sound || solved;
  const complete = !answer.includes(null);
  const instruction = playing
    ? playing === 'example'
      ? (english ? "Watch who's playing!" : 'Следи кой свири!')
      : (english ? "Your tune..." : 'Твоята мелодия…')
    : solved
      ? (english ? "The melodies are the same!" : 'Браво! Мелодиите са еднакви!')
      : !heard
        ? sound
          ? (english ? "Listen to Lissy and Pip play." : 'Чуй как свирят Лиси и Пип.')
          : (english ? "Look who's next." : 'Виж кой е на ред.')
        : message ||
          (selected < 0
            ? (english ? "Touch the wrong picture." : 'Докосни грешната картинка.')
            : complete && !remix
              ? (english ? "Check or change a picture." : 'Провери или смени картинка.')
              : (english ? `Who is in spot ${selected + 1}?` : `Кой е на място ${selected + 1}?`));

  function choose(beat: Beat) {
    if (selected < 0 || busy.current || solved || !heard) return;
    cancel.current();
    cancel.current = playRhythm(
      [beat],
      params.beatMs,
      () => {},
      () => {},
      phrase,
      selected,
    );
    const updated = answer.map((value, i) => (i === selected ? beat : value));
    setAnswer(updated);
    const empty = updated.indexOf(null);
    if (empty >= 0) setSelected(empty);
    setMessage(empty < 0 ? (sound ? (english ? "Listen and check!" : 'Чуй и провери!') : (english ? "Look and check!" : 'Виж и провери!')) : '');
  }
  return (
    <div className={s.stage}>
      <div className={s.concert}>
        <div className={s.players}>
          <span key={`fox-${step}`} data-live={live === 'drum'}>
            <Player beat="drum" full />
          </span>
          <div className={s.lead}>
            <strong>
              {remix ? (english ? "Find the Difference" : 'Открий разликата') : (english ? "Play it back" : 'Повтори песента')} · {round + 1}/
              {params.rounds.length}
            </strong>
            <button
              type="button"
              className={s.listen}
              disabled={!!playing}
              onClick={() => play('example')}
            >
              <span aria-hidden="true">▶</span> {sound ? (english ? "Play example" : 'Чуй примера') : (english ? "See an example" : 'Виж примера')}
            </button>
          </div>
          <span key={`pip-${step}`} data-live={live === 'bell'}>
            <Player beat="bell" full />
          </span>
        </div>
        <div
          className={s.score}
          role="group"
          aria-label={(english ? "Example rhythm" : "Примерен ритъм")}
          data-long={target.length > 5}
        >
          {target.map((beat, i) => {
            const active = playing === 'example' && step === i;
            return (
              <span
                key={i}
                role="img"
                aria-label={(english ? `Beat ${i + 1}: ${reveal || active ? LABEL[beat] : (english ? "hidden" : 'скрит')}` : `Удар ${i + 1}: ${reveal || active ? LABEL[beat] : 'скрит'}`)}
                data-live={active}
              >
                {reveal || active ? <Player beat={beat} /> : '♪'}
              </span>
            );
          })}
        </div>
        {!reveal ? (
          <button
            type="button"
            className={s.hint}
            disabled={!!playing}
            onClick={() => {
              setShow(true);
              hints.current++;
            }}
          >
            {english ? "Show the pictures" : "Покажи картинките"}
          </button>
        ) : (
          <div className={s.legend}>
            {params.choices.map((beat) => (
              <span key={beat}>
                <Player beat={beat} />
                {LABEL[beat]}
              </span>
            ))}
          </div>
        )}
      </div>
      <div className={s.editor}>
        <p className={s.status} role="status">
          {instruction}
        </p>
        <div
          className={s.slots}
          role="group"
          data-long={target.length > 5}
          aria-label={(english ? "Your rhythm" : "Твоят ритъм")}
        >
          {answer.map((beat, i) => (
            <button
              type="button"
              key={i}
              data-live={playing === 'answer' && step === i}
              aria-pressed={selected === i && !solved}
              aria-label={(english ? `Place ${i + 1}: ${beat ? LABEL[beat] : (english ? "empty" : 'празно')}` : `Място ${i + 1}: ${beat ? LABEL[beat] : 'празно'}`)}
              disabled={!!playing || solved || !heard}
              onClick={() => {
                setSelected(i);
                setMessage('');
              }}
            >
              {beat ? <Player beat={beat} /> : <span aria-hidden="true">+</span>}
              <small>{i + 1}</small>
            </button>
          ))}
        </div>
        <div className={s.keys}>
          {params.choices.map((beat) => (
            <button
              type="button"
              key={beat}
              data-key={beat}
              disabled={!!playing || solved || !heard || selected < 0}
              onClick={() => choose(beat)}
            >
              <Player beat={beat} />
              {LABEL[beat]}
            </button>
          ))}
        </div>
        <div className={s.actions}>
          <button
            type="button"
            disabled={!!playing || !heard || !complete}
            onClick={() => play('answer')}
          >
            {sound ? (english ? "Play mine" : 'Чуй моя ритъм') : (english ? "Show mine" : 'Виж моя ритъм')}
          </button>
          {solved ? (
            <button type="button" disabled={!!playing} onClick={next}>
              {round + 1 === params.rounds.length ? (english ? "Done!" : 'Готово!') : (english ? "Next rhythm" : 'Следващ ритъм')}
            </button>
          ) : (
            <button type="button" disabled={!!playing || !heard || !complete} onClick={check}>
              {english ? "Check" : "Провери"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
