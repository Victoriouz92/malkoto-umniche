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
  const [failed, setFailed] = useState(false);
  const key = lesson(game);
  const [text, ...steps] = lessons[key as keyof typeof lessons];
  const [question, setQuestion] = useState<{ clip: string; text: string }>();
  const stop = () => player.current?.pause();
  function speak(clip: string) {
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
    const pause = () => audio?.pause();
    window.addEventListener('blur', pause);
    document.addEventListener('visibilitychange', pause);
    if (!sound) pause();
    return () => {
      pause();
      window.removeEventListener('blur', pause);
      document.removeEventListener('visibilitychange', pause);
    };
  }, [sound]);
  return (
    <>
      <button
        className={s.help}
        data-prompt={prompt}
        aria-label="Покажи как се играе"
        onClick={() => {
          const prompt = document.querySelector<HTMLElement>('.playful-game [data-question]');
          const q = prompt?.dataset.question
            ? { clip: game.id + '-' + prompt.dataset.question, text: prompt.innerText }
            : undefined;
          setQuestion(q);
          dialog.current?.showModal();
          speak(q?.clip ?? key);
        }}
      >
        ?
      </button>
      <dialog
        ref={dialog}
        className={s.modal}
        aria-label="Как се играе"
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
        {!question && (
          <div className={s.example} aria-hidden="true">
            {steps.map((step, i) => (
              <span key={i} style={{ animationDelay: i * 0.8 + 's' }}>
                {step}
              </span>
            ))}
          </div>
        )}
        {failed && <p>Звукът не тръгна. Виж примера.</p>}
        <div className={s.actions}>
          {sound && <button onClick={() => speak(question?.clip ?? key)}>Чуй пак</button>}
          <button onClick={() => dialog.current?.close()}>Играй</button>
        </div>
      </dialog>
      <audio ref={player} preload="none" />
    </>
  );
}
