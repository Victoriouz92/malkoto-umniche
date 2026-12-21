import { english } from '@/i18n/language';
import { studios, stamp } from './studio';
import { useEffect, useRef, useState } from 'react';
import { Asset } from '@/assets/Asset';
import { Button, cx } from '@/design-system';
import { t } from '@/i18n';
import type { EngineProps } from '../types';
import type { DrawingParams } from './schema';
import { CRAYONS, type Crayon } from '../coloring/schema';
import s from '../shared/engine.module.css';
import d from './Engine.module.css';
import c from '../coloring/Engine.module.css';

/**
 * „Рисувай свободно“.
 *
 * Няма цел и няма оценка — единственото място в продукта без правилно.
 * Затова тук няма и `soften`: не съществува ход, който да е неверен.
 *
 * Рисува се в canvas, а не в SVG: детето прави стотици точки в секунда и
 * всяка от тях като DOM елемент би задавила слаб таблет.
 */
export function DrawingEngine({
  params,
  activity,
  api,
  onComplete,
  onProgress,
}: EngineProps<DrawingParams>) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pointer = useRef<number | null>(null);
  const previous = useRef({ x: 0, y: 0 });
  const reference = params.reference ?? '';
  const studio = studios[reference];
  const [special, setSpecial] = useState(Boolean(studio));
  const [cursor, setCursor] = useState({ x: 50, y: 50 });
  const strokes = useRef(0);
  const startedAt = useRef(Date.now());
  const finished = useRef(false);

  const [crayon, setCrayon] = useState<Crayon>(params.palette[0] ?? 'red');
  const [width, setWidth] = useState(params.widths[0] ?? 12);
  const [dirty, setDirty] = useState(false);
  const paletteLimit = activity.ageMin <= 2 ? 8 : 10;
  const palette = [
    ...new Set([
      ...params.palette.filter((name) => name !== 'black'),
      ...CRAYONS.filter((name) => name !== 'black' && !params.palette.includes(name)),
    ]),
  ]
    .slice(0, paletteLimit - 1)
    .concat('black' as const);

  /** Платното следва размера си на екрана, за да не е размазано. */
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = canvas.clientWidth * dpr;
    canvas.height = canvas.clientHeight * dpr;
    const ctx = canvas.getContext('2d');
    ctx?.scale(dpr, dpr);
  }, []);

  useEffect(() => {
    onProgress(dirty ? 1 : 0);
  }, [dirty, onProgress]);

  const colorOf = (name: Crayon): string => {
    const styles = getComputedStyle(document.documentElement);
    return styles.getPropertyValue(`--crayon-${name}`).trim();
  };

  // Keep the original backing store after rotation. Resizing it would erase the drawing.
  function point(canvas: HTMLCanvasElement, u: number, v: number) {
    const scale = canvas.getContext('2d')?.getTransform().a ?? 1;
    return { x: (u * canvas.width) / scale, y: (v * canvas.height) / scale };
  }
  function paint(p: { x: number; y: number }, start: boolean) {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const last = start ? p : previous.current;
    ctx.fillStyle = ctx.strokeStyle = colorOf(crayon);
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    const line = (flip: boolean, offset: number) => {
      const map = (x: number) => (flip ? canvas.width / ctx.getTransform().a - x : x);
      ctx.beginPath();
      ctx.moveTo(map(last.x), last.y + offset);
      ctx.lineTo(map(p.x) + 0.01, p.y + offset);
      ctx.stroke();
    };
    if (!special) line(false, 0);
    else if (reference === 'nature.leaf') {
      line(false, 0);
      line(true, 0);
    } else if (reference === 'vehicle.tractor') {
      ctx.lineWidth = width / 2;
      line(false, -width * 0.6);
      line(false, width * 0.6);
    } else {
      if (!start && Math.hypot(p.x - last.x, p.y - last.y) < 14 + width * 0.65) return;
      stamp(ctx, reference, p.x, p.y, width);
    }
    previous.current = p;
    if (start) {
      strokes.current++;
      api.sfx('pick');
      setDirty(true);
    }
  }
  function draw(e: React.PointerEvent<HTMLCanvasElement>, start: boolean) {
    if (start) {
      if (pointer.current !== null) return;
      pointer.current = e.pointerId;
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    if (pointer.current !== e.pointerId) return;
    const box = e.currentTarget.getBoundingClientRect();
    paint(
      point(
        e.currentTarget,
        (e.clientX - box.left) / box.width,
        (e.clientY - box.top) / box.height,
      ),
      start,
    );
  }
  const end = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (pointer.current === e.pointerId) pointer.current = null;
  };

  const clear = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setDirty(false);
    api.sfx('soften');
  };

  const done = () => {
    if (finished.current) return;
    finished.current = true;
    api.sfx('complete');
    api.celebrate();
    onComplete({
      completed: true,
      durationMs: Date.now() - startedAt.current,
      // Всеки щрих е успех: тук няма верни и грешни ходове.
      correct: strokes.current,
      attempts: strokes.current,
      hintsUsed: 0,
    });
  };

  return (
    <div className={s.stage}>
      {params.prompt ? (
        <div className={d.inspiration}>
          {params.reference ? <Asset id={params.reference} size={68} /> : null}
          <p>{params.prompt}</p>
        </div>
      ) : null}
      {studio && (
        <div className={d.brushes}>
          <button type="button" aria-pressed={special} onClick={() => setSpecial(true)}>
            {studio.tool}
          </button>
          <button type="button" aria-pressed={!special} onClick={() => setSpecial(false)}>
            {english ? "Pencil" : "Молив"}
          </button>
        </div>
      )}
      <div className={d.paper} data-scene={studio?.backdrop}>
        {studio && (
          <span
            className={d.prop}
            aria-hidden
            style={{ left: studio.x + '%', top: studio.y + '%' }}
          >
            <Asset id={studio.prop} size="100%" />
          </span>
        )}
        <canvas
          ref={canvasRef}
          className={d.canvas}
          onPointerDown={(e) => draw(e, true)}
          onPointerMove={(e) => draw(e, false)}
          onLostPointerCapture={end}
          tabIndex={0}
          onKeyDown={(e) => {
            const delta: Record<string, [number, number]> = {
              ArrowLeft: [-5, 0],
              ArrowRight: [5, 0],
              ArrowUp: [0, -5],
              ArrowDown: [0, 5],
            };
            const step = delta[e.key];
            if (step) {
              e.preventDefault();
              setCursor(({ x, y }) => ({
                x: Math.max(3, Math.min(97, x + step[0])),
                y: Math.max(3, Math.min(97, y + step[1])),
              }));
            }
            if (e.key === ' ' || e.key === 'Enter') {
              e.preventDefault();
              paint(point(e.currentTarget, cursor.x / 100, cursor.y / 100), true);
            }
          }}
          onPointerUp={end}
          onPointerCancel={end}
          role="img"
          aria-label={(english ? "Draw with arrows and space" : "Рисувай със стрелките и интервал")}
        />
        <span
          className={d.cursor}
          aria-hidden
          style={{ left: cursor.x + '%', top: cursor.y + '%' }}
        >
          ⊕
        </span>
      </div>

      <div className={c.palette} role="radiogroup" aria-label={t('cat.colors')}>
        {palette.map((name) => (
          <button
            key={name}
            type="button"
            role="radio"
            aria-checked={crayon === name}
            aria-label={name}
            className={cx(c.crayon, crayon === name && c.crayonOn)}
            style={{ background: `var(--crayon-${name})` }}
            onClick={() => {
              api.sfx('tap');
              setCrayon(name);
            }}
          />
        ))}
      </div>

      <div className={d.tools}>
        {params.widths.map((w) => (
          <button
            key={w}
            type="button"
            aria-label={(english ? `thickness ${w}` : `дебелина ${w}`)}
            aria-pressed={width === w}
            className={cx(d.width, width === w && d.widthOn)}
            onClick={() => setWidth(w)}
          >
            <span style={{ width: w, height: w }} />
          </button>
        ))}

        <Button
          variant="quiet"
          size="sm"
          aria-label={t('action.delete')}
          onClick={clear}
          disabled={!dirty}
        >
          <span aria-hidden="true">⌫</span>
        </Button>
        <Button
          variant="primary"
          size="sm"
          aria-label={t('action.done')}
          onClick={done}
          disabled={!dirty}
        >
          <span className={d.doneText}>{t('action.done')}</span>
          <span className={d.doneIcon} aria-hidden="true">
            ✓
          </span>
        </Button>
      </div>
    </div>
  );
}
