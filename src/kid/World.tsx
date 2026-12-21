import { useSession, useTimeState } from '@/core/time/session';
import { stopSpeech, say } from '@/core/audio/localVoice';
import { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '@/core/store/app';
import type { ChildProfile } from '@/core/store/types';
import type { Category } from '@/content/schema/constants';
import { PandaRig } from '@/mascot/PandaRig';
import { playEffect } from '@/core/audio';
import { t } from '@/i18n';
import { Missions } from './Missions';
import s from './World.module.css';

const places: Record<Category, string> = {
  numbers: 'Замъкът на числата',
  letters: 'Гората на буквите',
  colors: 'Заливът на дъгата',
  shapes: 'Скалите на формите',
  food: 'Вкусната градина',
  vehicles: 'Веселата гара',
  animals: 'Дивата джунгла',
  memory: 'Езерото на спомените',
  puzzles: 'Островът на загадките',
};
const defaults = { name: 'Рони', coat: 0, hat: 0, room: 0, decor: 0 };
const seasons = ['❄️', '🌷', '🌻', '🍂'];
const seasonIndex = Math.floor(((new Date().getMonth() + 1) % 12) / 3);
const season = seasons[seasonIndex];
const decor = ['', '🪴', '🧸', '🎁'];
const choices = {
  decor: ['Без украса', 'Цвете', 'Мече', 'Подарък'],
  coat: ['Мента', 'Малина', 'Боровинка', 'Мед'],
  hat: ['Без шапка', 'Панделка', 'Корона', 'Козирка'],
  room: ['Градина', 'Облаци', 'Фенери'],
};
export function World({
  profile,
  categories,
}: {
  profile: ChildProfile;
  categories: { category: Category; count: number }[];
}) {
  const nav = useNavigate();
  const ref = useRef<HTMLDialogElement>(null);
  const [view, setView] = useState<'map' | 'home' | 'play' | null>(null);
  const warning = useTimeState().status === 'warning';
  const warned = useSession((st) => st.warned);
  useEffect(() => {
    if (warning && !warned) ref.current?.close();
    return stopSpeech;
  }, [warning, warned]);
  const update = useApp((st) => st.updateProfile);
  const { mascot, reducedMotion, filter, sound, localVoice } = useApp((st) => st.settings);
  const friend = profile.companion ?? defaults;
  const [name, setName] = useState(friend.name);
  const [story, setStory] = useState(0);
  const storyLines = [
    [
      'Снежинка кацна на нослето на ' + friend.name + '.',
      'Можеш ли да я духнеш?',
      'Снежинката полетя към облака.',
    ],
    ['Едно семенце се събуди.', 'Покажи с ръце как расте.', 'Отвори се първото цвете!'],
    ['Една светулка търси приятел.', 'Примигни като нея.', 'Виж, вече сте две светулки!'],
    [
      'Вятърът завъртя жълт лист.',
      'Завърти пръстче като листото.',
      'Листото кацна на нослето на ' + friend.name + '!',
    ],
  ][seasonIndex]!;
  const [pet, setPet] = useState(0);
  const unrestricted = !filter.skills.length && !filter.themes.length && !filter.ageOverride;
  const open = (v: NonNullable<typeof view>) => {
    setView(v);
    setName(friend.name);
    ref.current?.showModal();
    ref.current?.scrollTo(0, 0);
    playEffect('tap');
  };
  const close = () => ref.current?.close();
  return (
    <>
      <div className={s.launch}>
        {categories.length > 0 && <button onClick={() => open('map')}>🗺️ Карта</button>}
        {mascot && <button onClick={() => open('home')}>🐾 {friend.name}</button>}
        {unrestricted && <button onClick={() => open('play')}>🌱 Мисии</button>}
      </div>
      <dialog
        onClose={() => {
          stopSpeech();
          setView(null);
        }}
        ref={ref}
        className={s.world}
        data-still={reducedMotion}
        aria-label="Приключения"
      >
        <header>
          <strong>
            {season}{' '}
            {view === 'home'
              ? 'У дома с ' + friend.name
              : view === 'play'
                ? 'Малки мисии'
                : 'Избери посока'}
          </strong>
          <button onClick={close} aria-label="Затвори приключенията">
            ✕
          </button>
        </header>
        {view === 'map' && (
          <div className={s.map}>
            <svg viewBox="0 0 320 800" preserveAspectRatio="none" aria-hidden="true">
              <path
                d="M75 30 Q320 75 153 160 T153 320 T153 480 T153 640 T153 800"
                stroke="var(--friend-sand)"
                strokeWidth="26"
                fill="none"
              />
              <path
                d="M75 30 Q320 75 153 160 T153 320 T153 480 T153 640 T153 800"
                stroke="var(--friend-trail)"
                strokeDasharray="5 8"
                strokeWidth="3"
                fill="none"
              />
            </svg>
            {categories.map(({ category, count }) => (
              <button
                key={category}
                aria-label={t(('cat.' + category) as never) + ' · ' + count + ' игри'}
                onClick={() => {
                  close();
                  void nav('/c/' + category);
                }}
              >
                <img src={'/page-art/' + category + '-600.webp'} alt="" />
                <span>{places[category]}</span>
              </button>
            ))}
          </div>
        )}
        {view === 'home' && (
          <div className={s.house}>
            <div
              className={s.window}
              style={{
                backgroundImage:
                  'url(/page-art/album-' +
                  ['garden', 'clouds', 'lanterns'][friend.room] +
                  '-600.webp)',
              }}
            >
              <button
                data-pet={pet % 2}
                aria-label="Погали пандата"
                onClick={() => {
                  setPet((p) => p + 1);
                  if (sound && localVoice)
                    say(['Гуш!', 'Пак!', 'Боц!', 'Хи-хи!'][pet % 4]!, () => {});
                  playEffect('tap');
                }}
              >
                <PandaRig outfit={friend} />
              </button>
              <span className={s.decor}>{decor[friend.decor ?? 0]}</span>
              <b aria-live="polite">
                {pet
                  ? ['Хи-хи!', 'Гуш!', 'Пак!', 'Боц!'][pet % 4]
                  : new Date().getHours() < 12
                    ? 'Добро утро!'
                    : 'Здравей!'}
              </b>
            </div>
            <button
              onClick={() => {
                const next = story % 3;
                setStory(next + 1);
                if (sound && localVoice) say(storyLines[next]!, () => {});
              }}
            >
              {season} {story ? storyLines[story - 1] : 'Приказка заедно'} ➜
            </button>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (name.trim()) {
                  update(profile.id, { companion: { ...friend, name: name.trim() } });
                  close();
                }
              }}
            >
              <input
                aria-label="Име на пандата"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={16}
              />
              <button disabled={!name.trim()}>Запази име</button>
            </form>
            {(['coat', 'hat', 'room', 'decor'] as const).map((key) => (
              <div key={key} className={s.row}>
                {choices[key].map((label, i) => (
                  <button
                    key={label}
                    aria-pressed={(friend[key] ?? 0) === i}
                    onClick={() => {
                      update(profile.id, { companion: { ...friend, [key]: i } });
                      playEffect('tap');
                    }}
                  >
                    {key === 'coat'
                      ? ['🟢', '🔴', '🟣', '🟠'][i]
                      : key === 'hat'
                        ? ['🐼', '🎀', '👑', '🧢'][i]
                        : key === 'decor'
                          ? decor[i]
                          : ['🌷', '☁️', '🏮'][i]}{' '}
                    {label}
                  </button>
                ))}
              </div>
            ))}
          </div>
        )}
        {view === 'play' && unrestricted && <Missions profile={profile} />}
      </dialog>
    </>
  );
}
