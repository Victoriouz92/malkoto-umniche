import type { Pose } from './engine/poses';
import { PIVOT } from './engine/geometry';

/** Imperative, allocation-light pose writing for the SVG rig in `PandaRig.tsx`. */
export type Accessory = 'none' | 'sunglasses' | 'dino';

const deg = (value: number) => Math.round(value * 100) / 100;

/** SVG transform strings for a pose, keyed by part name. Pure; used by `applyPose` and the static render. */
export function partTransforms(pose: Pose, extras: { shadowY?: number; shadowScale?: number } = {}) {
  const g = PIVOT;
  return {
    bodyRoot:
      `translate(${deg(pose.bodyX)} ${deg(pose.bodyY)}) rotate(${deg(pose.rot)} ${g.body.x} ${g.body.y}) ` +
      `translate(${g.body.x} ${g.body.y}) scale(${deg(pose.sx * 1000) / 1000} ${deg(pose.sy * 1000) / 1000}) translate(${-g.body.x} ${-g.body.y}) ` +
      `rotate(${deg(pose.spin)} ${g.core.x} ${g.core.y})`,
    bodyGroup: `rotate(${deg(pose.torso)} ${g.hipL.x + 14} ${g.hipL.y})`,
    headGroup: `translate(${deg(pose.headX)} ${deg(pose.headY)}) rotate(${deg(pose.headRot)} ${g.neck.x} ${g.neck.y})`,
    leftEar: `rotate(${deg(-pose.earL)} ${g.earL.x} ${g.earL.y})`,
    rightEar: `rotate(${deg(pose.earR)} ${g.earR.x} ${g.earR.y})`,
    face: `translate(${deg(-pose.turn * 7)} 0)`,
    leftPupil: `translate(${deg(pose.lookX * 3.2)} ${deg(pose.lookY * 2.6)})`,
    rightPupil: `translate(${deg(pose.lookX * 3.2)} ${deg(pose.lookY * 2.6)})`,
    eyelids: `translate(0 72) scale(1 ${deg(Math.max(0.001, pose.lid) * 1000) / 1000}) translate(0 -72)`,
    nose: `translate(100 99) scale(${deg(pose.nose * 100) / 100}) translate(-100 -99)`,
    leftArm: `rotate(${deg(pose.armL)} ${g.shoulderL.x} ${g.shoulderL.y})`,
    rightArm: `rotate(${deg(-pose.armR)} ${g.shoulderR.x} ${g.shoulderR.y})`,
    leftLeg: `translate(0 ${deg(-pose.liftL)}) rotate(${deg(pose.legL)} ${g.hipL.x} ${g.hipL.y})`,
    rightLeg: `translate(0 ${deg(-pose.liftR)}) rotate(${deg(pose.legR)} ${g.hipR.x} ${g.hipR.y})`,
    tail: `rotate(${deg(pose.tail)} ${g.tail.x} ${g.tail.y})`,
    // Cancels the arm's rotation so a held prop keeps its own angle at the paw.
    'prop-hand': `rotate(${deg(pose.armR + pose.propAngle)} ${g.shoulderR.x} 177)`,
    groundShadow: `translate(100 ${deg(233 + (extras.shadowY ?? 0))}) scale(${deg((extras.shadowScale ?? 1) * 100) / 100}) translate(-100 -233)`,
    balloons: (() => {
      const a = (-pose.armR * Math.PI) / 180;
      const px = g.shoulderR.x - 36 * Math.sin(a);
      const py = g.shoulderR.y + 36 * Math.cos(a);
      const t = pose.bodyX * 0.6;
      return `translate(${deg(px + t)} ${deg(py)})`;
    })(),
  };
}

const EYE_SETS = ['open', 'happy', 'closed', 'wide', 'squeeze'] as const;
const MOUTHS = ['smile', 'grin', 'o', 'chew', 'yawn', 'flat'] as const;

// ── Imperative pose application (one write per changed part per frame) ──

type PartCache = { parts: Map<string, SVGElement[]>; last: Map<string, string> };
const caches = new WeakMap<SVGSVGElement, PartCache>();

