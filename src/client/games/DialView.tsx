import React, { useEffect, useRef } from 'react';
import type { DialPrivateState, DialPublicState } from '../../shared/types/dial.js';
import { soundEngine } from '../audio/soundEngine.js';
import type { DialViewProps } from './dial/parts.js';
import { PhoneTable } from './dial/PhoneTable.js';
import { TvTable } from './dial/TvTable.js';
import { useReveal } from './dial/useReveal.js';
import type { GameViewProps } from './viewProps.js';

/** Reads each new hint out, but not an old one after a reload. */
function useSpokenHint({ room, pub, canSpeakStage }: DialViewProps): void {
  const text = pub.hint?.text;
  const spoken = useRef(text ? pub.round : 0);
  useEffect(() => {
    if (!text || spoken.current === pub.round) return;
    spoken.current = pub.round;
    void soundEngine.speakDynamicLine(text, room.language, `${room.language}_host_female`, canSpeakStage);
  }, [text, pub.round, room.language, canSpeakStage]);
}

export const DialView: React.FC<GameViewProps<DialPublicState, DialPrivateState>> = (props) => {
  const stage = useReveal(props.pub, props.canSpeakStage);
  useSpokenHint(props);
  return props.isTvMode ? <TvTable {...props} stage={stage} /> : <PhoneTable {...props} stage={stage} />;
};
