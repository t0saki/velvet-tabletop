import React from 'react';
import type { LastcardPrivateState, LastcardPublicState } from '../../shared/types/lastcard.js';
import { LastcardMotion } from './lastcard/motion.js';
import { PhoneTable } from './lastcard/PhoneTable.js';
import { TvTable } from './lastcard/TvTable.js';
import { useCount, type CountStage } from './lastcard/useStage.js';
import type { GameViewProps } from './viewProps.js';

export type LastcardProps = GameViewProps<LastcardPublicState, LastcardPrivateState> & { count: CountStage };

export const LastcardView: React.FC<GameViewProps<LastcardPublicState, LastcardPrivateState>> = (props) => {
  const count = useCount(props.pub, props.canSpeakStage);
  const Table = props.isTvMode ? TvTable : PhoneTable;
  return (
    <>
      <LastcardMotion />
      <Table {...props} count={count} />
    </>
  );
};
