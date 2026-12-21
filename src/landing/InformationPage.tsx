import { english } from '@/i18n/language';
import { Link } from 'react-router-dom';
import { activeProfile, useApp } from '@/core/store/app';
import s from './information.module.css';
import { PageArtwork } from '@/artwork/PageArtwork';

const titles: Record<string, string> = {
  help: english ? 'First Steps Together' : 'Първи стъпки заедно',
  privacy: english ? 'Privacy and your data' : 'Поверителност и вашите данни',
  credits: english ? 'Authors and materials' : 'Автори и материали',
  missing: english ? "This path doesn't lead to a game." : 'Тази пътечка не води до игра',
};

/** Public information is reachable without creating a profile or entering a PIN. */
export function InformationPage({ section }: { section: string }) {
  const profile = useApp(activeProfile);
  return (
    <main className={s.page}>
      <header className={s.header}>
        <Link to="/" className={s.brand}>
          <img src="/icons/icon-64.png" alt="" />
          {english ? 'Little Whiz' : 'Малкото Умниче'}
        </Link>
        <Link to={profile ? '/kid' : '/parent'}>
          {profile
            ? english
              ? 'To the Games'
              : 'Към игрите'
            : english
              ? 'Create a profile'
              : 'Създай профил'}
        </Link>
      </header>
      <article className={s.article}>
        <PageArtwork
          scene={
            section === 'help' || section === 'privacy' || section === 'credits'
              ? section
              : 'missing'
          }
          className={s.scene}
        />
        <span className={s.eyebrow}>
          {english ? 'For a peaceful family game' : 'За спокойна семейна игра'}
        </span>
        <h1>{titles[section] ?? titles['missing']}</h1>
        {section === 'help' ? (
          <>
            <p className={s.lead}>
              {english
                ? 'A short game, a little discovery, then an adventure outside the screen.'
                : 'Кратка игра, малко откритие, после — приключение извън екрана.'}
            </p>
            <h2>{english ? '1. The adult prepares' : '1. Възрастният подготвя'}</h2>
            <p>
              {english
                ? 'Choose Start for free. Set a four-digit parent PIN and keep the recovery code somewhere safe. Add a nickname and an age from 2 to 6. No email or registration is needed.'
                : 'Натиснете „Започнете безплатно“, изберете четирицифрен родителски PIN и запазете показания код за възстановяване. Добавете детски профил с прякор и възраст от 2 до 6 години. Няма регистрация или имейл.'}
            </p>
            <h2>{english ? '2. Choose together' : '2. Избирате заедно'}</h2>
            <p>
              {english
                ? 'Each of the nine categories shows games for your child’s age. Tap to play or use Tab and Enter. In puzzles, start with either the picture or its matching space.'
                : 'Всяка от деветте категории показва подходящите за избраната възраст игри. Може да докосвате елементите или да използвате Tab и Enter. В пъзелите можете да изберете първо картинката или първо мястото ѝ. При лабиринтите работят и стрелките на клавиатурата.'}
            </p>
            <h2>{english ? '3. Play calmly' : '3. Играете спокойно'}</h2>
            <p>
              {english
                ? 'Play at your own pace. There are hints, no leaderboards and no penalties for mistakes. Finish a game to reveal part of a picture. Music is optional. Turn on sound for listening games.'
                : 'Няма класации, покупки, наказания за грешка или надпревара с часовник. Подсказките помагат, а завършената игра добавя парче в албума. Музиката се пуска само по желание. За игрите „Кой издава този звук“ включете звука на устройството.'}
            </p>
            <h2>{english ? 'Choosing games by age' : 'За всяка възраст'}</h2>
            <p>
              {english
                ? 'At the age of 2, look and try with an adult. At the age of 4, add rows, counting and paths. At the age of 5, there are words, calculus, memory and planning. Age is a guide: follow the interest of the particular child without comparing it with others.'
                : 'На 2–3 години разглеждайте и пробвайте заедно с възрастен. На 4 години добавете редици, броене и пътечки. На 5–6 години има думи, смятане, памет и планиране. Възрастта е ориентир: следвайте интереса на конкретното дете, без да го сравнявате с други.'}
            </p>
            <h2>{english ? 'Time and rest' : 'Време и почивка'}</h2>
            <p>
              {english
                ? 'Parents can set a daily limit, a session limit and a reminder. These are family preferences. Try short activities, talk about what you discover and leave time for sleep, movement and play away from the screen.'
                : 'В родителския панел има дневен и сесиен лимит с предварително предупреждение. Те са семейни настройки, а не медицинска препоръка. Избирайте кратки занимания, говорете за откритото и оставяйте време за движение, сън и игра с истински предмети.'}
            </p>
            <p>
              {english
                ? 'The approach follows the principles of content, communication and balance in'
                : 'Подходът следва принципите за съдържание, общуване и баланс в'}{' '}
              <a href="https://www.aap.org/5cs" target="_blank" rel="noopener noreferrer">
                {english
                  ? 'the American Academy of Pediatrics’ 5 Cs framework'
                  : 'рамката „5 C“ на Американската академия по педиатрия'}
              </a>
              {english
                ? '. This site does not diagnose or assess child development.'
                : '. Сайтът не поставя диагнози и не оценява детското развитие.'}
            </p>
            <h2>
              {english ? 'Offline play and installation' : 'Без интернет и на началния екран'}
            </h2>
            <p>
              {english
                ? 'Open the site online and wait until the games are ready for offline play. In Chrome or Edge, choose Install app. In Safari, use Share → Add to Home Screen. Installation is optional.'
                : 'Първо отворете сайта с интернет и изчакайте подготовката за офлайн работа. След това игрите работят и без връзка. В Chrome/Edge изберете „Инсталиране на приложението“, а в Safari — „Споделяне“ → „Добави към началния екран“. Инсталирането е по желание.'}
            </p>
            <h2>{english ? "Something's not working?" : 'Нещо не работи?'}</h2>
            <p>
              {english
                ? 'Try again in an up-to-date browser. If you need help with a game, email'
                : 'Опитайте отново с актуален браузър. Ако дадена игра ви затруднява, пишете на'}{' '}
              <a href="mailto:support@vvlabs.eu">support@vvlabs.eu</a>{' '}
              {english
                ? "with the name of the game and the model of the device. Do not send children's names, photos or voice records."
                : 'с името на играта и модела на устройството. Не изпращайте детски имена, снимки или гласови записи.'}
            </p>
          </>
        ) : section === 'privacy' ? (
          <>
            <p className={s.lead}>
              {english
                ? 'The game is without accounts, ads and analytic trackers. Profiles and progress are kept locally in your browser.'
                : 'Играта е без акаунти, реклами и аналитични тракери. Профилите и напредъкът се пазят локално във вашия браузър.'}
            </p>
            <h2>{english ? 'What is retained' : 'Какво се запазва'}</h2>
            <p>
              {english
                ? 'This device stores a nickname, age, progress, stickers, play time, settings and scores used to adjust difficulty. Use a nickname instead of a real name. The PIN and recovery code are stored as hashes.'
                : 'Избран прякор, възраст, завършени игри, стикери, време за игра, настройки и локални оценки за подбор на трудност. Препоръчваме прякор вместо истинско име. PIN-ът и кодът за възстановяване се пазят като криптографски отпечатъци, а не като четим текст.'}
            </p>
            <h2>{english ? 'The microphone is optional.' : 'Микрофонът е по желание'}</h2>
            <p>
              {english
                ? 'In My voice, parents can tap Record and allow microphone access. Recordings stay on the device. Stopping or leaving the section releases the microphone. You can play without recording or granting access.'
                : 'Само родителят може да поиска запис от раздел „Моят глас“. Разрешението се иска от браузъра при натискане на „Запиши“. Записите остават на устройството и не се качват. При спиране или напускане на раздела микрофонът се освобождава. Можете да играете без записи и без разрешение за микрофон.'}
            </p>
            <h2>
              {english ? 'What the hosting provider receives' : 'Какво получава хостингът'}
            </h2>
            <p>
              {english
                ? "On the first visit and update, the browser downloads the files on the HTTPS site. As with each site, the hosting provider processes technical data on requests, such as IP address and browser information. Local children's profiles and records are not sent with these requests."
                : 'При първото посещение и обновяване браузърът изтегля файловете на сайта по HTTPS. Както при всеки сайт, доставчикът на хостинг обработва технически данни за заявките, например IP адрес и сведения за браузъра. Локалните детски профили и записи не се изпращат с тези заявки.'}
            </p>
            <h2>{english ? 'Storage and backups' : 'Съхранение и резервни копия'}</h2>
            <p>
              {english
                ? 'We use IndexedDB for profiles and a cache for offline files. The browser also saves your language preference locally. We use no advertising cookies or external fonts. Data does not sync across devices. Clearing browser data or losing your device can erase progress. Parent settings let you back up profiles and progress. Backups exclude voice recordings.'
                : 'Избраният език се запазва в браузъра. Използваме IndexedDB за профилите и кеш на браузъра за офлайн файловете. Нямаме рекламни бисквитки или външни шрифтове. Данните не се синхронизират между устройства. Изчистване на браузъра или загуба на устройството може да премахне напредъка; от родителските настройки можете да изтеглите резервно копие на профилите и напредъка. Гласовите записи не са част от това копие.'}
            </p>
            <h2>{english ? 'Delete and Control' : 'Изтриване и контрол'}</h2>
            <p>
              {english
                ? 'Enter the parent PIN to delete a profile, its progress and recordings. Delete all data in Settings removes all local profiles, settings, PIN and recordings. You can then start again. To remove cached files, clear site data in your browser.'
                : 'След родителския PIN можете да изтриете отделен профил заедно с напредъка и неговите записи. „Изтрий всички данни“ в настройките премахва всички локални профили, настройки, PIN и записи. Сайтът остава наличен за ново начало. Кешираните файлове се премахват от настройките на браузъра за този сайт.'}
            </p>
            <h2>{english ? 'External connections and contact' : 'Външни връзки и контакт'}</h2>
            <p>
              {english
                ? 'External information links and email are in the adult part. Opening them is of your choice and the rules of the relevant service apply. For questions:'
                : 'Външните информационни връзки и имейлът са в частта за възрастни. Отварянето им е по ваш избор и важат правилата на съответната услуга. За въпроси:'}{' '}
              <a href="mailto:support@vvlabs.eu">support@vvlabs.eu</a>.
            </p>
            <p className={s.note}>
              {english
                ? 'Last modified: November 12, 2026'
                : 'Последна промяна: 12 ноември 2026 г.'}
            </p>
          </>
        ) : section === 'credits' ? (
          <>
            <p className={s.lead}>
              {english
                ? 'We thank the authors of free materials that make this free library possible.'
                : 'Благодарим на авторите на свободни материали, които правят тази безплатна библиотека възможна.'}
            </p>
            <h2>{english ? 'Pictures' : 'Картинки'}</h2>
            <p>
              {english
                ? 'The animals, food, vehicles and part of the contour drawings are adapted from'
                : 'Животните, храните, превозните средства и част от контурните рисунки са адаптирани от'}{' '}
              <a
                href="https://github.com/jdecked/twemoji"
                target="_blank"
                rel="noopener noreferrer"
              >
                Twemoji
              </a>
              {english
                ? ', graphics © Twitter, Inc. and other contributors, under'
                : ', графика © Twitter, Inc. и други участници, под'}{' '}
              <a
                href="https://creativecommons.org/licenses/by/4.0/"
                target="_blank"
                rel="noopener noreferrer"
              >
                Creative Commons Attribution 4.0
              </a>
              {english
                ? '. Adaptations include scaling, field around drawings and contours with coloring areas. The license refers to these materials and not to the entire website.'
                : '. Адаптациите включват мащабиране, поле около рисунките и контури със зони за оцветяване. Лицензът се отнася до тези материали, а не до целия сайт.'}
            </p>
            <h2>{english ? 'Font' : 'Шрифт'}</h2>
            <p>
              {english
                ? 'We use Nunito from The Nunito Project Authors under'
                : 'Използваме Nunito от The Nunito Project Authors под'}{' '}
              <a href="/licenses/Nunito-OFL.txt">SIL Open Font License 1.1</a>
              {english
                ? '. Files are loaded from our site, without request to Google Fonts.'
                : '. Файловете се зареждат от нашия сайт, без заявка към Google Fonts.'}
            </p>
            <h2>{english ? 'Sounds and music' : 'Звуци и музика'}</h2>
            <p>
              {english
                ? 'The effects and the three background melodies are synthesized locally by the application. The recordings of animals and vehicles are separate short audio files.'
                : 'Ефектите и трите фонови мелодии се синтезират локално от приложението. Записите на животни и превозни средства са отделни кратки аудиофайлове.'}
            </p>
            <h2>{english ? 'Ideas and feedback' : 'Идеи и обратна връзка'}</h2>
            <p>
              {english
                ? 'Little Whiz is made for families. Write to us at'
                : 'Малкото Умниче се развива с грижа за семейната игра. Пишете ни на'}{' '}
              <a href="mailto:support@vvlabs.eu">support@vvlabs.eu</a>.
            </p>
          </>
        ) : (
          <>
            <p className={s.lead}>
              {english
                ? "The address could be old or incomplete, so let's find the next adventure."
                : 'Адресът може да е стар или непълен. Нека намерим следващото приключение.'}
            </p>
            <Link to={profile ? '/kid' : '/'}>
              {english ? 'Back to' : 'Обратно към'}{' '}
              {profile ? (english ? 'The games' : 'игрите') : english ? 'Start' : 'началото'} →
            </Link>
          </>
        )}
      </article>
      <nav className={s.links} aria-label={english ? 'For parents' : 'Информация за родители'}>
        <Link to="/">{english ? 'Start' : 'Начало'}</Link>
        <Link to="/help">{english ? 'How to play' : 'Как се играе'}</Link>
        <Link to="/privacy">{english ? 'Privacy' : 'Поверителност'}</Link>
        <Link to="/credits">{english ? 'Authors and materials' : 'Автори и материали'}</Link>
      </nav>
    </main>
  );
}
