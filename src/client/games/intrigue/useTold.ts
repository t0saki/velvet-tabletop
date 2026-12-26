import { useEffect, useState } from 'react';
import { INTRIGUE_PROOF_MS, type IntriguePublicState } from '../../../shared/types/intrigue.js';
import { remainingMs } from '../../lib/clock.js';

/** The card has turned over by then. */
const TURNED_MS = 500;
const TICK_MS = 60;

const isTurned = ({ phase, phaseDeadline }: IntriguePublicState) =>
  phase !== 'proof' || !phaseDeadline || remainingMs(phaseDeadline) <= INTRIGUE_PROOF_MS - TURNED_MS;

/**
 * The table as far as it may be talked about: while the challenged card is still turning over, no
 * text gives the answer away. Follows the server's clock, so a pause holds it and a screen that
 * reconnects joins in the middle.
 */
export function useTold(pub: IntriguePublicState): IntriguePublicState {
  const [, redraw] = useState(0);
  const turned = isTurned(pub);
  useEffect(() => {
    if (turned) return;
    const timer = setInterval(() => isTurned(pub) && redraw((n) => n + 1), TICK_MS);
    return () => clearInterval(timer);
  }, [pub, turned]);
  if (turned) return pub;
  const play = pub.play!;
  const { truthful: _secret, ...asked } = play.challenges.at(-1)!;
  return { ...pub, phase: 'challenge', play: { ...play, challenges: [...play.challenges.slice(0, -1), asked] } };
}
