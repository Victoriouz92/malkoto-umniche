import { english } from '@/i18n/language';
import { playStyle } from '@/content/playStyle';
import { useEffect, useRef, useState } from 'react';
import { loadLineart } from '@/assets/registry';
import { cx } from '@/design-system';
import { t } from '@/i18n';
import type { EngineProps } from '../types';
import { CRAYONS, type ColoringParams, type Crayon } from './schema';
import { findRegions } from './regions';
import shared from '../shared/engine.module.css';
import s from './Engine.module.css';

const SIZE = 768;
const COLOR_NAMES: Record<Crayon, string> = {
  red: (english ? "Red" : 'Червено'),
  orange: (english ? "Orange" : 'Оранжево'),
  yellow: (english ? "Yellow" : 'Жълто'),
  green: (english ? "Green" : 'Зелено'),
  teal: (english ? "Turquoise" : 'Тюркоазено'),
  blue: (english ? "Blue" : 'Синьо'),
  purple: (english ? "Purple" : 'Лилаво'),
  pink: (english ? "Pink" : 'Розово'),
  brown: (english ? "Brown" : 'Кафяво'),
  grey: (english ? "Grey" : 'Сиво'),
  black: (english ? "Black" : 'Черно'),
};
type Drawing = ReturnType<typeof findRegions> & {
  original: ImageData;
  colors: Map<number, string>;
};

