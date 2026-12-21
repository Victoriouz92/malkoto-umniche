import { say, stopSpeech } from '@/core/audio/localVoice';
import { lowerMusic } from '@/core/audio/music';
import { useState, useRef, useEffect } from 'react';
import { useApp } from '@/core/store/app';
import type { ChildProfile } from '@/core/store/types';
import { playEffect } from '@/core/audio';
import s from './World.module.css';

import {missions,harder} from './missionData';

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
  const seeds = profile.seeds ?? [];
  if (!m)
    return (
      <div className={s.house}>
        <div className={s.garden} aria-label="Моята градина">
          {seeds.length ? seeds.map((i) => <span key={i}>{missions[i]?.[0]}🌷 </span>) : '🌱'}
        </div>
        <p>Играй с възрастен. Всяка мисия подарява цвете.</p>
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
  const [picture, question, answer, other] =
    profile.age >= 5 ? harder[index]! : [m[2], m[3], m[4], m[5]];
  return (
    <div className={s.house}>
      <strong>{m[1]}</strong>
      {sound && (
        <button
          onClick={() => {
            const a = audio.current;
            if (!a) return;
            const done = state === 'done';
            a.pause();
            const play = () => {
              a.src =
                '/guides/mission-' +
                index +
                '-' +
                (done ? 'family' : profile.age >= 5 ? 'advanced' : 'first') +
                '.mp3';
              a.volume = 0.65;
              void a.play().catch(() => lowerMusic(false));
            };
            if (localVoice) say(done ? m[6] : question, play);
            else play();
          }}
        >
          🔊 Чуй
        </button>
      )}
      <audio
        ref={audio}
        onPlaying={() => lowerMusic(true)}
        onEnded={() => lowerMusic(false)}
        onPause={() => lowerMusic(false)}
      />
      <div className={s.picture}>{picture}</div>
      {state === 'done' ? (
        <section aria-live="polite">
          <h2>🌷 Заедно извън екрана</h2>
          <p>{m[6]}</p>
        </section>
      ) : (
        <>
          <h2>{question}</h2>
          <div className={s.answers}>
            {(flip ? [other, answer] : [answer, other]).map((choice) => (
              <button
                key={choice}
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
          <p role="status">{state === 'again' ? 'Опитай пак заедно с мен!' : ''}</p>
        </>
      )}
      <button onClick={() => select(-1)}>← Към градината</button>
    </div>
  );
}
