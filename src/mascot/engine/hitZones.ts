import { HIT, VIEW_H, VIEW_W } from './geometry';

/**
 * Which part of the panda a finger landed on.
 *
 * At small sizes a two-year-old cannot reliably hit a nose a few pixels
 * wide, so below `DETAILED_MIN_HEIGHT` the panda uses two big halves: the
 * upper half alternates between a head pat and a sneeze, the lower half
 * tickles the belly. The threshold keeps the nose target at roughly 35 CSS
 * pixels or more when the detailed map is active.
 */
export type Zone = 'head' | 'nose' | 'belly';

export const DETAILED_MIN_HEIGHT = 160;

/** Nose target diameter in CSS px for a panda rendered `height` px tall. */
export const noseTargetPx = (height: number): number => (2 * HIT.nose.r * height) / VIEW_H;

export type LocalPoint = { x: number; y: number };

/**
 * Converts a point in the hit box (0–1 normalised, as measured on screen)
 * into rig units, undoing the mirror when walking left and the half turn
 * when hanging from the top edge.
 */
export function toRig(
  normalised: LocalPoint,
  { flipX = false, upsideDown = false }: { flipX?: boolean; upsideDown?: boolean } = {},
): LocalPoint {
  let nx = normalised.x;
  let ny = normalised.y;
  if (upsideDown) {
    nx = 1 - nx;
    ny = 1 - ny;
  }
  if (flipX) nx = 1 - nx;
  return { x: nx * VIEW_W, y: ny * VIEW_H };
}

export type ZoneMemory = { upperTaps: number };

export function zoneAt(point: LocalPoint, renderedHeight: number, memory: ZoneMemory): Zone {
  if (renderedHeight >= DETAILED_MIN_HEIGHT) {
    const dx = point.x - HIT.nose.x;
    const dy = point.y - HIT.nose.y;
    if (dx * dx + dy * dy <= HIT.nose.r * HIT.nose.r) return 'nose';
    return point.y < HIT.headBottom ? 'head' : 'belly';
  }
  if (point.y >= VIEW_H * 0.56) return 'belly';
  // Compact map: pat, pat, sneeze — a pat is the calmer default.
  memory.upperTaps++;
  return memory.upperTaps % 3 === 0 ? 'nose' : 'head';
}
