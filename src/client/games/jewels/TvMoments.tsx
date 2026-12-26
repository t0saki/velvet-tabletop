import React from 'react';
import type { JewelsPublicState } from '../../../shared/types/jewels.js';
import { useI18n } from '../../i18n/useI18n.js';
import { Face } from '../../ui/Face.js';
import type { Seats } from '../../ui/useSeats.js';
import { GuestPicture } from './look.js';
import { GUEST_NAMES, MOMENT_DELAY_MS, T } from './text.js';

/** The two moments that belong to everybody: a guest arrives, or the last round is called. */
export const TvMoments: React.FC<{ pub: JewelsPublicState } & Seats> = ({ pub, seatOf, nameOf }) => {
  const { pick } = useI18n();
  const player = pub.players.find((p) => p.playerId === pub.currentPlayerId);
  const guestId = pub.phase === 'visit' ? player?.guests.at(-1) : undefined;
  if (!player || (!guestId && pub.phase !== 'last_call')) return null;
  const seat = seatOf(player.playerId);
  const name = nameOf(player.playerId);
  return (
    <div
      className="animate-card-deal fixed inset-0 z-40 flex items-center justify-center bg-ink/75"
      style={{ animationDelay: `${MOMENT_DELAY_MS}ms` }}
    >
      <div className="flex w-full items-center justify-center gap-14 border-y-2 border-gold bg-ink py-10 shadow-2xl">
        {guestId ? (
          <>
            <GuestPicture guestId={guestId} className="h-[19rem] w-[14.25rem] rounded-2xl border-4" />
            <div className="min-w-0 space-y-4">
              <p className="text-xl font-bold text-gold">{pick(T.guestAtDoor)}</p>
              <p className="title-display text-7xl text-ivory">{pick(GUEST_NAMES[guestId])}</p>
              <p className="flex items-center gap-4 text-3xl text-ivory">
                <Face seat={seat} className="h-16 w-16" />
                <span className="max-w-[22rem] truncate">{name}</span>
                <span className="title-display text-5xl text-gold-soft">{pick(T.guestPoints)}</span>
              </p>
            </div>
          </>
        ) : (
          <>
            <Face seat={seat} className="h-56 w-56" />
            <div className="space-y-4">
              <p className="text-3xl text-ivory">{pick(T.lastCall(name, player.points))}</p>
              <p className="title-display text-8xl text-gold-soft">{pick(T.lastRound)}</p>
              <p className="text-xl text-slate-200">{pick(T.lastRoundCap)}</p>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
