/**
 * Countdown deadlines are server timestamps, and phone clocks are often minutes off,
 * so all remaining-time maths goes through here.
 */
let offsetMs = 0;
let frozenAt: number | undefined;

export function syncClock(serverTime: number, pausedAt: number | undefined): void {
  offsetMs = serverTime - Date.now();
  frozenAt = pausedAt;
}

export function serverNow(): number {
  return Date.now() + offsetMs;
}

/** Milliseconds until a server deadline; stands still while the match is paused. */
export function remainingMs(deadline: number): number {
  return Math.max(0, deadline - (frozenAt ?? serverNow()));
}
