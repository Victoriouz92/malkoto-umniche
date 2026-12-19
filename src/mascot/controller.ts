import { applyPose, type Accessory } from './rigPose';
import { blendPose, NEUTRAL, poseFor, type Pose, type PoseContext } from './engine/poses';
import {
  BehaviorSelector,
  MascotMachine,
  idlePauseMs,
  sleepAfterMs,
  type AutonomousState,
  type Candidate,
  type MascotState,
  type Phase,
} from './engine/stateMachine';
import { createRng, between, pickOne, type Rng } from './engine/prng';
import {
  GAIT,
  clamp,
  easeInOut,
  easeOut,
  landingSquash,
  lerp,
  newDragSwing,
  safeDt,
  shadowFor,
  stepDrag,
  stepFall,
  type DragSwing,
  type Faller,
} from './engine/physics';
import {
  computeZones,
  landingFor,
  railAt,
  standingIsClear,
  TOP_PEEK_VISIBLE,
  type Insets,
  type Obstacle,
  type PeekSpot,
  type Rail,
  type SafeZones,
  type ZoneInput,
} from './engine/safeZones';
import { GestureRecognizer, type GestureEvent } from './engine/gestures';
import { toRig, zoneAt, type Zone, type ZoneMemory } from './engine/hitZones';
import { ENCOUNTER_STATE, type EncounterKind } from './engine/encounters';
import { VIEW_H, VIEW_W } from './engine/geometry';
import { playMascotSound, setMascotAudioPaused, type MascotSound } from './mascotAudio';
import s from './mascot.module.css';

/**
 * The living panda: one animation-frame loop, one state machine, and the
 * page geometry that keeps it out of the child's way.
 *
 * Framework-free on purpose. `MascotOverlay` builds the DOM with React,
 * hands the elements over, and calls `destroy()` on unmount, which removes
 * every listener, observer, timer and frame request this class created.
 */

export type ControllerOptions = {
  overlay: HTMLElement;
  root: HTMLElement;
  svg: SVGSVGElement;
  butterfly: SVGSVGElement;
  particles: HTMLElement;
  seed: number;
  /** Reduced motion: stationary panda, gentle non-moving reactions. */
  calm: boolean;
  encounter: EncounterKind | null;
  celebrate: boolean;
  /** Fine pointer (mouse) available: enables cursor curiosity. */
  finePointer: boolean;
  debug: boolean;
};

type Anchor = 'floor' | 'ledge' | 'left' | 'right' | 'top' | 'air' | 'off';
type Arrival = 'rise' | 'pop' | 'slide';

const AVOID =
  'button,a[href],article,input,select,textarea,summary,[role="button"],[role="tab"],[role="link"],[role="slider"],[tabindex]:not([tabindex="-1"]),h1,h2,h3,p,label,img,svg[role="img"],[role="alert"],[role="status"],dialog,[aria-modal="true"],[data-mascot-avoid],output,progress,meter';
const LEDGE = 'button,a[href],img,article,[data-mascot-ledge]';
const TEXT = 'h1,h2,h3,p,label';
/** Decorative page illustrations: never controls or text, so the panda may stand inside them. */
const STAGE = 'img[data-page-art]';
const MAX_PARTICLES = 14;

const ARIA_LABEL = 'Червената панда. Натисни, за да си поиграеш с нея.';

let liveControllers = 0;
let liveLoops = 0;
export const mascotStats = () => ({ controllers: liveControllers, loops: liveLoops });

export class MascotController {
  private readonly o: ControllerOptions;
  private readonly rng: Rng;
  private readonly machine = new MascotMachine();
  private readonly selector: BehaviorSelector;
  private readonly gestures = new GestureRecognizer();
  private readonly zoneMemory: ZoneMemory = { upperTaps: 0 };

  // World (viewport px). (x, y) is the point between the soles.
  private x = 0;
  private y = 0;
  private w = 100;
  private h = 120;
  private facing: 1 | -1 = -1;
  private anchor: Anchor = 'off';
  private rail: Rail | null = null;
  private rootRot = 0;
  private offsetY = 0;
  private opacity = 1;
  private arrival: Arrival = 'rise';
  private peek: PeekSpot | null = null;

  // Movement
  private moving = false;
  private walkFrom = 0;
  private walkTo = 0;
  private walkMs = 0;
  private walkTotalMs = 0;
  private gait = 0.25;
  private speedFactor = 1;

  // Physics
  private swing: DragSwing = newDragSwing();
  private grab = { dx: 0, dy: 0 };
  private dragDelta = { dx: 0, dy: 0 };
  private faller: Faller | null = null;
  private impact = 0;
  private landingTarget: { x: number; y: number; rail: Rail } | null = null;

  // Life
  private time = 0;
  private lastFrame: number | null = null;
  private raf = 0;
  private idleMs = 0;
  private idlePause = 3000;
  private lastInput = 0;
  private sleepAfter = 30000;
  private nextBlink = 2000;
  private blinkAt = -1;
  private nextTwitch = 6000;
  private twitchAt = -1;
  private look = { x: 0, y: 0 };
  private lookGoal = { x: 0, y: 0 };
  private nextGlance = 2500;
  private cursor: { x: number; y: number; at: number; still: number } | null = null;
  private variant = 0;
  private keyboardTurn = 0;
  private side = 0;
  private accessory: Accessory = 'none';
  private pendingFirst: MascotState | null = null;
  private queued: { state: MascotState; spot?: PeekSpot } | null = null;
  /** −1 until the first frame, which then waits briefly for the page to settle. */
  private relocateAfter = -1;
  private lastPhaseKey = '';
  private beat = 0;

  // Rendering
  private blendFrom: Pose | null = null;
  private blendMs = 0;
  private blendLength = 180;
  private lastPose: Pose = NEUTRAL;
  private lastRootTransform = '';
  private lastAttrs = new Map<string, string>();
  private butterflyActive = false;

  // Geometry
  private zones: SafeZones = { mode: 'tucked', rails: [], peeks: [], parking: null };
  private zoneInput: ZoneInput | null = null;
  private relayoutQueued = true;
  private hurried = false;
  private lastScrollY = 0;
  private lastScrollAt = -Infinity;
  private insetProbe: HTMLElement;

  // Lifecycle
  private paused = new Set<string>();
  private destroyed = false;
  private suppressClickUntil = 0;
  private readonly cleanups: (() => void)[] = [];
  private lastTapZone: Zone | null = null;
  /** Tests can hold the panda still between scripted interactions. */
  private autonomy = true;
  private stats = { frames: 0, transitions: 0 };

  constructor(options: ControllerOptions) {
    this.o = options;
    this.rng = createRng(options.seed);
    this.selector = new BehaviorSelector(this.rng, 3);
    this.sleepAfter = sleepAfterMs(this.rng);
    this.idlePause = options.calm ? Infinity : 1200;
    this.insetProbe = document.createElement('div');
    this.insetProbe.style.cssText =
      'position:fixed;inset:0;pointer-events:none;visibility:hidden;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';
    options.overlay.appendChild(this.insetProbe);
    if (options.encounter && !options.calm) this.pendingFirst = ENCOUNTER_STATE[options.encounter];
    else if (options.celebrate) this.pendingFirst = options.calm ? 'calmReact' : 'celebrate';
    this.machine.onTransition(({ from, to, interrupted }) => {
      this.stats.transitions++;
      this.blendFrom = this.lastPose;
      this.blendMs = 0;
      this.blendLength = this.o.calm ? 120 : to === 'drag' ? 110 : interrupted ? 170 : 220;
      if (from === 'idle') this.idleMs = 0;
      if (to === 'idle') {
        this.idleMs = 0;
        this.idlePause = this.o.calm ? Infinity : idlePauseMs(this.rng);
      }
      this.lastPhaseKey = '';
    });
    liveControllers++;
  }

