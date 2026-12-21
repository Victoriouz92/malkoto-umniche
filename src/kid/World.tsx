import { english } from '@/i18n/language';
import { useSession, useTimeState } from '@/core/time/session';
import { stopSpeech, say } from '@/core/audio/localVoice';
import { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '@/core/store/app';
import type { ChildProfile } from '@/core/store/types';
import type { Category } from '@/content/schema/constants';
import { NEUTRAL, type Pose } from '@/mascot/engine/poses';
import { PandaRig } from '@/mascot/PandaRig';
import { playEffect } from '@/core/audio';

import { Missions } from './Missions';
import s from './World.module.css';

const places: Record<Category, string> = {
  numbers: english ? 'Number Castle' : 'Замъкът на числата',
  letters: english ? 'Letter Forest' : 'Гората на буквите',
  colors: english ? 'Rainbow Bay' : 'Заливът на дъгата',
  shapes: english ? 'Shape Cliffs' : 'Скалите на формите',
  food: english ? 'Tasty Garden' : 'Вкусната градина',
  vehicles: english ? 'Happy Station' : 'Веселата гара',
  animals: english ? 'Wild Jungle' : 'Дивата джунгла',
  memory: english ? 'Memory Lake' : 'Езерото на спомените',
  puzzles: english ? 'Puzzle Island' : 'Островът на загадките',
};
const defaults = { name: english ? 'Roni' : 'Рони', coat: 0, hat: 0, room: 0, decor: 0 };
const seasons = ['❄️', '🌷', '🌻', '🍂'];
const seasonIndex = Math.floor(((new Date().getMonth() + 1) % 12) / 3);
const season = seasons[seasonIndex];
const greetings: Partial<Pose>[] = [
  {},
  { eyes: 'happy', armL: 105, armR: 110, blush: 0.8, mouth: 'grin' },
  { eyes: 'wide', headRot: -10, armR: 140, mouth: 'o' },
  { eyes: 'squeeze', armL: 57, headRot: 9, tail: 22, mouth: 'grin' },
  { eyes: 'happy', blush: 1, armL: 148, armR: 42 },
];
const secrets = ['🐟', '🦋', '🐢', '🐿️', '🦉'];
const decor = ['', '🪴', '🧸', '🎁'];
const choices = {
  decor: [
    english ? 'No decor' : 'Без украса',
    english ? 'Flower' : 'Цвете',
    english ? 'Bear' : 'Мече',
    english ? 'Gift' : 'Подарък',
  ],
  coat: [
    english ? 'Mint' : 'Мента',
    english ? 'Raspberry' : 'Малина',
    english ? 'Blueberry' : 'Боровинка',
    english ? 'Honey' : 'Мед',
  ],
  hat: [
    english ? 'No hat' : 'Без шапка',
    english ? 'Bow' : 'Панделка',
    english ? 'Crown' : 'Корона',
    english ? 'Cap' : 'Козирка',
  ],
  room: [
    english ? 'Garden' : 'Градина',
    english ? 'Clouds' : 'Облаци',
    english ? 'Lanterns' : 'Фенери',
  ],
};
export function World({
  profile,
  categories,
}: {
  profile: ChildProfile;
  categories: { category: Category; count: number; age: number; total: number }[];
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
      (english ? 'A snowflake landed on the nose of ' : 'Снежинка кацна на нослето на ') +
        friend.name +
        '.',
      english ? 'Can you blow it?' : 'Можеш ли да я духнеш?',
      english ? 'The snowflake flew into the cloud.' : 'Снежинката полетя към облака.',
    ],
    [
      english ? 'A seed has awakened.' : 'Едно семенце се събуди.',
      english ? 'Show how it grows with your hands.' : 'Покажи с ръце как расте.',
      english ? 'The first flower opened!' : 'Отвори се първото цвете!',
    ],
    [
      english ? 'A firefly is looking for a friend.' : 'Една светулка търси приятел.',
      english ? 'Blink like her.' : 'Примигни като нея.',
      english ? "Look, you're two fireflies now!" : 'Виж, вече сте две светулки!',
    ],
    [
      english ? 'The wind turned a yellow leaf.' : 'Вятърът завъртя жълт лист.',
      english ? 'Twist your finger like the leaf.' : 'Завърти пръстче като листото.',
      (english ? 'The leaf landed on the nose of ' : 'Листото кацна на нослето на ') +
        friend.name +
        '!',
    ],
  ][seasonIndex]!;
  const [found, discover] = useState<number[]>([]);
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
        {categories.length > 0 && (
          <button onClick={() => open('map')}>
            <span>🗺️</span> {english ? 'Map' : 'Карта'}
          </button>
        )}
        {mascot && (
          <button onClick={() => open('home')}>
            <span>🐾</span> {friend.name}
          </button>
        )}
        {unrestricted && (
          <button onClick={() => open('play')}>
            <span>🌱</span> {english ? 'Missions' : 'Мисии'}
          </button>
        )}
      </div>
      <dialog
        onClose={() => {
          stopSpeech();
          setView(null);
        }}
        ref={ref}
        className={s.world}
        data-still={reducedMotion}
        aria-label={english ? 'Adventures' : 'Приключения'}
      >
        <header>
          <strong>
            {season}{' '}
            {view === 'home'
              ? (english ? 'Home with ' : 'У дома с ') + friend.name
              : view === 'play'
                ? english
                  ? 'Little missions'
                  : 'Малки мисии'
                : english
                  ? 'Pick a place'
                  : 'Избери посока'}
          </strong>
          <button
            onClick={close}
            aria-label={english ? 'Close the Adventures' : 'Затвори приключенията'}
          >
            ✕
          </button>
        </header>
        {view === 'map' && (
          <div className={s.map}>
            <svg viewBox="0 0 320 800" preserveAspectRatio="none" aria-hidden="true">
              <path
                fill="var(--cat-animals-accent)"
                opacity=".32"
                d="M0 50 Q90 15 180 95T320 120V800H0Z"
              />
              <path
                stroke="var(--cat-vehicles-accent)"
                strokeLinecap="round"
                strokeWidth="52"
                fill="none"
                d="M300 -15 Q95 120 165 205 T85 390 T144 565 T240 815"
              />
              <path
                className={s.ripples}
                stroke="var(--c-surface)"
                strokeWidth="3"
                strokeDasharray="2 12 7 28"
                strokeLinecap="round"
                fill="none"
                d="M300 -15 Q95 120 165 205 T85 390 T144 565 T240 815"
              />
              <g transform="translate(67 375) rotate(-24)">
                <rect width="99" height="41" rx="8" fill="var(--friend-trail)" />
                {Array.from({ length: 8 }, (_, i) => (
                  <rect
                    key={i}
                    x={i * 12 + 3}
                    y="4"
                    width="9"
                    height="33"
                    rx="2"
                    fill="var(--friend-sand)"
                  />
                ))}
              </g>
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
            <div className={s.clouds} aria-hidden="true">
              ☁️ ☀️ ☁️
            </div>
            {categories.map(({ category, count, age, total }, i) => (
              <div key={category} className={s.stop}>
                <button
                  key={category}
                  aria-label={
                    english
                      ? `${places[category]} · ${count} for age ${age} · ${total} total`
                      : `${places[category]} · ${count} за ${age} г. · ${total} общо`
                  }
                  onClick={() => {
                    close();
                    void nav('/c/' + category);
                  }}
                >
                  <img src={'/page-art/' + category + '-600.webp'} alt="" />
                  <span>
                    {places[category]}
                    <small>
                      {count} {english ? '· age' : 'за'} {age}
                      {english ? '' : ' г.'}
                      {total !== count && ' · ' + total + (english ? ' total' : ' общо')}
                    </small>
                  </span>
                </button>
                {i % 2 === 0 && (
                  <button
                    className={s.secret}
                    aria-label={(english ? 'Forest friend ' : 'Горски приятел ') + (i / 2 + 1)}
                    aria-pressed={found.includes(i)}
                    onClick={() => {
                      discover((old) => (old.includes(i) ? old : [...old, i]));
                      playEffect('chime');
                    }}
                  >
                    {found.includes(i) ? '🌟' : secrets[i / 2]}
                  </button>
                )}
              </div>
            ))}
            <p className={s.treasure} aria-live="polite">
              {found.length === Math.ceil(categories.length / 2)
                ? english
                  ? 'You found all the friends!'
                  : 'Откри всички приятели!'
                : (english ? 'Look for the animals · ' : 'Потърси животинките · ') +
                  found.length +
                  ' / ' +
                  Math.ceil(categories.length / 2)}
            </p>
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
                aria-label={english ? 'Pet the panda' : 'Погали пандата'}
                onClick={() => {
                  setPet((p) => p + 1);
                  if (sound && (localVoice ?? english))
                    say(
                      [
                        english ? 'Hug!' : 'Гуш!',
                        english ? 'Again!' : 'Пак!',
                        english ? 'Boop!' : 'Боц!',
                        english ? 'Hee-hee!' : 'Хи-хи!',
                      ][pet % 4]!,
                      () => {},
                    );
                  playEffect('tap');
                }}
              >
                <PandaRig
                  outfit={friend}
                  pose={{ ...NEUTRAL, ...greetings[pet ? 1 + ((pet - 1) % 4) : 0] }}
                />
              </button>
              {friend.decor ? (
                <button
                  className={s.decor}
                  aria-label={english ? 'Play with the decorations' : 'Играй с украсата'}
                  onClick={() => {
                    playEffect('chime');
                    setPet((p) => p + 1);
                    update(profile.id, {
                      companion: { ...friend, decor: 1 + (friend.decor! % 3) },
                    });
                  }}
                >
                  {decor[friend.decor]}
                </button>
              ) : null}
              <b aria-live="polite">
                {pet
                  ? [
                      english ? 'Hee-hee!' : 'Хи-хи!',
                      english ? 'Hug!' : 'Гуш!',
                      english ? 'Again!' : 'Пак!',
                      english ? 'Boop!' : 'Боц!',
                    ][pet % 4]
                  : new Date().getHours() < 12
                    ? english
                      ? 'Good morning!'
                      : 'Добро утро!'
                    : english
                      ? 'Hi!'
                      : 'Здравей!'}
              </b>
            </div>
            <button
              onClick={() => {
                const next = story % 3;
                setStory(next + 1);
                if (sound && (localVoice ?? english)) say(storyLines[next]!, () => {});
              }}
            >
              {season}{' '}
              {story ? storyLines[story - 1] : english ? 'Story time' : 'Приказка заедно'} ➜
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
                aria-label={english ? 'Panda name' : 'Име на пандата'}
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={16}
              />
              <button disabled={!name.trim()}>{english ? 'Save name' : 'Запази име'}</button>
            </form>
            {(['coat', 'hat', 'room', 'decor'] as const).map((key) => (
              <div
                key={key}
                className={s.row}
                role="group"
                data-options={choices[key].length}
                aria-label={
                  {
                    coat: english ? 'Clothes' : 'Дрешка',
                    hat: english ? 'Hat' : 'Шапка',
                    room: english ? 'Place' : 'Място',
                    decor: english ? 'Decoration' : 'Украса',
                  }[key]
                }
              >
                {choices[key].map((label, i) => (
                  <button
                    key={label}
                    aria-pressed={(friend[key] ?? 0) === i}
                    onClick={() => {
                      update(profile.id, { companion: { ...friend, [key]: i } });
                      playEffect('tap');
                    }}
                  >
                    <span aria-hidden="true">
                      {key === 'coat'
                        ? ['🟢', '🔴', '🟣', '🟠'][i]
                        : key === 'hat'
                          ? ['🐼', '🎀', '👑', '🧢'][i]
                          : key === 'decor'
                            ? decor[i] || '✖'
                            : ['🌷', '☁️', '🏮'][i]}
                    </span>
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
