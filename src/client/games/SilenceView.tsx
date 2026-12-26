import React, { useEffect, useRef } from 'react';
import type { SilencePrivateState, SilencePublicState } from '../../shared/types/silence.js';
import { soundEngine } from '../audio/soundEngine.js';
import { PhoneTable } from './silence/PhoneTable.js';
import { Keyframes } from './silence/parts.js';
import { TvTable } from './silence/TvTable.js';
import type { GameViewProps } from './viewProps.js';

const LANDING_BUZZ_MS = 25;
const SLIP_BUZZ_MS = 120;

/** Nobody looks at the phone all the time: a card going down can be felt. */
function useBuzz({ pile, phase }: SilencePublicState, isPhone: boolean): void {
  const felt = useRef(pile.length);
  useEffect(() => {
    if (isPhone && pile.length > felt.current) soundEngine.haptic(LANDING_BUZZ_MS);
    felt.current = pile.length;
  }, [pile.length, isPhone]);
  useEffect(() => {
    if (isPhone && phase === 'slip') soundEngine.haptic(SLIP_BUZZ_MS);
  }, [phase, isPhone]);
}

export const SilenceView: React.FC<GameViewProps<SilencePublicState, SilencePrivateState>> = (props) => {
  useBuzz(props.pub, !props.isTvMode);
  // A pause holds what follows the server's clock. Everything else may finish coming in.
  const isPaused = props.room.pausedAt !== undefined;
  return (
    <div className={`h-full ${isPaused ? '[&_[data-clock]]:[animation-play-state:paused]!' : ''}`}>
      <Keyframes />
      {props.isTvMode ? <TvTable {...props} /> : <PhoneTable {...props} />}
    </div>
  );
};
