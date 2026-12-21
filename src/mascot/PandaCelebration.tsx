import { useEffect, useRef } from 'react';
import { activeProfile, useApp } from '@/core/store/app';
import { PandaRig } from './PandaRig';
import { applyPose } from './rigPose';
import { MascotMachine } from './engine/stateMachine';
import { NEUTRAL, blendPose, poseFor, type Pose } from './engine/poses';
import { noteCelebration } from './celebrationBus';
import s from './mascot.module.css';

const HAPPY: Pose = { ...NEUTRAL, eyes: 'happy', mouth: 'grin', blush: 0.5, armL: 120, armR: 120 };

/**
 * The level-completion dance, performed by the same rig that lives in the
 * menus. Silent, about three seconds, and continuing never depends on it
 * finishing. With reduced motion it is a still, smiling panda.
 */
export function PandaCelebration({ small = false }: { small?: boolean }) {
  const outfit = useApp(state=>activeProfile(state)?.companion);
  const svg = useRef<SVGSVGElement>(null);
  const reducedSetting = useApp((state) => state.settings.reducedMotion);

  useEffect(() => {
    if (!small) noteCelebration();
  }, [small]);

  useEffect(() => {
    const element = svg.current;
    if (!element) return;
    const reduced = reducedSetting || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    element.dataset['dance'] = reduced ? 'still' : 'dancing';
    if (reduced) {
      applyPose(element, HAPPY);
      return;
    }
    const machine = new MascotMachine();
    machine.request('celebrate', { force: true });
    let raf = 0;
    let last = performance.now();
    let time = 0;
    let settle = 0;
    const frame = () => {
      const now = performance.now();
      const dt = Math.min(50, now - last);
      last = now;
      time += dt;
      const done = machine.tick(dt);
      const pose = poseFor('celebrate', {
        time,
        phase: machine.phase,
        progress: machine.progress(),
        stateMs: machine.stateMs,
        phaseMs: machine.phaseMs,
        gait: 0,
        moving: false,
        variant: 0,
        look: { x: 0, y: -0.3 },
        blink: 0,
        earTwitch: 0,
        tilt: 0,
        limbs: 0,
        impact: 0,
        side: 0,
      });
      if (done) {
        settle += dt;
        applyPose(element, blendPose(pose, HAPPY, Math.min(1, settle / 300)));
        if (settle >= 300) {
          element.dataset['dance'] = 'done';
          return;
        }
      } else applyPose(element, pose);
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [reducedSetting]);

  return (
    <span className={`${s.celebration} ${small ? s.small : ''}`} aria-hidden="true" data-panda-dance>
      <PandaRig outfit={outfit} ref={svg} pose={HAPPY} />
      <span className={s.celebrationSparkle}>✦</span>
      <span className={s.celebrationSparkle}>✧</span>
    </span>
  );
}
