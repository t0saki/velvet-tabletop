import React from 'react';
import type { LiftsPrivateState, LiftsPublicState } from '../../shared/types/lifts.js';
import { PhoneTable } from './lifts/PhoneTable.js';
import { TvTable } from './lifts/TvTable.js';
import { useBoarding, type Boarding } from './lifts/useBoarding.js';
import type { GameViewProps } from './viewProps.js';

export type LiftsProps = GameViewProps<LiftsPublicState, LiftsPrivateState> & { boarding: Boarding };

export const LiftsView: React.FC<GameViewProps<LiftsPublicState, LiftsPrivateState>> = (props) => {
  const boarding = useBoarding(props.pub, props.canSpeakStage);
  return props.isTvMode ? <TvTable {...props} boarding={boarding} /> : <PhoneTable {...props} boarding={boarding} />;
};
