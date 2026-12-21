import { forwardRef, useId } from 'react';
import type { Pose } from './engine/poses';
import { NEUTRAL } from './engine/poses';
import { PIVOT, VIEW_H, VIEW_W } from './engine/geometry';
import { partTransforms, type Accessory } from './rigPose';
import s from './mascot.module.css';

/**
 * The red panda, as an articulated SVG rig.
 *
 * Hierarchy (back to front), every joint with its own pivot:
 *
 *   root ─ groundShadow
 *        └ bodyRoot (position, squash, somersault spin)
 *            ├ tail
 *            ├ armL (back copy, shown in three-quarter view)
 *            ├ leftLeg, rightLeg (hip pivots)
 *            ├ bodyGroup (hoodie, pocket = belly, shorts) + accessory-body
 *            ├ headGroup (neck pivot)
 *            │   ├ leftEar, rightEar (base pivots)
 *            │   ├ face (shifts for three-quarter view)
 *            │   │   ├ eyes: soft button eyes (leftPupil, rightPupil = gaze, eyelids), happy/closed/squeeze sets
 *            │   │   ├ cheeks, snout, nose, mouth variants
 *            │   │   └ accessory-eyes
 *            │   └ accessory-head
 *            ├ armL (front copy), armR (shoulder pivots) + prop-hand
 *            └ balloons (follow the right paw)
 *
 * Colours come from `--panda-*` tokens. The same markup is exported to
 * `design-source/mascot/panda-rig.svg` by `npm run export:mascot`.
 */

const coats = [undefined,['var(--friend-berry)','var(--friend-berry-light)','var(--friend-berry-dark)'],['var(--friend-iris)','var(--friend-iris-light)','var(--friend-iris-dark)'],['var(--friend-honey)','var(--friend-honey-light)','var(--friend-honey-dark)']];
type Props = {
  outfit?: {coat:number;hat:number} | undefined;
  className?: string;
  /** Initial pose for static rendering (server export, reduced motion). */
  pose?: Pose;
  accessory?: Accessory;
};

