import { english } from '@/i18n/language';
import { stages, stageMap, availableStage } from '@/core/adaptive/stages';
import { useMenuMusic } from './GameMusic';
import { mixGames } from '@/content/variety';
import { playStyle, styleNames } from '@/content/playStyle';
import { useMemo, useState } from 'react';
import type { CSSProperties } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Button, Cluster, Page, Stack } from '@/design-system';
import { PageArtwork } from '@/artwork/PageArtwork';
import { activitiesInCategory } from '@/content/registry';
import type { Activity } from '@/content/schema/activity';
import {
  ageLabel,
  allowedAgeRange,
  isActivityAllowed,
  matchesContentFilter,
} from '@/content/ageAccess';
import { CATEGORIES } from '@/content/schema/constants';
import { CATEGORY_IDENTITY } from '@/content/categoryIdentity';
import type { Category } from '@/content/schema/constants';
import { useApp, activeProfile } from '@/core/store/app';
import { useSessionClock } from '@/core/time/session';
import { playEffect } from '@/core/audio';
import { t } from '@/i18n';
import { SoftStop } from './SoftStop';
import { ActivityArtwork } from './covers/ActivityArtwork';
import s from './kid.module.css';

const PLAY_TYPES: Record<string, string> = {
  ...styleNames,
  puzzle: (english ? "Puzzles" : 'Пъзели'),
  memory: (english ? "Pairs" : 'Двойки'),
  matching: (english ? "Connect" : 'Свързване'),
  sorting: (english ? "Group" : 'Групиране'),
  coloring: (english ? "Coloring" : 'Оцветяване'),
  counting: (english ? "Count" : 'Броене'),
  pattern: (english ? "Patterns" : 'Редици'),
  'odd-one-out': (english ? "Odd one out" : 'Открий различното'),
  compare: (english ? "Comparison" : 'Сравняване'),
  sequencing: (english ? "Arrange" : 'Подреждане'),
  maze: (english ? "Mazes" : 'Лабиринти'),
  math: (english ? "Math" : 'Смятане'),
  letters: (english ? "Find the letter" : 'Открий буквата'),
  drawing: (english ? "Drawing" : 'Рисуване'),
  'sound-match': (english ? "Sounds" : 'Звуци'),
  'spot-difference': (english ? "Search" : 'Търсене'),
  tracing: (english ? "Trace" : 'Следвай линията'),
  'connect-dots': (english ? "Connect the dots" : 'Свържи точките'),
  'shape-builder': (english ? "Construction" : 'Строене'),
  words: (english ? "Words" : 'Думи'),
  'semantic-choice': (english ? "Guess what?" : 'Познай'),
  shopping: (english ? "Shopping" : 'Пазаруване'),
  'road-builder': (english ? "Build a path" : 'Построй път'),
  'route-program': (english ? "Program a route" : 'Програмирай маршрут'),
  rhythm: (english ? "Rhythm" : 'Запомни и създай ритъм'),
  'adventure:turn': (english ? "Rotate" : 'Завърти картината'),
  'adventure:glow': (english ? "Fireflies" : 'Светулки'),
  'adventure:balance': (english ? "Scales" : 'Везна'),
  'adventure:post': (english ? "Letter delivery" : 'Буквена поща'),
  'adventure:bloom': (english ? "Kaleidoscope" : 'Калейдоскоп'),
  'adventure:mirror': (english ? "Mirror" : 'Огледало'),
  'adventure:safari': (english ? "Photo safari" : 'Фото сафари'),
  'adventure:ride': (english ? "Traffic lights" : 'Точна спирка'),
  'adventure:share': (english ? "Picnic" : 'Пикник'),
  garden: (english ? "Growing" : 'Отглеждане'),
  'discovery:match': (english ? "Match the picture" : 'Същата картинка'),
  'discovery:recall': (english ? "Remember the picture" : 'Спомни си картинката'),
  'discovery:group': (english ? "Find the family" : 'Намери семейството'),
  'memory:missing': (english ? "Missing image" : 'Липсваща картинка'),
  'memory:sequence': (english ? "Memory sequence" : 'Редица по памет'),
  'memory:reverse': (english ? "Reverse order" : 'Обратен ред'),
  'letters:initial': (english ? "First letter" : 'Първи звук'),
};

function playType(activity: Activity): string {
  const { engine, params } = activity;
  const style = playStyle(activity);
  if (style) return style;
  const type = engine + ':' + String(params.mode);
  return Object.hasOwn(PLAY_TYPES, type) ? type : engine;
}

