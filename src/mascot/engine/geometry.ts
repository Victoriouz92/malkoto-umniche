/**
 * Rig coordinates shared by the SVG, the physics and the hit zones.
 * Units are SVG user units inside a 200 × 240 view box. The panda stands
 * with its soles on `GROUND_Y`, centred on `CENTER_X`.
 */
export const VIEW_W = 200;
export const VIEW_H = 240;
export const CENTER_X = 100;
export const GROUND_Y = 232;

/** Joint pivots. */
export const PIVOT = {
  hipL: { x: 86, y: 196 },
  hipR: { x: 114, y: 196 },
  shoulderL: { x: 70, y: 142 },
  shoulderR: { x: 130, y: 142 },
  neck: { x: 100, y: 132 },
  earL: { x: 62, y: 54 },
  earR: { x: 138, y: 54 },
  tail: { x: 124, y: 190 },
  body: { x: 100, y: 232 },
  /** Centre of mass, used for somersaults. */
  core: { x: 100, y: 150 },
} as const;

/** Hip to sole. */
export const LEG_LENGTH = GROUND_Y - PIVOT.hipL.y;

/** Head-region geometry for hit testing (rig units). */
export const HIT = {
  nose: { x: 100, y: 101, r: 26 },
  headTop: 22,
  headBottom: 134,
  bellyTop: 134,
} as const;
