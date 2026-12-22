import { english } from '@/i18n/language';
import { Player } from '@/engines/rhythm/Player';
import type { CSSProperties } from 'react';
import { assetUrl } from '@/assets/registry';
import { Shape } from '@/engines/shared/Shape';
import type { ShapeColor, ShapeName } from '@/engines/shared/shapeNames';
import { describeCover } from './model';
import type { Activity } from '@/content/schema/activity';
import { playStyle } from '@/content/playStyle';
import s from './Artwork.module.css';

const PALETTES = ['numbers', 'food', 'memory', 'letters', 'colors', 'animals'] as const;

/** Scalable illustrations made from the task itself; no network or paid assets. */
export function ActivityArtwork({ activity, index }: { activity: Activity; index: number }) {
  const cover = describeCover(activity, index);
  const style = playStyle(activity);
  const coverHint = style ? {
    magnet:(english ? "Turn on the magnet." : 'Включи магнита'),mailbox:(english ? "Send the picture" : 'Изпрати картинката'),torch:(english ? "Shine a light" : 'Освети спомена'),
    remix:(english ? "Find the wrong sound." : 'Намери грешния звук'),
    pond:(english ? "Jump to the letter" : 'Прескочи до буквата'),wheel:(english ? "Watch the colors change" : 'Цветовете се сменят сами'),radio:(english ? "Tune the radio" : 'Настрой радиото'),outline:(english ? "Tap an outline, then a shape" : 'Посочи място, после форма'),
    lantern: (english ? "Whose shadow is it?" : 'Кой е под прожектора?'), crew: (english ? "Find all the matches" : 'Събери всички от един вид'),
    spell: (english ? "Arrange the letters" : 'Подреди буквите'), beads: (english ? "Move the beads." : 'Премести мънистата'), keys: (english ? "Unlock the exit" : 'Отключи изхода'),
    hunt: (english ? "Remember where the pair is." : 'Запомни къде са двете'), swap: (english ? "Pick two shapes" : 'Избери две фигури'), balloon: (english ? "Pop the right balloon." : 'Спукай правилния балон'),
    train: (english ? "Stop at the letter." : 'Спри на буквата'), halves: (english ? "Choose a picture" : 'Събери картинката'), garage: (english ? "Change the arrows" : 'Смени със стрелките'),
    serve: (english ? "Serve on the plate" : 'Поднеси в чинията'), collect: (english ? "Add or take away" : 'Добавяй и връщай'), print: (english ? "Dots, waves or checks" : 'Точки, вълни или каре'),
    locate: (english ? "Left or right?" : 'Вляво или вдясно?'), shadow: (english ? "Whose shadow is it?" : 'Чия е сянката?'),
  }[style] : cover.caption;
  const color = PALETTES[index % PALETTES.length]!;
  return (
    <span className={s.artwork} data-layout={cover.layout} style={{
      '--art-bg': `var(--cat-${color}-bg)`, '--art-accent': `var(--cat-${color}-accent)`, '--art-ink': `var(--cat-${color}-ink)`,
    } as CSSProperties} aria-hidden="true">
      <svg viewBox="0 0 300 170" className={s.canvas} focusable="false">
        <ellipse cx="150" cy="133" rx="116" ry="15" fill="var(--art-accent)" opacity=".45" />
        <circle cx="280" cy="13" r="58" fill="white" opacity=".42" />
        <circle cx="19" cy="148" r="33" fill="white" opacity=".28" />
        {cover.path && <path d={cover.path} fill="none" stroke="var(--art-ink)" strokeWidth="7"
          strokeLinecap="round" strokeLinejoin="round" strokeDasharray={cover.layout === 'tracing' ? '2 13' : undefined} />}
        {cover.items.map(({ picture, x, y, size, muted, rotation }, i) => (
          <g key={i} transform={`translate(${x - size / 2} ${y - size / 2}) rotate(${rotation ?? 0} ${size / 2} ${size / 2})`}>
            {['memory', 'letters', 'words', 'sorting'].includes(cover.layout) &&
              <rect x="-8" y="-8" width={size + 16} height={size + 16} rx="13" fill="white" stroke="var(--art-accent)" strokeWidth="2" />}
            {picture.kind === 'player' ? <svg width={size} height={size}>
              <Player beat={picture.value} full={size > 50} />
            </svg> : picture.kind === 'asset' ? <image href={assetUrl(picture.value) ?? undefined}
              width={size} height={size} style={muted ? { filter: 'brightness(0)', opacity: .3 } : undefined} />
              : picture.kind === 'shape' ? <svg width={size} height={size} viewBox="0 0 100 100">
                <Shape shape={picture.value as ShapeName} color={picture.color as ShapeColor} size={100} />
              </svg> : <text x={size / 2} y={size / 2} textAnchor="middle" dominantBaseline="central"
                fill="var(--art-ink)" fontSize={picture.value.length > 2 ? size * .55 : size * .88} fontWeight="900">{picture.value}</text>}
          </g>
        ))}
        {cover.layout === 'spot-difference' && <g stroke="var(--art-ink)" strokeWidth="5" fill="none">
          <circle cx="207" cy="87" r="31" /><path d="M229 110l25 25" strokeLinecap="round" />
        </g>}
      </svg>
      <span className={s.caption}>{coverHint}</span>
    </span>
  );
}
