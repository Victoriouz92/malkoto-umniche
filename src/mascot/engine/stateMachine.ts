import type { Rng } from './prng';
import { between } from './prng';

/**
 * The panda's finite state machine.
 *
 * Every behavior goes through `enter → active → exit`. Durations are data,
 * not timers: the controller calls `tick(dt)` from its single animation
 * frame loop, so tests can step time explicitly and nothing ever races.
 *
 * User interactions carry a higher priority than anything the panda does on
 * its own and may interrupt it at any phase. The controller cross-fades the
 * pose across every transition, so an interrupt never snaps a limb.
 */

export const AUTONOMOUS = [
  'walk',
  'peekSide',
  'peekTop',
  'wave',
  'eatBamboo',
  'tripAndRecover',
  'chaseButterfly',
  'cursorCurious',
  'happyDance',
] as const;

export const ENCOUNTERS = ['encounterBalloons', 'encounterCool', 'encounterDino'] as const;

export const INTERACTIONS = [
  'tickle',
  'sneeze',
  'headPat',
  'somersault',
  'hugPointer',
  'drag',
  'fall',
  'land',
  'wake',
  'calmReact',
] as const;

export const STATES = [
  'hidden',
  'arrive',
  'leave',
  'idle',
  'sleep',
  'celebrate',
  ...AUTONOMOUS,
  ...ENCOUNTERS,
  ...INTERACTIONS,
] as const;

export type MascotState = (typeof STATES)[number];
export type AutonomousState = (typeof AUTONOMOUS)[number];
export type EncounterState = (typeof ENCOUNTERS)[number];
export type Phase = 'enter' | 'active' | 'exit';

/** Higher numbers interrupt lower ones. */
export const PRIORITY: Record<MascotState, number> = {
  hidden: 0,
  idle: 0,
  arrive: 1,
  leave: 1,
  sleep: 1,
  walk: 1,
  peekSide: 1,
  peekTop: 1,
  wave: 1,
  eatBamboo: 1,
  tripAndRecover: 1,
  chaseButterfly: 1,
  cursorCurious: 1,
  happyDance: 1,
  encounterBalloons: 1,
  encounterCool: 1,
  encounterDino: 1,
  celebrate: 2,
  calmReact: 3,
  tickle: 3,
  sneeze: 3,
  headPat: 3,
  wake: 3,
  hugPointer: 3,
  somersault: 4,
  land: 4,
  fall: 5,
  drag: 6,
};

/** Milliseconds for each phase. `Infinity` means "until the controller says so". */
export type Timing = { enter: number; active: number; exit: number };

export const TIMING: Record<MascotState, Timing> = {
  hidden: { enter: 0, active: Infinity, exit: 0 },
  arrive: { enter: 0, active: 700, exit: 0 },
  leave: { enter: 0, active: 600, exit: 0 },
  idle: { enter: 0, active: Infinity, exit: 0 },
  sleep: { enter: 2600, active: Infinity, exit: 0 },
  wake: { enter: 0, active: 1300, exit: 250 },
  celebrate: { enter: 250, active: 2700, exit: 350 },
  walk: { enter: 220, active: Infinity, exit: 240 },
  peekSide: { enter: 650, active: 2600, exit: 650 },
  peekTop: { enter: 750, active: 2800, exit: 700 },
  wave: { enter: 300, active: 2000, exit: 300 },
  eatBamboo: { enter: 600, active: 5200, exit: 1500 },
  tripAndRecover: { enter: 800, active: 2900, exit: 600 },
  chaseButterfly: { enter: 500, active: 4800, exit: 900 },
  cursorCurious: { enter: 300, active: 2600, exit: 300 },
  happyDance: { enter: 200, active: 2600, exit: 300 },
  encounterBalloons: { enter: 1400, active: 4200, exit: 1600 },
  encounterCool: { enter: 500, active: 3400, exit: 500 },
  encounterDino: { enter: 400, active: 4200, exit: 900 },
  calmReact: { enter: 150, active: 1400, exit: 300 },
  tickle: { enter: 80, active: 1250, exit: 250 },
  sneeze: { enter: 700, active: 320, exit: 950 },
  headPat: { enter: 120, active: 1250, exit: 280 },
  somersault: { enter: 220, active: 650, exit: 380 },
  hugPointer: { enter: 260, active: Infinity, exit: 300 },
  drag: { enter: 120, active: Infinity, exit: 0 },
  fall: { enter: 0, active: Infinity, exit: 0 },
  land: { enter: 0, active: 900, exit: 250 },
};