export const PandaRig = forwardRef<SVGSVGElement, Props>(function PandaRig(
  { outfit, className, pose = NEUTRAL, accessory = 'none' },
  ref,
) {
  const paint = coats[outfit?.coat??0];
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const id = (name: string) => `${name}-${uid}`;
  const tf = partTransforms(pose);
  const eyeSet = pose.eyes === 'wide' ? 'open' : pose.eyes;
  const show = (on: boolean) => (on ? undefined : 'none');
  const mouthOpen = Math.max(0.05, pose.mouthOpen);

  return (
    <svg
      ref={ref}
      className={`${s.rig} ${className ?? ''}`}
      viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
      overflow="visible"
      aria-hidden="true"
      focusable="false"
      style={paint ? {'--panda-hoodie':paint[0],'--panda-hoodie-light':paint[1],'--panda-hoodie-shade':paint[2]} as React.CSSProperties:undefined}
      data-outfit={outfit?.coat}
      data-panda-rig
    >
      <defs>
        <radialGradient id={id('fur')} cx="0.42" cy="0.32" r="0.75">
          <stop offset="0" className={s.stopFurLight} />
          <stop offset="0.7" className={s.stopFur} />
          <stop offset="1" className={s.stopFurShade} />
        </radialGradient>
        <linearGradient id={id('hoodie')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" className={s.stopHoodieLight} />
          <stop offset="1" className={s.stopHoodie} />
        </linearGradient>
        <linearGradient id={id('limb')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" className={s.stopLimb} />
          <stop offset="1" className={s.stopLimbShade} />
        </linearGradient>
        <radialGradient id={id('shadow')} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" className={s.stopShadow} />
          <stop offset="1" className={s.stopShadowEdge} />
        </radialGradient>
        <clipPath id={id('tailClip')}>
          <path d="M116 194 C142 204 172 190 172 158 C172 132 156 118 142 126 C136 130 136 138 142 146 C150 160 146 176 118 180 Z" />
        </clipPath>
        <clipPath id={id('grin')}>
          <path d="M88 110 Q100 131 112 110 Z" />
        </clipPath>
      </defs>

      {/* groundShadow: anchored to the floor, counter-moved by the controller. */}
      <ellipse
        data-part="groundShadow"
        id={id('groundShadow')}
        cx="100"
        cy="233"
        rx="50"
        ry="7.5"
        fill={`url(#${id('shadow')})`}
        transform={tf.groundShadow}
      />

      <g data-part="bodyRoot" id={id('root')} transform={tf.bodyRoot}>
        {/* tail — behind everything, its own sway pivot at the hip */}
        <g data-part="tail" id={id('tail')} transform={tf.tail}>
          <path
            className={s.fur}
            d="M116 194 C142 204 172 190 172 158 C172 132 156 118 142 126 C136 130 136 138 142 146 C150 160 146 176 118 180 Z"
            fill={`url(#${id('fur')})`}
          />
          <g clipPath={`url(#${id('tailClip')})`} className={s.markStroke}>
            <path d="M134 170 Q140 184 142 200" strokeWidth="8" />
            <path d="M146 158 Q158 166 172 170" strokeWidth="7.5" />
            <path d="M146 142 Q160 142 174 140" strokeWidth="7" />
          </g>
          <path className={s.creamFaint} d="M146 130 C152 124 162 126 166 134 C160 132 152 132 146 130 Z" />
        </g>

        {/* far arm copy for three-quarter view */}
        <g data-part="leftArmBack" transform={tf.leftArm} display={show(pose.turn > 0.35)}>
          <Arm side="L" limb={id('limb')} hoodie={id('hoodie')} />
        </g>

        {/* legs, hip pivots */}
        <g data-part="leftLeg" id={id('leftLeg')} transform={tf.leftLeg}>
          <Leg x={86} limb={id('limb')} />
        </g>
        <g data-part="rightLeg" id={id('rightLeg')} transform={tf.rightLeg}>
          <Leg x={114} limb={id('limb')} />
        </g>

        {/* torso: hoodie, kangaroo pocket (the belly), shorts */}
        <g data-part="bodyGroup" id={id('bodyGroup')} transform={tf.bodyGroup}>
          <path
            className={s.shorts}
            d="M64 184 Q100 192 136 184 L139 207 Q122 212 103 206 L97 206 Q78 212 61 207 Z"
          />
          <path className={s.shortsSeam} d="M100 194 L100 206" />
          <path
            d="M70 134 Q100 124 130 134 Q141 160 137 192 Q100 201 63 192 Q59 160 70 134 Z"
            fill={`url(#${id('hoodie')})`}
            className={s.hoodieEdge}
          />
          <path className={s.hoodieShade} d="M78 166 Q100 160 122 166 L125 186 Q100 191 75 186 Z" />
          <path className={s.hoodieSeam} d="M80 168 Q100 163 120 168" />
          <path
            className={s.hood}
            d="M70 136 Q84 150 100 151 Q116 150 130 136 Q128 124 100 122 Q72 124 70 136 Z"
          />
          <g className={s.drawstring}>
            <path d="M93 146 L91 162" />
            <path d="M107 146 L109 162" />
          </g>
          <circle className={s.hoodDot} cx="91" cy="164" r="2.6" />
          <circle className={s.hoodDot} cx="109" cy="164" r="2.6" />
          <g data-part="accessory-body" id={id('accessory-body')}>
            <g display={show(accessory === 'dino')}>
              <path className={s.dino} d="M128 140 L136 132 L138 144 L146 140 L144 152 L136 150 Z" />
            </g>
          </g>
        </g>

        {/* head, neck pivot */}
        <g data-part="headGroup" id={id('headGroup')} transform={tf.headGroup}>
          <g data-part="leftEar" id={id('leftEar')} transform={tf.leftEar}>
            <path className={s.cream} d="M44 66 Q36 26 64 16 Q84 22 84 46 Z" />
            <path className={s.earInner} d="M51 60 Q47 34 64 26 Q76 31 76 46 Z" />
          </g>
          <g data-part="rightEar" id={id('rightEar')} transform={tf.rightEar}>
            <path className={s.cream} d="M156 66 Q164 26 136 16 Q116 22 116 46 Z" />
            <path className={s.earInner} d="M149 60 Q153 34 136 26 Q124 31 124 46 Z" />
          </g>

          <path
            className={s.furEdge}
            d="M100 34 C134 34 154 56 154 86 C154 112 136 130 100 131 C64 130 46 112 46 86 C46 56 66 34 100 34 Z"
            fill={`url(#${id('fur')})`}
          />
          {/* little crown tuft */}
          <path className={s.fur} d="M90 38 Q94 26 99 36 Q103 24 108 37 Q112 30 113 40 Z" fill={`url(#${id('fur')})`} />

          <g data-part="face" id={id('face')} transform={tf.face}>
            {/* cheek ruffs and fluffy sides */}
            <path className={s.cream} d="M47 96 C40 108 46 124 62 128 C72 130 80 124 80 116 C74 110 62 104 47 96 Z" />
            <path className={s.cream} d="M153 96 C160 108 154 124 138 128 C128 130 120 124 120 116 C126 110 138 104 153 96 Z" />
            <path className={s.cream} d="M44 104 L38 108 L46 112 L40 118 L49 118 Z" />
            <path className={s.cream} d="M156 104 L162 108 L154 112 L160 118 L151 118 Z" />
            {/* tear marks, the red panda signature */}
            <path className={s.mark} d="M73 92 C70 102 72 114 80 122 C82 116 82 106 80 96 Z" />
            <path className={s.mark} d="M127 92 C130 102 128 114 120 122 C118 116 118 106 120 96 Z" />
            {/* brow spots */}
            <ellipse className={s.cream} cx="79" cy="64" rx="9" ry="5.2" />
            <ellipse className={s.cream} cx="121" cy="64" rx="9" ry="5.2" />
            {/* muzzle */}
            <path className={s.cream} d="M78 108 C78 96 90 92 100 92 C110 92 122 96 122 108 C122 120 112 126 100 126 C88 126 78 120 78 108 Z" />

            {/* cheeks: blush */}
            <g data-part="cheeks" id={id('cheeks')} opacity={pose.blush}>
              <ellipse className={s.blush} cx="63" cy="108" rx="9.5" ry="5.6" />
              <ellipse className={s.blush} cx="137" cy="108" rx="9.5" ry="5.6" />
            </g>

            {/* eyes */}
            <g data-part="eyes" id={id('eyes')}>
              <g data-eyes="open" display={show(eyeSet === 'open')}>
                <g data-part="eyeScale" transform={pose.eyes === 'wide' ? 'translate(100 86) scale(1.12) translate(-100 -86)' : undefined}>
                  <SoftEye cx={80} side="L" gaze={tf.leftPupil} lid={tf.eyelids} clip={id('softEyeL')} />
                  <SoftEye cx={120} side="R" gaze={tf.rightPupil} lid={tf.eyelids} clip={id('softEyeR')} />
                </g>
              </g>
              <g data-eyes="happy" className={s.lineFeature} display={show(eyeSet === 'happy')}>
                <path d="M70.5 88 Q80 76 89.5 88" />
                <path d="M110.5 88 Q120 76 129.5 88" />
              </g>
              <g data-eyes="closed" className={s.lineFeature} display={show(eyeSet === 'closed')}>
                <path d="M71 83 Q80 91 89 83" />
                <path d="M111 83 Q120 91 129 83" />
              </g>
              <g data-eyes="squeeze" className={s.lineFeature} display={show(eyeSet === 'squeeze')}>
                <path d="M73 78 L86 84 L73 90" />
                <path d="M127 78 L114 84 L127 90" />
              </g>
            </g>

            {/* snout & nose */}
            <g data-part="nose" id={id('nose')} transform={tf.nose}>
              <path className={s.nose} d="M90.5 96 Q100 91 109.5 96 Q108 103.5 100 107 Q92 103.5 90.5 96 Z" />
              <ellipse className={s.shine} cx="96.5" cy="96" rx="3" ry="1.6" opacity="0.7" />
            </g>
            <g className={s.whisker}>
              <path d="M76 108 L58 104" />
              <path d="M76 112 L58 114" />
              <path d="M124 108 L142 104" />
              <path d="M124 112 L142 114" />
            </g>

            {/* mouth variants */}
            <g data-part="mouth" id={id('mouth')}>
              <g data-mouth="smile" className={s.lineFeature} display={show(pose.mouth === 'smile')}>
                <path d="M100 107 L100 111 M91.5 110 Q95.8 116 100 111 Q104.2 116 108.5 110" />
              </g>
              <g data-mouth="grin" display={show(pose.mouth === 'grin')}>
                <path className={s.mouthInside} d="M88 110 Q100 131 112 110 Z" />
                <g clipPath={`url(#${id('grin')})`}>
                  <ellipse className={s.tongue} cx="100" cy="125" rx="8" ry="6" />
                </g>
                <path className={s.lineFeature} d="M100 107 L100 110 M88 110 L112 110" />
              </g>
              <g data-mouth="o" display={show(pose.mouth === 'o')}>
                <path className={s.lineFeature} d="M100 107 L100 110" />
                <ellipse className={s.mouthInside} cx="100" cy="115.5" rx={3.6 + 1.6 * mouthOpen} ry={3.8 + 2.4 * mouthOpen} />
              </g>
              <g data-mouth="chew" display={show(pose.mouth === 'chew')}>
                <path className={s.lineFeature} d="M100 107 L100 110" />
                <ellipse className={s.mouthInside} cx="100" cy="113.5" rx="5.6" ry={1 + 4 * mouthOpen} />
              </g>
              <g data-mouth="yawn" display={show(pose.mouth === 'yawn')}>
                <ellipse className={s.mouthInside} cx="100" cy="117" rx="8" ry={2 + 10 * mouthOpen} />
                <ellipse className={s.tongue} cx="100" cy={117 + 7 * mouthOpen} rx="5.5" ry={1 + 3 * mouthOpen} />
              </g>
              <g data-mouth="flat" className={s.lineFeature} display={show(pose.mouth === 'flat')}>
                <path d="M100 107 L100 111 M93 113 Q100 111 107 113" />
              </g>
            </g>

            <g data-part="accessory-eyes" id={id('accessory-eyes')}>
              <g display={show(accessory === 'sunglasses')}>
                <path className={s.glassesFrame} d="M64 78 Q80 72 92 78 L92 88 Q90 98 78 98 Q66 96 64 86 Z" />
                <path className={s.glassesFrame} d="M136 78 Q120 72 108 78 L108 88 Q110 98 122 98 Q134 96 136 86 Z" />
                <path className={s.glassesFrameLine} d="M92 81 Q100 77 108 81 M64 80 L50 76 M136 80 L150 76" />
                <path className={s.glassesShine} d="M69 82 L76 79 M113 82 L120 79" />
              </g>
            </g>
          </g>

          <g className={s.customHat}>
           {outfit?.hat===1 && <g transform="translate(134 44) rotate(25)" fill="var(--friend-ribbon)" stroke="var(--friend-ribbon-edge)" strokeWidth="2"><path d="M0 0 Q-29 -25 -21 7 Q-18 17 0 0 Q29 -25 21 7 Q18 17 0 0"/><circle r="6" fill="var(--friend-knot)"/></g>}
           {outfit?.hat===2 && <path d="M76 45 L69 15 L88 28 L100 6 L112 28 L131 15 L124 45 Q100 39 76 45" fill="var(--friend-crown)" stroke="var(--friend-crown-edge)" strokeWidth="3" strokeLinejoin="round"/>}
           {outfit?.hat===3 && <g fill="var(--friend-cap)"><path d="M59 50 Q100 -18 141 50 Q99 42 59 50"/><ellipse cx="110" cy="48" rx="53" ry="7"/><circle cx="100" cy="17" r="6" fill="var(--friend-button)"/></g>}
          </g>
          <g data-part="accessory-head" id={id('accessory-head')}>
            <g display={show(accessory === 'dino')}>
              <path
                className={s.dino}
                d="M42 92 C36 50 62 24 100 24 C138 24 164 50 158 92 C150 74 140 64 128 60 C118 56 82 56 72 60 C60 64 50 74 42 92 Z"
              />
              <path className={s.dinoSpike} d="M70 34 L76 16 L86 30 Z M92 26 L100 8 L108 26 Z M114 30 L124 16 L130 34 Z" />
              <circle className={s.sclera} cx="84" cy="40" r="5" />
              <circle className={s.sclera} cx="116" cy="40" r="5" />
              <circle className={s.pupil} cx="85" cy="41" r="2.4" />
              <circle className={s.pupil} cx="117" cy="41" r="2.4" />
            </g>
          </g>
        </g>

        {/* arms in front: hugs, waves and bamboo pass in front of the face */}
        <g data-part="leftArm" id={id('leftArm')} transform={tf.leftArm} display={show(pose.turn <= 0.35)}>
          <Arm side="L" limb={id('limb')} hoodie={id('hoodie')} />
        </g>
        <g data-part="rightArm" id={id('rightArm')} transform={tf.rightArm}>
          <Arm side="R" limb={id('limb')} hoodie={id('hoodie')} />
          <g data-part="prop-hand" id={id('prop-hand')} transform={tf['prop-hand']}>
            <g data-prop="bamboo" display={show(pose.prop === 'bamboo')}>
              <rect className={s.bamboo} x="126" y="171" width="8.5" height="56" rx="3.5" />
              <path className={s.bambooRing} d="M126 188 L134.5 188 M126 206 L134.5 206" />
              <path className={s.leaf} d="M131 224 Q146 226 150 238 Q138 238 130 226 Z" />
              <path className={s.leaf} d="M129 222 Q116 230 116 242 Q126 236 131 225 Z" />
              <path className={s.leaf} d="M130 212 Q142 206 150 210 Q140 216 131 214 Z" />
            </g>
          </g>
        </g>

        <g data-part="balloons" transform={tf.balloons} display={show(pose.prop === 'balloons')}>
          <path className={s.string} d="M0 0 C-6 -20 -14 -36 -16 -56 M0 0 C6 -24 14 -40 18 -62" />
          <ellipse className={s.balloonPink} cx="-19" cy="-78" rx="19" ry="23" />
          <ellipse className={s.balloonBlue} cx="21" cy="-86" rx="19" ry="23" />
          <path className={s.shine} d="M-23 -84 Q-21 -90 -15 -90" opacity="0.7" />
          <path className={s.shine} d="M13 -90 Q15 -96 21 -96" opacity="0.7" />
        </g>
      </g>

      {/* Generous, invisible hit silhouette (head + body). */}
      <g className={s.hit} data-part="hit">
        <ellipse cx="100" cy="82" rx="62" ry="58" />
        <rect x="54" y="118" width="92" height="116" rx="30" />
      </g>
    </svg>
  );
});

function Arm({ side, limb, hoodie }: { side: 'L' | 'R'; limb: string; hoodie: string }) {
  const x = side === 'L' ? PIVOT.shoulderL.x : PIVOT.shoulderR.x;
  return (
    <>
      <path
        d={`M${x - 9} 140 Q${x} 132 ${x + 9} 140 L${x + 8} 170 Q${x} 174 ${x - 8} 170 Z`}
        fill={`url(#${hoodie})`}
        className={s.hoodieEdge}
      />
      <path className={s.hoodieShade} d={`M${x - 8} 166 Q${x} 170 ${x + 8} 166 L${x + 8} 171 Q${x} 175 ${x - 8} 171 Z`} />
      <circle cx={x} cy="177" r="9.2" fill={`url(#${limb})`} />
      <ellipse className={s.pad} cx={x} cy="179" rx="4" ry="3.2" />
      <circle className={s.pad} cx={x - 4.6} cy="173.6" r="1.6" />
      <circle className={s.pad} cx={x} cy="172.2" r="1.6" />
      <circle className={s.pad} cx={x + 4.6} cy="173.6" r="1.6" />
    </>
  );
}

function Leg({ x, limb }: { x: number; limb: string }) {
  return (
    <>
      <path d={`M${x - 11} 192 L${x + 11} 192 L${x + 10} 222 Q${x} 226 ${x - 10} 222 Z`} fill={`url(#${limb})`} />
      <path
        d={`M${x - 14} 227 C${x - 14} 219 ${x + 14} 219 ${x + 14} 227 C${x + 14} 233 ${x - 14} 233 ${x - 14} 227 Z`}
        fill={`url(#${limb})`}
      />
      <path className={s.toe} d={`M${x - 5} 226 L${x - 5} 231 M${x + 5} 226 L${x + 5} 231`} />
    </>
  );
}

/**
 * A soft cartoon eye: a dark, slightly tall button with two catch-lights and
 * no white around it, so the panda never seems to stare. The whole eye
 * follows the gaze; the lid (part `eyelids`,
 * scaled from y = 72) is clipped to the eye so blinks stay inside it.
 */
function SoftEye({ cx, side, gaze, lid, clip }: {
  cx: number;
  side: 'L' | 'R';
  gaze: string;
  lid: string;
  clip: string;
}) {
  const cy = 86;
  const rx = 8.6;
  const ry = 10;
  return (
    <g data-part={side === 'L' ? 'leftPupil' : 'rightPupil'} transform={gaze}>
      <clipPath id={clip}>
        <ellipse cx={cx} cy={cy} rx={rx + 0.2} ry={ry + 0.2} />
      </clipPath>
      <ellipse className={s.eyeButton} cx={cx} cy={cy} rx={rx} ry={ry} />
      <ellipse className={s.shine} cx={cx - 2.8} cy={cy - 4} rx={3.2} ry={3.5} />
      <circle className={s.shine} cx={cx + 3} cy={cy + 3.6} r={1.5} />
      <g clipPath={`url(#${clip})`}>
        <g data-part="eyelids" transform={lid}>
          <rect className={s.lid} x={cx - 13} y={72} width={26} height={28} />
        </g>
      </g>
    </g>
  );
}