function cache(svg: SVGSVGElement): PartCache {
  let entry = caches.get(svg);
  if (!entry) {
    const parts = new Map<string, SVGElement[]>();
    svg.querySelectorAll<SVGElement>('[data-part],[data-eyes],[data-mouth],[data-prop]').forEach((element) => {
      const key =
        element.dataset['part'] ??
        (element.dataset['eyes'] ? `eyes:${element.dataset['eyes']}` : element.dataset['mouth'] ? `mouth:${element.dataset['mouth']}` : `prop:${element.dataset['prop'] ?? ''}`);
      parts.set(key, [...(parts.get(key) ?? []), element]);
    });
    entry = { parts, last: new Map() };
    caches.set(svg, entry);
  }
  return entry;
}

function write(c: PartCache, key: string, attribute: string, value: string | null): void {
  const memo = `${key}|${attribute}`;
  if (c.last.get(memo) === value) return;
  c.last.set(memo, value ?? '');
  for (const element of c.parts.get(key) ?? []) {
    if (value === null) element.removeAttribute(attribute);
    else element.setAttribute(attribute, value);
  }
}

export function applyPose(
  svg: SVGSVGElement,
  pose: Pose,
  extras: { shadowY?: number; shadowScale?: number; shadowOpacity?: number; accessory?: Accessory } = {},
): void {
  const c = cache(svg);
  const tf = partTransforms(pose, extras);
  for (const [key, value] of Object.entries(tf)) {
    write(c, key, 'transform', value);
    if (key === 'leftArm') write(c, 'leftArmBack', 'transform', value);
  }
  write(c, 'groundShadow', 'opacity', String(Math.round((extras.shadowOpacity ?? 1) * 100) / 100));
  write(c, 'cheeks', 'opacity', String(Math.round(pose.blush * 100) / 100));
  const back = pose.turn > 0.35;
  write(c, 'leftArmBack', 'display', back ? null : 'none');
  write(c, 'leftArm', 'display', back ? 'none' : null);
  const eyeSet = pose.eyes === 'wide' ? 'open' : pose.eyes;
  for (const set of EYE_SETS) if (set !== 'wide') write(c, `eyes:${set}`, 'display', set === eyeSet ? null : 'none');
  write(
    c,
    'eyeScale',
    'transform',
    pose.eyes === 'wide' ? 'translate(100 84) scale(1.12) translate(-100 -84)' : 'translate(0 0)',
  );
  for (const mouth of MOUTHS) write(c, `mouth:${mouth}`, 'display', mouth === pose.mouth ? null : 'none');
  write(c, 'prop:bamboo', 'display', pose.prop === 'bamboo' ? null : 'none');
  write(c, 'balloons', 'display', pose.prop === 'balloons' ? null : 'none');
  // Mouth shapes that scale with openness.
  const open = Math.max(0.05, pose.mouthOpen);
  for (const element of c.parts.get('mouth:o') ?? []) {
    const ellipse = element.querySelector('ellipse');
    ellipse?.setAttribute('rx', (3.6 + 1.6 * open).toFixed(2));
    ellipse?.setAttribute('ry', (3.8 + 2.4 * open).toFixed(2));
  }
  for (const element of c.parts.get('mouth:chew') ?? []) {
    element.querySelector('ellipse')?.setAttribute('ry', (1 + 4 * open).toFixed(2));
  }
  for (const element of c.parts.get('mouth:yawn') ?? []) {
    const [inside, tongue] = element.querySelectorAll('ellipse');
    inside?.setAttribute('ry', (2 + 10 * open).toFixed(2));
    tongue?.setAttribute('cy', (117 + 7 * open).toFixed(2));
    tongue?.setAttribute('ry', (1 + 3 * open).toFixed(2));
  }
  if (extras.accessory !== undefined) {
    const accessory = extras.accessory;
    for (const key of ['accessory-head', 'accessory-eyes', 'accessory-body']) {
      for (const slot of c.parts.get(key) ?? []) {
        const child = slot.firstElementChild;
        const wants =
          (key === 'accessory-eyes' && accessory === 'sunglasses') ||
          (key !== 'accessory-eyes' && accessory === 'dino');
        if (child && (child.getAttribute('display') === 'none') === wants) {
          if (wants) child.removeAttribute('display');
          else child.setAttribute('display', 'none');
        }
      }
    }
  }
}
