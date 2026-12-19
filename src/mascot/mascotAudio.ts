import { audio, resumeAudio } from '@/core/audio/context';
import { useApp } from '@/core/store/app';

/**
 * The panda's little noises.
 *
 * Synthesised on the app's single shared AudioContext (no files, works
 * offline, zero bytes in the cache). Quiet by design, with a polyphony cap
 * and per-sound cooldowns, so a toddler hammering the panda gets one
 * giggle at a time — never a distorted pile-up.
 */
export type MascotSound = 'giggle' | 'sneeze' | 'purr' | 'boing' | 'thump' | 'crunch' | 'yawn' | 'pop';

const COOLDOWN: Record<MascotSound, number> = {
  giggle: 450,
  sneeze: 1200,
  purr: 700,
  boing: 900,
  thump: 350,
  crunch: 380,
  yawn: 2500,
  pop: 600,
};

const MAX_VOICES = 2;
const lastPlayed = new Map<MascotSound, number>();
const active: { bus: GainNode; until: number }[] = [];
let noise: { ctx: BaseAudioContext; buffer: AudioBuffer } | null = null;

function noiseBuffer(ctx: AudioContext): AudioBuffer {
  if (noise?.ctx === ctx) return noise.buffer;
  const buffer = ctx.createBuffer(1, Math.round(ctx.sampleRate * 0.5), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let seed = 7;
  for (let i = 0; i < data.length; i++) {
    seed = (seed * 16807) % 2147483647;
    data[i] = (seed / 2147483647) * 2 - 1;
  }
  noise = { ctx, buffer };
  return buffer;
}

type Ctx = { ctx: AudioContext; out: GainNode; at: number };

function tone(
  { ctx, out, at }: Ctx,
  freq: number,
  to: number,
  dur: number,
  gain: number,
  type: OscillatorType = 'sine',
  delay = 0,
  vibrato = 0,
): void {
  const osc = ctx.createOscillator();
  const env = ctx.createGain();
  const start = at + delay;
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), start + dur);
  if (vibrato) {
    const lfo = ctx.createOscillator();
    const depth = ctx.createGain();
    lfo.frequency.value = 9;
    depth.gain.value = vibrato;
    lfo.connect(depth).connect(osc.frequency);
    lfo.start(start);
    lfo.stop(start + dur);
  }
  env.gain.setValueAtTime(0, start);
  env.gain.linearRampToValueAtTime(gain, start + 0.012);
  env.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  osc.connect(env).connect(out);
  osc.start(start);
  osc.stop(start + dur + 0.03);
}

function hiss({ ctx, out, at }: Ctx, dur: number, gain: number, freq: number, delay = 0, q = 0.8): void {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(ctx);
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = freq;
  filter.Q.value = q;
  const env = ctx.createGain();
  const start = at + delay;
  env.gain.setValueAtTime(0, start);
  env.gain.linearRampToValueAtTime(gain, start + 0.015);
  env.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  src.connect(filter).connect(env).connect(out);
  src.start(start);
  src.stop(start + dur + 0.03);
}

const RECIPES: Record<MascotSound, { length: number; play: (c: Ctx, variant: number) => void }> = {
  giggle: {
    length: 0.5,
    play: (c, variant) => {
      const base = 620 + variant * 45;
      for (let i = 0; i < 4; i++) tone(c, base + i * 30, base + i * 30 + 120, 0.08, 0.32, 'triangle', i * 0.1, 18);
    },
  },
  sneeze: {
    length: 0.6,
    play: (c) => {
      tone(c, 520, 760, 0.22, 0.18, 'sine', 0);
      hiss(c, 0.22, 0.35, 2600, 0.26, 0.7);
      tone(c, 880, 420, 0.12, 0.2, 'triangle', 0.27);
    },
  },
  purr: {
    length: 0.7,
    play: (c) => {
      tone(c, 660, 660, 0.4, 0.2, 'sine', 0, 6);
      tone(c, 990, 990, 0.5, 0.14, 'sine', 0.14, 6);
    },
  },
  boing: {
    length: 0.5,
    play: (c) => {
      tone(c, 220, 660, 0.18, 0.3, 'sine', 0, 30);
      tone(c, 660, 330, 0.25, 0.2, 'sine', 0.18);
    },
  },
  thump: {
    length: 0.25,
    play: (c) => {
      tone(c, 140, 60, 0.18, 0.45, 'sine');
      hiss(c, 0.08, 0.08, 500, 0, 0.5);
    },
  },
  crunch: {
    length: 0.25,
    play: (c, variant) => {
      hiss(c, 0.05, 0.22, 1800 + variant * 300, 0, 1.4);
      hiss(c, 0.05, 0.18, 2300, 0.07, 1.4);
    },
  },
  yawn: {
    length: 1.1,
    play: (c) => tone(c, 420, 230, 1, 0.16, 'triangle', 0, 5),
  },
  pop: {
    length: 0.3,
    play: (c) => {
      tone(c, 880, 1320, 0.09, 0.22, 'sine');
      tone(c, 1320, 1760, 0.12, 0.14, 'sine', 0.08);
    },
  },
};

let paused = false;
let pendingSound = 0;
/** Silences new panda sounds while the overlay is paused (hidden tab, parent panel, limit). */
export function setMascotAudioPaused(value: boolean): void {
  paused = value;
  if (value) pendingSound++;
}

export function playMascotSound(name: MascotSound, variant = 0): boolean {
  if (paused || !useApp.getState().settings.sound) return false;
  const chain = audio();
  if (!chain) return false;
  // The first tap can arrive before Firefox finishes opening its audio output.
  // Keep only the newest reaction and recheck mute/pause before playing it.
  const request = ++pendingSound;
  if (chain.ctx.state !== 'running') {
    if (navigator.userActivation?.hasBeenActive) {
      void resumeAudio().then((ready) => {
        if (ready?.ctx.state === 'running' && request === pendingSound) {
          playMascotSound(name, variant);
        }
      });
    }
    return false;
  }
  const now = chain.ctx.currentTime;
  const nowMs = now * 1000;
  if (nowMs - (lastPlayed.get(name) ?? -Infinity) < COOLDOWN[name]) return false;
  for (let i = active.length - 1; i >= 0; i--) if (active[i]!.until <= now) active.splice(i, 1);
  if (active.length >= MAX_VOICES) {
    // Fade out the oldest instead of stacking a third sound.
    const oldest = active.shift();
    if (oldest) {
      oldest.bus.gain.cancelScheduledValues(now);
      oldest.bus.gain.setValueAtTime(oldest.bus.gain.value, now);
      oldest.bus.gain.linearRampToValueAtTime(0, now + 0.03);
    }
  }
  lastPlayed.set(name, nowMs);
  const bus = chain.ctx.createGain();
  bus.gain.value = 0.7;
  bus.connect(chain.master);
  const recipe = RECIPES[name];
  recipe.play({ ctx: chain.ctx, out: bus, at: now + 0.005 }, variant);
  active.push({ bus, until: now + recipe.length });
  window.setTimeout(() => bus.disconnect(), (recipe.length + 0.2) * 1000);
  return true;
}

/** For tests: how many panda voices are sounding right now. */
export function activeMascotVoices(): number {
  const chain = audio();
  const now = chain?.ctx.currentTime ?? 0;
  return active.filter((voice) => voice.until > now).length;
}
