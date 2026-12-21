import { english } from '@/i18n/language';
import { useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { playStyle } from '@/content/playStyle';
import { Asset } from '@/assets/Asset';
import { assetLabel } from '@/i18n';
import { Shape } from '../shared/Shape';
import type { ShapeColor } from '../shared/shapeNames';
import { shuffle } from '../shared/random';
import type { EngineProps } from '../types';
import { BLUEPRINTS } from './blueprints';
import type { BuildingPiece } from './blueprints';
import type { ShapeBuilderParams } from './schema';
import s from './Engine.module.css';

export function ShapeBuilderEngine({
  activity,
  params,
  api,
  onComplete,
  onProgress,
}: EngineProps<ShapeBuilderParams>) {
  const key = params.blueprint ?? activity.id;
  const blueprint = Object.hasOwn(BLUEPRINTS, key)
    ? BLUEPRINTS[key as keyof typeof BLUEPRINTS]
    : undefined;
  const pieces: BuildingPiece[] =
    blueprint?.pieces ??
    params.model.map((id, i) => ({
      shape: id.replace('shape.', '') as BuildingPiece['shape'],
      color: 'teal',
      x: 15 + i * (70 / Math.max(1, params.model.length - 1)),
      y: 50,
      size: 22,
    }));
  const outline = playStyle(activity) === 'outline';
  const [armed, setArmed] = useState(false);
  const [built, setBuilt] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [choices] = useState(() => shuffle(params.choices));
  const [hint, setHint] = useState('');
  const started = useRef(Date.now());
  const attempts = useRef(0);
  const finished = useRef(false);
  const completionTimer = useRef<ReturnType<typeof setTimeout>>();
  const lock = useRef(false);
  const current = pieces[built];
  const expected = current ? `shape.${current.shape}` : '';
  useEffect(() => {
    onProgress(built / pieces.length);
    lock.current = false;
  }, [built, pieces.length, onProgress]);
  useEffect(() => () => clearTimeout(completionTimer.current), []);

  function select(id: string) {
    if (finished.current) return;
    if (outline) {
      if (armed) place(id);
      else setHint((english ? "First, touch the outline." : 'Първо докосни очертанието.'));
      return;
    }
    setSelected(id);
    setHint((english ? "Now touch the outline." : 'Сега докосни очертанието.'));
    api.sfx('pick');
  }
  function place(choice = selected) {
    if (finished.current || lock.current) return;
    if (outline && !choice) {
      setArmed(true);
      setHint((english ? "Now pick the right shape." : 'Сега избери подходящата форма.'));
      api.sfx('pick');
      return;
    }
    if (!choice) {
      // Тап по очертанието, преди да е избрана форма. Бутонът стоеше
      // изключен и не правеше нищо — дете, което започва от мястото,
      // вместо от формата, не получаваше никакъв отговор. Сега му се
      // казва какво липсва. Не е опит и не се брои за грешка.
      setHint((english ? "First, choose a shape from below." : 'Първо избери форма отдолу.'));
      api.sfx('tap');
      return;
    }
    attempts.current += 1;
    if (choice !== expected) {
      setHint((english ? `We need ${assetLabel(expected).toLowerCase()} here.` : `Тук ни трябва ${assetLabel(expected).toLowerCase()}.`));
      api.sfx('soften');
      return;
    }
    lock.current = true;
    const next = built + 1;
    setArmed(false);
    setBuilt(next);
    setSelected(null);
    setHint('');
    api.sfx('snap');
    api.announce((english ? `Placed ${next} of ${pieces.length} parts.` : `Поставени ${next} от ${pieces.length} части.`));
    if (next === pieces.length) {
      finished.current = true;
      api.celebrate();
      completionTimer.current = setTimeout(
        () =>
          onComplete({
            completed: true,
            durationMs: Date.now() - started.current,
            correct: next,
            attempts: attempts.current,
            hintsUsed: 0,
          }),
        1800,
      );
    }
  }

  return (
    <div className={s.workshop}>
      <div className={s.heading}>
        <span className={s.eyebrow}>{english ? "LITTLE BUILDERS" : "МАЛКА РАБОТИЛНИЦА"}</span>
        <h2>
          {built === pieces.length
            ? (english ? "Look what you've built!" : 'Виж какво построи!')
            : (english ? `Let's build a ${blueprint?.label ?? (english ? "image" : 'картинка')}!` : `Да построим ${blueprint?.label ?? 'картинка'}!`)}
        </h2>
        <p aria-live="polite">
          {hint ||
            (current
              ? outline
                ? (english ? "Touch the outline, then pick a shape." : 'Докосни очертанието. После избери форма.')
                : (english ? "Pick a shape below and tap its outline." : 'Избери форма долу. После я постави в очертанието.')
              : (english ? "All the parts are in place." : 'Всички части са на мястото си.'))}
        </p>
      </div>
      <div className={s.workspace}>
        <aside className={s.example}>
          <span>{english ? "Model" : "Образец"}</span>
          <svg viewBox="0 0 100 100" aria-label={blueprint?.label ?? (english ? "Model" : 'Образец')} role="img">
            {params.blueprint === 'flower' && (
              <path d="M50 42V93" stroke="var(--crayon-green)" strokeWidth="5" />
            )}
            {pieces.map((piece, index) => (
              <g
                key={index}
                transform={`translate(${piece.x - piece.size / 2} ${piece.y - piece.size / 2}) rotate(${piece.rotation ?? 0} ${piece.size / 2} ${piece.size / 2})`}
              >
                <Shape
                  shape={piece.shape}
                  color={piece.color as ShapeColor}
                  size={piece.size}
                />
              </g>
            ))}
          </svg>
        </aside>
        <div className={s.board}>
          {params.blueprint === 'flower' && <span className={s.stem} />}
          {pieces.map((piece, index) => {
            const done = index < built;
            const active = index === built;
            const style = {
              left: `${piece.x}%`,
              top: `${piece.y}%`,
              width: `${piece.size}%`,
              height: `${piece.size}%`,
              '--piece-rotation': `${piece.rotation ?? 0}deg`,
            } as CSSProperties;
            return (
              <span
                key={index}
                className={s.piece}
                data-done={done}
                data-active={active}
                style={style}
              >
                <Shape shape={piece.shape} color={piece.color as ShapeColor} />
                {active && (
                  <button
                    type="button"
                    className={s.placeTarget}
                    aria-pressed={outline ? armed : undefined}
                    onClick={() => place()}
                    aria-label={(english ? `Place ${assetLabel(expected).toLowerCase()}` : `Постави ${assetLabel(expected).toLowerCase()}`)}
                  />
                )}
              </span>
            );
          })}
        </div>
      </div>
      <div className={s.progress} aria-label={(english ? `${built} of ${pieces.length} parts` : `${built} от ${pieces.length} части`)}>
        {pieces.map((_, i) => (
          <span key={i} data-done={i < built} />
        ))}
      </div>
      <div className={s.tray} role="group" aria-label={(english ? "Choose a shape" : "Избери форма")}>
        {choices.map((id) => (
          <button
            key={id}
            type="button"
            onClick={() => select(id)}
            disabled={finished.current}
            aria-label={assetLabel(id)}
            aria-pressed={selected === id}
            className={s.choice}
          >
            <Asset id={id} size="100%" />
          </button>
        ))}
      </div>
    </div>
  );
}
