import React, { useLayoutEffect } from 'react';
import type { WerewolfPrivateState, WerewolfPublicState } from '../../shared/types/werewolf.js';
import { soundEngine } from '../audio/soundEngine.js';
import type { GameViewProps } from './viewProps.js';
import { DayPhone } from './werewolf/DayPhone.js';
import { NightPhone } from './werewolf/NightPhone.js';
import { TableProvider } from './werewolf/table.js';
import { TvTable } from './werewolf/TvTable.js';

export const WerewolfView: React.FC<GameViewProps<WerewolfPublicState, WerewolfPrivateState>> = ({
  room,
  pub,
  priv,
  isTvMode,
  isHost,
  onAction,
  onEmit,
}) => {
  const night = pub.phase === 'night_act' || pub.phase === 'night_witch';
  const paused = room.status === 'paused';

  // Before the children's effects, or the first buzz of the night would already be out.
  useLayoutEffect(() => {
    soundEngine.setQuiet(night && !isTvMode);
    return () => soundEngine.setQuiet(false);
  }, [night, isTvMode]);

  let screen: React.ReactNode;
  if (isTvMode) {
    screen = <TvTable paused={paused} isHost={isHost} onEmit={onEmit} />;
  } else if (night && priv) {
    screen = (
      <NightPhone
        key={`${pub.dayNumber}${pub.phase}`}
        priv={priv}
        paused={paused}
        onAction={onAction}
      />
    );
  } else {
    screen = (
      <DayPhone priv={priv} paused={paused} isHost={isHost} onAction={onAction} onEmit={onEmit} />
    );
  }
  return (
    <TableProvider room={room} pub={pub}>
      {screen}
    </TableProvider>
  );
};
