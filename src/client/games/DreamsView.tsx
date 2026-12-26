import React from 'react';
import type { DreamsPrivateState, DreamsPublicState } from '../../shared/types/dreams.js';
import { PhoneTable } from './dreams/PhoneTable.js';
import { TvTable } from './dreams/TvTable.js';
import { usePreload } from './dreams/usePreload.js';
import { useStage, type DreamsStage } from './dreams/useStage.js';
import type { GameViewProps } from './viewProps.js';

export type DreamsProps = GameViewProps<DreamsPublicState, DreamsPrivateState> & {
  stage: DreamsStage;
};

export const DreamsView: React.FC<GameViewProps<DreamsPublicState, DreamsPrivateState>> = (props) => {
  const stage = useStage(props.pub, props.canSpeakStage);
  usePreload([...(props.priv?.hand ?? []), ...props.pub.wall]);
  return props.isTvMode ? <TvTable {...props} stage={stage} /> : <PhoneTable {...props} stage={stage} />;
};
