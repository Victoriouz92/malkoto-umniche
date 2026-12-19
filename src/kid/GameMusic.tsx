import { useEffect, useState } from 'react';
import type { Category } from '@/content/schema/constants';
import { unlockAudio } from '@/core/audio';
import { startMusic, stopMusic } from '@/core/audio/music';
import type { Mood } from '@/core/audio/music';
import { useApp } from '@/core/store/app';
import { useSession, useTimeState } from '@/core/time/session';
import { t } from '@/i18n';
import s from './ActivityPlayer.module.css';

const tracks: Record<Category, Mood> = {
  puzzles: 'woodland',
  memory: 'focus',
  numbers: 'railway',
  letters: 'calm',
  colors: 'atelier',
  shapes: 'bounce',
  animals: 'woodland',
  vehicles: 'railway',
  food: 'picnic',
};

export function useMenuMusic(scene: Category | 'home' | 'celebrate') {
  const enabled = useApp((state) => state.settings.music);
  useSoundtrack(scene === 'home' || scene === 'celebrate' ? scene : tracks[scene], enabled);
}

function useSoundtrack(mood: Mood, playing: boolean) {
  const { status } = useTimeState();
  const warned = useSession((store) => store.warned);
  const allowed = playing && status !== 'over' && (status !== 'warning' || warned);

  useEffect(() => {
    if (!allowed) return;
    let mounted = true;
    void unlockAudio().then(() => {
      if (mounted) startMusic(mood, true);
    });
    return () => {
      mounted = false;
      stopMusic();
    };
  }, [allowed, mood]);
}

export function GameMusic({ category, paused }: { category: Category; paused: boolean }) {
  const preference = useApp((store) => store.settings.music);
  const [playing, setPlaying] = useState(preference);
  useSoundtrack(tracks[category], playing && !paused);
  return (
    <button
      className={s.music}
      type="button"
      aria-label={t('kid.activity.music')}
      aria-pressed={playing}
      onClick={() => {
        if (!playing) void unlockAudio();
        setPlaying(!playing);
      }}
    >
      <span aria-hidden="true">♪</span>
    </button>
  );
}
