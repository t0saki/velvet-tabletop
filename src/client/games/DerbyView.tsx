import React from 'react';
import type { DerbyPrivateState, DerbyPublicState } from '../../shared/types/derby.js';
import { PhoneTable } from './derby/PhoneTable.js';
import { TvTable } from './derby/TvTable.js';
import { useStage, type Stage } from './derby/useStage.js';
import type { GameViewProps } from './viewProps.js';

export type DerbyProps = GameViewProps<DerbyPublicState, DerbyPrivateState> & { stage: Stage };

export const DerbyView: React.FC<GameViewProps<DerbyPublicState, DerbyPrivateState>> = (props) => {
  const stage = useStage(props.pub, props.canSpeakStage);
  return props.isTvMode ? <TvTable {...props} stage={stage} /> : <PhoneTable {...props} stage={stage} />;
};
