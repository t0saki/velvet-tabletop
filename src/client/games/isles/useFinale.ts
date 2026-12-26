import { useEffect, useRef } from 'react';
import { ISLES_FINALE, type IslesPlayerPublic, type IslesPublicState } from '../../../shared/types/isles.js';
import { soundEngine } from '../../audio/soundEngine.js';
import { remainingMs } from '../../lib/clock.js';
import { useMoment } from './useMoment.js';

/** Before the landmarks come to light, and from then on. */
export type FinaleStage = 'hold' | 'landmarks' | null;

function readFinale(pub: IslesPublicState): FinaleStage {
  if (pub.phase !== 'finale' || !pub.phaseDeadline) return null;
  const hasLandmarks = pub.players.some((p) => (p.landmarks ?? 0) > 0);
  return hasLandmarks && remainingMs(pub.phaseDeadline) <= ISLES_FINALE.landmarksMs ? 'landmarks' : 'hold';
}

export function useFinale(pub: IslesPublicState, audible: boolean): FinaleStage {
  const stage = useMoment(pub, 'finale', readFinale);
  const heard = useRef(stage);
  useEffect(() => {
    if (audible && heard.current === 'hold' && stage === 'landmarks') soundEngine.playSfx('cardFlip');
    heard.current = stage;
  }, [stage, audible]);
  return stage;
}

/** Landmarks everybody may see by now. */
export const landmarksShown = (p: IslesPlayerPublic, stage: FinaleStage): number =>
  stage === 'landmarks' ? (p.landmarks ?? 0) : 0;
