import { english } from '@/i18n/language';
import { useRef, useState } from 'react';
import { Asset } from '@/assets/Asset';
import { Button } from '@/design-system';
import { t } from '@/i18n';
import type { EngineProps } from '../types';
import { worlds, type Adventure } from './schema';
import s from './Engine.module.css';

type BoardProps = Adventure & {
  assets: string[];
  variant: number;
  move: (fraction: number) => void;
  retry: (hint: string) => void;
};
const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const label = (id: string) => t(('asset.' + id) as never);
const art = (id: string, size: number) => <Asset id={id} size={size} />;

function Turn({ level, assets, variant, move }: BoardProps) {
  const [angles, set] = useState(() =>
    range(level).map((i) => (level === 1 ? 3 : 1 + ((i + variant) % 3))),
  );
  return (
    <div className={s.wheel}>
      {angles.map((a, i) => {
        const id = assets[(i + variant) % assets.length]!;
        return (
          <button
            key={i}
            disabled={!a}
            aria-label={label(id) + ' · ' + a * 90 + '°'}
            onClick={() => {
              const next = angles.map((v, j) => (i === j ? (a + 1) % 4 : v));
              set(next);
              move(next.filter((x) => !x).length / level);
            }}
          >
            <span style={{ transform: 'rotate(' + a * 90 + 'deg)' }}>{art(id, 68)}</span>
            {a ? '↻' : '✓'}
          </button>
        );
      })}
    </div>
  );
}

// The two wings count outwards from the body. The left grid is mirrored visually.
function Lights({ level, mode, variant, move, retry }: BoardProps) {
  const mirror = mode === 'mirror';
  const columns = mirror ? (level < 3 ? 1 : 2) : level < 3 ? 2 : 3;
  const size = columns * (level === 1 ? 2 : level < 4 ? 3 : 4);
  const indices = range(size);
  const targets = range(level).map(
    (i) => (i * (size === 3 ? 2 : size === 6 || size === 12 ? 5 : 3) + variant + level) % size,
  );
  const [show, setShow] = useState(!mirror);
  const [found, set] = useState<number[]>([]);
  const style = { gridTemplateColumns: 'repeat(' + columns + ',1fr)' };
  return (
    <>
      <div className={mirror ? s.butterfly : s.night}>
        {mirror && (
          <div className={s.left} style={style}>
            {indices.map((i) => (
              <span
                key={i}
                role="img"
                aria-label={(english ? "Model " : 'Образец ') + (i + 1) + (targets.includes(i) ? (english ? " light on." : ' свети') : '')}
              >
                {targets.includes(i) ? '✿' : '·'}
              </span>
            ))}
          </div>
        )}
        <div className={s.lights} style={style}>
          {indices.map((i) => {
            const lit = found.includes(i) || (show && targets.includes(i));
            return (
              <button
                key={i}
                disabled={show || found.includes(i)}
                aria-label={(english ? "Place " : 'Място ') + (i + 1) + (lit ? (english ? " light on." : ' свети') : '')}
                onClick={() => {
                  if (!targets.includes(i)) {
                    retry(
                      mirror ? (english ? "Check the spots on the other wing." : 'Виж петънцата на другото крило.') : (english ? "Look at the fireflies again." : 'Погледни пак светулките.'),
                    );
                    return;
                  }
                  set([...found, i]);
                  move((found.length + 1) / level);
                }}
              >
                {lit ? (mirror ? '✿' : '★') : '·'}
              </button>
            );
          })}
        </div>
      </div>
      {!mirror && (
        <Button variant="primary" onClick={() => setShow(!show)}>
          {show ? (english ? "Hide the stars" : 'Скрий звездите') : (english ? "Show again." : 'Покажи пак')}
        </Button>
      )}
    </>
  );
}

