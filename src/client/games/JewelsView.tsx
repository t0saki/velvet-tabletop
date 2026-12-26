import React from 'react';
import type { JewelsPrivateState, JewelsPublicState } from '../../shared/types/jewels.js';
import { PhoneTable } from './jewels/PhoneTable.js';
import { TvTable } from './jewels/TvTable.js';
import type { GameViewProps } from './viewProps.js';

export type JewelsProps = GameViewProps<JewelsPublicState, JewelsPrivateState>;

export const JewelsView: React.FC<JewelsProps> = (props) =>
  props.isTvMode ? <TvTable {...props} /> : <PhoneTable {...props} />;