  // ── Lifecycle ──────────────────────────────────────────────────

  start(): void {
    const { root } = this.o;
    root.setAttribute('aria-label', ARIA_LABEL);
    this.listen(root, 'pointerdown', this.onPointerDown as EventListener);
    this.listen(root, 'pointermove', this.onPointerMove as EventListener);
    this.listen(root, 'pointerup', this.onPointerUp as EventListener);
    this.listen(root, 'pointercancel', this.onPointerCancel);
    this.listen(root, 'lostpointercapture', this.onLostCapture as EventListener);
    this.listen(root, 'keydown', this.onKeyDown as EventListener);
    this.listen(root, 'contextmenu', (event) => event.preventDefault());
    this.listen(window, 'click', this.onWindowClick as EventListener, { capture: true });
    this.listen(window, 'pointermove', this.onWindowPointerMove as EventListener, { passive: true });
    this.listen(window, 'pointerdown', this.onWindowInput, { passive: true });
    this.listen(window, 'keydown', this.onWindowInput, { passive: true });
    this.listen(window, 'scroll', this.onScroll, { passive: true });
    this.listen(window, 'resize', this.queueRelayout, { passive: true });
    this.listen(window, 'orientationchange', this.queueRelayout, { passive: true });
    this.listen(window, 'blur', this.onBlur);
    this.listen(window, 'focus', this.onFocus);
    this.listen(document, 'visibilitychange', this.onVisibility);
    this.listen(window, 'pagehide', this.onBlur);

    const resize = new ResizeObserver(this.queueRelayout);
    resize.observe(document.documentElement);
    const main = document.querySelector('main') ?? document.body;
    resize.observe(main);
    this.cleanups.push(() => resize.disconnect());

    const mutations = new MutationObserver((records) => {
      if (records.some((record) => !this.o.overlay.contains(record.target))) this.queueRelayout();
    });
    mutations.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['open', 'aria-modal', 'hidden', 'class'],
    });
    this.cleanups.push(() => mutations.disconnect());

    this.lastScrollY = window.scrollY;
    this.lastInput = 0;
    if (document.hidden) this.paused.add('hidden');
    this.applyHidden(true);
    this.requestFrame();
  }

  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    this.cancelFrame();
    this.gestures.cancel();
    for (const cleanup of this.cleanups.splice(0)) cleanup();
    this.o.particles.replaceChildren();
    this.insetProbe.remove();
    setMascotAudioPaused(false);
    liveControllers--;
  }

  setPaused(reason: string, value: boolean): void {
    if (this.destroyed) return;
    const before = this.paused.size;
    if (value) this.paused.add(reason);
    else this.paused.delete(reason);
    if (this.paused.size && !before) this.enterPause();
    if (!this.paused.size && before) this.exitPause();
  }

  private enterPause(): void {
    // Never freeze mid-air: put a carried panda down at once.
    this.releaseGesture();
    if (this.faller && this.landingTarget) {
      this.x = this.landingTarget.x;
      this.y = this.landingTarget.y;
      this.faller = null;
      this.anchor = this.landingTarget.rail.kind === 'floor' ? 'floor' : 'ledge';
      this.rail = this.landingTarget.rail;
      this.machine.request('idle', { force: true });
    } else if (this.anchor === 'air') {
      this.machine.request('hidden', { force: true });
      this.anchor = 'off';
    }
    setMascotAudioPaused(true);
    this.cancelFrame();
    this.render();
  }

  private exitPause(): void {
    setMascotAudioPaused(false);
    this.lastFrame = null;
    this.queueRelayout();
    this.requestFrame();
  }

  private listen(
    target: EventTarget,
    type: string,
    handler: EventListener,
    options?: AddEventListenerOptions,
  ): void {
    target.addEventListener(type, handler, options);
    this.cleanups.push(() => target.removeEventListener(type, handler, options));
  }

  private requestFrame(): void {
    if (this.raf || this.destroyed || this.paused.size) return;
    liveLoops++;
    this.raf = requestAnimationFrame(this.frame);
  }

  private cancelFrame(): void {
    if (!this.raf) return;
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    liveLoops--;
  }

  // ── The loop ───────────────────────────────────────────────────

  private readonly frame = (): void => {
    // performance.now(), not the rAF argument: pointer handlers use the same
    // clock, so hold timers and frame timing can never disagree.
    const now = performance.now();
    this.raf = 0;
    liveLoops--;
    if (this.destroyed || this.paused.size) return;
    const dt = this.lastFrame === null ? 16 : safeDt(now - this.lastFrame);
    this.lastFrame = now;
    this.stats.frames++;
    if (this.relocateAfter < 0) this.relocateAfter = now + 900;
    if (!this.o.calm) this.time += dt;

    for (const gesture of this.gestures.poll(now)) this.onGesture(gesture);
    if (this.relayoutQueued) this.relayout();

    const ended = this.machine.tick(dt);
    this.onPhase();
    this.update(dt);
    if (ended) this.onStateDone(this.machine.state);
    this.schedule(dt);
    this.updateLife(dt);
    this.render(dt);

    if (this.needsFrames()) this.requestFrame();
  };

  private needsFrames(): boolean {
    if (!this.o.calm) return true;
    // Reduced motion: wake the loop only while something is changing.
    // A hidden panda keeps the loop awake until it has found a place to sit,
    // unless the screen is too crowded (a resize wakes it again then).
    const waiting = this.machine.state === 'hidden' && this.zones.mode !== 'tucked';
    return (
      this.machine.state !== 'idle' && this.machine.state !== 'hidden'
    ) || waiting || (this.blendFrom !== null) || this.relayoutQueued || this.gestures.mode !== null;
  }

  private wakeLoop(): void {
    this.lastFrame = null;
    this.requestFrame();
  }

  // ── Geometry ───────────────────────────────────────────────────

  private readonly queueRelayout = (): void => {
    this.relayoutQueued = true;
    if (this.o.calm) this.wakeLoop();
  };

  private readonly onScroll = (): void => {
    const delta = window.scrollY - this.lastScrollY;
    this.lastScrollY = window.scrollY;
    this.lastScrollAt = this.lastFrame ?? 0;
    if (this.anchor === 'ledge') this.y -= delta;
    this.queueRelayout();
  };

  private measureInsets(): Insets {
    const style = getComputedStyle(this.insetProbe);
    const n = (value: string) => Number.parseFloat(value) || 0;
    return {
      top: n(style.paddingTop),
      right: n(style.paddingRight),
      bottom: n(style.paddingBottom),
      left: n(style.paddingLeft),
    };
  }

  private collectObstacles(width: number, height: number): Obstacle[] {
    const out: Obstacle[] = [];
    const seen = new Set<Element>();
    document.querySelectorAll<HTMLElement | SVGElement>(AVOID).forEach((element) => {
      if (this.o.overlay.contains(element) || seen.has(element)) return;
      seen.add(element);
      if (element.matches(STAGE)) {
        const rect = element.getBoundingClientRect();
        if (rect.width > 1 && rect.bottom > 0 && rect.top < height) {
          out.push({ left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom, stage: true });
          // The painted explorer starts at x=418 in the 600×400 home artwork.
          // Account for object-fit: cover and the 72% horizontal crop anchor.
          if (element.getAttribute('data-page-art') === 'kid-home') {
            const width = Math.max(rect.width, rect.height * 1.5);
            const left = rect.left + rect.width * 0.72 - width * 0.05;
            out.push({ left, top: rect.top, right: rect.right, bottom: rect.bottom });
          }
        }
        return;
      }
      if (element.closest('[aria-hidden="true"]') && !element.matches('button,a[href]')) return;
      // A card holding a page illustration is a stage: its text and controls are
      // obstacles on their own, while the picture itself may host the panda.
      if (element.tagName === 'ARTICLE' && element.querySelector(STAGE)) return;
      if (element.matches(TEXT)) {
        const range = document.createRange();
        range.selectNodeContents(element);
        for (const rect of range.getClientRects()) {
          if (rect.width < 1 || rect.height < 1) continue;
          if (rect.bottom < 0 || rect.top > height || rect.right < 0 || rect.left > width) continue;
          out.push({ left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom });
        }
        return;
      }
      const rect = element.getBoundingClientRect();
      if (rect.width < 1 || rect.height < 1) return;
      if (rect.bottom < 0 || rect.top > height || rect.right < 0 || rect.left > width) return;
      const style = getComputedStyle(element);
      if (style.visibility === 'hidden' || style.display === 'none' || Number(style.opacity) === 0) return;
      out.push({
        left: rect.left,
        top: rect.top,
        right: rect.right,
        bottom: rect.bottom,
        ledge: element.matches(LEDGE) && rect.height >= 36,
      });
    });
    return out;
  }

  private size(width: number, height: number, shrink = 1): void {
    const h = Math.round(clamp(Math.min(width * 0.3, height * 0.26) * shrink, 76, 176));
    this.h = h;
    this.w = Math.round((h * VIEW_W) / VIEW_H);
    this.o.root.style.width = `${this.w}px`;
    this.o.root.style.height = `${this.h}px`;
  }

  private relayout(): void {
    this.relayoutQueued = false;
    const width = document.documentElement.clientWidth || window.innerWidth;
    const height = window.innerHeight;
    const modal = document.querySelector('[aria-modal="true"],dialog[open]');
    const insets = this.measureInsets();
    const obstacles = this.collectObstacles(width, height);
    // Crowded screens get a slightly smaller panda before it gives up and tucks away.
    // While it is out and about, keep its size so it never visibly shrinks.
    const visible = this.anchor !== 'off';
    for (const shrink of visible ? [this.h / Math.max(1, clamp(Math.min(width * 0.3, height * 0.26), 76, 176))] : [1, 0.82]) {
      this.size(width, height, shrink);
      const input: ZoneInput = {
        viewport: { width, height },
        insets,
        obstacles,
        size: { width: this.w, height: this.h },
        margin: 8,
      };
      this.zoneInput = input;
      this.zones = modal ? { mode: 'tucked', rails: [], peeks: [], parking: null } : computeZones(input);
      if (this.zones.mode !== 'tucked') break;
    }
    this.setAttr('data-mascot-mode', this.zones.mode);
    this.validatePosition();
  }

  /** After any layout change: if the panda now overlaps something, it slips away. */
  private validatePosition(): void {
    const state = this.machine.state;
    if (state === 'drag' || state === 'fall' || !this.zoneInput) return;
    if (this.zones.mode === 'tucked') {
      if (this.anchor !== 'off' && state !== 'leave') this.slipAway();
      return;
    }
    if (this.anchor === 'floor' || this.anchor === 'ledge') {
      const clear = standingIsClear(this.zoneInput, this.x, this.y);
      if (!clear) {
        if (this.o.calm) this.placeAtParking();
        else this.slipAway();
      } else {
        this.rail = railAt(this.zones, this.x, this.y) ?? this.rail;
      }
    } else if ((this.anchor === 'left' || this.anchor === 'right' || this.anchor === 'top') && this.peek) {
      const spot = this.peek;
      const stillFree = this.zones.peeks.some(
        (peek) => peek.edge === spot.edge && Math.abs(peek.along - spot.along) < 2,
      );
      if (!stillFree) this.slipAway();
    }
  }

  private slipAway(): void {
    if (this.machine.state === 'leave' || this.machine.state === 'hidden') return;
    this.queued = null;
    this.relocateAfter = (this.lastFrame ?? 0) + 900;
    // Content scrolling underneath: duck out quickly rather than stay on top of it.
    this.hurried = (this.lastFrame ?? 0) - this.lastScrollAt < 400;
    this.machine.request('leave', this.hurried ? { force: true, activeMs: 160 } : { force: true });
  }

  // ── Placement ──────────────────────────────────────────────────

  private pickStandingSpot(): { x: number; y: number; rail: Rail } | null {
    const rails = this.zones.rails;
    if (!rails.length) return null;
    const floors = rails.filter((rail) => rail.kind === 'floor');
    const pool = floors.length && this.rng() < 0.8 ? floors : rails;
    const total = pool.reduce((sum, rail) => sum + (rail.to - rail.from) + 20, 0);
    let roll = this.rng() * total;
    for (const rail of pool) {
      roll -= rail.to - rail.from + 20;
      if (roll <= 0) return { x: lerp(rail.from, rail.to, this.rng()), y: rail.y, rail };
    }
    const last = pool[pool.length - 1]!;
    return { x: (last.from + last.to) / 2, y: last.y, rail: last };
  }

  private placeAt(spot: { x: number; y: number; rail: Rail }): void {
    this.x = spot.x;
    this.y = spot.y;
    this.rail = spot.rail;
    this.anchor = spot.rail.kind;
    this.rootRot = 0;
    this.peek = null;
    this.arrival = spot.rail.kind === 'floor' ? 'rise' : 'pop';
  }

  private placeAtParking(): void {
    const spot = this.zones.parking;
    if (!spot) {
      this.anchor = 'off';
      this.machine.request('hidden', { force: true });
      return;
    }
    this.placeAt(spot);
    this.facing = spot.x > (this.zoneInput?.viewport.width ?? 0) / 2 ? -1 : 1;
    this.offsetY = 0;
    this.opacity = 1;
    this.machine.request('idle', { force: true });
  }

  private tryArrive(): boolean {
    if (this.zones.mode === 'tucked') return false;
    if (this.o.calm) {
      if (!this.zones.parking) return false;
      this.placeAtParking();
      if (this.pendingFirst) {
        this.machine.request(this.pendingFirst, { force: true });
        this.pendingFirst = null;
      }
      return true;
    }
    const first = this.pendingFirst;
    const width = this.zoneInput?.viewport.width ?? 0;
    if (first === 'encounterBalloons' && this.zones.parking) {
      this.placeAt(this.zones.parking);
      this.facing = this.x > width / 2 ? -1 : 1;
      this.pendingFirst = null;
      return this.machine.request('encounterBalloons', { force: true });
    }
    if (first === 'encounterDino') {
      const rail = this.zones.rails.find((candidate) => candidate.to - candidate.from >= this.stepPx() * 4);
      if (rail) {
        const fromLeft = this.rng() < 0.5;
        this.placeAt({ x: fromLeft ? rail.from : rail.to, y: rail.y, rail });
        this.accessory = 'dino';
        this.facing = fromLeft ? 1 : -1;
        return this.machine.request('arrive', { force: true });
      }
      this.pendingFirst = 'encounterCool';
    }
    const spot = this.pickStandingSpot();
    if (!spot) {
      // No standing room at all: a peek from the edge is the polite option.
      const peek = pickOne(this.rng, this.zones.peeks);
      return peek ? this.startPeek(peek) : false;
    }
    this.placeAt(spot);
    if (this.pendingFirst === 'encounterCool') this.accessory = 'sunglasses';
    this.facing = this.x > width / 2 ? -1 : 1;
    return this.machine.request('arrive', { force: true });
  }

  private startPeek(spot: PeekSpot): boolean {
    if (!this.zoneInput) return false;
    const { viewport, insets } = this.zoneInput;
    this.peek = spot;
    this.rail = null;
    if (spot.edge === 'top') {
      this.anchor = 'top';
      this.rootRot = 180;
      this.x = spot.along;
      this.y = insets.top + this.h * TOP_PEEK_VISIBLE - this.h;
    } else {
      this.anchor = spot.edge;
      this.rootRot = 0;
      this.x = spot.edge === 'left' ? insets.left : viewport.width - insets.right;
      this.y = spot.along + this.h / 2;
      this.facing = spot.edge === 'left' ? 1 : -1;
    }
    this.variant = spot.edge === 'right' ? 1 : 0;
    return this.machine.request(spot.edge === 'top' ? 'peekTop' : 'peekSide', { force: true });
  }

  private stepPx(): number {
    return GAIT.stride * (this.h / VIEW_H);
  }

  /** Plans a stride-locked walk along the current rail. Returns false if there is no room. */
  private planWalk(minSteps: number, maxSteps: number, towards?: number): boolean {
    const rail = this.rail;
    if (!rail) return false;
    const step = this.stepPx();
    const roomLeft = this.x - rail.from;
    const roomRight = rail.to - this.x;
    let dir: 1 | -1;
    if (towards !== undefined) dir = towards >= this.x ? 1 : -1;
    else if (roomLeft < step * minSteps) dir = 1;
    else if (roomRight < step * minSteps) dir = -1;
    else dir = this.rng() < 0.5 ? -1 : 1;
    const room = dir === 1 ? roomRight : roomLeft;
    let steps = Math.min(maxSteps, Math.floor(room / step));
    if (towards !== undefined) steps = Math.min(steps, Math.floor(Math.abs(towards - this.x) / step));
    if (steps < minSteps) return false;
    if (towards === undefined) steps = Math.max(minSteps, Math.floor(between(this.rng, minSteps, steps + 1)));
    this.facing = dir;
    this.walkFrom = this.x;
    this.walkTo = this.x + dir * steps * step;
    this.walkMs = 0;
    this.walkTotalMs = (steps * GAIT.stepSeconds * 1000) / this.speedFactor;
    this.gait = 0.25;
    return true;
  }

  // ── Choosing behaviors ─────────────────────────────────────────

  private schedule(dt: number): void {
    const state = this.machine.state;
    const now = this.lastFrame ?? 0;
    if (state === 'hidden') {
      if (this.queued) return;
      if (now >= this.relocateAfter && now - this.lastScrollAt > 700) {
        if (!this.tryArrive()) this.relocateAfter = now + 1500;
      }
      return;
    }
    if (state !== 'idle' || this.o.calm) return;
    if (this.anchor !== 'floor' && this.anchor !== 'ledge') {
      this.machine.request('leave', { force: true });
      return;
    }
    this.idleMs += dt;
    if (this.pendingFirst) {
      const next = this.pendingFirst;
      this.pendingFirst = null;
      if (next === 'encounterDino') {
        this.speedFactor = 0.85;
        const far = this.rail && this.x - this.rail.from < this.rail.to - this.x ? this.rail.to : this.rail?.from;
        if (this.planWalk(3, 9, far)) {
          this.machine.request('encounterDino', { activeMs: this.walkTotalMs });
          return;
        }
        this.accessory = 'none';
      } else {
        this.machine.request(next);
        return;
      }
    }
    if (!this.autonomy) return;
    if (now - this.lastInput > this.sleepAfter && this.lastInput > 0) {
      this.machine.request('sleep');
      return;
    }
    if (this.lastInput === 0 && this.time > this.sleepAfter + 4000) {
      this.machine.request('sleep');
      return;
    }
    const curious = this.cursorIsLingering(now);
    if (curious && this.idleMs > 1800) {
      this.startCurious();
      return;
    }
    if (this.idleMs < this.idlePause) return;
    this.chooseNext(curious);
  }

  private candidates(curious: boolean): Candidate[] {
    const roam = this.zones.mode === 'roam';
    const step = this.stepPx();
    const room = this.rail ? this.rail.to - this.rail.from : 0;
    const sides = this.zones.peeks.filter((peek) => peek.edge !== 'top').length > 0;
    const tops = this.zones.peeks.some((peek) => peek.edge === 'top');
    return [
      { state: 'walk', weight: roam && room >= step * 2 ? 3 : 0 },
      { state: 'wave', weight: 2 },
      { state: 'eatBamboo', weight: 1.5 },
      { state: 'tripAndRecover', weight: roam && room >= step * 3 ? 0.9 : 0 },
      { state: 'chaseButterfly', weight: roam ? 1.2 : 0 },
      { state: 'happyDance', weight: 1.2 },
      { state: 'peekSide', weight: sides ? 1 : 0 },
      { state: 'peekTop', weight: tops ? 0.8 : 0 },
      { state: 'cursorCurious', weight: curious && this.o.finePointer ? 2 : 0 },
    ];
  }

  private chooseNext(curious: boolean): void {
    const next = this.selector.pick(this.candidates(curious));
    if (!next || !this.startAutonomous(next)) {
      this.idleMs = 0;
      this.idlePause = 2500;
    }
  }

  /** Starts an autonomous behavior. Public for the debug hook. */
  startAutonomous(next: AutonomousState): boolean {
    if (this.o.calm) return false;
    this.speedFactor = 1;
    switch (next) {
      case 'walk':
        if (!this.planWalk(2, 8)) return false;
        return this.machine.request('walk', { activeMs: this.walkTotalMs });
      case 'tripAndRecover':
        if (!this.planWalk(2, 2)) return false;
        return this.machine.request('tripAndRecover');
      case 'peekSide':
      case 'peekTop': {
        const pool = this.zones.peeks.filter((peek) => (next === 'peekTop') === (peek.edge === 'top'));
        const spot = pickOne(this.rng, pool);
        if (!spot) return false;
        this.queued = { state: next, spot };
        return this.machine.request('leave');
      }
      case 'cursorCurious':
        return this.startCurious();
      default:
        return this.machine.request(next);
    }
  }

  private cursorIsLingering(now: number): boolean {
    const cursor = this.cursor;
    if (!cursor || !this.o.finePointer) return false;
    if (now - cursor.at > 4000 || now - cursor.still < 700) return false;
    const dx = Math.abs(cursor.x - this.x);
    return dx < 420 && dx > this.w * 0.9 && cursor.y > this.y - this.h - 260;
  }

  private startCurious(): boolean {
    const cursor = this.cursor;
    if (!cursor || !this.rail) return false;
    this.speedFactor = 1.25;
    const stopShort = this.w * 0.9 + 24;
    const target = cursor.x > this.x ? cursor.x - stopShort : cursor.x + stopShort;
    const clampedTarget = clamp(target, this.rail.from, this.rail.to);
    const planned = this.planWalk(1, 5, clampedTarget);
    if (!planned) {
      this.walkTotalMs = 0;
      this.facing = cursor.x > this.x ? 1 : -1;
    }
    this.selector.remember('cursorCurious');
    if (this.cursor) this.cursor.still = this.lastFrame ?? 0;
    return this.machine.request('cursorCurious', {
      activeMs: Math.max(1800, this.walkTotalMs + 1200),
    });
  }

  // ── Per-state motion ───────────────────────────────────────────

  private update(dt: number): void {
    const m = this.machine;
    const state = m.state;
    const p = m.progress();
    this.moving = false;

    const walking =
      (state === 'walk' && m.phase === 'active') ||
      (state === 'encounterDino' && m.phase === 'active') ||
      (state === 'tripAndRecover' && m.phase === 'enter') ||
      (state === 'cursorCurious' && this.walkMs < this.walkTotalMs);
    if (walking && this.walkTotalMs > 0) {
      this.walkMs = Math.min(this.walkTotalMs, this.walkMs + dt);
      const k = this.walkMs / this.walkTotalMs;
      this.x = lerp(this.walkFrom, this.walkTo, k);
      this.gait = 0.25 + (this.walkMs / 1000 / (GAIT.stepSeconds * 2)) * this.speedFactor;
      this.moving = this.walkMs < this.walkTotalMs;
    }

    switch (state) {
      case 'arrive': {
        const k = easeOut(p);
        this.opacity = this.arrival === 'pop' ? k : 1;
        this.offsetY = this.arrival === 'rise' ? (1 - k) * this.h * 1.05 : (1 - k) * 10;
        break;
      }
      case 'leave': {
        const k = easeInOut(p);
        if (this.hurried) {
          this.opacity = 1 - k;
          this.offsetY = k * 12;
        } else if (this.anchor === 'left' || this.anchor === 'right' || this.anchor === 'top') {
          this.peekOffset(1 - k);
        } else if (this.anchor === 'floor') {
          this.offsetY = k * this.h * 1.05;
        } else {
          this.opacity = 1 - k;
          this.offsetY = k * 10;
        }
        break;
      }
      case 'peekSide':
      case 'peekTop': {
        const shown = m.phase === 'enter' ? easeOut(p) : m.phase === 'exit' ? 1 - easeInOut(p) : 1;
        this.peekOffset(shown);
        break;
      }
      case 'encounterBalloons': {
        if (m.phase === 'enter') {
          const k = easeInOut(p);
          this.offsetY = -(1 - k) * (this.y + this.h * 0.3);
          this.opacity = 1;
        } else this.offsetY = 0;
        break;
      }
      case 'drag': {
        this.swing = stepDrag(this.swing, this.dragDelta.dx, this.dragDelta.dy, dt);
        this.dragDelta = { dx: 0, dy: 0 };
        break;
      }
      case 'fall': {
        this.swing = stepDrag(this.swing, 0, 0, dt);
        if (this.faller && stepFall(this.faller, dt)) {
          this.x = this.faller.x;
          this.y = this.faller.y;
          this.impact = landingSquash(this.faller.vy);
          this.faller = null;
          const target = this.landingTarget;
          this.anchor = target?.rail.kind === 'ledge' ? 'ledge' : 'floor';
          this.rail = target?.rail ?? null;
          this.machine.finish();
          this.machine.request('land');
          this.spawn('dust', 0, 0, 3);
          this.sound('thump');
        } else if (this.faller) {
          this.x = this.faller.x;
          this.y = this.faller.y;
        }
        break;
      }
      default:
        break;
    }
    if (state !== 'drag' && state !== 'fall') this.swing = stepDrag(this.swing, 0, 0, dt);

    if (state === 'chaseButterfly') this.updateButterfly();
    else if (this.butterflyActive) this.hideButterfly();
  }

  /** 0 = fully outside the edge, 1 = fully peeking. */
  private peekOffset(shown: number): void {
    const spot = this.peek;
    if (!spot || !this.zoneInput) return;
    const { viewport, insets } = this.zoneInput;
    this.opacity = 1;
    if (spot.edge === 'top') {
      const target = insets.top + this.h * TOP_PEEK_VISIBLE - this.h;
      this.y = lerp(-this.h - 4, target, shown);
      this.offsetY = 0;
    } else if (spot.edge === 'left') {
      this.x = lerp(-this.w / 2 - 4, insets.left, shown);
    } else {
      this.x = lerp(viewport.width + this.w / 2 + 4, viewport.width - insets.right, shown);
    }
  }

  private onPhase(): void {
    const m = this.machine;
    const key = `${m.serial}:${m.phase}`;
    if (key === this.lastPhaseKey) return;
    this.lastPhaseKey = key;
    this.beat = 0;
    const state = m.state;
    const phase: Phase = m.phase;
    if (state === 'arrive' && phase === 'active') this.offsetY = this.arrival === 'rise' ? this.h : 10;
    if (state === 'tickle' && phase !== 'exit') {
      this.sound('giggle', this.variant % 3);
      this.spawn('sparkle', 0, -0.55, 3);
    }
    if (state === 'headPat' && phase !== 'exit') {
      this.sound('purr');
      this.spawn('heart', 0, -0.95, 1);
    }
    if (state === 'calmReact' && phase === 'enter') this.spawn('heart', 0, -0.95, 1, true);
    if (state === 'sneeze' && phase === 'active') {
      this.sound('sneeze');
      this.spawn('puff', -0.05, -0.5, 4);
    }
    if (state === 'somersault' && phase === 'active') this.sound('boing');
    if (state === 'somersault' && phase === 'exit') this.spawn('dust', 0, 0, 2);
    if (state === 'land' && phase === 'exit') this.impact = 0;
    if (state === 'wake' && phase === 'active') this.sound('yawn');
    if (state === 'sleep' && phase === 'enter') this.sound('yawn');
    if (state === 'celebrate' && phase === 'active') this.sound('pop');
    if (state === 'happyDance' && phase === 'active') this.sound('pop');
    if (state === 'wave' && phase === 'active') this.sound('purr');
    if (state === 'encounterBalloons' && phase === 'exit') this.releaseBalloons();
    if (state === 'chaseButterfly' && phase === 'enter') this.showButterfly();
    if (state === 'tripAndRecover' && phase === 'active') {
      this.moving = false;
    }
  }

  /** Recurring effects inside long states, on a beat counter. */
  private updateLife(dt: number): void {
    const m = this.machine;
    const state = m.state;
    this.beat += dt;
    if (state === 'eatBamboo' && m.phase === 'active' && m.phaseMs < 3600 && this.beat > 1200) {
      this.beat = 0;
      this.spawn('crumb', 0.08, -0.45, 3);
      this.sound('crunch', Math.floor(this.rng() * 3));
    }
    if (state === 'sleep' && m.phase === 'active' && this.beat > 2400) {
      this.beat = 0;
      this.spawn('zzz', 0.15, -0.85, 1);
    }
    if (state === 'celebrate' && m.phase === 'active' && this.beat > 900) {
      this.beat = 0;
      this.spawn('sparkle', 0, -0.8, 3);
    }
    if (state === 'tripAndRecover' && m.phase === 'active' && m.phaseMs > 650 && m.phaseMs - dt <= 650) {
      this.spawn('dust', 0, 0, 3);
      this.sound('thump');
    }
    if (state === 'chaseButterfly' && m.phase === 'active') {
      for (const at of [1200, 2600]) {
        if (m.phaseMs >= at + 150 && m.phaseMs - dt < at + 150) this.sound('boing');
      }
    }
    if (state === 'encounterDino' && m.phase === 'exit' && m.progress() > 0.6 && this.accessory === 'dino') {
      this.accessory = 'none';
      this.spawn('sparkle', 0, -0.85, 4);
      this.sound('pop');
    }

    // Blinks, ear twitches and glances.
    if (this.o.calm) return;
    const t = this.time;
    if (t >= this.nextBlink) {
      this.blinkAt = t;
      this.nextBlink = t + between(this.rng, 2400, 6000) + (this.rng() < 0.2 ? -2200 : 0);
    }
    if (t >= this.nextTwitch) {
      this.twitchAt = t;
      this.nextTwitch = t + between(this.rng, 5000, 11000);
    }
    if (t >= this.nextGlance) {
      this.nextGlance = t + between(this.rng, 1800, 4200);
      this.lookGoal = this.rng() < 0.4 ? { x: 0, y: 0 } : { x: between(this.rng, -1, 1), y: between(this.rng, -0.6, 0.6) };
    }
    const cursor = this.cursor;
    const now = this.lastFrame ?? 0;
    if (cursor && this.o.finePointer && now - cursor.at < 3000) {
      const headX = this.x;
      const headY = this.y - this.h * 0.65;
      const dx = (cursor.x - headX) * (this.facing === 1 ? -1 : 1);
      const dy = cursor.y - headY;
      const len = Math.max(60, Math.hypot(dx, dy));
      this.lookGoal = { x: clamp((dx / len) * 1.4, -1, 1), y: clamp((dy / len) * 1.4, -1, 1) };
    }
    const k = 1 - Math.exp(-dt / 90);
    this.look.x += (this.lookGoal.x - this.look.x) * k;
    this.look.y += (this.lookGoal.y - this.look.y) * k;
  }

  private onStateDone(state: MascotState): void {
    const anchor = this.anchor;
    if (state === 'leave' || state === 'peekSide' || state === 'peekTop') {
      this.offsetY = 0;
      this.anchor = 'off';
      this.machine.request('hidden', { force: true });
      if (this.queued?.spot) {
        const spot = this.queued.spot;
        this.queued = null;
        if (!this.startPeek(spot)) this.relocateAfter = (this.lastFrame ?? 0) + 600;
      } else if (state !== 'leave') {
        this.relocateAfter = (this.lastFrame ?? 0) + 700;
      }
      return;
    }
    if (state === 'arrive') {
      this.offsetY = 0;
      this.opacity = 1;
      this.machine.request('idle', { force: true });
      return;
    }
    if (state === 'encounterDino') this.accessory = 'none';
    if (anchor === 'left' || anchor === 'right' || anchor === 'top') {
      // A reaction while peeking: slip back out of sight afterwards.
      this.machine.request('leave', { force: true });
      return;
    }
    if (state === 'land' && this.zoneInput && !standingIsClear(this.zoneInput, this.x, this.y)) {
      this.machine.request('leave', { force: true });
      return;
    }
    this.machine.request('idle', { force: true });
  }

  // ── Input ──────────────────────────────────────────────────────

  private readonly onWindowInput = (): void => {
    this.lastInput = performance.now() || 1;
    if (this.machine.state === 'sleep') this.machine.request('wake');
  };

  private readonly onWindowPointerMove = (event: PointerEvent): void => {
    if (event.pointerType !== 'mouse') return;
    const now = this.lastFrame ?? 0;
    const previous = this.cursor;
    const moved = !previous || Math.hypot(event.clientX - previous.x, event.clientY - previous.y) > 12;
    this.cursor = {
      x: event.clientX,
      y: event.clientY,
      at: now,
      still: moved ? now : (previous?.still ?? now),
    };
    if (moved) this.lastInput = now || 1;
  };

  private readonly onPointerDown = (event: PointerEvent): void => {
    if (this.machine.state === 'hidden' || this.paused.size) return;
    if (event.button !== 0 && event.pointerType === 'mouse') return;
    event.preventDefault();
    event.stopPropagation();
    this.lastInput = performance.now() || 1;
    try {
      this.o.root.setPointerCapture(event.pointerId);
    } catch {
      // Synthetic or already-released pointer: recognition still works without capture.
    }
    for (const gesture of this.gestures.down(event.pointerId, event.clientX, event.clientY, performance.now()))
      this.onGesture(gesture);
    this.wakeLoop();
  };

  private readonly onPointerMove = (event: PointerEvent): void => {
    if (this.gestures.pointerId !== event.pointerId) return;
    event.preventDefault();
    for (const gesture of this.gestures.move(event.pointerId, event.clientX, event.clientY, performance.now()))
      this.onGesture(gesture);
  };

  private readonly onPointerUp = (event: PointerEvent): void => {
    if (this.gestures.pointerId !== event.pointerId) return;
    event.preventDefault();
    for (const gesture of this.gestures.up(event.pointerId, event.clientX, event.clientY, performance.now()))
      this.onGesture(gesture);
    try {
      this.o.root.releasePointerCapture(event.pointerId);
    } catch {
      // Already released.
    }
  };

  private readonly onPointerCancel = (): void => this.releaseGesture();
  private readonly onLostCapture = (event: PointerEvent): void => {
    if (this.gestures.pointerId === event.pointerId) this.releaseGesture();
  };

  private releaseGesture(): void {
    for (const gesture of this.gestures.cancel()) this.onGesture(gesture);
  }

  private readonly onWindowClick = (event: MouseEvent): void => {
    // Nothing under the panda may be clicked by the end of a drag.
    if (performance.now() < this.suppressClickUntil) {
      if (!this.o.root.contains(event.target as Node)) {
        event.preventDefault();
        event.stopPropagation();
      }
    }
  };

  private readonly onBlur = (): void => this.setPaused('blur', true);
  private readonly onFocus = (): void => this.setPaused('blur', false);
  private readonly onVisibility = (): void => this.setPaused('hidden', document.hidden);

  private readonly onKeyDown = (event: KeyboardEvent): void => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    if (event.repeat) return;
    this.lastInput = performance.now() || 1;
    this.wakeLoop();
    if (this.machine.state === 'sleep') {
      this.machine.request('wake');
      return;
    }
    if (this.o.calm) {
      this.machine.request('calmReact');
      return;
    }
    const cycle: MascotState[] = ['headPat', 'tickle', 'wave'];
    const next = cycle[this.keyboardTurn++ % cycle.length]!;
    if (next === 'tickle') this.variant = this.keyboardTurn;
    if (next === 'wave' && this.anchor !== 'floor' && this.anchor !== 'ledge') {
      this.machine.request('headPat');
      return;
    }
    if (!this.machine.request(next)) this.machine.request('headPat');
  };

  private zoneFor(clientX: number, clientY: number): Zone {
    const rect = this.o.root.getBoundingClientRect();
    const local = toRig(
      {
        x: clamp((clientX - rect.left) / Math.max(1, rect.width), 0, 1),
        y: clamp((clientY - rect.top) / Math.max(1, rect.height), 0, 1),
      },
      { flipX: this.facing === 1, upsideDown: this.rootRot === 180 },
    );
    return zoneAt(local, this.h, this.zoneMemory);
  }

  private onGesture(event: GestureEvent): void {
    const m = this.machine;
    const standing = this.anchor === 'floor' || this.anchor === 'ledge';
    switch (event.type) {
      case 'tap': {
        if (m.state === 'sleep') {
          m.request('wake');
          return;
        }
        if (this.o.calm) {
          m.request('calmReact');
          return;
        }
        const zone = this.zoneFor(event.x, event.y);
        this.lastTapZone = zone;
        this.setAttr('data-mascot-zone', zone);
        if (zone === 'belly') {
          this.variant = (this.variant + 1) % 3;
          m.request('tickle');
        } else if (zone === 'nose') m.request('sneeze');
        else m.request('headPat');
        return;
      }
      case 'multiTap':
        if (m.state === 'sleep') {
          m.request('wake');
          return;
        }
        if (this.o.calm) {
          m.request('calmReact');
          return;
        }
        if (standing) m.request('somersault');
        else m.request('headPat');
        return;
      case 'holdStart':
        if (this.o.calm || m.state === 'sleep') return;
        this.side = clamp((event.x - this.x) / Math.max(1, this.w / 2), -1, 1) * (this.facing === 1 ? -1 : 1);
        m.request('hugPointer');
        this.sound('purr');
        return;
      case 'holdEnd':
        if (m.state === 'hugPointer') m.finish();
        return;
      case 'dragStart':
        if (this.o.calm) return;
        if (m.request('drag')) {
          this.grab = { dx: event.x - this.x, dy: event.y - this.y };
          this.anchor = 'air';
          this.rootRot = 0;
          this.peek = null;
          this.offsetY = 0;
          this.opacity = 1;
          this.swing = newDragSwing();
          this.sound('boing');
        }
        return;
      case 'dragMove':
        if (m.state !== 'drag' || !this.zoneInput) return;
        this.moveCarried(event.x - this.grab.dx, event.y - this.grab.dy);
        this.dragDelta.dx += event.dx;
        this.dragDelta.dy += event.dy;
        return;
      case 'dragEnd':
        this.drop();
        return;
      case 'cancel':
        if (event.wasDragging) this.drop();
        else if (m.state === 'hugPointer') m.finish();
        return;
    }
  }

  private moveCarried(x: number, y: number): void {
    const vp = this.zoneInput?.viewport ?? { width: window.innerWidth, height: window.innerHeight };
    const insets = this.zoneInput?.insets ?? { top: 0, right: 0, bottom: 0, left: 0 };
    this.x = clamp(x, insets.left + this.w * 0.5, vp.width - insets.right - this.w * 0.5);
    this.y = clamp(y, insets.top + this.h + 2, vp.height - insets.bottom);
  }

  private drop(): void {
    if (this.machine.state !== 'drag') return;
    this.suppressClickUntil = performance.now() + 450;
    this.relayout();
    const vp = this.zoneInput?.viewport ?? { width: window.innerWidth, height: window.innerHeight };
    const floorY = vp.height - (this.zoneInput?.insets.bottom ?? 0);
    // Nowhere safe to stand: land on the floor anyway, then slip off the
    // screen (see onStateDone) rather than ever resting on a button.
    const target = landingFor(this.zones, this.x, this.y) ?? {
      x: this.x,
      y: floorY,
      rail: { y: floorY, from: this.x, to: this.x, kind: 'floor' as const },
    };
    this.landingTarget = target;
    this.machine.finish();
    this.faller = { x: this.x, y: this.y, vy: clamp(this.swing.vy * 0.25, -400, 600), targetX: target.x, floorY: target.y };
    this.facing = target.x >= this.x ? 1 : -1;
    this.machine.request('fall');
  }

  // ── Debug & test hooks ─────────────────────────────────────────

  trigger(state: MascotState): boolean {
    this.lastInput = performance.now() || 1;
    this.wakeLoop();
    if (state === 'peekSide' || state === 'peekTop' || state === 'walk' || state === 'tripAndRecover' ||
        state === 'chaseButterfly' || state === 'cursorCurious' || state === 'wave' || state === 'eatBamboo' ||
        state === 'happyDance') {
      if (this.machine.state !== 'idle') this.machine.request('idle', { force: true });
      if (state === 'cursorCurious') {
        const target = this.x + (this.x > window.innerWidth / 2 ? -1 : 1) * this.w * 2.5;
        this.cursor = { x: target, y: this.y - this.h / 2, at: this.lastFrame ?? 0, still: (this.lastFrame ?? 0) - 1000 };
      }
      return this.startAutonomous(state);
    }
    if (state === 'sleep') {
      if (this.machine.state !== 'idle') this.machine.request('idle', { force: true });
      return this.machine.request('sleep');
    }
    return this.machine.request(state, { force: state === 'celebrate' || state === 'idle' });
  }

  setAutonomy(on: boolean): void {
    this.autonomy = on;
  }

  encounter(kind: EncounterKind): void {
    this.pendingFirst = ENCOUNTER_STATE[kind];
    this.accessory = 'none';
    this.machine.request('leave', { force: true });
    this.relocateAfter = 0;
  }

  snapshot() {
    return {
      state: this.machine.state,
      phase: this.machine.phase,
      anchor: this.anchor,
      mode: this.zones.mode,
      x: this.x,
      y: this.y,
      width: this.w,
      height: this.h,
      facing: this.facing,
      accessory: this.accessory,
      paused: [...this.paused],
      history: [...this.selector.history],
      lastTapZone: this.lastTapZone,
      rails: this.zones.rails.length,
      peeks: this.zones.peeks.length,
      frames: this.stats.frames,
      transitions: this.stats.transitions,
      look: { ...this.look },
      calm: this.o.calm,
    };
  }

  // ── Effects ────────────────────────────────────────────────────

  private sound(name: MascotSound, variant = 0): void {
    if (this.o.calm && name !== 'purr') return;
    playMascotSound(name, variant);
  }

  /** Spawns `count` small particles at a point relative to the panda (fractions of its size). */
  private spawn(kind: 'zzz' | 'heart' | 'sparkle' | 'dust' | 'crumb' | 'puff', fx: number, fy: number, count: number, still = false): void {
    const layer = this.o.particles;
    const flip = this.rootRot === 180 ? -1 : 1;
    for (let i = 0; i < count; i++) {
      while (layer.childElementCount >= MAX_PARTICLES) layer.firstElementChild?.remove();
      const el = document.createElement('span');
      el.className = `${s.particle} ${s[kind] ?? ''}`;
      el.setAttribute('aria-hidden', 'true');
      if (kind === 'zzz') el.textContent = 'z';
      if (kind === 'heart') el.textContent = '♥';
      if (kind === 'sparkle') el.textContent = i % 2 ? '✧' : '✦';
      const x0 = this.x + fx * this.w * (this.facing === 1 ? -1 : 1) + between(this.rng, -6, 6);
      const y0 = this.y + this.offsetY + flip * fy * this.h + between(this.rng, -4, 4);
      layer.appendChild(el);
      const spread = (i - (count - 1) / 2) * 14;
      const lift = kind === 'dust' ? -10 : kind === 'crumb' ? 26 : -46;
      const keyframes: Keyframe[] = still
        ? [
            { transform: `translate(${x0}px, ${y0}px) scale(1)`, opacity: 0 },
            { transform: `translate(${x0}px, ${y0}px) scale(1)`, opacity: 1, offset: 0.2 },
            { transform: `translate(${x0}px, ${y0}px) scale(1)`, opacity: 0 },
          ]
        : [
            { transform: `translate(${x0}px, ${y0}px) scale(0.6)`, opacity: 0 },
            { transform: `translate(${x0 + spread * 0.4}px, ${y0 + lift * 0.3}px) scale(1)`, opacity: 1, offset: 0.25 },
            {
              transform: `translate(${x0 + spread + (kind === 'zzz' ? 18 : 0)}px, ${y0 + lift}px) scale(${kind === 'dust' || kind === 'puff' ? 1.6 : 0.9})`,
              opacity: 0,
            },
          ];
      const animation = el.animate(keyframes, {
        duration: kind === 'zzz' ? 2200 : kind === 'heart' ? 1300 : 800 + i * 60,
        easing: 'ease-out',
        fill: 'forwards',
      });
      animation.onfinish = () => el.remove();
      animation.oncancel = () => el.remove();
    }
  }

  private releaseBalloons(): void {
    const layer = this.o.particles;
    const holder = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    holder.setAttribute('viewBox', '-40 -110 80 110');
    holder.setAttribute('class', s.looseBalloons ?? '');
    holder.setAttribute('aria-hidden', 'true');
    holder.innerHTML =
      `<path class="${s.string}" d="M0 0 C-6 -20 -14 -36 -16 -56 M0 0 C6 -24 14 -40 18 -62"/>` +
      `<ellipse class="${s.balloonPink}" cx="-19" cy="-78" rx="19" ry="23"/>` +
      `<ellipse class="${s.balloonBlue}" cx="21" cy="-86" rx="19" ry="23"/>`;
    layer.appendChild(holder);
    const scale = this.h / VIEW_H;
    const x0 = this.x + (this.facing === 1 ? 1 : -1) * 0 - 40;
    const y0 = this.y - this.h * 0.95 - 110 * scale + 20;
    const animation = holder.animate(
      [
        { transform: `translate(${x0}px, ${y0}px) scale(${scale})`, opacity: 1 },
        { transform: `translate(${x0 + 30}px, ${y0 - window.innerHeight * 0.9}px) scale(${scale}) rotate(8deg)`, opacity: 0.9 },
      ],
      { duration: 3200, easing: 'ease-in', fill: 'forwards' },
    );
    animation.onfinish = () => holder.remove();
    animation.oncancel = () => holder.remove();
  }

  private showButterfly(): void {
    this.butterflyActive = true;
    this.o.butterfly.style.display = '';
  }

  private hideButterfly(): void {
    this.butterflyActive = false;
    this.o.butterfly.style.display = 'none';
  }

  private updateButterfly(): void {
    if (!this.butterflyActive) this.showButterfly();
    const m = this.machine;
    const vw = this.zoneInput?.viewport.width ?? window.innerWidth;
    const fromLeft = this.x > vw / 2;
    const elapsed = m.stateMs;
    const headX = this.x;
    const headY = this.y - this.h * 1.05;
    let bx: number;
    let by: number;
    if (elapsed < 1100) {
      const k = easeInOut(elapsed / 1100);
      bx = lerp(fromLeft ? -30 : vw + 30, headX + (fromLeft ? -40 : 40), k);
      by = lerp(headY - 120, headY, k) + Math.sin(elapsed / 140) * 10;
    } else if (elapsed < 4300) {
      const t = (elapsed - 1100) / 1000;
      bx = headX + Math.sin(t * 2.1) * this.w * 0.55;
      by = headY - 10 + Math.sin(t * 4.2) * 18;
    } else {
      const k = easeInOut(Math.min(1, (elapsed - 4300) / 1600));
      const t = (elapsed - 1100) / 1000;
      bx = lerp(headX + Math.sin(t * 2.1) * this.w * 0.55, fromLeft ? vw + 40 : -40, k);
      by = lerp(headY - 10, headY - 260, k) + Math.sin(elapsed / 140) * 10;
    }
    const flap = 0.35 + 0.65 * Math.abs(Math.sin(elapsed / 55));
    this.o.butterfly.style.transform = `translate3d(${bx - 17}px, ${by - 15}px, 0)`;
    this.o.butterfly.querySelectorAll('[data-wing]').forEach((wing) => {
      wing.setAttribute('transform', `translate(17 15) scale(${flap.toFixed(2)} 1) translate(-17 -15)`);
    });
    // Eyes follow the butterfly.
    const dx = (bx - headX) * (this.facing === 1 ? -1 : 1);
    const dy = by - (this.y - this.h * 0.65);
    const len = Math.max(40, Math.hypot(dx, dy));
    this.lookGoal = { x: clamp((dx / len) * 1.5, -1, 1), y: clamp((dy / len) * 1.5, -1, 1) };
  }

  // ── Rendering ──────────────────────────────────────────────────

  private setAttr(name: string, value: string): void {
    if (this.lastAttrs.get(name) === value) return;
    this.lastAttrs.set(name, value);
    this.o.root.setAttribute(name, value);
  }

  private applyHidden(hidden: boolean): void {
    if (hidden) this.o.root.setAttribute('data-hidden', '');
    else this.o.root.removeAttribute('data-hidden');
  }

  private render(dt = 0): void {
    const m = this.machine;
    const state = m.state;
    const blinkT = this.blinkAt >= 0 ? (this.time - this.blinkAt) / 150 : 2;
    const ctx: PoseContext = {
      time: this.time,
      phase: m.phase,
      progress: m.progress(),
      stateMs: m.stateMs,
      phaseMs: m.phaseMs,
      gait: this.gait,
      moving: this.moving,
      variant: this.variant,
      look: this.look,
      blink: blinkT < 1 ? Math.sin(Math.PI * blinkT) : 0,
      earTwitch: this.twitchAt >= 0 && this.time - this.twitchAt < 320 ? Math.sin((Math.PI * (this.time - this.twitchAt)) / 320) : 0,
      tilt: this.swing.tilt.value,
      limbs: this.swing.limbs.value,
      impact: this.impact,
      side: this.side,
    };
    let pose = poseFor(state, ctx);
    if (this.o.calm) {
      pose = { ...NEUTRAL, eyes: pose.eyes, mouth: pose.mouth, blush: pose.blush };
    }
    if (this.blendFrom) {
      this.blendMs += dt;
      const k = this.blendMs / this.blendLength;
      if (k >= 1) this.blendFrom = null;
      else pose = blendPose(this.blendFrom, pose, easeInOut(k));
    }
    this.lastPose = pose;

    const hidden = state === 'hidden' || this.anchor === 'off';
    this.applyHidden(hidden);

    // Shadow stays on the floor below the panda.
    const scale = this.h / VIEW_H;
    let heightPx = 0;
    if (state === 'drag' || state === 'fall') {
      const floor = this.landingTarget?.y ?? landingFor(this.zones, this.x, this.y)?.y ?? this.y;
      heightPx = Math.max(0, floor - this.y);
    }
    const shadow = shadowFor(heightPx - pose.bodyY * scale, this.h);
    const showShadow = this.anchor !== 'top' && this.anchor !== 'left' && this.anchor !== 'right' && state !== 'encounterBalloons';
    applyPose(this.o.svg, pose, {
      shadowY: heightPx / scale,
      shadowScale: shadow.scale,
      shadowOpacity: showShadow ? shadow.opacity : state === 'encounterBalloons' && m.phase !== 'enter' ? 1 : 0,
      accessory: this.accessory,
    });

    const mirror = this.facing === 1 && this.rootRot !== 180 ? -1 : 1;
    const transform =
      `translate3d(${(this.x - this.w / 2).toFixed(1)}px, ${(this.y - this.h + this.offsetY).toFixed(1)}px, 0)` +
      (this.rootRot ? ` rotate(${this.rootRot}deg)` : '') +
      (mirror === -1 ? ' scaleX(-1)' : '');
    if (transform !== this.lastRootTransform) {
      this.lastRootTransform = transform;
      this.o.root.style.transform = transform;
    }
    const opacity = hidden ? '0' : this.opacity.toFixed(2);
    if (this.o.root.style.opacity !== opacity) this.o.root.style.opacity = opacity;

    this.setAttr('data-mascot-state', state);
    this.setAttr('data-mascot-phase', m.phase);
    this.setAttr('data-mascot-anchor', this.anchor);
    this.setAttr('data-mascot-accessory', this.accessory);
    this.setAttr('data-mascot-facing', this.facing === 1 ? 'right' : 'left');
    if (this.o.debug) this.setAttr('data-mascot-x', this.x.toFixed(1));
    // Reachable by keyboard only while visible.
    this.setAttr('tabindex', hidden ? '-1' : '0');
  }
}
