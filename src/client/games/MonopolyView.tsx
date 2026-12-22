import React from 'react';
import type { MonopolyPrivateState, MonopolyPublicState } from '../../shared/types/monopoly.js';
import { PhoneTable } from './monopoly/PhoneTable.js';
import { TvTable } from './monopoly/TvTable.js';
import { useStage, type Stage } from './monopoly/useStage.js';
import type { GameViewProps } from './viewProps.js';

export type MonopolyProps = GameViewProps<MonopolyPublicState, MonopolyPrivateState> & { stage: Stage };

export const MonopolyView: React.FC<GameViewProps<MonopolyPublicState, MonopolyPrivateState>> = (props) => {
  const stage = useStage(props.pub, props.canSpeakStage);
  return props.isTvMode ? <TvTable {...props} stage={stage} /> : <PhoneTable {...props} stage={stage} />;
};