function Ride({ level, variant, move, retry, assets }: BoardProps) {
  const [step, set] = useState(0);
  // A stop consumes a signal, never a stretch of road.
  const signals = range(level).flatMap((i) =>
    (i + variant) % 3 === 1 ? [true] : [false, true],
  );
  const distance = signals.slice(0, step).filter(Boolean).length;
  const go = signals[step];
  function respond(answer: boolean) {
    if (answer !== go) {
      retry(go ? (english ? "Look at the arrow, it's time to go." : 'Виж стрелката. Време е да тръгнеш.') : (english ? "The hand means stop." : 'Виж дланта. Нека спрем.'));
      return;
    }
    set(step + 1);
    move((step + 1) / signals.length);
  }
  return (
    <>
      <div
        className={s.signal}
        role="img"
        aria-label={go === undefined ? (english ? "You made it!" : 'Пристигна') : go ? (english ? "Arrow" : 'Стрелка') : (english ? "Palm" : 'Длан')}
      >
        <span data-lit={go === false}>{go === false ? '✋' : ''}</span>
        <span data-lit={go === true}>{go ? '➜' : step === signals.length ? '✓' : ''}</span>
      </div>
      <div className={s.road}>
        <span style={{ left: (distance / level) * 100 + '%' }}>{art(assets[0]!, 58)}</span>
        <b>⚑</b>
        {range(level + 1).map((i) => (
          <small key={i}>{i}</small>
        ))}
      </div>
      <div className={s.drive}>
        <button onClick={() => respond(false)} aria-label={(english ? "Stop." : "Спри")}>
          {english ? "✋ Stop" : "✋ Спри"}
        </button>
        <button onClick={() => respond(true)} aria-label={(english ? "Go." : "Тръгни")}>
          {english ? "➜ Go" : "➜ Тръгни"}
        </button>
      </div>
    </>
  );
}

function Balance({ level, move, retry }: BoardProps) {
  const target = [1, 3, 4, 6, 9][level - 1]!;
  const [history, set] = useState<number[]>([]);
  const sum = history.reduce((a, b) => a + b, 0);
  const steps = level === 1 ? [1] : level <= 3 ? [1, 2] : level === 4 ? [1, 2, 3] : [2, 3, 4];
  const dots = (n: number) => range(n).map((i) => <i key={i} />);
  function change(next: number[]) {
    const value = next.reduce((a, b) => a + b, 0);
    if (value > target) {
      retry((english ? "Undo or try a smaller number." : 'Ще натежи. Върни ход или опитай с по-малка топка.'));
      return;
    }
    set(next);
    move(value / target);
  }
  return (
    <>
      {
        <div
          className={s.scale}
          style={{ transform: 'rotate(' + (sum === target ? 0 : -7) + 'deg)' }}
        >
          {[target, sum].map((n, i) => (
            <div key={i}>
              <strong>{n}</strong>
              <span>{dots(n)}</span>
            </div>
          ))}
        </div>
      }
      <div role="status">{target + (target === sum ? ' = ' : ' > ') + sum}</div>
      <div className={s.tools}>
        {steps.map((n) => (
          <button key={n} aria-label={(english ? "Add " : 'Добави ') + n} onClick={() => change([...history, n])}>
            {n}
            <span>{dots(n)}</span>
          </button>
        ))}
        <button
          aria-label={(english ? "Undo" : "Върни ход")}
          disabled={!history.length}
          onClick={() => change(history.slice(0, -1))}
        >
          ↶
        </button>
      </div>
    </>
  );
}

function Hunt({ mode, level, variant, assets, move, retry }: BoardProps) {
  const safari = mode === 'safari';
  const letters = [(english ? "A" : 'А'), (english ? "M" : 'М'), (english ? "O" : 'О'), (english ? "T" : 'Т'), (english ? "B" : 'Б'), (english ? "R" : 'Р')];
  const options = (safari ? assets : letters).slice(0, level + 1);
  const [index, set] = useState(0);
  const target = options[(index + variant + level) % options.length]!;
  const letter = level > 3 ? target.toLowerCase() : target;
  const choices = options.map(
    (_, i) => options[(i + index * 2 + variant * 2) % options.length]!,
  );
  return (
    <>
      <div
        className={safari ? s.lens : s.envelope}
        key={index}
        aria-label={safari ? label(target) : letter}
        role="img"
      >
        {safari ? art(target, 90) : letter}
      </div>
      <div className={safari ? s.meadow : s.post}>
        {choices.map((id) => (
          <button
            key={id}
            aria-label={safari ? label(id) : id}
            onClick={() => {
              if (id !== target) {
                retry(
                  safari ? (english ? "Look closely at the shadow." : 'Погледни внимателно сянката.') : (english ? "Search for the letter " : 'Потърси буквата ') + target + '.',
                );
                return;
              }
              if (index + 1 < options.length) set(index + 1);
              move((index + 1) / options.length);
            }}
          >
            {safari ? art(id, 64) : id}
          </button>
        ))}
      </div>
      <div aria-live="polite">
        {index + 1} / {options.length}
      </div>
    </>
  );
}

