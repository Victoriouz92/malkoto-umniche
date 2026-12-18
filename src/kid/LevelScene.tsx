import { useMemo } from 'react';
import { assetUrl } from '@/assets/registry';
import { journey } from '@/content/journey';
import type { Activity } from '@/content/schema/activity';
import s from './LevelScene.module.css';

const backdrops = {
  peaks: 'M0 64L54 9L86 39L130 5L192 53L239 15L270 38L309 6L360 60V80H0Z',
  meadow: 'M0 47Q64 2 153 38T300 31Q339 15 360 28V80H0Z',
  reef: 'M0 27Q15 13 30 27T60 27T90 27T120 27T150 27T180 27T210 27T240 27T270 27T300 27T330 27T360 27V80H0Z',
  town: 'M0 59H37V22H58V43H75V16L90 5L105 16V35H130V50H201V26H222V40H245V22L264 7L283 22V42H312V30H342V48H360V80H0Z',
  pond: 'M0 58Q50 29 92 40T212 32T360 48V80H0Z',
  orchard:
    'M0 42Q20 5 50 24Q77 -8 104 25Q140 1 159 32Q180 2 218 22Q251 -7 278 27Q320 -6 360 32V80H0Z',
  night: 'M0 64Q80 -55 187 26T360 7V80H0Z',
  parade:
    'M0 16L25 42L50 12L75 35L100 3L125 36L150 14L175 46L200 11L225 42L250 6L275 31L300 5L325 41L360 17V80H0Z',
};

export function LevelScene({ game, progress }: { game: Activity; progress: number }) {
  const scene = useMemo(() => journey(game), [game]);
  const { world, rise, stops, reverse, landmark } = scene;
  const x = (t: number) => (reverse ? 332 - 304 * t : 28 + 304 * t);
  const y = (t: number) => 52 - 4 * rise * t * (1 - t);
  const road = `M${x(0)} 52 Q180 ${52 - rise * 2} ${x(1)} 52`;
  const image = (id: string, cx: number, cy: number, size: number) => (
    <image
      href={assetUrl(id) ?? undefined}
      x={cx - size / 2}
      y={cy - size / 2}
      width={size}
      height={size}
    />
  );
  return (
    <svg
      viewBox="0 0 360 80"
      className={s.world}
      data-world={world}
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M0 64Q15 0 96 10Q142 0 190 12T299 7Q351 2 360 62Q180 92 0 64"
        fill="var(--activity-bg)"
      />
      <path d={backdrops[world]} fill="var(--land)" opacity=".42" />
      {world === 'night' && (
        <path
          d="M70 10l4 9 10 3-10 3-4 9-4-9-10-3 10-3ZM300 14l3 6 6 2-6 2-3 6-3-6-6-2 6-2Z"
          fill="var(--crayon-yellow)"
        />
      )}
      {world === 'town' && (
        <path d="M84 23h12M255 30h18M207 34h10" stroke="var(--c-surface)" strokeWidth="6" />
      )}
      {world === 'peaks' && (
        <path d="M109 21L130 5L152 22L131 16L125 21Z" fill="var(--c-surface)" />
      )}
      {image(scene.friend, landmark, 18, 33)}
      <path
        d={road}
        fill="none"
        stroke="var(--c-surface)"
        strokeWidth="11"
        strokeLinecap="round"
      />
      <path d={road} fill="none" stroke="var(--land)" strokeWidth="3" strokeDasharray="4 6" />
      {Array.from({ length: stops }, (_, i) => {
        const t = (i + 1) / (stops + 1);
        return (
          <circle
            key={i}
            cx={x(t)}
            cy={y(t)}
            r={t <= progress ? 6 : 4}
            fill={t <= progress ? 'var(--crayon-yellow)' : 'var(--activity-ink)'}
          />
        );
      })}
      {progress < 0.9 && image(scene.destination, x(1), y(1), 35)}
      <g
        className={s.rider}
        style={{ transform: `translate(${x(progress)}px,${y(progress)}px)` }}
      >
        <circle r="23" fill="var(--c-surface)" />
        {image(scene.hero, 0, 0, 41)}
      </g>
    </svg>
  );
}
