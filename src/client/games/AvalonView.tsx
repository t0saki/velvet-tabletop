import React from 'react';
import type { AvalonPrivateState, AvalonPublicState } from '../../shared/types/avalon.js';
import { useSeats } from '../ui/useSeats.js';
import { PhoneTable } from './avalon/PhoneTable.js';
import { TvTable } from './avalon/TvTable.js';
import { useReveal } from './avalon/useReveal.js';
import type { GameViewProps } from './viewProps.js';

export const AvalonView: React.FC<GameViewProps<AvalonPublicState, AvalonPrivateState>> = ({
  room,
  pub,
  priv,
  isTvMode,
  isHost,
  canSpeakStage,
  onAction,
  onEmit,
}) => {
  const reveal = useReveal(pub, canSpeakStage);
  const { seatOf, nameOf } = useSeats(room);
  const shared = { room, pub, seatOf, nameOf, reveal, isHost, onEmit };

  if (isTvMode) return <TvTable {...shared} />;
  return (
    <PhoneTable
      {...shared}
      priv={priv}
      send={(action) => void onAction(action)}
    />
  );
};
