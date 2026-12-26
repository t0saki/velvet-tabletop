import React from 'react';
import type { IntriguePrivateState, IntriguePublicState } from '../../shared/types/intrigue.js';
import { PhoneTable } from './intrigue/PhoneTable.js';
import { TvTable } from './intrigue/TvTable.js';
import type { GameViewProps } from './viewProps.js';

export type IntrigueProps = GameViewProps<IntriguePublicState, IntriguePrivateState>;

export const IntrigueView: React.FC<IntrigueProps> = (props) =>
  props.isTvMode ? <TvTable {...props} /> : <PhoneTable {...props} />;
