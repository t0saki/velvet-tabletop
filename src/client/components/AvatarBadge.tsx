import React from 'react';
import { AVATARS } from '../../shared/catalog.js';
import type { PlayerSeat } from '../../shared/types.js';
import { Bot, Crown, WifiOff } from 'lucide-react';

export const AvatarBadge: React.FC<{
  seat: PlayerSeat;
  size?: 'sm' | 'md' | 'lg';
  isMe?: boolean;
}> = ({ seat, size = 'md', isMe }) => {
  const avatar = AVATARS.find((a) => a.id === seat.avatarId) ?? AVATARS[0];
  const dims =
    size === 'sm'
      ? 'w-9 h-9'
      : size === 'lg'
        ? 'w-16 h-16'
        : 'w-12 h-12';

  return (
    <div
      className="relative flex w-full min-w-0 flex-col items-center gap-1 select-none"
    >
      <div
        className={`relative flex items-center justify-center rounded-full ${dims} border-2 ${isMe ? 'border-emerald-400' : 'border-white/20'}`}
      >
        <img
            src={avatar.image}
            alt={seat.name}
            className="h-full w-full rounded-full object-cover"
          />
        {seat.isHost && (
          <span
            title="Host"
            className="absolute -top-1.5 -right-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-gold text-ink shadow"
          >
            <Crown className="h-3 w-3" />
          </span>
        )}
        {(seat.isBot || seat.botTakeover) && (
          <span
            title="AI"
            className="absolute -bottom-1 -right-1 flex h-4.5 w-4.5 items-center justify-center rounded-full bg-indigo-500 text-white shadow"
          >
            <Bot className="h-3 w-3" />
          </span>
        )}
        {!seat.isBot && !seat.botTakeover && !seat.connected && (
          <span
            title="Disconnected"
            className="absolute -bottom-1 -right-1 flex h-4.5 w-4.5 items-center justify-center rounded-full bg-rose-600 text-white shadow"
          >
            <WifiOff className="h-2.5 w-2.5" />
          </span>
        )}
      </div>
      <div className="max-w-full truncate text-center text-xs font-medium text-ivory">
        {seat.name}
      </div>
      {seat.score > 0 && (
        <div className="inline-flex items-center gap-0.5 rounded-full border border-gold/40 bg-gold/15 px-1.5 py-0.5 text-3xs font-black text-gold-soft">
          <span>🏆</span>
          <span>{seat.score}</span>
        </div>
      )}
    </div>
  );
};
