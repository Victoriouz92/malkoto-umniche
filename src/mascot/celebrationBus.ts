/**
 * One character, one celebration.
 *
 * The level-completion screen dances with the same rig; when the child
 * returns to a menu soon after, the roaming panda keeps cheering instead
 * of behaving as if nothing happened.
 */
let lastCelebration = 0;

export function noteCelebration(now = Date.now()): void {
  lastCelebration = now;
}

/** True once if a level was completed within `withinMs`. */
export function takeRecentCelebration(withinMs = 45_000, now = Date.now()): boolean {
  const recent = lastCelebration > 0 && now - lastCelebration < withinMs;
  lastCelebration = 0;
  return recent;
}
