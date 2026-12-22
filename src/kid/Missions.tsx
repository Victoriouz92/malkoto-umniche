import { english } from '@/i18n/language';
import { useState, useRef, useEffect } from 'react';
import { useApp } from '@/core/store/app';
import type { ChildProfile } from '@/core/store/types';
import { playEffect } from '@/core/audio';
import s from './World.module.css';

import { missions, taskFor, pictures } from './missionData';

export function Missions({ profile }: { profile: ChildProfile }) {
  const [index, select] = useState(-1);
  const [flip, shuffle] = useState(false);
  const [state, set] = useState<'ready' | 'again' | 'done'>('ready');
  const update = useApp((st) => st.updateProfile);
  const m = missions[index];
  const quest = useRef<HTMLDivElement>(null);
  const finished = state === 'done';
  useEffect(() => {
    if (index >= 0) {
      const dialog = quest.current?.closest('dialog');
      dialog?.scrollTo(0, 0);
      dialog?.querySelector('h2')?.focus({ preventScroll: true });
    }
  }, [index, finished]);
  const seeds = profile.seeds ?? [];
  if (!m)
    return (
      <div className={s.house}>
        <div className={s.garden} aria-label={english ? 'My garden.' : 'Моята градина'}>
          {seeds.length ? seeds.map((i) => <span key={i}>{missions[i]?.[0]}🌷 </span>) : '🌱'}
        </div>
        <p>
          {english
            ? 'Play with an adult. Earn a flower for each mission.'
            : 'Играй с възрастен. Всяка мисия подарява цвете.'}
        </p>
        {missions.map(([icon, title], i) => (
          <button
            className={s.mission}
            key={title}
            onClick={() => {
              shuffle(Math.random() < 0.5);
              select(i);
              set('ready');
            }}
          >
            {icon} {title} {seeds.includes(i) ? '🌷' : ''}
          </button>
        ))}
      </div>
    );
  const [picture, question, answer, other] = taskFor(profile.age, index);
  const done = state === 'done';
  const options = flip ? [other, answer] : [answer, other];
  return (
    <div ref={quest} className={s.quest} data-done={done}>
      <div className={s.prompt}>
        <div className={s.picture}>{picture}</div>
      </div>
      {state === 'done' ? (
        <section aria-live="polite">
          <h2 tabIndex={-1}>
            {english ? '🌷 Play together offline' : '🌷 Заедно извън екрана'}
          </h2>
          <p>{m[6]}</p>
        </section>
      ) : (
        <>
          <h2 tabIndex={-1}>{question}</h2>
          <div className={s.answers}>
            {options.map((choice) => (
              <button
                key={choice}
                aria-label={choice}
                data-answer={choice}
                data-icon={pictures[choice]}
                onClick={() => {
                  playEffect('tap');
                  if (choice !== answer) return set('again');
                  if (!seeds.includes(index)) update(profile.id, { seeds: [...seeds, index] });
                  set('done');
                }}
              >
                {choice}
              </button>
            ))}
          </div>
          <p role="status">
            {state === 'again'
              ? english
                ? 'Try again with me!'
                : 'Опитай пак заедно с мен!'
              : ''}
          </p>
        </>
      )}
      <button className={s.back} onClick={() => select(-1)}>
        {english ? '← To the Garden' : '← Към градината'}
      </button>
    </div>
  );
}
