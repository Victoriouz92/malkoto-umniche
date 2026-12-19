/** Small additive instruments. All times use the same Web Audio clock. */
type Part = [ratio: number, level: number, decay: number];
const timbres = {
  marimba: [
    [1, 1, 1],
    [2, 0.19, 0.5],
    [3.99, 0.32, 0.23],
    [7.94, 0.09, 0.11],
  ],
  flute: [
    [1, 0.82, 1],
    [2, 0.14, 0.8],
    [3, 0.08, 0.56],
  ],
  bass: [
    [1, 0.8, 1],
    [2, 0.4, 0.7],
    [3, 0.14, 0.45],
  ],
  pluck: [
    [1, 0.86, 1],
    [2, 0.32, 0.6],
    [3, 0.16, 0.4],
    [4, 0.08, 0.2],
  ],
} satisfies Record<string, Part[]>;

export function note(
  out: AudioNode,
  instrument: keyof typeof timbres,
  hz: number,
  at: number,
  length: number,
  volume: number,
) {
  const ctx = out.context;
  const wind = instrument === 'flute';
  return timbres[instrument].map(([ratio, level, decay]) => {
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    const end = at + length * decay;
    const pitch = hz * ratio;
    osc.frequency.setValueAtTime(pitch * (wind ? 0.94 : 1.009), at);
    osc.frequency.exponentialRampToValueAtTime(pitch, at + (wind ? 0.055 : 0.012));
    const peak = level * volume;
    env.gain.setValueAtTime(0, at);
    env.gain.linearRampToValueAtTime(peak, at + (wind ? 0.038 : 0.006));
    if (wind) env.gain.linearRampToValueAtTime(peak * 0.64, at + length * decay * 0.65);
    env.gain.exponentialRampToValueAtTime(0.00001, end);
    env.gain.linearRampToValueAtTime(0, end + 0.009);
    osc.connect(env).connect(out);
    osc.onended = () => {
      osc.disconnect();
      env.disconnect();
    };
    osc.start(at);
    osc.stop(end + 0.012);
    return osc;
  });
}

export const transpose = (root: number, steps: number) => root * 2 ** (steps / 12);
