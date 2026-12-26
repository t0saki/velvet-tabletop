import { useEffect, useRef, useState } from 'react';
import { afterTurn, turnTiming, type VaultPublicState } from '../../../shared/types/vault.js';
import { soundEngine } from '../../audio/soundEngine.js';
import { remainingMs } from '../../lib/clock.js';

const TICK_MS = 60;

const suspenseOver = (pub: VaultPublicState): boolean => {
  const { phase, turn, phaseDeadline } = pub;
  if (phase !== 'turn' || !turn || !phaseDeadline) return false;
  const { suspenseMs, totalMs } = turnTiming(pub, turn);
  return totalMs - remainingMs(phaseDeadline) >= suspenseMs;
};

export interface VaultTable {
  /** What the screen may show now: once the choices are up, those who left are already at home. */
  pub: VaultPublicState;
  /** The choices of this turn are open. */
  turned: boolean;
}

/**
 * Follows the server's clock, so every screen shows the choices at the same moment, a pause
 * holds them back, and a screen that reconnects joins in the middle.
 */
export function useVaultTable(pub: VaultPublicState, audible: boolean): VaultTable {
  const [turned, setTurned] = useState(() => suspenseOver(pub));
  const running = pub.phase === 'turn';

  useEffect(() => {
    const update = () => setTurned(suspenseOver(pub));
    update();
    if (!running) return;
    const timer = setInterval(update, TICK_MS);
    return () => clearInterval(timer);
  }, [pub, running]);

  const heard = useRef(turned);
  useEffect(() => {
    const isNew = turned && !heard.current;
    heard.current = turned;
    if (isNew && audible) soundEngine.playSfx(pub.turn?.homeIds.length ? 'cashRegister' : 'cardSlide');
  }, [turned, audible, pub.turn]);

  // The effect above runs after paint; never carry an open choice over into the next phase.
  const open = running && turned && pub.turn !== null;
  return { pub: open ? { ...pub, ...afterTurn(pub, pub.turn!) } : pub, turned: open };
}
