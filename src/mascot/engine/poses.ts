import type { MascotState, Phase } from './stateMachine';
import { clamp, easeInOut, easeOut, gaitAt, lerp } from './physics';
import { LEG_LENGTH } from './geometry';

/**
 * Poses: pure functions from (state, phase, progress, time) to joint values.
 *
 * Conventions (rig units and degrees):
 *   • arms: 0 hangs down, positive raises the arm outwards/up, negative
 *     brings the paw inwards across the body;
 *   • legs: positive swings the foot "forward", which in the rig is −x
 *     (the rig's natural side view faces left; the root mirrors it);
 *   • ears: positive flops the ear outwards;
 *   • `turn` 0 = facing the child, 1 = three-quarter view in the walking
 *     direction (features shift, the far arm moves behind the body).
 */
export type Eyes = 'open' | 'happy' | 'closed' | 'wide' | 'squeeze';
export type Mouth = 'smile' | 'grin' | 'o' | 'chew' | 'yawn' | 'flat';
export type Prop = 'none' | 'bamboo' | 'balloons';

export type Pose = {
  /** World angle of a held prop (degrees, 0 = pointing down), independent of the arm. */
  propAngle: number;
  bodyX: number;
  bodyY: number;
  rot: number;
  spin: number;
  sx: number;
  sy: number;
  torso: number;
  headRot: number;
  headX: number;
  headY: number;
  earL: number;
  earR: number;
  armL: number;
  armR: number;
  legL: number;
  legR: number;
  liftL: number;
  liftR: number;
  tail: number;
  lookX: number;
  lookY: number;
  lid: number;
  blush: number;
  nose: number;
  mouthOpen: number;
  turn: number;
  eyes: Eyes;
  mouth: Mouth;
  prop: Prop;
};

export const NEUTRAL: Pose = {
  propAngle: -40,
  bodyX: 0,
  bodyY: 0,
  rot: 0,
  spin: 0,
  sx: 1,
  sy: 1,
  torso: 0,
  headRot: 0,
  headX: 0,
  headY: 0,
  earL: 0,
  earR: 0,
  armL: 10,
  armR: 10,
  legL: 0,
  legR: 0,
  liftL: 0,
  liftR: 0,
  tail: 0,
  lookX: 0,
  lookY: 0,
  lid: 0,
  blush: 0,
  nose: 1,
  mouthOpen: 0,
  turn: 0,
  eyes: 'open',
  mouth: 'smile',
  prop: 'none',
};

const NUMERIC = Object.keys(NEUTRAL).filter(
  (key) => typeof NEUTRAL[key as keyof Pose] === 'number',
) as (keyof Pose)[];

/** Cross-fade between two poses; discrete features switch half-way. */
export function blendPose(a: Pose, b: Pose, t: number): Pose {
  const k = clamp(t, 0, 1);
  const out = { ...(k < 0.5 ? a : b) } as Record<string, unknown>;
  for (const key of NUMERIC) {
    const from = a[key] as number;
    const to = b[key] as number;
    out[key] = from + (to - from) * k;
  }
  return out as Pose;
}

/** Keeps every number finite and in a sane range. */
export function sanitizePose(pose: Pose): Pose {
  const out = { ...pose } as Record<string, unknown>;
  for (const key of NUMERIC) {
    const value = pose[key] as number;
    const fallback = NEUTRAL[key] as number;
    out[key] = Number.isFinite(value) ? clamp(value, -720, 720) : fallback;
  }
  out['sx'] = clamp(pose.sx, 0.6, 1.4);
  out['sy'] = clamp(pose.sy, 0.6, 1.4);
  out['lid'] = clamp(pose.lid, 0, 1);
  out['blush'] = clamp(pose.blush, 0, 1);
  out['turn'] = clamp(pose.turn, -1, 1);
  out['lookX'] = clamp(pose.lookX, -1, 1);
  out['lookY'] = clamp(pose.lookY, -1, 1);
  return out as Pose;
}

