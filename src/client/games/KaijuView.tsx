import React from 'react';
import type { KaijuPrivateState, KaijuPublicState } from '../../shared/types/kaiju.js';
import { KEYFRAMES } from './kaiju/motion.js';
import { PhoneTable } from './kaiju/PhoneTable.js';
import { TvTable } from './kaiju/TvTable.js';
import type { GameViewProps } from './viewProps.js';

export type KaijuProps = GameViewProps<KaijuPublicState, KaijuPrivateState>;

export const KaijuView: React.FC<KaijuProps> = (props) => (
  <>
    <style>{KEYFRAMES}</style>
    {props.isTvMode ? <TvTable {...props} /> : <PhoneTable {...props} />}
  </>
);
