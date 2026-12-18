/**
 * Seedable pseudo-random numbers for the mascot.
 *
 * Every random choice the panda makes (which behavior, how long a pause,
 * where to walk) goes through one of these, so a test can fix the seed and
 * get exactly the same afternoon every time.
 */
export type Rng = () => number;

/** mulberry32 — tiny, fast and good enough for animation choices. */
export function createRng(seed: number): Rng {
  let a = seed >>> 0 || 0x9e3779b9;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function between(rng: Rng, min: number, max: number): number {
  return min + (max - min) * rng();
}

export function pickOne<T>(rng: Rng, items: readonly T[]): T | undefined {
  if (!items.length) return undefined;
  return items[Math.min(items.length - 1, Math.floor(rng() * items.length))];
}
