import type { Rng } from './prng';
import type { EncounterState } from './stateMachine';

/**
 * Rare surprise entrances.
 *
 * Roughly one session in eleven, never twice within a day, and never the
 * same prop twice in a row. Nothing is ever "missed" or "lost" — there is
 * no streak and no reward for coming back, only a pleasant surprise.
 */
export const ENCOUNTER_CHANCE = 0.09;
export const ENCOUNTER_COOLDOWN_MS = 20 * 60 * 60 * 1000;
export const STORAGE_KEY = 'umniche.mascot.v1';

export type EncounterKind = 'balloons' | 'sunglasses' | 'dino';
export const ENCOUNTER_KINDS: readonly EncounterKind[] = ['balloons', 'sunglasses', 'dino'];

export const ENCOUNTER_STATE: Record<EncounterKind, EncounterState> = {
  balloons: 'encounterBalloons',
  sunglasses: 'encounterCool',
  dino: 'encounterDino',
};

export type EncounterMemory = { lastAt: number; last: EncounterKind | null };

export type KeyValue = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
};

export function readMemory(storage: KeyValue | null): EncounterMemory {
  try {
    const parsed = JSON.parse(storage?.getItem(STORAGE_KEY) ?? 'null') as Partial<EncounterMemory> | null;
    const last = ENCOUNTER_KINDS.includes(parsed?.last as EncounterKind)
      ? (parsed?.last as EncounterKind)
      : null;
    const lastAt =
      typeof parsed?.lastAt === 'number' && Number.isFinite(parsed.lastAt) ? parsed.lastAt : -Infinity;
    return { lastAt, last };
  } catch {
    return { lastAt: -Infinity, last: null };
  }
}

/**
 * Rolls for an encounter. `force` (dev/test only) skips chance and cooldown.
 * The memory is written only when an encounter actually happens.
 */
export function rollEncounter({
  rng,
  now,
  storage,
  force,
}: {
  rng: Rng;
  now: number;
  storage: KeyValue | null;
  force?: EncounterKind | undefined;
}): EncounterKind | null {
  const memory = readMemory(storage);
  let kind: EncounterKind | null = force ?? null;
  if (!kind) {
    if (now - memory.lastAt < ENCOUNTER_COOLDOWN_MS) return null;
    if (rng() >= ENCOUNTER_CHANCE) return null;
    const options = ENCOUNTER_KINDS.filter((item) => item !== memory.last);
    kind = options[Math.floor(rng() * options.length)] ?? 'balloons';
  }
  try {
    storage?.setItem(STORAGE_KEY, JSON.stringify({ lastAt: now, last: kind }));
  } catch {
    // Private mode or full storage: the surprise still happens, just untracked.
  }
  return kind;
}
