import { translatePrompt } from '@/i18n/boards';
import { english } from '@/i18n/language';
import { useApp } from '@/core/store/app';
import { say, stopSpeech } from '@/core/audio/localVoice';
import { lowerMusic } from '@/core/audio/music';
import { useEffect, useRef, useState } from 'react';
import { playStyle } from '@/content/playStyle';
import type { Activity } from '@/content/schema/activity';
import lessons from './lessons.json';
import s from './Guide.module.css';

function lesson(game: Activity) {
  const p = game.params,
    style = playStyle(game);
  if (game.engine === 'compare')
    return p.mode === 'size' ? (p.ask === 'more' ? 'big' : 'small') : String(p.ask);
  if (style && Object.hasOwn(lessons, style)) return style;
  if (game.engine === 'sequencing' && p.kind === 'size-desc') return 'desc';
  if (game.engine === 'memory' && p.mode === 'sequence') return 'sequence';
  if (typeof p.mode === 'string' && Object.hasOwn(lessons, p.mode)) return p.mode;
  return game.engine;
}

export function Guide({
  game,
  sound,
  prompt,
}: {
  game: Activity;
  sound: boolean;
  prompt: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const player = useRef<HTMLAudioElement>(null);
  const [example, setExample] = useState('');
  const [failed, setFailed] = useState(false);
  const key = lesson(game);
  const [text = english ? 'See an example' : 'Виж примера', ...steps] =
    lessons[key as keyof typeof lessons].map(translatePrompt);
  const [question, setQuestion] = useState<{ clip: string; text: string }>();
  const local = useApp((st) => st.settings.localVoice);
  const stop = () => {
    player.current?.pause();
    stopSpeech();
  };
  function speak(clip: string, line: string) {
    stop();
    if (!sound) return;
    if (english) {
      setFailed(false);
      if (local !== false) say(line, () => setFailed(true));
    } else if (local) say(line, () => recording(clip));
    else recording(clip);
  }
  function recording(clip: string) {
    const audio = player.current;
    if (!audio || !sound) return;
    setFailed(false);
    audio.src = '/guides/' + clip + '.mp3';
    audio.volume = 0.65;
    void audio.play().catch((e: DOMException) => {
      if (e.name !== 'AbortError') setFailed(true);
    });
  }
  useEffect(() => {
    const audio = player.current;
    const pause = () => {
      audio?.pause();
      stopSpeech();
    };
    window.addEventListener('blur', pause);
    document.addEventListener('visibilitychange', pause);
    if (!sound) pause();
    return () => {
      pause();
      lowerMusic(false);
      window.removeEventListener('blur', pause);
      document.removeEventListener('visibilitychange', pause);
    };
  }, [sound]);
  return (
    <>
      <button
        className={s.help}
        data-prompt={prompt}
        aria-label={english ? 'Show how to play' : 'Покажи как се играе'}
        onClick={() => {
          const prompt = document.querySelector<HTMLElement>('.playful-game [data-question]');
          const q = prompt?.dataset.question
            ? { clip: game.id + '-' + prompt.dataset.question, text: prompt.innerText }
            : undefined;
          const live = document.querySelector<HTMLElement>(
            '.playful-game [data-guide="true"]:not(:disabled)',
          );
          setExample(live?.querySelector('img')?.src ?? '');
          setQuestion(q);
          dialog.current?.showModal();
          speak(q?.clip ?? key, q?.text ?? text);
        }}
      >
        ?
      </button>
      <dialog
        ref={dialog}
        className={s.modal}
        aria-label={english ? 'How to play' : 'Как се играе'}
        onClose={() => {
          stop();
          const target = document.querySelector<HTMLElement>(
            '.playful-game [data-guide="true"]:not(:disabled)',
          );
          if (target) {
            target.dataset.example = 'true';
            window.setTimeout(() => delete target.dataset.example, 2400);
          }
        }}
      >
        <p>{question?.text ?? text}</p>
        {example && (
          <div className={s.example}>
            <img
              src={example}
              alt={english ? 'Example of the game' : 'Пример от играта'}
              width="74"
              height="74"
            />{' '}
            👆
          </div>
        )}
        {!question && !example && (
          <div className={s.example} aria-hidden="true">
            {steps.map((step, i) => (
              <span key={i} style={{ animationDelay: i * 0.8 + 's' }}>
                {step}
              </span>
            ))}
          </div>
        )}
        {failed && (
          <p>
            {english
              ? 'No local voice. Follow the picture instead.'
              : 'Звукът не тръгна. Виж примера.'}
          </p>
        )}
        <div className={s.actions}>
          {sound && (!english || local !== false) && (
            <button onClick={() => speak(question?.clip ?? key, question?.text ?? text)}>
              {english ? 'Listen again' : 'Чуй пак'}
            </button>
          )}
          <button onClick={() => dialog.current?.close()}>{english ? 'Play' : 'Играй'}</button>
        </div>
      </dialog>
      <audio
        onPlaying={() => lowerMusic(true)}
        onPause={() => lowerMusic(false)}
        onEnded={() => lowerMusic(false)}
        onError={() => lowerMusic(false)}
        ref={player}
        preload="none"
      />
    </>
  );
}
