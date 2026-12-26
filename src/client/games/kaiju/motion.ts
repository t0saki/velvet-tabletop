/** Everything that moves in this game. The view puts the keyframes on the page once. */
export const KEYFRAMES = `
@keyframes kaiju-tumble {
  0% { transform: translateY(0) rotate(0); }
  25% { transform: translateY(-14%) rotate(95deg); }
  50% { transform: translateY(0) rotate(180deg); }
  75% { transform: translateY(-9%) rotate(265deg); }
  100% { transform: translateY(0) rotate(360deg); }
}
@keyframes kaiju-land {
  0% { transform: translateY(-16%) scale(1.22) rotate(-14deg); }
  55% { transform: translateY(0) scale(0.94) rotate(3deg); }
  100% { transform: none; }
}
@keyframes kaiju-appear {
  from { opacity: 0; }
}
@keyframes kaiju-float {
  0% { opacity: 0; transform: translateY(40%) scale(0.5); }
  18% { opacity: 1; transform: translateY(0) scale(1.25); }
  32% { transform: translateY(0) scale(1); }
  75% { opacity: 1; transform: translateY(-15%); }
  100% { opacity: 0; transform: translateY(-70%); }
}
@keyframes kaiju-shake {
  0%, 100% { transform: translate(0, 0) rotate(0); }
  15% { transform: translate(-7%, 2%) rotate(-5deg); }
  30% { transform: translate(7%, -2%) rotate(5deg); }
  45% { transform: translate(-5%, 1%) rotate(-3deg); }
  60% { transform: translate(5%, -1%) rotate(3deg); }
  80% { transform: translate(-2%, 0) rotate(-1deg); }
}
@keyframes kaiju-slash {
  0% { opacity: 1; clip-path: inset(0 0 100% 0); }
  30%, 65% { opacity: 1; clip-path: inset(0); }
  100% { opacity: 0; clip-path: inset(0); }
}
@keyframes kaiju-pounce {
  0%, 100% { transform: scale(1); }
  35% { transform: scale(1.16) rotate(-3deg); }
}`;

/** The dice of one roll come to rest one after the other. */
const LANDING_STEP_MS = 90;

export const landingDelay = (index: number): number => index * LANDING_STEP_MS;
export const TUMBLE = (index: number): string => `kaiju-tumble ${420 + index * 35}ms linear infinite`;
export const LAND = 'kaiju-land 240ms ease-out both';
/** For words that would give away dice that are still coming to rest. */
export const APPEAR_AFTER = (dice: number): string => `kaiju-appear 200ms ease-out ${landingDelay(dice)}ms both`;
export const FLOAT = 'kaiju-float 1.6s ease-out both';
export const SHAKE = 'kaiju-shake 620ms ease-in-out both';
export const SLASH = 'kaiju-slash 900ms ease-out both';
export const POUNCE = 'kaiju-pounce 480ms ease-in-out both';
