import { english } from '@/i18n/language';
import { say, stopSpeech } from '@/core/audio/localVoice';
import { lowerMusic } from '@/core/audio/music';
import { useState, useRef, useEffect } from 'react';
import { useApp } from '@/core/store/app';
import type { ChildProfile } from '@/core/store/types';
import { playEffect } from '@/core/audio';
import s from './World.module.css';

import { missions, taskFor, spoken, pictures, clipFor, answerWords } from './missionData';

export function Missions({ profile }: { profile: ChildProfile }) {
  const [index, select] = useState(-1);
  const [flip, shuffle] = useState(false);
  const [state, set] = useState<'ready' | 'again' | 'done'>('ready');
  const update = useApp((st) => st.updateProfile);
  const m = missions[index];
  const audio = useRef<HTMLAudioElement>(null);
  const { sound, localVoice } = useApp((st) => st.settings);
  useEffect(() => {
    const player = audio.current;
    const stop = () => {
      player?.pause();
      stopSpeech();
      lowerMusic(false);
    };
    window.addEventListener('blur', stop);
    return () => {
      stop();
      window.removeEventListener('blur', stop);
    };
  }, [index, state, sound]);
  const finished = state === 'done';
  useEffect(() => {
    if (index >= 0) {
      const dialog = audio.current?.closest('dialog');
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
            ? 'Play with an adult, every mission gives you a flower.'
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
  function listen(text: string, clip: string) {
    const player = audio.current;
    if (!sound || !player) return;
    player.pause();
    const play = () => {
      player.src = '/guides/' + clip + '.mp3';
      player.volume = 0.65;
      void player.play().catch(() => lowerMusic(false));
    };
    if (english) {
      if (localVoice !== false) say(text, () => lowerMusic(false));
    } else if (localVoice) say(text, play);
    else play();
  }
  const done = state === 'done';
  const options = flip ? [other, answer] : [answer, other];
  return (
    <div className={s.quest} data-done={done}>
      <div className={s.prompt}>
        <div className={s.picture}>{picture}</div>
        {sound && (!english || localVoice !== false) && (
          <button
            onClick={() =>
              listen(
                done ? m[6] : question,
                'mission-' + index + '-' + (done ? 'family' : clipFor(profile.age)),
              )
            }
          >
            {english ? '🔊 Listen' : '🔊 Чуй'}
          </button>
        )}
      </div>
      <audio
        ref={audio}
        onPlaying={() => lowerMusic(true)}
        onEnded={() => lowerMusic(false)}
        onPause={() => lowerMusic(false)}
      />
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
            {sound &&
              (!english || localVoice !== false) &&
              options.map((choice) => (
                <button
                  key={'hear' + choice}
                  className={s.hear}
                  aria-label={
                    (english ? 'Listen to the answer ' : 'Чуй отговора ') +
                    (options.indexOf(choice) + 1)
                  }
                  onClick={() =>
                    listen(spoken[choice] ?? choice, 'choice-' + answerWords.indexOf(choice))
                  }
                >
                  🔊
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
