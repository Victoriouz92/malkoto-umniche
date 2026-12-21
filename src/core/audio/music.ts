import { audio } from './context';
import { note, transpose } from './band';

// Two answering phrases per theme. The bass moves through I, IV, V and back home.
// Negative steps leave room for the other players.
const scores = {
  home: [
    294,
    116,
    [
      4, 7, 9, 7, 12, -1, 9, 7, 5, 9, 12, -1, 9, 5, 4, -1, 2, 7, 11, 14, 12, -1, 11, 7, 4, 7, 2,
      4, 0, -1, -1, -1,
    ],
  ],
  focus: [
    262,
    88,
    [
      0, -1, 4, 7, -1, 4, 2, -1, 5, -1, 9, -1, 7, 5, -1, -1, 2, -1, 7, -1, 11, 7, -1, 2, 4, -1,
      2, -1, 0, -1, -1, -1,
    ],
  ],
  celebrate: [
    330,
    128,
    [
      0, 4, 7, 12, 16, -1, 12, -1, 9, 12, 14, 12, 9, -1, 5, -1, 7, 11, 14, -1, 7, 11, 14, -1,
      16, 14, 12, 7, 12, -1, -1, -1,
    ],
  ],
  calm: [
    220,
    78,
    [
      7, -1, -1, 4, 2, -1, 0, -1, 5, -1, 9, -1, 12, -1, -1, -1, 11, -1, 7, -1, 2, -1, 7, -1, 4,
      -1, -1, 2, 0, -1, -1, -1,
    ],
  ],
  safari: [
    247,
    112,
    [
      0, 7, 9, -1, 7, 4, 0, -1, 5, 9, 12, 9, 5, -1, 9, -1, 7, 11, 14, -1, 11, 7, 2, 7, 12, 9, 7,
      4, 0, -1, -1, -1,
    ],
  ],
  counting: [
    262,
    100,
    [
      0, -1, 4, -1, 7, 9, 12, -1, 5, -1, 9, -1, 12, 14, 17, -1, 14, 11, 7, -1, 2, 7, 11, -1, 12,
      -1, 7, -1, 4, -1, 0, -1,
    ],
  ],
  woodland: [
    262,
    109,
    [
      0, 4, 7, -1, 9, 7, 4, -1, 5, 9, 12, -1, 9, 7, 5, -1, 2, 7, -1, 11, 14, 11, 7, 2, 4, 2, 0,
      -1, 7, -1, 0, -1,
    ],
  ],
  railway: [
    294,
    124,
    [
      0, 0, 4, -1, 7, 7, 9, -1, 12, 12, 9, 7, 5, -1, 9, -1, 11, 7, 11, 7, 2, -1, 7, -1, 4, 2, 4,
      7, 0, -1, -1, -1,
    ],
  ],
  atelier: [
    247,
    98,
    [
      7, -1, 4, 2, 4, -1, 2, 0, 5, -1, 9, 12, 9, -1, 5, -1, 7, 11, 14, -1, 11, -1, 7, 2, 4, -1,
      7, 4, 2, 0, -1, -1,
    ],
  ],
  picnic: [
    277,
    112,
    [
      4, 4, 7, -1, 12, 7, 4, 2, 5, -1, 5, 9, 7, 5, 9, -1, 7, 7, 2, 7, 11, 14, -1, 11, 12, 7, 4,
      7, 0, -1, -1, -1,
    ],
  ],
  bounce: [
    311,
    118,
    [
      7, 4, 0, 4, 7, -1, 12, -1, 9, 5, 9, -1, 12, 9, 5, -1, 2, 7, 2, 7, 14, 11, 7, -1, 4, 7, 4,
      2, 0, -1, 0, -1,
    ],
  ],
} as const;
export type Mood = keyof typeof scores;
let timer: number | null = null;
let bus: GainNode | null = null;
let currentMood: Mood | null = null;
let pendingContext: AudioContext | null = null;
let pendingStart: (() => void) | null = null;

function cancelPendingStart(): void {
  if (pendingContext && pendingStart)
    pendingContext.removeEventListener('statechange', pendingStart);
  pendingContext = null;
  pendingStart = null;
}

function whenRunning(ctx: AudioContext, callback: () => void): void {
  cancelPendingStart();
  pendingContext = ctx;
  pendingStart = () => {
    if (ctx.state !== 'running') return;
    cancelPendingStart();
    callback();
  };
  ctx.addEventListener('statechange', pendingStart);
}

