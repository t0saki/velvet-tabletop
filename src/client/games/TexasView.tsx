import React from 'react';
import type { TexasPrivateState, TexasPublicState } from '../../shared/types/texas.js';
import { PhoneTable } from './texas/PhoneTable.js';
import { TvTable } from './texas/TvTable.js';
import type { GameViewProps } from './viewProps.js';

export type TexasProps = GameViewProps<TexasPublicState, TexasPrivateState>;

export const TexasView: React.FC<TexasProps> = (props) =>
  props.isTvMode ? <TvTable {...props} /> : <PhoneTable {...props} />;