function Bloom({ assets, level, move, variant }: BoardProps) {
  const [prints, set] = useState<string[]>([]);
  const count = level + 3 + (variant % 3);
  return (
    <>
      <div className={s.flower}>
        {range(count).map((i) => (
          <span key={i} style={{ transform: 'rotate(' + (360 * i) / count + 'deg)' }}>
            {prints.map((id, j) => (
              <i key={j} style={{ top: j * 20 + '%' }}>
                {art(id, 38 - j * 4)}
              </i>
            ))}
          </span>
        ))}
        <strong>
          {prints.length} / {level}
        </strong>
      </div>
      <div className={s.tools}>
        {assets.slice(0, level + 1).map((id) => (
          <button
            key={id}
            aria-label={label(id)}
            onClick={() => {
              set([...prints, id]);
              move((prints.length + 1) / level);
            }}
          >
            {art(id, 42)}
          </button>
        ))}
        <button
          aria-label={(english ? "Delete Print" : "Изтрий печат")}
          disabled={!prints.length}
          onClick={() => {
            set(prints.slice(0, -1));
            move((prints.length - 1) / level);
          }}
        >
          ↶
        </button>
      </div>
    </>
  );
}

function Share({ level, assets, move, retry, variant }: BoardProps) {
  const n = level < 3 ? 2 : 3;
  const each = [1, 2, 2, 3, 4][level - 1]!;
  const [plates, set] = useState(range(n).map(() => 0));
  const total = plates.reduce((a, b) => a + b, 0);
  const food = assets[0]!;
  return (
    <>
      <div className={s.basket} aria-label={(english ? "Time left " : 'Остават ') + (each * n - total)}>
        {range(each * n - total).map((i) => (
          <span key={i}>{art(food, 34)}</span>
        ))}
      </div>
      <div className={s.picnic}>
        {plates.map((qty, i) => {
          const friend =
            level === 3
              ? 'animal.rabbit'
              : ['animal.bear', 'animal.rabbit', 'animal.hedgehog'][(i + variant) % 3]!;
          return (
            <button
              key={i}
              aria-label={(english ? "Plate " : 'Чиния ') + (i + 1) + ' · ' + qty}
              onClick={() => {
                if (qty >= each) {
                  retry((english ? "Who else is waiting?" : 'Тук има достатъчно. Кой още чака?'));
                  return;
                }
                set(plates.map((v, j) => (i === j ? qty + 1 : v)));
                move((total + 1) / (each * n));
              }}
            >
              {art(friend, 55)}
              <span>
                {range(qty).map((j) => (
                  <i key={j}>{art(food, 26)}</i>
                ))}
              </span>
              {qty}
            </button>
          );
        })}
      </div>
    </>
  );
}

const boards = {
  turn: Turn,
  glow: Lights,
  mirror: Lights,
  ride: Ride,
  balance: Balance,
  post: Hunt,
  safari: Hunt,
  bloom: Bloom,
  share: Share,
};
export function AdventureEngine({
  params,
  activity,
  variant,
  api,
  onProgress,
  onComplete,
}: EngineProps<Adventure>) {
  const [done, setDone] = useState(false);
  const [hint, setHint] = useState('');
  const start = useRef(Date.now());
  const stats = useRef({ correct: 0, attempts: 0, finished: false });
  const { goal, name } = worlds[params.mode];
  const Board = boards[params.mode];
  function move(fraction: number) {
    stats.current.attempts++;
    stats.current.correct++;
    setHint('');
    setDone(fraction === 1);
    api.sfx(fraction === 1 ? 'chime' : 'pick');
    onProgress(fraction);
  }
  function retry(message: string) {
    stats.current.attempts++;
    setHint(message);
    api.sfx('soften');
  }
  function finish() {
    if (!done || stats.current.finished) return;
    stats.current.finished = true;
    api.sfx('complete');
    api.celebrate();
    onComplete({
      completed: true,
      durationMs: Date.now() - start.current,
      correct: stats.current.correct,
      attempts: stats.current.attempts,
      hintsUsed: 0,
    });
  }
  return (
    <section className={s.stage} data-world={params.mode}>
      <h2>{name}</h2>
      <p>{goal}</p>
      <fieldset disabled={done} aria-label={name}>
        <Board
          {...params}
          assets={activity.assets}
          variant={variant}
          move={move}
          retry={retry}
        />
      </fieldset>
      <div role="status">
        {done ? (
          <Button variant="primary" size="kid" onClick={finish}>
            {english ? "Done" : "Готово"}
          </Button>
        ) : (
          hint
        )}
      </div>
    </section>
  );
}