/** Bucket fill uses visible closed outlines, never shared SVG colour groups. */
export function ColoringEngine({
  params,
  activity,
  api,
  onComplete,
  onProgress,
}: EngineProps<ColoringParams>) {
  const wheel = playStyle(activity) === 'wheel';
  const patterned = playStyle(activity) === 'print';
  const [texture, setTexture] = useState(patterned ? 'dots' : 'plain');
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawing = useRef<Drawing>();
  const history = useRef<{ region: number; previous: string | undefined }[]>([]);
  const started = useRef(Date.now());
  const taps = useRef(0);
  const finished = useRef(false);
  const [crayon, setCrayon] = useState<Crayon>(params.palette[0] ?? 'red');
  const [ready, setReady] = useState(false);
  const [error, setError] = useState(false);
  const [revision, setRevision] = useState(0);
  const [selectedRegion, setSelectedRegion] = useState(1);
  const [keyboardMode, setKeyboardMode] = useState(false);
  const palette = [
    ...new Set(params.limitedPalette ? params.palette : [...params.palette, ...CRAYONS]),
  ];

  useEffect(() => {
    let cancelled = false;
    setReady(false);
    setError(false);
    setSelectedRegion(1);
    drawing.current = undefined;
    history.current = [];
    finished.current = false;
    taps.current = 0;
    started.current = Date.now();
    void (async () => {
      const markup = await loadLineart(params.lineart);
      const img = new Image();
      img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup.replace('<svg ', `<svg width="${SIZE}" height="${SIZE}" `))}`;
      await img.decode();
      if (cancelled) return;
      const ctx = canvasRef.current?.getContext('2d');
      if (!ctx) throw new Error('Canvas unavailable');
      ctx.fillStyle = 'white'; // Neutral raster paper, independent of the UI theme.
      ctx.fillRect(0, 0, SIZE, SIZE);
      ctx.drawImage(img, 0, 0, SIZE, SIZE);
      const original = ctx.getImageData(0, 0, SIZE, SIZE);
      drawing.current = {
        original,
        ...findRegions(original.data, SIZE, SIZE),
        colors: new Map(),
      };
      setReady(true);
      setRevision((v) => v + 1);
    })().catch(() => {
      if (!cancelled) setError(true);
    });
    return () => {
      cancelled = true;
    };
  }, [params.lineart]);

  useEffect(() => {
    const model = drawing.current;
    onProgress(model?.regions.length ? model.colors.size / model.regions.length : 0);
  }, [revision, onProgress]);

  function renderRegion(region: number, color?: string) {
    const model = drawing.current;
    const ctx = canvasRef.current?.getContext('2d');
    if (!model || !ctx) return;
    const swatch = document.createElement('canvas').getContext('2d')!;
    const [paint, pattern] = color?.split('|') ?? [];
    swatch.fillStyle = paint ?? 'white';
    swatch.fillRect(0, 0, 1, 1);
    const rgb = swatch.getImageData(0, 0, 1, 1).data;
    const frame = ctx.getImageData(0, 0, SIZE, SIZE);
    for (const p of model.regions[region - 1] ?? []) {
      const x = p % SIZE,
        y = Math.floor(p / SIZE);
      const highlight =
        pattern === 'dots'
          ? Math.hypot((x % 45) - 22, (y % 45) - 22) < 9
          : pattern === 'waves'
            ? (y + 14 * Math.sin(x / 34)) % 52 < 11
            : pattern === 'checks'
              ? Math.floor(x / 36) % 2 === Math.floor(y / 36) % 2
              : false;
      for (let c = 0; c < 3; c++) {
        // Preserve original edge shading, even when repainting a black region.
        frame.data[p * 4 + c] = Math.round(
          (model.original.data[p * 4 + c]! * (highlight ? 145 + rgb[c]! * 0.43 : rgb[c]!)) /
            255,
        );
      }
    }
    ctx.putImageData(frame, 0, 0);
    if (color) model.colors.set(region, color);
    else model.colors.delete(region);
    setRevision((v) => v + 1);
  }

  function paintRegion(region: number) {
    const model = drawing.current;
    const canvas = canvasRef.current;
    if (!ready || !model || !canvas || finished.current || region <= 0) return;
    const color = getComputedStyle(canvas).getPropertyValue(`--crayon-${crayon}`).trim();
    const fill = color + '|' + texture;
    if (!color || model.colors.get(region) === fill) return;
    history.current.push({ region, previous: model.colors.get(region) });
    renderRegion(region, fill);
    if (wheel) setCrayon(palette[(palette.indexOf(crayon) + 1) % palette.length]!);
    taps.current++;
    api.sfx('drop');
  }

  const selectedPixels = drawing.current?.regions[selectedRegion - 1];
  const marker = selectedPixels?.[Math.floor(selectedPixels.length / 2)];

  return (
    <div className={shared.stage}>
      <p className={s.instruction}>
        {wheel
          ? (english ? "Touch the areas, after each comes a new color!" : 'Докосвай зоните. След всяка идва нов цвят!')
          : (english ? "Choose a color and tap inside the lines." : 'Избери цвят и докосни вътре в очертанията.')}
      </p>
      {wheel && (
        <div className={s.rainbow} aria-live="polite">
          {Array.from({ length: 5 }, (_, i) => {
            const name = palette[(palette.indexOf(crayon) + i) % palette.length]!;
            return <span key={i} style={{ background: 'var(--crayon-' + name + ')' }} />;
          })}
          {COLOR_NAMES[crayon]}
        </div>
      )}
      {error && <p role="alert">{english ? "Could not load the picture. Please try again." : "Рисунката не се зареди. Отвори играта отново."}</p>}
      {patterned && (
        <div className={s.patterns} role="group" aria-label={(english ? "Pattern" : "Шарка")}>
          {Object.entries({
            dots: (english ? "Dots" : 'Точки'),
            waves: (english ? "Waves" : 'Вълни'),
            checks: (english ? "Squares" : 'Каре'),
            plain: (english ? "Smooth" : 'Гладко'),
          }).map(([id, name]) => (
            <button
              key={id}
              type="button"
              aria-pressed={texture === id}
              data-pattern={id}
              onClick={() => setTexture(id)}
            >
              {name}
            </button>
          ))}
        </div>
      )}
      <div className={s.canvas}>
        <canvas
          ref={canvasRef}
          width={SIZE}
          height={SIZE}
          role="img"
          aria-label={
            ready
              ? (english ? "Coloring drawing" : 'Рисунка за оцветяване — докосни отделна затворена област')
              : t('sys.loading')
          }
          onClick={(event) => {
            const model = drawing.current;
            if (!model || !ready || finished.current) return;
            const box = event.currentTarget.getBoundingClientRect();
            const x = Math.floor(((event.clientX - box.left) * SIZE) / box.width);
            const y = Math.floor(((event.clientY - box.top) * SIZE) / box.height);
            if (x < 0 || x >= SIZE || y < 0 || y >= SIZE) return;
            const region = model.labels[y * SIZE + x]!;
            if (region <= 0) return;
            setSelectedRegion(region);
            paintRegion(region);
          }}
        />
        {keyboardMode && marker !== undefined && (
          <div className={s.markerLayer} aria-hidden="true">
            <span
              className={s.marker}
              style={{
                left: `${((marker % SIZE) / SIZE) * 100}%`,
                top: `${(Math.floor(marker / SIZE) / SIZE) * 100}%`,
              }}
            >
              {selectedRegion}
            </span>
          </div>
        )}
      </div>
      <details onToggle={(event) => setKeyboardMode(event.currentTarget.open)}>
        <summary>{english ? "Keyboard coloring" : "Оцветяване с клавиатура"}</summary>
        <div className={s.actions}>
          <label>
            <select
              aria-label={(english ? "Zone" : "Зона")}
              value={selectedRegion}
              onChange={(event) => setSelectedRegion(Number(event.target.value))}
            >
              {drawing.current?.regions.map((_, i) => (
                <option key={i} value={i + 1}>
                  {english ? "Zone" : "Зона"} {i + 1}
                </option>
              ))}
            </select>
          </label>
          <button type="button" disabled={!ready} onClick={() => paintRegion(selectedRegion)}>
            {english ? "Color the selected area" : "Оцвети избраната зона"}
          </button>
        </div>
      </details>
      <div className={s.palette} role="group" aria-label={t('cat.colors')}>
        {palette.map((name) => (
          <button
            key={name}
            type="button"
            aria-pressed={crayon === name}
            aria-label={COLOR_NAMES[name]}
            title={COLOR_NAMES[name]}
            className={cx(s.crayon, crayon === name && s.crayonOn)}
            style={{ background: `var(--crayon-${name})` }}
            onClick={() => {
              api.sfx('pick');
              setCrayon(name);
            }}
          />
        ))}
      </div>
      <div className={s.actions}>
        <button
          type="button"
          aria-label={english ? "Undo" : "Върни последния цвят"}
          disabled={!history.current.length}
          onClick={() => {
            const last = history.current.pop();
            if (last) renderRegion(last.region, last.previous);
          }}
        >
          {english ? "Undo" : "Върни"}
        </button>
        <button
          type="button"
          disabled={!drawing.current?.colors.size}
          onClick={() => {
            if (finished.current) return;
            finished.current = true;
            api.sfx('complete');
            api.celebrate();
            onComplete({
              completed: true,
              durationMs: Date.now() - started.current,
              correct: taps.current,
              attempts: taps.current,
              hintsUsed: 0,
            });
          }}
        >
          {english ? "Done!" : "Готово!"}
        </button>
      </div>
    </div>
  );
}
