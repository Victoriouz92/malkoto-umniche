import { LanguageSwitch } from '@/i18n/LanguageSwitch';
import { english } from '@/i18n/language';
import { Link, useNavigate } from 'react-router-dom';
import { useSyncExternalStore } from 'react';
import { getPwaStatus, getServerPwaStatus, watchPwa } from '@/core/pwa';

import { activeProfile, useApp } from '@/core/store/app';
import { t } from '@/i18n';
import s from './landing.module.css';

const CATEGORIES = [
  ['🧩', (english ? "Puzzles" : 'Пъзели'), 'puzzles'],
  ['🎨', (english ? "Colors" : 'Цветове'), 'colors'],
  ['△○□', (english ? "Shapes" : 'Форми'), 'shapes'],
  ['123', (english ? "Numbers" : 'Числа'), 'numbers'],
  [(english ? "ABC" : 'АБВ'), (english ? "Letters" : 'Букви'), 'letters'],
  ['🐻', (english ? "Animals" : 'Животни'), 'animals'],
  ['🧠', (english ? "Memory" : 'Памет'), 'memory'],
  ['🚂', (english ? "Vehicles" : 'Превозни средства'), 'vehicles'],
  ['🍎', (english ? "Food" : 'Храна'), 'food'],
] as const;

export function LandingPage() {
  const navigate = useNavigate();
  const profile = useApp(activeProfile);
  const offline = useSyncExternalStore(watchPwa, getPwaStatus, getServerPwaStatus);
  const start = () => void navigate(profile ? '/kid' : '/parent');
  const scrollTo = (id: string) =>
    document
      .getElementById(id)
      ?.scrollIntoView({
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
          ? 'auto'
          : 'smooth',
        block: 'start',
      });

  return (
    <main className={s.page}>
      <header className={s.header}>
        <button className={s.brand} type="button" onClick={() => void navigate('/')}>
          <span className={s.brandMark} aria-hidden="true">
            <img src="/icons/icon-192.webp" alt="" />
          </span>
          <span>{t('app.name')}</span>
        </button>
        <nav className={s.nav} aria-label={(english ? "Main navigation" : "Основна навигация")}>
          <LanguageSwitch />
          <button className={s.navLink} type="button" onClick={() => scrollTo('games')}>
            {english ? "Games" : "Игри"}
          </button>
          <button className={s.navLink} type="button" onClick={() => scrollTo('parents')}>
            {english ? "Parents" : "За родители"}
          </button>
          <button className={s.navLink} type="button" onClick={() => scrollTo('support')}>
            {english ? "Contact" : "Контакт"}
          </button>
          <button
            className={s.loginButton}
            type="button"
            onClick={() => void navigate('/parent')}
          >
            {english ? "Sign in" : "Вход"}
          </button>
        </nav>
      </header>

      <section className={s.hero}>
        <img
          src="/optimized/hero-malkoto-umniche-1600.webp"
          srcSet="/optimized/hero-malkoto-umniche-800.webp 800w, /optimized/hero-malkoto-umniche-1600.webp 1536w"
          sizes="100vw"
          width="1536"
          height="1024"
          {...{ fetchpriority: 'high' }}
          alt={(english ? "A cheerful red panda plays with a puzzle and shapes" : "Весела червена панда играе с пъзел и форми")}
        />
        <div className={s.heroCopy}>
          <span className={s.eyebrow}>{english ? "For ages 2 to 6" : "За деца от 2 до 6 години"}</span>
          <h1>
            {english ? "Little games." : "Малки игри."}
            <br />
            <em>{english ? "Big discoveries." : "Големи открития."}</em>
          </h1>
          <p>{english ? "Playful learning in English and Bulgarian that grows with your child." : "Образователни игри на български и английски, които растат заедно с детето."}</p>
          <div className={s.heroActions}>
            <button className={s.primary} type="button" onClick={start}>
              {profile ? (english ? `Continue as ${profile.name}` : `Продължи като ${profile.name}`) : (english ? "Start for free" : 'Започнете безплатно')}
            </button>
            <button className={s.howButton} type="button" onClick={() => profile ? void navigate('/parent?tab=profiles') : scrollTo('parents')}>
              {profile
                ? (english ? 'Profiles & PIN' : 'Профили и PIN')
                : (english ? 'How does it work?' : 'Как работи?')}
            </button>
          </div>
          <div className={s.trust}>
            {english ? "No ads" : "Без реклами"} <span>•</span> {english ? "No subscription" : "Без абонамент"} <span>•</span> {english ? "Works offline" : "Работи офлайн"}
          </div>
        </div>
      </section>

      <section className={s.section} id="games">
        <div className={s.slideVisual}>
          <img
            src="/optimized/slide-numbers-wide-1600.webp"
            srcSet="/optimized/slide-numbers-wide-800.webp 800w, /optimized/slide-numbers-wide-1600.webp 1600w"
            sizes="100vw"
            width="1672"
            height="941"
            loading="lazy"
            decoding="async"
            alt={(english ? "Forest animals near the waterfall with colorful numbers" : "Горски животни край водопад с цветни числа")}
          />
        </div>
        <div className={s.slideContent}>
          <span className={s.kicker}>{english ? "Choose, play, learn" : "Избираме, играем, учим"}</span>
          <h2>{english ? "A world for every little explorer" : "По нещо любимо за всяко малко умниче"}</h2>
          <p className={s.lead}>{english ? "Games are tailored to your child’s age." : "Игрите се подбират автоматично според възрастта на детето."}</p>
          <div className={s.categoryGrid}>
            {CATEGORIES.map(([icon, label, category], index) => (
              <button
                key={label}
                type="button"
                onClick={() => void navigate(profile ? `/c/${category}` : '/parent')}
                className={s.category}
                data-tone={index % 3}
              >
                <span aria-hidden="true">{icon}</span>
                <strong>{label}</strong>
              </button>
            ))}
          </div>
          <button className={s.textButton} type="button" onClick={start}>
            {english ? "See all categories →" : "Вижте всички категории →"}
          </button>
        </div>
      </section>

      <section className={s.parents} id="parents">
        <div className={s.parentVisual}>
          <img
            src="/optimized/slide-reading-wide-1600.webp"
            srcSet="/optimized/slide-reading-wide-800.webp 800w, /optimized/slide-reading-wide-1600.webp 1600w"
            sizes="100vw"
            width="1672"
            height="941"
            loading="lazy"
            decoding="async"
            alt={(english ? "Forest friends read a book together" : "Горски приятели четат книга заедно")}
          />
        </div>
        <div className={s.parentContent}>
          <div>
            <span className={s.kicker}>{english ? "For parents" : "Спокойствие за родителя"}</span>
            <h2>{english ? "Room to grow at their own pace" : "Развитие без натиск и без излишен екранен шум"}</h2>
          </div>
          <div className={s.benefits}>
            <article>
              <span>🌱</span>
              <h3>{english ? "Grows with your child" : "Расте с детето"}</h3>
              <p>
                {english ? "Games are filtered by age. Parents can unlock the next level." : "Съдържанието се филтрира по възраст, а следващото ниво се отключва от родител."}
              </p>
            </article>
            <article>
              <span>🔒</span>
              <h3>{english ? "Your data stays on your device" : "Данните остават у дома"}</h3>
              <p>
                {english ? "Profiles, progress and voice recordings are stored locally." : "Профилите, прогресът и записаният родителски глас се пазят само на устройството."}
              </p>
            </article>
            <article>
              <span>☀️</span>
              <h3>{english ? "Peaceful play" : "Спокойно време за игра"}</h3>
              <p>{english ? "No ads, rankings or purchases." : "Без реклами, класации и покупки. Родителят определя времето за игра."}</p>
            </article>
          </div>
        </div>
      </section>

      <section className={s.support} id="support">
        <div className={s.supportCopy}>
          <span className={s.kicker}>{english ? "Let’s grow together" : "Нека го развиваме заедно"}</span>
          <h2>{english ? "We’d love to hear from you" : "Ще се радваме да ни пишете"}</h2>
          <p>
            {english ? "Have an idea or want to support the project? Get in touch." : "Ако имате идея, предложение, забележка или просто искате да ни подкрепите, можете да се свържете с нас."}
          </p>
          <a
            className={s.contactButton}
            href="mailto:support@vvlabs.eu?subject=%D0%9C%D0%B0%D0%BB%D0%BA%D0%BE%D1%82%D0%BE%20%D0%A3%D0%BC%D0%BD%D0%B8%D1%87%D0%B5"
          >
            <span className={s.contactIcon} aria-hidden="true">
              ✉
            </span>
            <span>
              <small>{english ? "Write to us" : "Пишете ни на"}</small>
              <strong>support@vvlabs.eu</strong>
            </span>
          </a>
        </div>
        <div className={s.supportVisual}>
          <img
            src="/optimized/slide-letters-wide-1600.webp"
            srcSet="/optimized/slide-letters-wide-800.webp 800w, /optimized/slide-letters-wide-1600.webp 1600w"
            sizes="100vw"
            width="1672"
            height="941"
            loading="lazy"
            decoding="async"
            alt={(english ? "Forest animals play among colorful letters" : "Горски животни играят с големи цветни букви")}
          />
        </div>
      </section>

      <footer className={s.footer} role="contentinfo">
        <div className={s.footerBrand}>
          <img src="/icons/icon-192.webp" alt="" aria-hidden="true" />
          <div>
            <strong>{t('app.name')}</strong>
            <span>{english ? "Created with care for the little explorers in Bulgaria." : "Създадено с грижа за малките откриватели в България."}</span>
          </div>
        </div>
        <button type="button" onClick={() => void navigate('/parent')}>
          {english ? "Parent access" : "Родителски вход"}
        </button>
        <nav className={s.footerLinks} aria-label={(english ? "For parents" : "Информация за родители")}>
          <Link to="/help">{english ? "How to play" : "Как се играе"}</Link>
          <Link to="/privacy">{english ? "Privacy" : "Поверителност"}</Link>
          <Link to="/credits">{english ? "Authors and materials" : "Автори и материали"}</Link>
        </nav>
        <p className={s.offlineStatus}>
          {offline.offlineReady
            ? (english ? "Ready for offline play" : '✓ Готово за игра без интернет')
            : offline.unavailable
              ? (english ? "The game works online. Offline storage is not available in this browser." : 'Играта работи онлайн. Офлайн съхранението не е достъпно в този браузър.')
              : (english ? "Getting ready for offline play…" : 'Подготвяме игрите за работа без интернет…')}
        </p>
      </footer>
    </main>
  );
}
