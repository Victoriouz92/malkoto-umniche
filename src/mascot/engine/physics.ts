import { LEG_LENGTH } from './geometry';

/**
 * Small, framework-free physics for the panda.
 *
 * Every function clamps its inputs and outputs and refuses NaN, because a
 * toddler flinging a finger across a tablet produces values no designer
 * imagined, and a mascot that spins off into infinity is worse than none.
 */

export const MAX_DT = 50;

export const clamp = (value: number, min: number, max: number): number =>
  Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : (min + max) / 2;

export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

export const easeInOut = (t: number): number => {
  const x = clamp(t, 0, 1);
  return x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2;
};
export const easeOut = (t: number): number => 1 - (1 - clamp(t, 0, 1)) ** 3;
export const easeIn = (t: number): number => clamp(t, 0, 1) ** 3;

/** Clamp a frame delta so a backgrounded tab can never produce a giant jump. */
export const safeDt = (dt: number): number => clamp(dt, 0, MAX_DT);

// ── Walk cycle ───────────────────────────────────────────────────

/**
 * Stride-locked gait.
 *
 * During stance each foot moves backwards relative to the hip at exactly
 * the body's forward speed, so its world position does not change: no
 * sliding and no moonwalking. The hip drops as the stance leg tilts
 * (an inverted pendulum), which keeps the planted sole on the ground and
 * gives the natural bob for free.
 */
export const GAIT = {
  /** Foot travel per step, in rig units. */
  stride: 26,
  /** Seconds for one step (half a full cycle). */
  stepSeconds: 0.4,
  /** Foot lift at the top of the swing, in rig units. */
  lift: 7,
};

/** Forward speed in rig units per second implied by the gait. */
export const walkSpeed = (): number => GAIT.stride / GAIT.stepSeconds;

export type LegPose = {
  /** Rotation about the hip in degrees; positive swings the foot forward. */
  angle: number;
  /** Vertical lift of the foot during swing (rig units, positive = up). */
  lift: number;
  /** Horizontal offset of the sole from directly under the hip. */
  footX: number;
  stance: boolean;
};

export type Gait = { left: LegPose; right: LegPose; bob: number };

function leg(phase: number): LegPose {
  const half = GAIT.stride / 2;
  const p = ((phase % 1) + 1) % 1;
  if (p < 0.5) {
    // Stance: linear from front (+half) to back (−half), locked to body speed.
    const footX = half - (p / 0.5) * GAIT.stride;
    return {
      footX,
      lift: 0,
      angle: (Math.asin(clamp(footX / LEG_LENGTH, -1, 1)) * 180) / Math.PI,
      stance: true,
    };
  }
  // Swing: eased from back to front, lifted in an arc.
  const s = (p - 0.5) / 0.5;
  const footX = -half + easeInOut(s) * GAIT.stride;
  return {
    footX,
    lift: Math.sin(Math.PI * s) * GAIT.lift,
    angle: (Math.asin(clamp(footX / LEG_LENGTH, -1, 1)) * 180) / Math.PI,
    stance: false,
  };
}

/**
 * Gait at a given cycle phase (0–1 for one full left+right cycle).
 * `bob` is how far the hips sink (rig units, positive = down) so the
 * stance sole stays exactly on the ground.
 */
export function gaitAt(phase: number): Gait {
  const left = leg(phase);
  const right = leg(phase + 0.5);
  const stance = left.stance ? left : right;
  const bob = LEG_LENGTH - Math.sqrt(Math.max(0, LEG_LENGTH ** 2 - stance.footX ** 2));
  return { left, right, bob };
}

// ── Springs ──────────────────────────────────────────────────────

export type Spring = { value: number; velocity: number };

/**
 * A damped spring towards `target`, integrated with semi-implicit Euler in
 * fixed sub-steps for stability. Acceleration, speed and position are all
 * clamped.
 */
export function stepSpring(
  spring: Spring,
  target: number,
  dtMs: number,
  {
    stiffness = 90,
    damping = 12,
    maxAccel = 4000,
    maxSpeed = 600,
    min = -Infinity,
    max = Infinity,
  }: Partial<{
    stiffness: number;
    damping: number;
    maxAccel: number;
    maxSpeed: number;
    min: number;
    max: number;
  }> = {},
): Spring {
  let { value, velocity } = spring;
  if (!Number.isFinite(value)) value = Number.isFinite(target) ? target : 0;
  if (!Number.isFinite(velocity)) velocity = 0;
  const goal = Number.isFinite(target) ? target : value;
  const total = safeDt(dtMs) / 1000;
  const steps = Math.max(1, Math.ceil(total / 0.008));
  const h = total / steps;
  for (let i = 0; i < steps; i++) {
    const accel = clamp(stiffness * (goal - value) - damping * velocity, -maxAccel, maxAccel);
    velocity = clamp(velocity + accel * h, -maxSpeed, maxSpeed);
    value += velocity * h;
    if (value < min) {
      value = min;
      velocity = Math.max(0, velocity);
    } else if (value > max) {
      value = max;
      velocity = Math.min(0, velocity);
    }
  }
  return { value, velocity };
}