// Look ahead on the audio clock so rendering and touch events cannot bend the tempo.
function schedule(mood: Mood, beat = 0, next = 0): void {
  const out = bus;
  const chain = audio();
  if (!chain || !out) return;
  const { ctx } = chain;
  if (ctx.state !== 'running') {
    whenRunning(ctx, () => schedule(mood, beat, next));
    return;
  }
  const [root, bpm, melody] = scores[mood];
  const eighth = 30 / bpm;
  if (next < ctx.currentTime) next = ctx.currentTime + 0.035;
  while (next < ctx.currentTime + 0.21) {
    const bar = Math.floor(beat / 8) % 4;
    const answering = Math.floor(beat / 32) % 2 === 1;
    const chord = [0, 5, 7, 0][bar]!;
    const pulse = beat % 8;
    const swing = mood === 'railway' ? 0 : 0.13;
    const at = next + (pulse % 2) * eighth * swing;
    // Trade the opening and closing bars, then let the upper voice
    // echo the tune backwards inside each chord before the reprise.
    const variation = Math.floor(beat / 64) % 4;
    const sourceBar = variation === 1 && bar % 3 === 0 ? 3 - bar : bar;
    const sourcePulse = variation === 2 ? 7 - pulse : pulse;
    const step = melody[sourceBar * 8 + sourcePulse]!;
    if (step >= 0) {
      const wind = answering === (bar % 2 === 1);
      note(
        out,
        wind ? 'flute' : 'marimba',
        transpose(root, step),
        at,
        eighth * (wind ? 1.12 : 1.75),
        wind ? 0.091 : 0.14,
      );
    }
    if (pulse % 4 === 0)
      note(
        out,
        'bass',
        transpose(root / 2, chord + (pulse === 4 ? 7 : 0)),
        at,
        eighth * 2,
        0.082,
      );
    if (variation === 3 && pulse % 2 === 1 && step >= 0) {
      note(out, 'pluck', transpose(root, step + 12), at + eighth * 0.35, eighth, 0.034);
    }
    if (pulse === 2 || pulse === 6) {
      note(
        out,
        'pluck',
        transpose(root, chord + (answering ? 7 : 4)),
        at,
        eighth * 1.25,
        0.049,
      );
    }
    if (pulse === 7 && step < 0 && answering)
      note(out, 'marimba', transpose(root, chord + 12), at, eighth, 0.063);
    beat++;
    next += eighth;
  }
  timer = window.setTimeout(() => schedule(mood, beat, next), 90);
}

/** Пуска настроение. Смяната на настроение прелива, не реже. */
export function startMusic(mood: Mood, enabled: boolean): void {
  if (!enabled) {
    stopMusic();
    return;
  }
  if (currentMood === mood && bus) return;

  stopMusic();

  const a = audio();
  if (!a) return;
  if (a.ctx.state !== 'running') {
    // The output can become available after the bounded unlock wait has ended.
    whenRunning(a.ctx, () => startMusic(mood, enabled));
    return;
  }

  currentMood = mood;

  bus = a.ctx.createGain();
  bus.gain.setValueAtTime(0, a.ctx.currentTime);
  bus.gain.linearRampToValueAtTime(mood === 'home' ? 1 : 0.72, a.ctx.currentTime + 0.28);
  bus.connect(a.master);

  schedule(mood);
}

export function stopMusic(): void {
  cancelPendingStart();
  if (timer !== null) {
    window.clearTimeout(timer);
    timer = null;
  }

  const fading = bus;
  bus = null;
  currentMood = null;

  if (!fading) return;
  const a = audio();
  if (!a) return;

  const now = a.ctx.currentTime;
  fading.gain.cancelScheduledValues(now);
  fading.gain.setValueAtTime(fading.gain.value, now);
  fading.gain.linearRampToValueAtTime(0, now + 0.18);

  window.setTimeout(() => {
    fading.disconnect();
  }, 220);
}

export function lowerMusic(quiet: boolean) {
  const a = bus && audio();
  if (!bus || !a) return;
  const gain = bus.gain;
  gain.cancelScheduledValues(a.ctx.currentTime);
  gain.setTargetAtTime(
    quiet ? 0.12 : currentMood === 'home' ? 1 : 0.72,
    a.ctx.currentTime,
    0.07,
  );
}

export function activeMood(): Mood | null {
  return currentMood;
}
