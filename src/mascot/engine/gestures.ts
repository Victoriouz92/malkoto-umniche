/**
 * Tap, hold, drag and multi-tap, told apart from raw pointer samples.
 *
 * Pure and clock-agnostic: the controller feeds timestamps from pointer
 * events and from its animation frame, so tests can replay exact sequences.
 */
export const DRAG_THRESHOLD = 9;
export const HOLD_MS = 420;
export const MULTI_TAP_COUNT = 3;
export const MULTI_TAP_WINDOW = 1200;
export const SOMERSAULT_COOLDOWN = 2600;

export type GestureEvent =
  | { type: 'tap'; x: number; y: number }
  | { type: 'multiTap'; x: number; y: number }
  | { type: 'holdStart'; x: number; y: number }
  | { type: 'holdEnd' }
  | { type: 'dragStart'; x: number; y: number }
  | { type: 'dragMove'; x: number; y: number; dx: number; dy: number; dt: number }
  | { type: 'dragEnd'; x: number; y: number }
  | { type: 'cancel'; wasDragging: boolean; wasHolding: boolean };

type Active = {
  id: number;
  startX: number;
  startY: number;
  startAt: number;
  x: number;
  y: number;
  at: number;
  mode: 'pending' | 'hold' | 'drag';
};

export class GestureRecognizer {
  private active: Active | null = null;
  private taps: number[] = [];
  private lastSomersault = -Infinity;

  get pointerId(): number | null {
    return this.active?.id ?? null;
  }

  get mode(): Active['mode'] | null {
    return this.active?.mode ?? null;
  }

  down(id: number, x: number, y: number, now: number): GestureEvent[] {
    // A second finger while one is active is ignored, never stacked.
    if (this.active) return [];
    this.active = { id, startX: x, startY: y, startAt: now, x, y, at: now, mode: 'pending' };
    return [];
  }

  move(id: number, x: number, y: number, now: number): GestureEvent[] {
    const a = this.active;
    if (!a || a.id !== id) return [];
    const out: GestureEvent[] = [];
    if (a.mode !== 'drag') {
      const moved = Math.hypot(x - a.startX, y - a.startY);
      if (moved >= DRAG_THRESHOLD) {
        if (a.mode === 'hold') out.push({ type: 'holdEnd' });
        a.mode = 'drag';
        out.push({ type: 'dragStart', x: a.startX, y: a.startY });
      } else {
        out.push(...this.poll(now));
        a.x = x;
        a.y = y;
        return out;
      }
    }
    out.push({ type: 'dragMove', x, y, dx: x - a.x, dy: y - a.y, dt: Math.max(1, now - a.at) });
    a.x = x;
    a.y = y;
    a.at = now;
    return out;
  }

  /** Called every frame so a still finger becomes a hold without moving. */
  poll(now: number): GestureEvent[] {
    const a = this.active;
    if (!a || a.mode !== 'pending') return [];
    if (now - a.startAt >= HOLD_MS) {
      a.mode = 'hold';
      return [{ type: 'holdStart', x: a.x, y: a.y }];
    }
    return [];
  }

  up(id: number, x: number, y: number, now: number): GestureEvent[] {
    const a = this.active;
    if (!a || a.id !== id) return [];
    this.active = null;
    if (a.mode === 'drag') return [{ type: 'dragEnd', x, y }];
    if (a.mode === 'hold') return [{ type: 'holdEnd' }];
    if (now - a.startAt >= HOLD_MS) return [];
    this.taps = this.taps.filter((at) => now - at < MULTI_TAP_WINDOW);
    this.taps.push(now);
    if (this.taps.length >= MULTI_TAP_COUNT && now - this.lastSomersault >= SOMERSAULT_COOLDOWN) {
      this.taps = [];
      this.lastSomersault = now;
      return [{ type: 'multiTap', x, y }];
    }
    return [{ type: 'tap', x, y }];
  }

  /** pointercancel, lost capture, blur, navigation: always recover cleanly. */
  cancel(): GestureEvent[] {
    const a = this.active;
    this.active = null;
    if (!a) return [];
    return [{ type: 'cancel', wasDragging: a.mode === 'drag', wasHolding: a.mode === 'hold' }];
  }
}