export type PoseContext = {
  /** Global animation clock, ms. */
  time: number;
  phase: Phase;
  /** 0–1 through the phase (0 for open-ended phases). */
  progress: number;
  /** ms since the state began. */
  stateMs: number;
  /** ms since the current phase began. */
  phaseMs: number;
  /** Walk cycle position, 0–1 per full cycle. */
  gait: number;
  /** Is the body actually travelling right now (walk, trot, dino stroll)? */
  moving: boolean;
  variant: number;
  look: { x: number; y: number };
  blink: number;
  earTwitch: number;
  /** Drag pendulum angles (degrees). */
  tilt: number;
  limbs: number;
  /** Landing squash amount. */
  impact: number;
  /** −1…1: which side the pointer is on, for hugs. */
  side: number;
};

const wave = (time: number, periodMs: number, phase = 0) =>
  Math.sin((time / periodMs) * Math.PI * 2 + phase);

/** Sitting: legs splay out and the hips drop exactly enough to stay grounded. */
function sit(pose: Pose, amount: number): void {
  const a = clamp(amount, 0, 1);
  if (a <= 0) return;
  const angle = 62 * a;
  // Feet splay outwards: the left sole towards −x, the right towards +x.
  pose.legL = lerp(pose.legL, angle, a);
  pose.legR = lerp(pose.legR, -angle, a);
  pose.bodyY += LEG_LENGTH * (1 - Math.cos((angle * Math.PI) / 180));
  pose.tail += 18 * a;
}

function breathe(pose: Pose, time: number, period = 3200, depth = 1): void {
  const b = wave(time, period);
  pose.sy *= 1 + 0.014 * depth * b;
  pose.sx *= 1 - 0.007 * depth * b;
  pose.headY += 0.9 * depth * b;
  pose.armL += 1.5 * depth * b;
  pose.armR += 1.5 * depth * b;
  pose.tail += 5 * wave(time, 2100);
}

function walkPose(pose: Pose, ctx: PoseContext, speed = 1): void {
  const gait = gaitAt(ctx.gait);
  pose.legL = gait.left.angle;
  pose.legR = gait.right.angle;
  pose.liftL = gait.left.lift;
  pose.liftR = gait.right.lift;
  pose.bodyY += gait.bob;
  // Arms swing against the legs; the head stays level and calm.
  pose.armL = 8 - gait.left.angle * 0.9 * speed;
  pose.armR = 8 + gait.left.angle * 0.9 * speed;
  pose.torso = 3;
  pose.headRot = -1.5 * Math.sin(ctx.gait * Math.PI * 4);
  pose.tail = 10 * Math.sin(ctx.gait * Math.PI * 2);
  pose.turn = 1;
  pose.earL = 3 * Math.sin(ctx.gait * Math.PI * 4 - 0.8);
  pose.earR = pose.earL;
}

/** One hop: anticipation squash → airborne arc → landing squash, over `t` 0–1. */
function hop(pose: Pose, t: number, height = 22): void {
  if (t <= 0 || t >= 1) return;
  if (t < 0.2) {
    const k = easeInOut(t / 0.2);
    pose.sy *= 1 - 0.14 * k;
    pose.sx *= 1 + 0.09 * k;
    pose.armL -= 10 * k;
    pose.armR -= 10 * k;
  } else if (t < 0.8) {
    const k = (t - 0.2) / 0.6;
    pose.bodyY -= Math.sin(Math.PI * k) * height;
    pose.sy *= 1 + 0.08 * Math.sin(Math.PI * k);
    pose.sx *= 1 - 0.05 * Math.sin(Math.PI * k);
    pose.legL += 10 * Math.sin(Math.PI * k);
    pose.legR -= 10 * Math.sin(Math.PI * k);
  } else {
    const k = Math.sin(Math.PI * ((t - 0.8) / 0.2));
    pose.sy *= 1 - 0.12 * k;
    pose.sx *= 1 + 0.08 * k;
  }
}

/** Enter/exit envelope: 0 → 1 during enter, 1 while active, 1 → 0 during exit. */
function envelope(ctx: PoseContext): number {
  if (ctx.phase === 'enter') return easeInOut(ctx.progress);
  if (ctx.phase === 'exit') return 1 - easeInOut(ctx.progress);
  return 1;
}