const PAGE_SIZE = 12;

export function CategoryScreen() {
  const { category } = useParams<{ category: string }>();
  const navigate = useNavigate();
  if (!CATEGORIES.includes(category as Category)) {
    return (
      <Page centered>
        <p>{t('sys.error.body')}</p>
        <Button onClick={() => void navigate('/kid')}>{t('action.back')}</Button>
      </Page>
    );
  }
  return <CategoryContent key={category} category={category as Category} />;
}

function CategoryContent({ category }: { category: Category }) {
  const navigate = useNavigate();
  const profile = useApp(activeProfile);
  const filter = useApp((st) => st.settings.filter);
  const [stage, setStage] = useState(-1);
  const [kind, setKind] = useState('all');
  const [age, setAge] = useState<number | null>(null);
  const [limit, setLimit] = useState(PAGE_SIZE);
  useSessionClock();
  useMenuMusic(category);
  const list = useMemo(() => activitiesInCategory(category), [category]);
  const range = allowedAgeRange(profile, filter);
  const ages = Array.from(
    { length: range.max - range.min + 1 },
    (_, index) => range.min + index,
  );
  const availableAges = ages.filter((a) =>
    list.some(
      (g) => isActivityAllowed(g, { min: a, max: a }) && matchesContentFilter(g, filter),
    ),
  );
  const defaultAge =
    profile && availableAges.includes(profile.age)
      ? profile.age
      : (availableAges[0] ?? range.min);
  const selectedAge = age !== null && ages.includes(age) ? age : defaultAge;
  const fitting = list.filter(
    (activity) =>
      isActivityAllowed(activity, { min: selectedAge, max: selectedAge }) &&
      matchesContentFilter(activity, filter),
  );
  const levels = useMemo(
    () =>
      stageMap(
        list.filter((g) => g.ageMin <= selectedAge && g.ageMax >= selectedAge),
        selectedAge,
      ),
    [list, selectedAge],
  );
  const suggested = availableStage(profile, fitting, levels);
  const pool = stage < 0 ? fitting : fitting.filter((g) => levels.get(g.id) === stage);
  const kinds = [...new Set(pool.map(playType))];
  const selectedKind = kinds.includes(kind) ? kind : 'all';
  const visible = mixGames(
    pool.filter((activity) => selectedKind === 'all' || playType(activity) === selectedKind),
    profile?.completed,
    fitting.find((a) => a.id === profile?.recentGames?.[0]),
  );
  const completed = fitting.filter(
    (activity) => (profile?.completed[activity.id] ?? 0) > 0,
  ).length;
  // Stable across age and game-type filters.
  const indices = useMemo(
    () => new Map(list.map((activity, index) => [activity.id, index])),
    [list],
  );

  return (
    <Page centered className={s.categoryPage}>
      <SoftStop />
      <Stack
        gap={6}
        className={s.catalogue}
        style={
          {
            '--category-bg': `var(--cat-${category}-bg)`,
            '--category-ink': `var(--cat-${category}-ink)`,
            '--category-accent': `var(--cat-${category}-accent)`,
          } as CSSProperties
        }
      >
        <Cluster between className={s.catalogueNav}>
          <Button variant="quiet" onClick={() => void navigate('/kid')}>
            {english ? "← All worlds" : "← Всички светове"}
          </Button>
          <button type="button" className={s.miniBrand} onClick={() => void navigate('/')}>
            <img src="/icons/icon-192.webp" alt="" />
            {english ? "Little Whiz" : "Малкото Умниче"}
          </button>
        </Cluster>
        <header className={s.worldHero} data-category={category}>
          <PageArtwork
            scene={category}
            className={s.worldImage}
            sizes="(max-width: 600px) 100vw, 740px"
          />
          <div className={s.worldCopy}>
            <span className={s.worldEyebrow}>{CATEGORY_IDENTITY[category].name}</span>
            <h1>{t(`cat.${category}`)}</h1>
            <p>{CATEGORY_IDENTITY[category].purpose}</p>
            <div className={s.worldFacts}>
              <span>{english ? "Age" : "За"} {ageLabel(selectedAge, selectedAge)}</span>
              <span>
                {fitting.length} {fitting.length === 1 ? (english ? "game" : 'игра') : (english ? "games" : 'игри')}
              </span>
              {completed > 0 && <span>✓ {completed} {english ? "found" : "открити"}</span>}
            </div>
          </div>
        </header>
        {ages.length > 1 ? (
          <div className={s.playFilters} role="group" aria-label={t('kid.category.age')}>
            {availableAges.map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={value === selectedAge}
                onClick={() => {
                  setAge(value);
                  setStage(-1);
                  setKind('all');
                  setLimit(PAGE_SIZE);
                }}
              >
                {ageLabel(value, value)}
              </button>
            ))}
          </div>
        ) : null}
        <div className={s.playFilters} role="group" aria-label={(english ? "Difficulty" : "Степен на трудност")}>
          {[(english ? "All levels" : 'Всички степени'), ...stages].map((label, i) =>
            i > 0 && !fitting.some((g) => levels.get(g.id) === i - 1) ? null : (
              <button
                type="button"
                key={label}
                aria-pressed={stage === i - 1}
                onClick={() => {
                  setStage(i - 1);
                  setKind('all');
                  setLimit(PAGE_SIZE);
                }}
              >
                {label}
                {suggested === i - 1 ? ' ★' : ''}
              </button>
            ),
          )}
        </div>
        <div className={s.catalogueToolbar}>
          <div>
            <h2>{english ? "What shall we play?" : "С какво ти се играе?"}</h2>
            {suggested !== undefined && <p>{english ? "★ Try “" : "★ Предлагаме ти „"}{stages[suggested]}{english ? "”" : "“"}.</p>}
          </div>
          <span className={s.catalogueCount}>
            {visible.length} {visible.length === 1 ? (english ? "game" : 'игра') : (english ? "games" : 'игри')}
          </span>
        </div>
        {kinds.length > 1 && (
          <div className={s.playFilters} role="group" aria-label={(english ? "Game type" : "Вид игра")}>
            {['all', ...kinds].map((engine) => (
              <button
                type="button"
                key={engine}
                aria-pressed={selectedKind === engine}
                onClick={() => {
                  setKind(engine);
                  setLimit(PAGE_SIZE);
                }}
              >
                {engine === 'all' ? (english ? "All" : 'Всички') : PLAY_TYPES[engine]}
              </button>
            ))}
          </div>
        )}
        <div className={s.catalogueCards}>
          {visible.slice(0, limit).map((activity) => (
            <ActivityCard
              level={levels.get(activity.id) ?? 0}
              key={activity.id}
              activity={activity}
              index={indices.get(activity.id) ?? 0}
              played={profile?.completed[activity.id] ?? 0}
              onOpen={() => {
                playEffect('tap');
                void navigate(`/play/${activity.id}`, { state: { guided: stage === 0 } });
              }}
            />
          ))}
        </div>
        {visible.length > PAGE_SIZE ? (
          <div className={s.catalogueMore}>
            <span role="status">
              {t('kid.category.shown', {
                shown: Math.min(limit, visible.length),
                total: visible.length,
              })}
            </span>
            {limit < visible.length ? (
              <Button variant="soft" onClick={() => setLimit(limit + PAGE_SIZE)}>
                {t('kid.category.more')}
              </Button>
            ) : null}
          </div>
        ) : null}
        {visible.length === 0 && <p className={s.emptyCategory}>{t('kid.category.empty')}</p>}
        <footer className={s.worldFooter}>
          <img src="/icons/icon-192.webp" alt="" />
          <p>{english ? "Every child learns at their own pace." : "Всяко дете открива света със своето темпо."}</p>
          <Button variant="quiet" onClick={() => void navigate('/kid')}>
            {english ? "More worlds →" : "Към друг свят →"}
          </Button>
        </footer>
      </Stack>
    </Page>
  );
}

function ActivityCard({
  level,
  activity,
  index,
  played,
  onOpen,
}: {
  level: number;
  activity: Activity;
  index: number;
  played: number;
  onOpen: () => void;
}) {
  return (
    <button type="button" className={s.gameCard} onClick={onOpen} data-activity={activity.id}>
      <ActivityArtwork activity={activity} index={index} />
      <span className={s.gameCardBody}>
        <span className={s.gameCardType}>{PLAY_TYPES[playType(activity)]}</span>
        <span className={s.gameCardTitle}>{t(activity.titleKey as never)}</span>
        <span className={s.gameCardMeta}>
          <span>{ageLabel(activity.ageMin, activity.ageMax)}</span>
          <span>{stages[level]}</span>
          <span className={s.gameCardPlay} aria-label={played > 0 ? (english ? "Already played." : 'Вече изиграна') : (english ? "Play" : 'Играй')}>
            {played > 0 ? '✓' : '↗'}
          </span>
        </span>
      </span>
    </button>
  );
}
