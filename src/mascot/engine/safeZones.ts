/**
 * Where the panda may stand, walk and peek.
 *
 * Pure geometry: the controller measures the page (viewport, safe-area
 * insets, bounding boxes of buttons, cards and text) and passes plain
 * rectangles in. Nothing here touches the DOM, so every rule is unit-tested.
 *
 * Invariant: no spot returned from here intersects a protected rectangle.
 */

export type Rect = { left: number; top: number; right: number; bottom: number };
/** A protected rectangle. `ledge` marks flat surfaces (cards, tiles) the panda may stand on. */
export type Obstacle = Rect & {
  ledge?: boolean;
  /**
   * A decorative illustration (never a control or text). It does not block
   * the panda; instead its bottom edge is a little stage to stand on.
   */
  stage?: boolean;
};
export type Insets = { top: number; right: number; bottom: number; left: number };
export type Interval = { from: number; to: number };

/** A horizontal line the panda can stand on, with the centre-x range that is free. */
export type Rail = {
  /** Sole height in viewport px. */
  y: number;
  /** Allowed centre-x positions. */
  from: number;
  to: number;
  kind: 'floor' | 'ledge';
};

export type PeekSpot = {
  edge: 'left' | 'right' | 'top';
  /** Centre of the visible part along the edge (y for sides, x for top). */
  along: number;
  /** The part that is actually visible on screen. */
  visible: Rect;
};

export type ZoneMode = 'roam' | 'peekOnly' | 'tucked';

export type SafeZones = {
  mode: ZoneMode;
  rails: Rail[];
  peeks: PeekSpot[];
  /** Best place to stand still (calm mode, after landing, reduced motion). */
  parking: { x: number; y: number; rail: Rail } | null;
};

export type ZoneInput = {
  viewport: { width: number; height: number };
  insets: Insets;
  obstacles: readonly Obstacle[];
  /** Rendered panda size in px. */
  size: { width: number; height: number };
  /** Breathing room around every obstacle. */
  margin?: number;
};

export const MIN_WALK_FACTOR = 0.9;

export function intersects(a: Rect, b: Rect, margin = 0): boolean {
  return (
    a.left < b.right + margin &&
    a.right > b.left - margin &&
    a.top < b.bottom + margin &&
    a.bottom > b.top - margin
  );
}

export function subtract(intervals: readonly Interval[], cut: Interval): Interval[] {
  const out: Interval[] = [];
  for (const interval of intervals) {
    if (cut.to <= interval.from || cut.from >= interval.to) {
      out.push(interval);
      continue;
    }
    if (cut.from > interval.from) out.push({ from: interval.from, to: cut.from });
    if (cut.to < interval.to) out.push({ from: cut.to, to: interval.to });
  }
  return out;
}

/** The panda's bounding box when standing with soles at (x, y). */
export function standingRect(x: number, y: number, size: { width: number; height: number }): Rect {
  return { left: x - size.width / 2, right: x + size.width / 2, top: y - size.height, bottom: y };
}

/** Free centre-x intervals for a panda standing on the line `y`. */
export function freeAlong(input: ZoneInput, y: number): Interval[] {
  const { viewport, insets, obstacles, size } = input;
  const margin = input.margin ?? 8;
  const half = size.width / 2;
  const top = y - size.height;
  if (top < insets.top || y > viewport.height - insets.bottom + 0.5) return [];
  let free: Interval[] = [
    { from: insets.left + half + 4, to: viewport.width - insets.right - half - 4 },
  ];
  if (free[0]!.to < free[0]!.from) return [];
  for (const rect of obstacles) {
    if (rect.stage) continue;
    if (rect.bottom + margin <= top || rect.top - margin >= y) continue;
    free = subtract(free, { from: rect.left - half - margin, to: rect.right + half + margin });
    if (!free.length) break;
  }
  return free.filter((interval) => interval.to >= interval.from);
}

/**
 * The on-screen part of the panda's box while peeking. The whole box is
 * used (not just the drawn fur), so a peek can never sit over a control.
 * Side peeks show the inner half of the box; the upside-down peek from the
 * top shows the lower 62 % of the half-turned box (head and paws).
 */
export const TOP_PEEK_VISIBLE = 0.62;
export const SIDE_PEEK_VISIBLE = 0.5;

function peekVisible(
  edge: PeekSpot['edge'],
  along: number,
  viewport: { width: number; height: number },
  insets: Insets,
  size: { width: number; height: number },
): Rect {
  const sideW = size.width * SIDE_PEEK_VISIBLE;
  if (edge === 'left')
    return { left: 0, right: insets.left + sideW, top: along - size.height / 2, bottom: along + size.height / 2 };
  if (edge === 'right')
    return {
      left: viewport.width - insets.right - sideW,
      right: viewport.width,
      top: along - size.height / 2,
      bottom: along + size.height / 2,
    };
  return {
    left: along - size.width / 2,
    right: along + size.width / 2,
    top: 0,
    bottom: insets.top + size.height * TOP_PEEK_VISIBLE,
  };
}