export function poseFor(state: MascotState, ctx: PoseContext): Pose {
  const pose: Pose = { ...NEUTRAL };
  const t = ctx.time;
  const env = envelope(ctx);
  const ms = ctx.phaseMs;

  // Life underneath everything: breathing, blinking, glancing around.
  breathe(pose, t);
  pose.lid = ctx.blink;
  pose.lookX = ctx.look.x;
  pose.lookY = ctx.look.y;
  pose.earL += ctx.earTwitch * 14;
  pose.earR += ctx.earTwitch * -4;

  switch (state) {
    case 'hidden':
    case 'idle':
    case 'arrive':
    case 'leave':
      if (ctx.moving) walkPose(pose, ctx);
      break;

    case 'walk':
      walkPose(pose, ctx);
      pose.turn = ctx.phase === 'active' ? 1 : env;
      break;

    case 'encounterDino':
      if (ctx.moving) walkPose(pose, ctx);
      pose.mouth = 'grin';
      pose.blush = 0.3;
      break;

    case 'cursorCurious': {
      if (ctx.moving) walkPose(pose, ctx, 1.2);
      pose.headRot += 12 * env * (ctx.look.x >= 0 ? 1 : -1);
      pose.earL += 6 * env;
      pose.eyes = 'wide';
      pose.mouth = 'o';
      pose.mouthOpen = 0.4;
      break;
    }

    case 'peekSide':
      pose.rot = 10 * env * (ctx.variant % 2 ? -1 : 1);
      pose.headRot = 8 * wave(t, 1800) * env;
      pose.armL = 10 + 55 * env;
      pose.earL += 10 * Math.max(0, wave(t, 700)) * env;
      pose.earR += 10 * Math.max(0, wave(t, 700, 1.4)) * env;
      pose.mouth = 'grin';
      break;

    case 'peekTop':
      // Hanging upside down: in rig space "down" for the paws is up.
      pose.armL = lerp(10, 165, env) + 8 * wave(t, 1300);
      pose.armR = lerp(10, 165, env) + 8 * wave(t, 1300, 1.2);
      pose.earL += 18 * env + 8 * wave(t, 900);
      pose.earR += 18 * env + 8 * wave(t, 900, 2);
      pose.tail += 20 * env;
      pose.mouth = 'grin';
      pose.blush = 0.3 * env;
      break;

    case 'wave': {
      const raise = env;
      pose.armR = lerp(10, 148, raise) + (ctx.phase === 'active' ? 16 * wave(ms, 420) : 0);
      pose.headRot = 6 * raise;
      pose.mouth = 'grin';
      pose.blush = 0.35 * raise;
      pose.earR += 6 * raise;
      break;
    }

    case 'eatBamboo': {
      if (ctx.phase === 'enter') {
        sit(pose, easeOut(ctx.progress));
        pose.prop = ctx.progress > 0.35 ? 'bamboo' : 'none';
        pose.armR = lerp(10, -40, easeInOut(ctx.progress));
      } else if (ctx.phase === 'active') {
        sit(pose, 1);
        pose.prop = 'bamboo';
        if (ms < 3600) {
          const bite = (Math.sin((ms / 1200) * Math.PI * 2 - Math.PI / 2) + 1) / 2;
          pose.armR = lerp(-60, -128, bite);
          pose.armL = lerp(-20, -48, bite);
          pose.mouth = 'chew';
          pose.mouthOpen = bite > 0.7 ? 0.35 + 0.65 * Math.abs(Math.sin(ms / 85)) : 0.2;
          pose.headRot = -4 * bite;
          pose.eyes = bite > 0.75 ? 'happy' : 'open';
        } else {
          const rub = (ms - 3600) / 1600;
          pose.armR = -30;
          pose.armL = -42 + 12 * Math.sin(rub * Math.PI * 6);
          pose.eyes = 'happy';
          pose.mouth = 'smile';
          pose.blush = 0.5;
          pose.headRot = 5 * Math.sin(rub * Math.PI * 3);
        }
      } else {
        const k = easeInOut(ctx.progress);
        sit(pose, 1 - k);
        pose.prop = ctx.progress < 0.45 ? 'bamboo' : 'none';
        pose.armR = lerp(-30, 10, k);
        pose.armL = lerp(-42, 150, Math.sin(Math.PI * k));
        pose.eyes = ctx.progress < 0.6 ? 'happy' : 'open';
        pose.blush = 0.5 * (1 - k);
      }
      break;
    }

    case 'tripAndRecover': {
      if (ctx.phase === 'enter') {
        walkPose(pose, ctx);
        break;
      }
      if (ctx.phase === 'exit') {
        // Hop back up from sitting.
        const p = ctx.progress;
        sit(pose, 1 - easeInOut(Math.min(1, p / 0.45)));
        hop(pose, p, 10);
        pose.eyes = p > 0.5 ? 'happy' : 'open';
        break;
      }
      if (ms < 350) {
        const k = easeOut(ms / 350);
        walkPose(pose, { ...ctx, gait: ctx.gait });
        pose.rot = -16 * k;
        pose.armL = lerp(pose.armL, 125, k);
        pose.armR = lerp(pose.armR, 135, k);
        pose.eyes = 'wide';
        pose.mouth = 'o';
        pose.mouthOpen = 0.6;
      } else if (ms < 700) {
        const k = easeInOut((ms - 350) / 350);
        sit(pose, k);
        pose.rot = -16 * (1 - k);
        pose.armL = lerp(125, 70, k);
        pose.armR = lerp(135, 70, k);
        pose.eyes = 'wide';
        pose.mouth = 'o';
      } else if (ms < 1100) {
        const k = Math.sin(Math.PI * Math.min(1, (ms - 700) / 260));
        sit(pose, 1);
        pose.sy *= 1 - 0.2 * k;
        pose.sx *= 1 + 0.13 * k;
        pose.armL = 40;
        pose.armR = 40;
        pose.eyes = ms < 900 ? 'squeeze' : 'open';
        pose.mouth = 'flat';
      } else if (ms < 2300) {
        sit(pose, 1);
        const left = ms < 1700;
        const k = Math.sin(Math.PI * ((ms - (left ? 1100 : 1700)) / 600));
        pose.headRot = (left ? -11 : 11) * k;
        pose.lookX = (left ? -1 : 1) * k;
        pose.blush = 0.6;
        pose.mouth = 'flat';
        pose.armL = 12;
        pose.armR = 12;
      } else {
        sit(pose, 1);
        const brush = Math.sin(((ms - 2300) / 150) * Math.PI);
        pose.armL = -28 + 16 * brush;
        pose.armR = -28 - 16 * brush;
        pose.blush = 0.4;
        pose.mouth = 'smile';
        pose.lookY = 0.6;
      }
      break;
    }

    case 'chaseButterfly': {
      pose.eyes = 'wide';
      pose.headRot = 8 * ctx.look.x - 6 * Math.max(0, -ctx.look.y);
      pose.mouth = 'o';
      pose.mouthOpen = 0.3;
      if (ctx.phase === 'active') {
        for (const start of [1200, 2600]) {
          if (ms >= start && ms < start + 720) {
            const hopT = (ms - start) / 720;
            hop(pose, hopT, 24);
            const up = Math.sin(Math.PI * clamp((hopT - 0.15) / 0.7, 0, 1));
            pose.armL = lerp(pose.armL, 150, up);
            pose.armR = lerp(pose.armR, 160, up);
            pose.mouth = 'grin';
          }
        }
        if (ms > 3500) {
          pose.eyes = 'happy';
          pose.mouth = 'grin';
          pose.armR = lerp(10, 120, easeInOut(Math.min(1, (ms - 3500) / 400))) + 14 * wave(ms, 400);
        }
      } else if (ctx.phase === 'exit') {
        pose.eyes = 'happy';
        pose.mouth = 'smile';
        pose.blush = 0.3 * (1 - ctx.progress);
      }
      break;
    }

    case 'sleep': {
      if (ctx.phase === 'enter') {
        if (ms < 1400) {
          const k = Math.sin(Math.PI * (ms / 1400));
          pose.armL = lerp(10, 160, k);
          pose.armR = lerp(10, 160, k);
          pose.sy *= 1 + 0.05 * k;
          pose.mouth = 'yawn';
          pose.mouthOpen = k;
          pose.eyes = 'squeeze';
          pose.headRot = -6 * k;
        } else {
          const k = easeInOut((ms - 1400) / 1200);
          sit(pose, k);
          pose.headRot = 12 * k;
          pose.headY += 5 * k;
          pose.armL = lerp(10, -36, k);
          pose.armR = lerp(10, -36, k);
          pose.eyes = 'closed';
          pose.earL += 10 * k;
          pose.earR += 10 * k;
        }
      } else {
        sit(pose, 1);
        breathe(pose, t, 4600, 2);
        pose.headRot = 12 + 2 * wave(t, 4600);
        pose.headY += 5;
        pose.armL = -36;
        pose.armR = -36;
        pose.eyes = 'closed';
        pose.lid = 0;
        pose.earL += 10;
        pose.earR += 10;
        pose.lookX = 0;
        pose.lookY = 0;
        pose.mouth = 'smile';
      }
      break;
    }

    case 'wake': {
      const p = ctx.phase === 'active' ? ctx.progress : 1;
      sit(pose, 1 - easeInOut(clamp((p - 0.35) / 0.65, 0, 1)));
      const stretch = Math.sin(Math.PI * clamp(p / 0.8, 0, 1));
      pose.armL = lerp(-36, 160, stretch);
      pose.armR = lerp(-36, 160, stretch);
      pose.mouth = p < 0.5 ? 'yawn' : 'smile';
      pose.mouthOpen = p < 0.5 ? Math.sin(Math.PI * p * 2) * 0.7 : 0;
      pose.eyes = p < 0.3 ? 'closed' : p < 0.55 ? 'squeeze' : 'open';
      break;
    }

    case 'happyDance': {
      const beat = wave(ms, 800);
      pose.rot = 8 * beat * env;
      pose.bodyX = 3 * beat * env;
      pose.armL = lerp(10, 125 + 30 * beat, env);
      pose.armR = lerp(10, 125 - 30 * beat, env);
      pose.tail += 22 * wave(ms, 400) * env;
      pose.eyes = 'happy';
      pose.mouth = 'grin';
      pose.blush = 0.35 * env;
      if (ctx.phase === 'active') hop(pose, (ms % 650) / 650, 8);
      break;
    }

    case 'celebrate': {
      pose.eyes = 'happy';
      pose.mouth = 'grin';
      pose.blush = 0.5 * env;
      if (ctx.phase === 'enter') {
        pose.sy *= 1 - 0.12 * ctx.progress;
        pose.sx *= 1 + 0.08 * ctx.progress;
        pose.armL = lerp(10, -10, ctx.progress);
        pose.armR = lerp(10, -10, ctx.progress);
      } else if (ctx.phase === 'active') {
        const t3 = (ms % 900) / 900;
        hop(pose, t3, 26);
        const up = Math.sin(Math.PI * clamp((t3 - 0.1) / 0.8, 0, 1));
        pose.armL = lerp(60, 165, up);
        pose.armR = lerp(60, 165, up);
        pose.tail += 25 * wave(ms, 450);
        pose.earL += 8 * up;
        pose.earR += 8 * up;
      } else {
        pose.armL = lerp(60, 10, ctx.progress);
        pose.armR = lerp(60, 10, ctx.progress);
      }
      break;
    }

    case 'encounterBalloons': {
      pose.prop = ctx.phase === 'exit' && ctx.progress > 0.25 ? 'none' : 'balloons';
      const float = ctx.phase === 'enter';
      pose.armR = ctx.phase === 'exit' ? lerp(150, 120, ctx.progress) + 14 * wave(ms, 420) : 150 + 4 * wave(t, 1500);
      pose.legL = float ? 8 * wave(t, 900) : 0;
      pose.legR = float ? -8 * wave(t, 900, 1) : 0;
      pose.bodyY += float ? 0 : -2 * wave(t, 1500);
      pose.eyes = ctx.phase === 'active' ? 'happy' : 'open';
      pose.mouth = 'grin';
      pose.blush = 0.35;
      pose.lookY = ctx.phase === 'exit' ? -1 : pose.lookY;
      break;
    }

    case 'encounterCool': {
      pose.armL = lerp(10, -32, env);
      pose.torso = -4 * env;
      pose.rot = 3 * env;
      pose.armR = lerp(10, 112, env) + (ctx.phase === 'active' ? 6 * wave(ms, 900) : 0);
      pose.headRot = 9 * env;
      pose.mouth = 'grin';
      pose.blush = 0.2 * env;
      break;
    }

    // ── Reactions to the child ───────────────────────────────────

    case 'tickle': {
      const decay = ctx.phase === 'exit' ? 1 - ctx.progress : 1 - Math.min(1, ctx.stateMs / 1700) * 0.6;
      pose.eyes = 'happy';
      pose.mouth = 'grin';
      pose.blush = env;
      if (ctx.variant % 3 === 0) {
        pose.rot = 7 * wave(ms, 170) * decay * env;
        pose.armL = -40 * env;
        pose.armR = -40 * env;
        pose.headRot = 6 * wave(ms, 340) * env;
      } else if (ctx.variant % 3 === 1) {
        const kick = wave(ms, 200);
        pose.legL = 24 * kick * decay * env;
        pose.legR = -24 * kick * decay * env;
        pose.liftL = Math.max(0, 6 * kick) * env;
        pose.liftR = Math.max(0, -6 * kick) * env;
        pose.bodyY -= 4 * env;
        pose.armL = 70 * env;
        pose.armR = 70 * env;
      } else {
        pose.rot = 10 * wave(ms, 400) * decay * env;
        pose.headRot = -8 * wave(ms, 400) * env;
        pose.armL = -30 * env;
        pose.armR = 50 * env + 10 * wave(ms, 200);
        pose.tail += 30 * wave(ms, 300) * env;
      }
      break;
    }

    case 'sneeze': {
      if (ctx.phase === 'enter') {
        const k = easeInOut(ctx.progress);
        pose.headRot = -12 * k;
        pose.headY -= 4 * k;
        pose.nose = 1 + 0.25 * k + 0.05 * Math.sin(ms / 30);
        pose.eyes = ctx.progress > 0.4 ? 'squeeze' : 'open';
        pose.mouth = 'o';
        pose.mouthOpen = k;
        pose.sy *= 1 + 0.04 * k;
      } else if (ctx.phase === 'active') {
        const k = Math.sin(Math.PI * ctx.progress);
        pose.headRot = 12 * k;
        pose.headY += 6 * k;
        pose.eyes = 'closed';
        pose.mouth = 'grin';
        pose.earL += 26 * k;
        pose.earR += 26 * k;
        pose.sy *= 1 - 0.08 * k;
        pose.armL = 30;
        pose.armR = 30;
      } else {
        const k = ctx.progress;
        pose.armR = lerp(30, -150, Math.sin(Math.PI * Math.min(1, k * 1.15)));
        pose.headRot = 4 * Math.sin(ms / 70) * (1 - k);
        pose.nose = 1 + 0.08 * Math.max(0, Math.sin(ms / 60)) * (1 - k);
        pose.eyes = k < 0.2 ? 'squeeze' : 'open';
        pose.blush = 0.35 * (1 - k);
        pose.earL += 26 * (1 - easeOut(k));
        pose.earR += 26 * (1 - easeOut(k));
      }
      break;
    }

    case 'headPat':
      pose.eyes = 'happy';
      pose.mouth = 'smile';
      pose.blush = 0.65 * env;
      pose.earL += (10 + 10 * wave(ms, 200)) * env;
      pose.earR += (10 + 10 * wave(ms, 200, 1.5)) * env;
      pose.headRot = 6 * env;
      pose.headY += 2.5 * env;
      pose.sy *= 1 - 0.03 * env;
      pose.tail += 16 * wave(ms, 350) * env;
      break;

    case 'calmReact':
      pose.eyes = 'happy';
      pose.mouth = 'smile';
      pose.blush = env;
      break;

    case 'somersault': {
      if (ctx.phase === 'enter') {
        const k = easeInOut(ctx.progress);
        pose.sy *= 1 - 0.16 * k;
        pose.sx *= 1 + 0.1 * k;
        pose.armL = lerp(10, -20, k);
        pose.armR = lerp(10, -20, k);
        pose.eyes = 'wide';
      } else if (ctx.phase === 'active') {
        const k = ctx.progress;
        pose.bodyY -= Math.sin(Math.PI * k) * 42;
        pose.spin = 360 * easeInOut(k);
        pose.armL = 60;
        pose.armR = 60;
        pose.legL = -20;
        pose.legR = 20;
        pose.eyes = 'squeeze';
        pose.mouth = 'grin';
      } else {
        const k = Math.sin(Math.PI * ctx.progress);
        pose.sy *= 1 - 0.16 * k;
        pose.sx *= 1 + 0.1 * k;
        pose.armL = 70 * (1 - ctx.progress) + 10;
        pose.armR = 70 * (1 - ctx.progress) + 10;
        pose.eyes = 'happy';
        pose.mouth = 'grin';
        pose.blush = 0.4;
      }
      break;
    }

    case 'hugPointer':
      pose.torso = -7 * ctx.side * env;
      pose.rot = -4 * ctx.side * env;
      pose.armL = lerp(10, -62, env) + 3 * wave(t, 1600);
      pose.armR = lerp(10, -62, env) + 3 * wave(t, 1600, 1);
      pose.headRot = -8 * ctx.side * env;
      pose.eyes = 'happy';
      pose.mouth = 'smile';
      pose.blush = 0.8 * env;
      pose.tail += 18 * wave(t, 500) * env;
      break;

    case 'drag':
    case 'fall': {
      const dangle = ctx.limbs;
      // Hanging from the finger: swing about the middle, not the feet.
      pose.spin = ctx.tilt;
      pose.sy *= state === 'fall' ? 1.05 : 1.04;
      pose.sx *= 0.98;
      pose.legL = dangle * 0.8 + 6 * wave(t, 700);
      pose.legR = dangle * 0.8 - 6 * wave(t, 700, 1.3);
      pose.armL = (state === 'fall' ? 140 : 55) + dangle * 0.6;
      pose.armR = (state === 'fall' ? 140 : 55) - dangle * 0.6;
      pose.tail = -dangle * 0.9 - 10;
      pose.earL += 8 + dangle * 0.2;
      pose.earR += 8 - dangle * 0.2;
      const surprised = state === 'fall' || ctx.stateMs < 600;
      pose.eyes = surprised ? 'wide' : 'happy';
      pose.mouth = surprised ? 'o' : 'grin';
      pose.mouthOpen = 0.6;
      pose.blush = 0.3;
      break;
    }

    case 'land': {
      const p = ctx.phase === 'active' ? ctx.progress : 1;
      const k = Math.max(0, 1 - p * 3.2);
      pose.sy *= 1 - ctx.impact * k;
      pose.sx *= 1 + ctx.impact * 0.65 * k;
      if (p > 0.3 && ctx.phase === 'active') {
        const brush = Math.sin(((ms - 270) / 140) * Math.PI);
        pose.armL = -26 + 14 * brush;
        pose.armR = -26 - 14 * brush;
        pose.lookY = 0.7;
      } else {
        pose.armL = 60 * k + 10;
        pose.armR = 60 * k + 10;
      }
      pose.eyes = p < 0.25 ? 'squeeze' : 'happy';
      pose.mouth = 'smile';
      break;
    }
  }
  return sanitizePose(pose);
}
