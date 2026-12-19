/**
 * Unit tests for the panda's pure modules: run with `npm run test:unit`.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRng } from '../../src/mascot/engine/prng.ts';
import {
  ALLOWED,
  AUTONOMOUS,
  BehaviorSelector,
  MascotMachine,
  PRIORITY,
  STATES,
  TIMING,
  idlePauseMs,
  sleepAfterMs,
  type AutonomousState,
} from '../../src/mascot/engine/stateMachine.ts';
import {
  GAIT,
  MAX_LIMB,
  MAX_TILT,
  clamp,
  gaitAt,
  landingSquash,
  newDragSwing,
  shadowFor,
  stepDrag,
  stepFall,
  stepSpring,
} from '../../src/mascot/engine/physics.ts';
import { LEG_LENGTH } from '../../src/mascot/engine/geometry.ts';
import {
  computeZones,
  freeAlong,
  intersects,
  landingFor,
  standingIsClear,
  standingRect,
  type Obstacle,
  type ZoneInput,
} from '../../src/mascot/engine/safeZones.ts';
import { GestureRecognizer, HOLD_MS, SOMERSAULT_COOLDOWN } from '../../src/mascot/engine/gestures.ts';
import { DETAILED_MIN_HEIGHT, noseTargetPx, toRig, zoneAt } from '../../src/mascot/engine/hitZones.ts';
import { ENCOUNTER_COOLDOWN_MS, rollEncounter, STORAGE_KEY } from '../../src/mascot/engine/encounters.ts';
import { NEUTRAL, blendPose, poseFor, sanitizePose, type PoseContext } from '../../src/mascot/engine/poses.ts';

// ── PRNG ─────────────────────────────────────────────────────────

test('seeded PRNG is deterministic and in [0, 1)', () => {
  const a = createRng(42);
  const b = createRng(42);
  for (let i = 0; i < 500; i++) {
    const value = a();
    assert.equal(value, b());
    assert.ok(value >= 0 && value < 1);
  }
  assert.notEqual(createRng(1)(), createRng(2)());
});

// ── State machine ────────────────────────────────────────────────

test('every state has timing, priority and a transition list', () => {
  for (const state of STATES) {
    assert.ok(TIMING[state], state);
    assert.equal(typeof PRIORITY[state], 'number');
    assert.ok(ALLOWED[state].length > 0, `${state} has exits`);
    for (const target of ALLOWED[state]) assert.ok(STATES.includes(target), `${state} → ${target}`);
  }
  assert.ok(AUTONOMOUS.length >= 9);
});

test('behaviors run enter → active → exit and then report completion', () => {
  const machine = new MascotMachine();
  assert.ok(machine.request('idle', { force: true }));
  assert.ok(machine.request('wave'));
  assert.equal(machine.phase, 'enter');
  const { enter, active, exit } = TIMING.wave;
  let done = false;
  let seen = new Set<string>();
  for (let t = 0; t < enter + active + exit + 100 && !done; t += 16) {
    seen.add(machine.phase);
    done = machine.tick(16);
  }
  assert.ok(done);
  assert.deepEqual([...seen].sort(), ['active', 'enter', 'exit']);
  seen = new Set();
});

test('ticks are clamped so a background tab cannot skip whole behaviors', () => {
  const machine = new MascotMachine();
  machine.request('idle', { force: true });
  machine.request('wave');
  machine.tick(10_000);
  assert.equal(machine.phase, 'enter');
  assert.ok(machine.phaseMs <= 50);
});

test('interactions interrupt autonomous behaviors, not the other way round', () => {
  const machine = new MascotMachine();
  machine.request('idle', { force: true });
  assert.ok(machine.request('eatBamboo'));
  assert.ok(machine.request('tickle'), 'a tap interrupts eating');
  assert.equal(machine.request('wave'), false, 'autonomous cannot interrupt a reaction');
  assert.ok(machine.request('drag'), 'drag outranks everything');
  assert.equal(machine.request('tickle'), false, 'no tickle mid-drag');
  assert.equal(machine.request('idle'), false, 'drag only leaves through fall');
  machine.finish();
  assert.ok(machine.request('fall'));
  machine.finish();
  assert.ok(machine.request('land'));
});

test('a somersault always finishes: taps during it are refused', () => {
  const machine = new MascotMachine();
  machine.request('idle', { force: true });
  assert.ok(machine.request('somersault'));
  assert.equal(machine.request('somersault'), false);
  assert.equal(machine.request('tickle'), false);
  assert.equal(machine.request('headPat'), false);
  let done = false;
  for (let i = 0; i < 200 && !done; i++) done = machine.tick(16);
  assert.ok(done);
  assert.ok(machine.request('idle'));
});

test('sleeping wakes on interaction and drag, never straight into a reaction', () => {
  const machine = new MascotMachine();
  machine.request('idle', { force: true });
  assert.ok(machine.request('sleep'));
  assert.equal(machine.request('tickle'), false);
  assert.ok(machine.request('wake'));
});

test('transitions notify listeners and mark interruptions', () => {
  const machine = new MascotMachine();
  const log: string[] = [];
  machine.onTransition(({ from, to, interrupted }) => log.push(`${from}>${to}${interrupted ? '!' : ''}`));
  machine.request('idle', { force: true });
  machine.request('happyDance');
  machine.tick(400);
  machine.request('headPat');
  assert.deepEqual(log, ['hidden>idle', 'idle>happyDance', 'happyDance>headPat!']);
});

test('selector never repeats the last three behaviors', () => {
  const selector = new BehaviorSelector(createRng(7), 3);
  const all = AUTONOMOUS.map((state) => ({ state, weight: 1 }));
  const picks: AutonomousState[] = [];
  for (let i = 0; i < 300; i++) picks.push(selector.pick(all)!);
  for (let i = 3; i < picks.length; i++) {
    assert.ok(!picks.slice(i - 3, i).includes(picks[i]!), `repeat at ${i}: ${picks.slice(i - 3, i + 1).join(',')}`);
  }
});

test('selector respects zero weights and falls back to the oldest when all are recent', () => {
  const selector = new BehaviorSelector(createRng(3), 3);
  for (let i = 0; i < 50; i++) {
    const pick = selector.pick([
      { state: 'walk', weight: 0 },
      { state: 'wave', weight: 1 },
      { state: 'happyDance', weight: 1 },
    ]);
    assert.notEqual(pick, 'walk');
  }
  const single = new BehaviorSelector(createRng(3), 3);
  assert.equal(single.pick([{ state: 'wave', weight: 1 }]), 'wave');
  assert.equal(single.pick([{ state: 'wave', weight: 1 }]), 'wave', 'still answers when only recent options exist');
  assert.equal(single.pick([]), null);
});

test('pacing: calm pauses of 6–14 s and dozing after 25–40 s', () => {
  const rng = createRng(11);
  for (let i = 0; i < 200; i++) {
    const pause = idlePauseMs(rng);
    assert.ok(pause >= 6000 && pause <= 14000);
    const sleep = sleepAfterMs(rng);
    assert.ok(sleep >= 25000 && sleep <= 40000);
  }
});

// ── Physics ──────────────────────────────────────────────────────

test('walk cycle keeps the stance foot planted: zero sliding, zero hovering', () => {
  const speed = GAIT.stride / GAIT.stepSeconds; // rig units / s
  const dtPhase = 0.0005;
  for (let phase = 0.01; phase < 0.48; phase += dtPhase) {
    // Left foot is in stance for phase ∈ [0, 0.5).
    const bodyX = -speed * phase * GAIT.stepSeconds * 2; // walking towards −x
    const nextBodyX = -speed * (phase + dtPhase) * GAIT.stepSeconds * 2;
    const a = gaitAt(phase);
    const b = gaitAt(phase + dtPhase);
    assert.ok(a.left.stance && b.left.stance);
    // Forward is −x: the world sole position is bodyX − footX.
    const worldA = bodyX - a.left.footX;
    const worldB = nextBodyX - b.left.footX;
    assert.ok(Math.abs(worldA - worldB) < 1e-9, `slide at phase ${phase.toFixed(3)}: ${worldA - worldB}`);
    // Height of the planted sole below the hip equals the leg length minus the bob.
    const soleY = a.bob + Math.sqrt(LEG_LENGTH ** 2 - a.left.footX ** 2);
    assert.ok(Math.abs(soleY - LEG_LENGTH) < 1e-9, 'sole stays on the ground');
    assert.equal(a.left.lift, 0);
  }
});

test('the swinging foot lifts and returns; legs alternate', () => {
  const g = gaitAt(0.75);
  assert.ok(!g.left.stance && g.right.stance);
  assert.ok(g.left.lift > 0);
  assert.equal(gaitAt(0.5).left.lift, 0);
});

test('drag pendulum stays bounded for absurd input and never produces NaN', () => {
  let swing = newDragSwing();
  const rng = createRng(5);
  for (let i = 0; i < 2000; i++) {
    const wild = (rng() - 0.5) * 1e6;
    swing = stepDrag(swing, i % 97 === 0 ? NaN : wild, i % 89 === 0 ? Infinity : -wild, i % 50 === 0 ? 0 : 16);
    for (const value of [swing.tilt.value, swing.limbs.value, swing.vx, swing.vy]) assert.ok(Number.isFinite(value));
    assert.ok(Math.abs(swing.tilt.value) <= MAX_TILT + 1e-9);
    assert.ok(Math.abs(swing.limbs.value) <= MAX_LIMB + 1e-9);
  }
  for (let i = 0; i < 400; i++) swing = stepDrag(swing, 0, 0, 16);
  assert.ok(Math.abs(swing.tilt.value) < 1, 'settles back when the finger stops');
});

test('springs settle and clamp', () => {
  let spring = { value: 0, velocity: 0 };
  for (let i = 0; i < 300; i++) spring = stepSpring(spring, 10, 16);
  assert.ok(Math.abs(spring.value - 10) < 0.05);
  spring = stepSpring({ value: NaN, velocity: NaN }, 3, 16, { min: -1, max: 1 });
  assert.ok(Number.isFinite(spring.value) && spring.value <= 1);
});

test('falls land exactly on the floor and on the safe column', () => {
  const faller = { x: 100, y: 0, vy: 0, targetX: 160, floorY: 500 };
  let landed = false;
  for (let i = 0; i < 400 && !landed; i++) landed = stepFall(faller, 16);
  assert.ok(landed);
  assert.equal(faller.y, 500);
  assert.ok(Math.abs(faller.x - 160) < 3);
  assert.equal(stepFall({ x: 0, y: 0, vy: 0, targetX: 0, floorY: 10 }, 1e9), false, 'dt is clamped');
});

test('squash, shadow and clamp helpers stay in range', () => {
  assert.ok(landingSquash(1e9) <= 0.28);
  assert.ok(landingSquash(0) > 0);
  assert.deepEqual(shadowFor(0, 100), { scale: 1, opacity: 1 });
  const high = shadowFor(1e6, 100);
  assert.ok(high.scale >= 0.35 && high.opacity >= 0.15);
  assert.equal(clamp(NaN, 0, 10), 5);
});

// ── Safe zones ───────────────────────────────────────────────────

const size = { width: 100, height: 120 };
const base = (obstacles: Obstacle[], viewport = { width: 800, height: 600 }): ZoneInput => ({
  viewport,
  insets: { top: 0, right: 0, bottom: 0, left: 0 },
  obstacles,
  size,
  margin: 8,
});

test('an empty screen is fully roamable along the floor', () => {
  const zones = computeZones(base([]));
  assert.equal(zones.mode, 'roam');
  const floor = zones.rails.find((rail) => rail.kind === 'floor');
  assert.ok(floor);
  assert.equal(floor.y, 600);
  assert.ok(floor.from >= 50 && floor.to <= 750);
});

test('no rail position ever touches a protected rectangle', () => {
  const rng = createRng(99);
  for (let round = 0; round < 60; round++) {
    const obstacles: Obstacle[] = [];
    for (let i = 0; i < 12; i++) {
      const left = rng() * 760;
      const top = rng() * 560;
      obstacles.push({ left, top, right: left + 20 + rng() * 200, bottom: top + 20 + rng() * 120, ledge: rng() < 0.5 });
    }
    const input = base(obstacles);
    const zones = computeZones(input);
    for (const rail of zones.rails) {
      for (let k = 0; k <= 10; k++) {
        const x = rail.from + ((rail.to - rail.from) * k) / 10;
        const rect = standingRect(x, rail.y, size);
        for (const obstacle of obstacles) assert.ok(!intersects(rect, obstacle, 7.5), `overlap in round ${round}`);
        assert.ok(standingIsClear(input, x, rail.y));
      }
    }
    for (const peek of zones.peeks) for (const obstacle of obstacles) assert.ok(!intersects(peek.visible, obstacle, 7.5));
  }
});

test('buttons along the bottom split the floor rail', () => {
  const zones = computeZones(base([{ left: 300, top: 520, right: 500, bottom: 590 }]));
  const floors = zones.rails.filter((rail) => rail.kind === 'floor');
  assert.equal(floors.length, 2);
  for (const rail of floors) assert.ok(rail.to <= 300 - 58 || rail.from >= 500 + 58);
});

test('the panda may stand on a card, but not on a paragraph', () => {
  const card = { left: 100, top: 400, right: 500, bottom: 560, ledge: true };
  const text = { left: 520, top: 400, right: 780, bottom: 420 };
  const zones = computeZones(base([card, text]));
  const ledges = zones.rails.filter((rail) => rail.kind === 'ledge');
  assert.equal(ledges.length, 1);
  assert.equal(ledges[0]!.y, 392);
  assert.ok(ledges[0]!.from >= 100 && ledges[0]!.to <= 500);
});

test('illustrations are stages, not walls', () => {
  const picture = { left: 20, top: 100, right: 370, bottom: 280, stage: true };
  const zones = computeZones(base([picture, { left: 0, top: 300, right: 390, bottom: 844 }], { width: 390, height: 844 }));
  const stage = zones.rails.find((rail) => rail.kind === 'ledge');
  assert.ok(stage, 'a rail along the bottom of the picture');
  assert.equal(stage.y, 272);
  assert.ok(stage.from >= 20 + 50 && stage.to <= 370 - 50);
});

test('a crowded landscape phone falls back to peek-only or tucks away', () => {
  const viewport = { width: 568, height: 320 };
  const crowded = computeZones({
    ...base([{ left: 0, top: 0, right: 568, bottom: 320 }], viewport),
    size: { width: 73, height: 88 },
  });
  assert.equal(crowded.mode, 'tucked');
  assert.equal(crowded.parking, null);
  const narrow = computeZones({
    ...base([{ left: 60, top: 0, right: 508, bottom: 320 }], viewport),
    size: { width: 73, height: 88 },
  });
  assert.notEqual(narrow.mode, 'roam');
});

test('safe-area insets are respected', () => {
  const input = { ...base([]), insets: { top: 40, right: 30, bottom: 34, left: 30 } };
  const zones = computeZones(input);
  const floor = zones.rails.find((rail) => rail.kind === 'floor')!;
  assert.equal(floor.y, 566);
  assert.ok(floor.from >= 30 + 50 && floor.to <= 800 - 30 - 50);
  for (const peek of zones.peeks) if (peek.edge === 'top') assert.ok(peek.visible.left >= 30);
});

test('a drop lands on the nearest free spot at or below the finger', () => {
  const zones = computeZones(base([{ left: 300, top: 480, right: 500, bottom: 600 }]));
  const landing = landingFor(zones, 400, 300);
  assert.ok(landing);
  assert.ok(landing.x <= 300 - 58 || landing.x >= 500 + 58);
  const free = freeAlong(base([]), 600);
  assert.equal(free.length, 1);
});

// ── Gestures ─────────────────────────────────────────────────────

test('tap, hold and drag are told apart', () => {
  const g = new GestureRecognizer();
  g.down(1, 10, 10, 0);
  assert.deepEqual(g.up(1, 12, 11, 120).map((e) => e.type), ['tap']);

  g.down(2, 10, 10, 1000);
  assert.deepEqual(g.poll(1000 + HOLD_MS + 1).map((e) => e.type), ['holdStart']);
  assert.deepEqual(g.up(2, 10, 10, 2000).map((e) => e.type), ['holdEnd']);

  g.down(3, 10, 10, 3000);
  assert.deepEqual(g.move(3, 14, 10, 3010).map((e) => e.type), [], 'small jitter is not a drag');
  assert.deepEqual(g.move(3, 30, 10, 3020).map((e) => e.type), ['dragStart', 'dragMove']);
  assert.deepEqual(g.up(3, 40, 10, 3100).map((e) => e.type), ['dragEnd']);
});

test('rapid taps give one somersault and then respect the cooldown', () => {
  const g = new GestureRecognizer();
  const types: string[] = [];
  let t = 0;
  for (let i = 0; i < 12; i++) {
    g.down(i, 0, 0, t);
    types.push(...g.up(i, 0, 0, t + 40).map((e) => e.type));
    t += 120;
  }
  assert.equal(types.filter((type) => type === 'multiTap').length, 1, types.join(','));
  t += SOMERSAULT_COOLDOWN;
  for (let i = 0; i < 3; i++) {
    g.down(100 + i, 0, 0, t);
    types.push(...g.up(100 + i, 0, 0, t + 40).map((e) => e.type));
    t += 120;
  }
  assert.equal(types.filter((type) => type === 'multiTap').length, 2);
});

test('a second finger is ignored and cancel always recovers', () => {
  const g = new GestureRecognizer();
  g.down(1, 0, 0, 0);
  assert.deepEqual(g.down(2, 0, 0, 5), []);
  g.move(1, 50, 0, 10);
  const cancel = g.cancel();
  assert.deepEqual(cancel, [{ type: 'cancel', wasDragging: true, wasHolding: false }]);
  assert.equal(g.pointerId, null);
  assert.deepEqual(g.cancel(), []);
});

// ── Hit zones ────────────────────────────────────────────────────

test('detailed zones on large pandas, simplified halves on small ones', () => {
  assert.ok(noseTargetPx(DETAILED_MIN_HEIGHT) >= 34);
  const memory = { upperTaps: 0 };
  assert.equal(zoneAt({ x: 100, y: 101 }, 176, memory), 'nose');
  assert.equal(zoneAt({ x: 70, y: 50 }, 176, memory), 'head');
  assert.equal(zoneAt({ x: 100, y: 180 }, 176, memory), 'belly');
  const small = { upperTaps: 0 };
  const upper = [1, 2, 3, 4, 5, 6].map(() => zoneAt({ x: 100, y: 60 }, 117, small));
  assert.deepEqual(upper, ['head', 'head', 'nose', 'head', 'head', 'nose']);
  assert.equal(zoneAt({ x: 100, y: 200 }, 117, small), 'belly');
});

test('hit points are mapped back through mirror and half-turn', () => {
  assert.deepEqual(toRig({ x: 0.25, y: 0.5 }, { flipX: true }), { x: 150, y: 120 });
  assert.deepEqual(toRig({ x: 0.25, y: 0.25 }, { upsideDown: true }), { x: 150, y: 180 });
});

// ── Rare encounters ──────────────────────────────────────────────

class MemoryStorage {
  data = new Map<string, string>();
  getItem(key: string) {
    return this.data.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    this.data.set(key, value);
  }
}

test('encounters are rare, cooled down, varied and forceable', () => {
  const rng = createRng(1234);
  let hits = 0;
  for (let i = 0; i < 4000; i++) {
    if (rollEncounter({ rng, now: 0, storage: new MemoryStorage() })) hits++;
  }
  const rate = hits / 4000;
  assert.ok(rate > 0.06 && rate < 0.12, `rate ${rate}`);

  const storage = new MemoryStorage();
  const forced = rollEncounter({ rng, now: 1000, storage, force: 'dino' });
  assert.equal(forced, 'dino');
  assert.match(storage.getItem(STORAGE_KEY)!, /dino/);
  const always = () => 0;
  assert.equal(rollEncounter({ rng: always, now: 2000, storage }), null, 'cooldown');
  const next = rollEncounter({ rng: always, now: 1000 + ENCOUNTER_COOLDOWN_MS + 1, storage });
  assert.ok(next && next !== 'dino', 'never the same prop twice in a row');
  storage.setItem(STORAGE_KEY, '{broken');
  assert.doesNotThrow(() => rollEncounter({ rng: always, now: 0, storage }));
});

// ── Poses ────────────────────────────────────────────────────────

const ctx = (over: Partial<PoseContext> = {}): PoseContext => ({
  time: 1234,
  phase: 'active',
  progress: 0.5,
  stateMs: 600,
  phaseMs: 400,
  gait: 0.3,
  moving: true,
  variant: 1,
  look: { x: 0.3, y: -0.2 },
  blink: 0,
  earTwitch: 0,
  tilt: 5,
  limbs: -10,
  impact: 0.2,
  side: 0.5,
  ...over,
});

test('every state produces a finite, sane pose in every phase', () => {
  for (const state of STATES) {
    for (const phase of ['enter', 'active', 'exit'] as const) {
      for (const progress of [0, 0.3, 1]) {
        const pose = poseFor(state, ctx({ phase, progress, phaseMs: progress * 2000 }));
        for (const [key, value] of Object.entries(pose)) {
          if (typeof value === 'number') assert.ok(Number.isFinite(value), `${state}.${phase}.${key}`);
        }
        assert.ok(pose.sx > 0.5 && pose.sy > 0.5, `${state} squash`);
      }
    }
  }
});

test('pose blending is continuous and sanitising removes NaN', () => {
  const a = poseFor('idle', ctx());
  const b = poseFor('wave', ctx());
  const mid = blendPose(a, b, 0.5);
  assert.ok(Math.abs(mid.armR - (a.armR + b.armR) / 2) < 1e-9);
  assert.equal(blendPose(a, b, 0).armR, a.armR);
  const clean = sanitizePose({ ...NEUTRAL, armL: NaN, sx: 9 });
  assert.equal(clean.armL, NEUTRAL.armL);
  assert.equal(clean.sx, 1.4);
});

test('sitting keeps both soles on the ground', () => {
  const pose = poseFor('eatBamboo', ctx({ phaseMs: 4000, phase: 'active' }));
  for (const angle of [pose.legL, pose.legR]) {
    const soleY = 196 + pose.bodyY + LEG_LENGTH * Math.cos((angle * Math.PI) / 180);
    // Breathing scales the body slightly; allow a fraction of a unit.
    assert.ok(Math.abs(soleY - 232) < 1.2, `sole at ${soleY}`);
  }
  assert.ok(pose.legL > 0 && pose.legR < 0, 'feet splay outwards');
});
