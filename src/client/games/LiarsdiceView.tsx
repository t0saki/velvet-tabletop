import React from 'react';
import type { LiarsdicePrivateState, LiarsdicePublicState } from '../../shared/types/liarsdice.js';
import { PhoneTable } from './liarsdice/PhoneTable.js';
import { TvTable } from './liarsdice/TvTable.js';
import { useReveal } from './liarsdice/useReveal.js';
import type { GameViewProps } from './viewProps.js';

export type LiarsdiceProps = GameViewProps<LiarsdicePublicState, LiarsdicePrivateState> & {
  reveal: ReturnType<typeof useReveal>;
};

export const LiarsdiceView: React.FC<GameViewProps<LiarsdicePublicState, LiarsdicePrivateState>> = (
  props,
) => {
  const reveal = useReveal(props.pub, props.canSpeakStage);
  return props.isTvMode ? <TvTable {...props} reveal={reveal} /> : <PhoneTable {...props} reveal={reveal} />;
};
