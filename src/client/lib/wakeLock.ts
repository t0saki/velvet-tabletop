import NoSleep from 'nosleep.js';

/**
 * Keeps phones awake during a match. The site is served over plain HTTP on the LAN, where the
 * Screen Wake Lock API does not exist, so this relies on NoSleep's silent looping video.
 * It can only start from a tap, and the browser stops it whenever the page is hidden.
 */
let lock: NoSleep | null = null;
let wanted = false;
let active = false;

function tryEnable(): void {
  if (!wanted || active || document.visibilityState !== 'visible') return;
  active = true;
  try {
    lock ??= new NoSleep();
    void Promise.resolve(lock.enable()).catch(() => {
      active = false;
    });
  } catch {
    active = false;
  }
}

if (typeof document !== 'undefined') {
  document.addEventListener('click', tryEnable, { capture: true });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') active = false;
  });
}

export function keepAwake(on: boolean): void {
  wanted = on;
  if (on) return;
  if (active) lock?.disable();
  active = false;
}
