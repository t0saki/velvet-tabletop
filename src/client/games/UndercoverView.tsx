import React from 'react';
import type {
  UndercoverEliminated,
  UndercoverPrivateState,
  UndercoverPublicState,
} from '../../shared/types/undercover.js';
import { PhoneTable } from './undercover/PhoneTable.js';
import { TvTable } from './undercover/TvTable.js';
import { useReveal, type Reveal } from './undercover/useReveal.js';
import type { GameViewProps } from './viewProps.js';

type Props = GameViewProps<UndercoverPublicState, UndercoverPrivateState>;

export type UndercoverProps = Props & {
  reveal: Reveal;
  /** The player whose role is being shown right now. */
  out: UndercoverEliminated | null;
};

export const UndercoverView: React.FC<Props> = (props) => {
  const { pub, isTvMode, canSpeakStage } = props;
  const reveal = useReveal(pub, canSpeakStage);
  const out = pub.phase === 'elimination_reveal' ? (pub.eliminated.at(-1) ?? null) : null;
  // While that card is face down, nothing else on the screen may already know the role.
  const shown = out && !reveal.flipped ? { ...pub, eliminated: pub.eliminated.slice(0, -1) } : pub;
  const table = { ...props, pub: shown, reveal, out };
  return isTvMode ? <TvTable {...table} /> : <PhoneTable {...table} />;
};
