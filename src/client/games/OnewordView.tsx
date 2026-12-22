import React from 'react';
import { PhoneTable } from './oneword/PhoneTable.js';
import { TvTable } from './oneword/TvTable.js';
import type { OnewordProps } from './oneword/parts.js';
import { usePlacedCards } from './oneword/useTable.js';

export const OnewordView: React.FC<OnewordProps> = (props) => {
  const placed = usePlacedCards(props.pub, props.canSpeakStage);
  return props.isTvMode ? (
    <TvTable {...props} placed={placed} />
  ) : (
    <PhoneTable key={props.pub.round} {...props} placed={placed} />
  );
};