const EVERYTHING: readonly MascotState[] = STATES;
const ANY_INTERACTION: readonly MascotState[] = [
  'tickle',
  'sneeze',
  'headPat',
  'somersault',
  'hugPointer',
  'drag',
  'calmReact',
];
const FROM_ROAMING: readonly MascotState[] = [
  'idle',
  'leave',
  'hidden',
  'celebrate',
  ...ANY_INTERACTION,
];

/**
 * Explicit transition table. Anything not listed is refused, which is what
 * keeps a stream of toddler taps from stacking dozens of reactions.
 */
export const ALLOWED: Record<MascotState, readonly MascotState[]> = {
  hidden: ['arrive', 'hidden', 'idle', 'peekSide', 'peekTop', ...ENCOUNTERS],
  arrive: [...ENCOUNTERS, 'idle', 'celebrate', 'leave', 'hidden', 'drag'],
  leave: ['hidden', 'arrive', 'idle'],
  idle: EVERYTHING.filter((state) => !['fall', 'land', 'wake'].includes(state)),
  sleep: ['wake', 'drag', 'hidden', 'leave', 'celebrate'],
  wake: ['idle', 'drag', 'hidden', 'leave', 'tickle', 'headPat', 'sneeze'],
  celebrate: ['idle', 'hidden', 'leave', 'drag', 'calmReact', 'hugPointer'],
  walk: [...FROM_ROAMING, 'tripAndRecover'],
  peekSide: ['leave', 'idle', 'hidden', 'arrive', ...ANY_INTERACTION],
  peekTop: ['leave', 'idle', 'hidden', 'arrive', ...ANY_INTERACTION],
  wave: FROM_ROAMING,
  eatBamboo: FROM_ROAMING,
  tripAndRecover: FROM_ROAMING,
  chaseButterfly: FROM_ROAMING,
  cursorCurious: [...FROM_ROAMING, 'walk'],
  happyDance: FROM_ROAMING,
  encounterBalloons: FROM_ROAMING,
  encounterCool: FROM_ROAMING,
  encounterDino: FROM_ROAMING,
  calmReact: ['idle', 'calmReact', 'hidden', 'leave'],
  tickle: ['idle', 'tickle', 'sneeze', 'headPat', 'somersault', 'hugPointer', 'drag', 'hidden', 'leave'],
  sneeze: ['idle', 'tickle', 'headPat', 'somersault', 'hugPointer', 'drag', 'hidden', 'leave'],
  headPat: ['idle', 'tickle', 'sneeze', 'headPat', 'somersault', 'hugPointer', 'drag', 'hidden', 'leave'],
  // A somersault always finishes: further taps are ignored until it lands.
  somersault: ['idle', 'drag', 'hidden', 'leave'],
  hugPointer: ['idle', 'drag', 'hidden', 'leave'],
  drag: ['fall', 'hidden'],
  fall: ['land', 'drag', 'hidden'],
  land: ['idle', 'drag', 'hidden', 'leave'],
};

export type Transition = { from: MascotState; to: MascotState; interrupted: boolean };

export type RequestOptions = {
  /** Lifecycle changes (hide on navigation, playtime over) ignore priority. */
  force?: boolean;
  /** Override the default active duration (e.g. a walk of known length). */
  activeMs?: number;
};

export class MascotMachine {
  state: MascotState = 'hidden';
  phase: Phase = 'active';
  /** Time spent in the current phase. */
  phaseMs = 0;
  /** Time spent in the current state, across phases. */
  stateMs = 0;
  /** Increments on every transition; the controller uses it to restart blends. */
  serial = 0;
  private activeMs = Infinity;
  private readonly listeners = new Set<(transition: Transition) => void>();

