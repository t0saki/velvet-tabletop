import React, { useLayoutEffect } from 'react';
import type { OnenightPrivateState, OnenightPublicState } from '../../shared/types/onenight.js';
import { soundEngine } from '../audio/soundEngine.js';
import { useSeats, type Seats } from '../ui/useSeats.js';
import { NightPhone } from './onenight/NightPhone.js';
import { PhoneTable } from './onenight/PhoneTable.js';
import { TvTable } from './onenight/TvTable.js';
import { useReveal, type Reveal } from './onenight/useReveal.js';
import type { GameViewProps } from './viewProps.js';

export type OnenightProps = GameViewProps<OnenightPublicState, OnenightPrivateState> & {
  seats: Seats;
  reveal: Reveal;
};

export const OnenightView: React.FC<GameViewProps<OnenightPublicState, OnenightPrivateState>> = (props) => {
  const { pub, priv, isTvMode, canSpeakStage } = props;
  const seats = useSeats(props.room);
  const reveal = useReveal(pub, canSpeakStage);
  const night = pub.phase === 'night';

  // Before the children's effects, or the first buzz of the night would already be out.
  useLayoutEffect(() => {
    soundEngine.setQuiet(night && !isTvMode);
    return () => soundEngine.setQuiet(false);
  }, [night, isTvMode]);

  const shared = { ...props, seats, reveal };
  if (isTvMode) return <TvTable {...shared} />;
  return night && priv ? <NightPhone {...shared} priv={priv} /> : <PhoneTable {...shared} />;
};
