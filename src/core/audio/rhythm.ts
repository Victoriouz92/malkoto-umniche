import { note, transpose } from './band';
import { resumeAudio } from './context';
import { useApp } from '@/core/store/app';
import type { Beat } from '@/engines/rhythm/schema';

// Keep the same pitch contour for the example, individual taps and the child's answer.
const phrases = [
  [0, 4, 7, 9, 7, 4, 2, 0],
  [7, 4, 2, 0, 4, 7, 9, 7],
  [4, 7, 9, 7, 4, 2, 4, 0],
  [0, 7, 4, 9, 7, 2, 4, 0],
  [9, 7, 4, 2, 0, 4, 7, 4],
];
function playBeat(
  out: AudioNode,
  beat: Beat,
  at: number,
  seconds: number,
  index: number,
  phrase: number,
) {
  if (beat === 'rest') return [];
  const step = phrases[phrase % phrases.length]![index % 8]!;
  const root = transpose([261.63, 293.66, 246.94][phrase % 3]!, step);
  return beat === 'drum'
    ? note(out, 'marimba', root, at, seconds * 0.94, 0.34)
    : note(out, 'flute', root * 2, at, seconds * 0.66, 0.17);
}

/** Schedule on the audio clock, not on repeated JS timers. Returns immediate cancellation. */
export function playRhythm(
  beats: readonly Beat[],
  beatMs: number,
  onStep: (index: number) => void,
  onEnd: () => void,
  phrase = 0,
  offset = 0,
): () => void {
  let cancelled = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const voices: OscillatorNode[] = [];
  const stop = () => {
    cancelled = true;
    clearTimeout(timer);
    voices.forEach((voice) => {
      try {
        voice.stop();
      } catch {
        /* Already ended. */
      }
    });
  };
  void (async () => {
    let chain = null;
    try {
      if (useApp.getState().settings.sound) {
        chain = await resumeAudio();
      }
    } catch {
      chain = null;
    }
    if (cancelled) return;
    const delay = beats.length === 1 ? 0.008 : 0.06;
    const begin = performance.now() + delay * 1000;
    if (chain && useApp.getState().settings.sound) {
      const start = chain.ctx.currentTime + delay;
      beats.forEach((beat, i) => {
        voices.push(
          ...playBeat(
            chain.master,
            beat,
            start + (i * beatMs) / 1000,
            beatMs / 1000,
            i + offset,
            phrase,
          ),
        );
      });
    }
    let previous = -1;
    const tick = () => {
      if (cancelled) return;
      const index = Math.floor((performance.now() - begin) / beatMs);
      if (index >= beats.length) {
        onEnd();
        return;
      }
      if (index !== previous && index >= 0) {
        previous = index;
        onStep(index);
      }
      timer = setTimeout(tick, 25);
    };
    tick();
  })();
  return stop;
}