  onTransition(listener: (transition: Transition) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  timing(): Timing {
    return { ...TIMING[this.state], active: this.activeMs };
  }

  canEnter(to: MascotState, options: RequestOptions = {}): boolean {
    if (options.force) return true;
    if (!ALLOWED[this.state].includes(to)) return false;
    if (to === this.state && PRIORITY[to] < 3) return false;
    // A lower-priority wish waits until the current state has wound down.
    return PRIORITY[to] >= PRIORITY[this.state] || this.phase === 'exit';
  }

  request(to: MascotState, options: RequestOptions = {}): boolean {
    if (!this.canEnter(to, options)) return false;
    const from = this.state;
    const interrupted = this.phase !== 'exit' && from !== 'idle' && from !== 'hidden';
    this.state = to;
    this.activeMs = options.activeMs ?? TIMING[to].active;
    this.phase = TIMING[to].enter > 0 ? 'enter' : 'active';
    this.phaseMs = 0;
    this.stateMs = 0;
    this.serial++;
    for (const listener of this.listeners) listener({ from, to, interrupted });
    return true;
  }

  /** Ends an open-ended active phase (walk arrived, pointer released…). */
  finish(): void {
    if (this.phase === 'exit') return;
    this.phase = 'exit';
    this.phaseMs = 0;
  }

  /** Normalised progress through the current phase, 0–1 (0 for open-ended phases). */
  progress(): number {
    const length = this.phaseLength();
    return Number.isFinite(length) && length > 0 ? Math.min(1, this.phaseMs / length) : 0;
  }

  private phaseLength(): number {
    const timing = TIMING[this.state];
    if (this.phase === 'enter') return timing.enter;
    if (this.phase === 'exit') return timing.exit;
    return this.activeMs;
  }

  /**
   * Advances time. Returns `true` when the state has fully completed its
   * exit phase this tick, so the controller can choose what comes next.
   */
  tick(dt: number): boolean {
    const step = Math.max(0, Math.min(dt, 50));
    this.phaseMs += step;
    this.stateMs += step;
    for (let guard = 0; guard < 3; guard++) {
      const length = this.phaseLength();
      if (!Number.isFinite(length) || this.phaseMs < length) return false;
      const spill = this.phaseMs - length;
      if (this.phase === 'enter') this.phase = 'active';
      else if (this.phase === 'active') this.phase = 'exit';
      else return true;
      this.phaseMs = spill;
    }
    return false;
  }
}

// ── Choosing what to do next ─────────────────────────────────────

export type Candidate = { state: AutonomousState; weight: number };

/**
 * Weighted choice that refuses to repeat any of the last few behaviors,
 * so the panda never feels like a loop.
 */
export class BehaviorSelector {
  readonly history: AutonomousState[] = [];

  constructor(
    private readonly rng: Rng,
    private readonly memory = 3,
  ) {}

  pick(candidates: readonly Candidate[]): AutonomousState | null {
    const usable = candidates.filter((candidate) => candidate.weight > 0);
    if (!usable.length) return null;
    let pool = usable.filter((candidate) => !this.history.includes(candidate.state));
    if (!pool.length) {
      // Everything was recent: take whichever was done longest ago.
      const oldest = [...this.history].reverse();
      const fallback = usable
        .slice()
        .sort((a, b) => oldest.indexOf(b.state) - oldest.indexOf(a.state))[0];
      pool = fallback ? [fallback] : [];
    }
    const total = pool.reduce((sum, candidate) => sum + candidate.weight, 0);
    let roll = this.rng() * total;
    let chosen = pool[pool.length - 1];
    for (const candidate of pool) {
      roll -= candidate.weight;
      if (roll <= 0) {
        chosen = candidate;
        break;
      }
    }
    if (!chosen) return null;
    this.remember(chosen.state);
    return chosen.state;
  }

  remember(state: AutonomousState): void {
    this.history.unshift(state);
    this.history.length = Math.min(this.history.length, this.memory);
  }
}

/** Calm pacing: a cosy pause between things the panda does on its own. */
export function idlePauseMs(rng: Rng): number {
  return Math.round(between(rng, 6000, 14000));
}

/** How long without any input before the panda dozes off. */
export function sleepAfterMs(rng: Rng): number {
  return Math.round(between(rng, 25000, 40000));
}

export const isAutonomous = (state: MascotState): state is AutonomousState =>
  (AUTONOMOUS as readonly string[]).includes(state);
export const isInteraction = (state: MascotState): boolean => PRIORITY[state] >= 3;
