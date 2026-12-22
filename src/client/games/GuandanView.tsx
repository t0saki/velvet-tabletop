import React from 'react';
import type { GuandanPrivateState, GuandanPublicState } from '../../shared/types/guandan.js';
import { PhoneTable } from './guandan/PhoneTable.js';
import { TvTable } from './guandan/TvTable.js';
import { useResultReady } from './guandan/shared.js';
import type { GameViewProps } from './viewProps.js';

export type GuandanProps = GameViewProps<GuandanPublicState, GuandanPrivateState> & {
  /** The deal is over and its last cards have been seen. */
  resultReady: boolean;
};

export const GuandanView: React.FC<GameViewProps<GuandanPublicState, GuandanPrivateState>> = (props) => {
  const resultReady = useResultReady(props.pub);
  const Table = props.isTvMode ? TvTable : PhoneTable;
  return <Table {...props} resultReady={resultReady} />;
};
