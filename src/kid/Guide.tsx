import { lessonSteps } from '@/i18n/boards';
import { english } from '@/i18n/language';
import { useRef, useState } from 'react';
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

export function Guide({ game, prompt }: { game: Activity; prompt: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);

  const [example, setExample] = useState('');

  const key = lesson(game);
  const [text = english ? 'See an example' : 'Виж примера', ...steps] = lessonSteps(
    key,
    lessons[key as keyof typeof lessons],
  );
  const [question, setQuestion] = useState<string>();
  return (
    <>
      <button
        className={s.help}
        data-prompt={prompt}
        aria-label={english ? 'Show how to play' : 'Покажи как се играе'}
        onClick={() => {
          const prompt = document.querySelector<HTMLElement>('.playful-game [data-question]');
          const live = document.querySelector<HTMLElement>(
            '.playful-game [data-guide="true"]:not(:disabled)',
          );
          setExample(live?.querySelector('img')?.src ?? '');
          setQuestion(prompt?.innerText);
          dialog.current?.showModal();
        }}
      >
        ?
      </button>
      <dialog
        ref={dialog}
        className={s.modal}
        aria-label={english ? 'How to play' : 'Как се играе'}
        onClose={() => {
          const target = document.querySelector<HTMLElement>(
            '.playful-game [data-guide="true"]:not(:disabled)',
          );
          if (target) {
            target.dataset.example = 'true';
            window.setTimeout(() => delete target.dataset.example, 2400);
          }
        }}
      >
        <p>{question ?? text}</p>
        {example && (
          <div className={s.example}>
            <img
              src={example}
              alt={english ? 'How to play' : 'Пример от играта'}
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
        <div className={s.actions}>
          <button onClick={() => dialog.current?.close()}>{english ? 'Play' : 'Играй'}</button>
        </div>
      </dialog>
    </>
  );
}