// ── Dragging ─────────────────────────────────────────────────────

export type DragSwing = {
  /** Body tilt in degrees, positive = clockwise. */
  tilt: Spring;
  /** Limb lag (degrees) layered on top of the tilt for arms, legs and tail. */
  limbs: Spring;
  /** Smoothed pointer velocity, px/s. */
  vx: number;
  vy: number;
};

export const MAX_TILT = 32;
export const MAX_LIMB = 55;

export const newDragSwing = (): DragSwing => ({
  tilt: { value: 0, velocity: 0 },
  limbs: { value: 0, velocity: 0 },
  vx: 0,
  vy: 0,
});

/**
 * Pendulum response to being carried. A sideways pull makes the hanging
 * body trail behind the finger; the limbs trail a little more and settle a
 * little later. All angles are strictly bounded.
 */
export function stepDrag(swing: DragSwing, dx: number, dy: number, dtMs: number): DragSwing {
  const dt = Math.max(1, safeDt(dtMs));
  const seconds = dt / 1000;
  const k = 1 - Math.exp(-seconds * 14);
  const vx = clamp(lerp(swing.vx, clamp(dx / seconds, -4000, 4000), k), -3000, 3000);
  const vy = clamp(lerp(swing.vy, clamp(dy / seconds, -4000, 4000), k), -3000, 3000);
  const tiltTarget = clamp(-vx * 0.022, -MAX_TILT, MAX_TILT);
  const tilt = stepSpring(swing.tilt, tiltTarget, dt, {
    stiffness: 70,
    damping: 9,
    maxAccel: 2600,
    maxSpeed: 320,
    min: -MAX_TILT,
    max: MAX_TILT,
  });
  const limbTarget = clamp(-vx * 0.035 + vy * 0.01, -MAX_LIMB, MAX_LIMB);
  const limbs = stepSpring(swing.limbs, limbTarget, dt, {
    stiffness: 45,
    damping: 6,
    maxAccel: 3000,
    maxSpeed: 420,
    min: -MAX_LIMB,
    max: MAX_LIMB,
  });
  return { tilt, limbs, vx, vy };
}

// ── Falling ──────────────────────────────────────────────────────

export const GRAVITY = 2600; // px/s²
export const MAX_FALL_SPEED = 1700;

export type Faller = { x: number; y: number; vy: number; targetX: number; floorY: number };

/** Advances a fall. Returns `true` on touchdown. */
export function stepFall(faller: Faller, dtMs: number): boolean {
  const s = safeDt(dtMs) / 1000;
  faller.vy = clamp(faller.vy + GRAVITY * s, -MAX_FALL_SPEED, MAX_FALL_SPEED);
  faller.y += faller.vy * s;
  // Glide sideways onto the safe landing column while falling.
  faller.x += clamp((faller.targetX - faller.x) * Math.min(1, s * 9), -900 * s, 900 * s);
  if (faller.y >= faller.floorY) {
    faller.y = faller.floorY;
    faller.x = Math.abs(faller.x - faller.targetX) < 2 ? faller.targetX : faller.x;
    return true;
  }
  return false;
}

/** Squash amount (0–0.28) for a landing at the given speed. */
export const landingSquash = (speed: number): number =>
  clamp(Math.abs(speed) / 1700, 0.04, 1) * 0.28;

/** Volume-preserving-ish squash & stretch scale pair. */
export function squash(amount: number): { sx: number; sy: number } {
  const a = clamp(amount, -0.3, 0.35);
  return { sx: 1 + a * 0.65, sy: 1 - a };
}

/** Ground shadow: shrinks and fades as the panda rises. */
export function shadowFor(heightPx: number, sizePx: number): { scale: number; opacity: number } {
  const h = clamp(heightPx / Math.max(1, sizePx), 0, 3);
  return { scale: clamp(1 - h * 0.35, 0.35, 1), opacity: clamp(1 - h * 0.45, 0.15, 1) };
}
