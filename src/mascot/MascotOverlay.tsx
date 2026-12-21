import { memo, useEffect, useRef, useSyncExternalStore } from 'react';
import { useLocation } from 'react-router-dom';
import { activeProfile, useApp } from '@/core/store/app';
import { useTimeState } from '@/core/time/session';
import { PandaRig } from './PandaRig';
import { MascotController, mascotStats } from './controller';
import { rollEncounter, ENCOUNTER_KINDS, type EncounterKind } from './engine/encounters';
import { createRng } from './engine/prng';
import { takeRecentCelebration } from './celebrationBus';
import { activeMascotVoices } from './mascotAudio';
import { audio } from '@/core/audio/context';
import type { MascotState } from './engine/stateMachine';
import s from './mascot.module.css';

/**
 * The red panda that lives in the children's menus.
 *
 * Mounted only on menu routes (home, categories, album, "what to play"),
 * never during a game, never when the parent has switched it off, and
 * never after the playtime limit has run out.
 */
const MENU = /^(?:\/$|\/kid$|\/c\/[^/]+$|\/stickers$|\/next$)/;
const noopSubscribe = () => () => {};
const SESSION_KEY = 'umniche.mascot.session';

function subscribeMotion(callback: () => void) {
  const media = window.matchMedia('(prefers-reduced-motion: reduce)');
  media.addEventListener('change', callback);
  return () => media.removeEventListener('change', callback);
}
const systemReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function MascotOverlay() {
  const { pathname } = useLocation();
  const enabled = useApp((state) => state.settings.mascot);
  const storedReduced = useApp((state) => state.settings.reducedMotion);
  const systemReduced = useSyncExternalStore(subscribeMotion, systemReducedMotion, () => false);
  // Adopt the pre-rendered landing HTML before adding anything decorative.
  const client = useSyncExternalStore(noopSubscribe, () => true, () => false);
  const over = useTimeState().status === 'over';
  if (!client || !enabled || over || !MENU.test(pathname)) return null;
  const calm = storedReduced || systemReduced;
  return <LivingPanda key={`${pathname}:${calm ? 'calm' : 'live'}`} calm={calm} />;
}

type DebugHook = {
  snapshot: () => ReturnType<MascotController['snapshot']>;
  trigger: (state: MascotState) => boolean;
  encounter: (kind: EncounterKind) => void;
  pause: (reason?: string) => void;
  resume: (reason?: string) => void;
  stats: typeof mascotStats;
  /** Freeze autonomous behaviors (reactions to input still work). */
  stayIdle: (on?: boolean) => void;
  voices: () => number;
  audioState: () => string;
};

declare global {
  interface Window {
    __mascot?: DebugHook;
  }
}

function readParams() {
  const params = new URLSearchParams(window.location.search);
  const seedParam = params.get('mascotSeed');
  const forced = params.get('mascotEncounter');
  return {
    seed: seedParam !== null && Number.isFinite(Number(seedParam)) ? Number(seedParam) : null,
    forced: ENCOUNTER_KINDS.includes(forced as EncounterKind) ? (forced as EncounterKind) : undefined,
    debug: params.has('mascotDebug') || seedParam !== null || forced !== null || import.meta.env.DEV,
  };
}

function sessionEncounter(seed: number, forced: EncounterKind | undefined): EncounterKind | null {
  let session: Storage | null = null;
  let local: Storage | null = null;
  try {
    session = window.sessionStorage;
    local = window.localStorage;
  } catch {
    return forced ?? null;
  }
  if (!forced && session.getItem(SESSION_KEY)) return null;
  try {
    session.setItem(SESSION_KEY, '1');
  } catch {
    // Storage unavailable: roll anyway, it just will not be remembered.
  }
  return rollEncounter({ rng: createRng(seed ^ 0x5bd1e995), now: Date.now(), storage: local, force: forced });
}

const LivingPanda = memo(function LivingPanda({ calm }: { calm: boolean }) {
  const overlay = useRef<HTMLDivElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const outfit = useApp(state=>activeProfile(state)?.companion);
  const svg = useRef<SVGSVGElement>(null);
  const butterfly = useRef<SVGSVGElement>(null);
  const particles = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!overlay.current || !root.current || !svg.current || !butterfly.current || !particles.current) return;
    const { seed: fixedSeed, forced, debug } = readParams();
    const seed = fixedSeed ?? Math.floor(Math.random() * 2 ** 31);
    const controller = new MascotController({
      overlay: overlay.current,
      root: root.current,
      svg: svg.current,
      butterfly: butterfly.current,
      particles: particles.current,
      seed,
      calm,
      encounter: sessionEncounter(seed, forced),
      celebrate: takeRecentCelebration(),
      finePointer: window.matchMedia('(pointer: fine)').matches,
      debug,
    });
    controller.start();
    if (debug) {
      window.__mascot = {
        snapshot: () => controller.snapshot(),
        trigger: (state) => controller.trigger(state),
        encounter: (kind) => controller.encounter(kind),
        pause: (reason = 'debug') => controller.setPaused(reason, true),
        resume: (reason = 'debug') => controller.setPaused(reason, false),
        stats: mascotStats,
        stayIdle: (on = true) => controller.setAutonomy(!on),
        voices: activeMascotVoices,
        audioState: () => audio()?.ctx.state ?? 'none',
      };
    }
    return () => {
      controller.destroy();
      if (window.__mascot && debug) delete window.__mascot;
      // Keep the counters reachable for leak checks after unmount.
      if (debug) {
        (window as { __mascotStats?: typeof mascotStats }).__mascotStats = mascotStats;
      }
    };
  }, [calm]);

  return (
    <div ref={overlay} className={s.overlay} data-mascot-overlay>
      <div ref={particles} aria-hidden="true" />
      <svg
        ref={butterfly}
        className={s.butterfly}
        viewBox="0 0 34 30"
        aria-hidden="true"
        focusable="false"
        style={{ display: 'none' }}
        data-mascot-butterfly
      >
        <g data-wing>
          <path className={s.wingA} d="M17 15 C10 2 1 4 3 12 C4 17 11 17 17 15 Z" />
          <path className={s.wingA} d="M17 15 C24 2 33 4 31 12 C30 17 23 17 17 15 Z" />
          <path className={s.wingB} d="M17 15 C11 18 5 24 9 27 C13 29 16 21 17 15 Z" />
          <path className={s.wingB} d="M17 15 C23 18 29 24 25 27 C21 29 18 21 17 15 Z" />
        </g>
        <rect className={s.butterflyBody} x="16" y="8" width="2.2" height="15" rx="1.1" />
      </svg>
      <div
        ref={root}
        className={s.mascot}
        role="button"
        tabIndex={-1}
        data-menu-mascot
        data-hidden=""
        data-calm={calm ? '' : undefined}
      >
        <PandaRig outfit={outfit} ref={svg} />
      </div>
    </div>
  );
});
