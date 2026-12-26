import React from 'react';
import type { IslesPrivateState, IslesPublicState } from '../../shared/types/isles.js';
import { PhoneTable } from './isles/PhoneTable.js';
import { TvTable } from './isles/TvTable.js';
import { useFinale, type FinaleStage } from './isles/useFinale.js';
import { useThrow, type ThrowView } from './isles/useThrow.js';
import type { GameViewProps } from './viewProps.js';

export type IslesProps = GameViewProps<IslesPublicState, IslesPrivateState> & {
  dice: ThrowView;
  finale: FinaleStage;
};

export const IslesView: React.FC<GameViewProps<IslesPublicState, IslesPrivateState>> = (props) => {
  const dice = useThrow(props.pub);
  const finale = useFinale(props.pub, props.canSpeakStage);
  const Table = props.isTvMode ? TvTable : PhoneTable;
  return <Table {...props} dice={dice} finale={finale} />;
};
