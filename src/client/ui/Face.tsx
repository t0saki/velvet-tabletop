import React from 'react';
import { Bot, WifiOff } from 'lucide-react';
import { AVATARS } from '../../shared/catalog.js';
import type { PlayerSeat } from '../../shared/types.js';
import { useI18n } from '../i18n/useI18n.js';

/**
 * A player's picture at the table, on phones and on the TV. It says when AI plays this seat and
 * when a guest's phone has dropped out. The marks sit top left: games put theirs in the other corners.
 */
export const Face: React.FC<{
  seat: PlayerSeat | undefined;
  /** The size, and anything else about the outside. */
  className: string;
  ring?: string;
  ringColor?: string;
}> = ({ seat, className, ring = 'border border-gold/50', ringColor }) => {
  const avatar = AVATARS.find((a) => a.id === seat?.avatarId) ?? AVATARS[0];
  return (
    <span className={`relative block shrink-0 rounded-full bg-ink ${ring} ${className}`} style={{ borderColor: ringColor }}>
      <img src={avatar.image} alt="" className="h-full w-full rounded-full object-cover" />
      {seat && <SeatMark seat={seat} />}
    </span>
  );
};

const SeatMark: React.FC<{ seat: PlayerSeat }> = ({ seat }) => {
  const { t } = useI18n();
  const isAi = seat.isBot || seat.botTakeover;
  if (!isAi && seat.connected) return null;
  const Icon = isAi ? Bot : WifiOff;
  return (
    <span
      role="img"
      aria-label={isAi ? 'AI' : t('offline')}
      className={`absolute top-[14%] left-[14%] flex -translate-1/2 aspect-square w-[clamp(0.8rem,42%,2.5rem)] items-center justify-center rounded-full text-white ring-1 ring-ink ${
        isAi ? 'bg-indigo-500' : 'bg-rose-600'
      }`}
    >
      <Icon className="h-4/5 w-4/5" strokeWidth={2.5} />
    </span>
  );
};