export function computeZones(input: ZoneInput): SafeZones {
  const { viewport, insets, obstacles, size } = input;
  const margin = input.margin ?? 8;
  const floorY = viewport.height - insets.bottom;
  const minWalk = size.width * MIN_WALK_FACTOR;

  // Candidate standing lines: the bottom of the screen, plus "ledges" on top
  // of big flat things (cards, tiles, buttons) where there is empty space above.
  const lines = new Set<number>([Math.round(floorY)]);
  const stages = obstacles.filter((rect) => rect.stage);
  for (const stage of stages) {
    const y = Math.round(stage.bottom - margin);
    if (y - size.height >= insets.top + 4 && y < floorY - 4) lines.add(y);
  }
  for (const rect of obstacles) {
    if (!rect.ledge || rect.right - rect.left < size.width * 0.6) continue;
    const y = Math.round(rect.top - margin);
    if (y - size.height >= insets.top + 4 && y < floorY - 4) lines.add(y);
  }

  const rails: Rail[] = [];
  for (const y of lines) {
    for (const interval of freeAlong(input, y)) {
      rails.push({
        y,
        from: interval.from,
        to: interval.to,
        kind: Math.abs(y - floorY) < 1 ? 'floor' : 'ledge',
      });
    }
  }
  const onStage = (rail: Rail) =>
    stages.find(
      (stage) =>
        Math.abs(stage.bottom - margin - rail.y) < 1 &&
        stage.left < rail.to &&
        stage.right > rail.from &&
        // The whole panda must fit inside the picture's height.
        stage.bottom - stage.top >= size.height + margin,
    );
  // A ledge only counts if the panda's feet actually rest on something.
  const supported = rails.filter(
    (rail) =>
      rail.kind === 'floor' ||
      onStage(rail) ||
      obstacles.some(
        (rect) =>
          rect.ledge &&
          Math.abs(rect.top - margin - rail.y) < 1 &&
          rect.left < rail.to + size.width * 0.2 &&
          rect.right > rail.from - size.width * 0.2,
      ),
  );
  const clipped = supported
    .map((rail) => {
      if (rail.kind === 'floor') return rail;
      const stage = onStage(rail);
      if (stage) {
        // Stay inside the illustration, clear of its rounded corners.
        return {
          ...rail,
          from: Math.max(rail.from, stage.left + size.width / 2 + 14),
          to: Math.min(rail.to, stage.right - size.width / 2 - 14),
        };
      }
      // Keep the centre over the supporting surface.
      const base = obstacles.find(
        (rect) =>
          rect.ledge &&
          Math.abs(rect.top - margin - rail.y) < 1 &&
          rect.left < rail.to + size.width * 0.2 &&
          rect.right > rail.from - size.width * 0.2,
      );
      if (!base) return rail;
      return { ...rail, from: Math.max(rail.from, base.left + size.width * 0.3), to: Math.min(rail.to, base.right - size.width * 0.3) };
    })
    .filter((rail) => rail.to >= rail.from);

  const peeks: PeekSpot[] = [];
  const blocked = (rect: Rect) =>
    obstacles.some((obstacle) => !obstacle.stage && intersects(rect, obstacle, margin));
  for (const fraction of [0.3, 0.42, 0.54, 0.66, 0.78]) {
    for (const edge of ['left', 'right'] as const) {
      const along = insets.top + (viewport.height - insets.top - insets.bottom) * fraction;
      const visible = peekVisible(edge, along, viewport, insets, size);
      if (visible.top < insets.top || visible.bottom > floorY) continue;
      if (!blocked(visible)) peeks.push({ edge, along, visible });
    }
  }
  for (const fraction of [0.12, 0.28, 0.5, 0.72, 0.88]) {
    const along = insets.left + (viewport.width - insets.left - insets.right) * fraction;
    const visible = peekVisible('top', along, viewport, insets, size);
    if (visible.left < insets.left || visible.right > viewport.width - insets.right) continue;
    if (!blocked(visible)) peeks.push({ edge: 'top', along, visible });
  }

  const score = (rail: Rail) =>
    (rail.to - rail.from) + (rail.kind === 'floor' ? viewport.width : 0) + rail.y * 0.05;
  const ordered = clipped.sort((a, b) => score(b) - score(a));
  const best = ordered[0];
  const parking = best
    ? { x: best.from + (best.to - best.from) * (best.kind === 'floor' ? 0.85 : 0.5), y: best.y, rail: best }
    : null;
  const roomy = ordered.some((rail) => rail.to - rail.from >= minWalk);
  const mode: ZoneMode = roomy ? 'roam' : parking || peeks.length ? 'peekOnly' : 'tucked';
  return { mode, rails: ordered, peeks, parking };
}

/** The rail a standing panda is on, if any. */
export function railAt(zones: SafeZones, x: number, y: number, tolerance = 2): Rail | undefined {
  return zones.rails.find(
    (rail) => Math.abs(rail.y - y) <= tolerance && x >= rail.from - tolerance && x <= rail.to + tolerance,
  );
}

/** Is a standing panda at (x, y) clear of every obstacle and inside the safe viewport? */
export function standingIsClear(input: ZoneInput, x: number, y: number): boolean {
  const rect = standingRect(x, y, input.size);
  const { viewport, insets } = input;
  if (
    rect.left < insets.left - 0.5 ||
    rect.right > viewport.width - insets.right + 0.5 ||
    rect.top < insets.top - 0.5 ||
    rect.bottom > viewport.height - insets.bottom + 0.5
  )
    return false;
  return !input.obstacles.some(
    (obstacle) => !obstacle.stage && intersects(rect, obstacle, (input.margin ?? 8) - 0.5),
  );
}

/**
 * Where a dropped panda should land: the highest free standing line at or
 * below the release point, nearest horizontally. Falls back to the overall
 * parking spot so a drop can never end inside a button.
 */
export function landingFor(
  zones: SafeZones,
  x: number,
  y: number,
): { x: number; y: number; rail: Rail } | null {
  let best: { x: number; y: number; rail: Rail; cost: number } | null = null;
  for (const rail of zones.rails) {
    if (rail.y < y - 4) continue;
    const landX = Math.min(rail.to, Math.max(rail.from, x));
    const cost = Math.abs(landX - x) * 2 + (rail.y - y);
    if (!best || cost < best.cost) best = { x: landX, y: rail.y, rail, cost };
  }
  if (best) return { x: best.x, y: best.y, rail: best.rail };
  return zones.parking;
}
