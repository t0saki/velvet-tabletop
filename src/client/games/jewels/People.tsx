import React from 'react';
import { Lock } from 'lucide-react';
import {
  JEWELS_CARDS,
  JEWELS_COLORS,
  type JewelsMove,
  type JewelsPlayerPublic,
  type JewelsPublicState,
} from '../../../shared/types/jewels.js';
import { useI18n } from '../../i18n/useI18n.js';
import { Face } from '../../ui/Face.js';
import type { SeatOf } from '../../ui/useSeats.js';
import { CardFace } from './Card.js';
import { DiscountChip, Gem, GemCounts, GuestPortrait, GuestWish, LevelIcon } from './look.js';
import { GUEST_NAMES, LEVEL_NAMES, T, moveText } from './text.js';

/** Cards and gems of one player, one column per colour, gold last. */
export const Holdings: React.FC<{
  player: JewelsPlayerPublic;
  className?: string;
  chip?: string;
  gem?: string;
}> = ({ player, className = 'gap-1', chip = 'h-5 w-5 text-xs min-[360px]:w-6', gem = 'h-5.5 w-5.5' }) => (
  <span className={`grid grid-cols-6 ${className}`}>
    {JEWELS_COLORS.map((color) => (
      <span key={color} className="flex items-center justify-center gap-[0.15em]">
        <DiscountChip color={color} count={player.discounts[color]} className={chip} />
        <Gem token={color} count={player.tokens[color]} className={`${gem} ${player.tokens[color] === 0 ? 'opacity-20' : ''}`} />
      </span>
    ))}
    <span className="flex items-center justify-center">
      <Gem token="gold" count={player.tokens.gold} className={`${gem} ${player.tokens.gold === 0 ? 'opacity-20' : ''}`} />
    </span>
  </span>
);

/** Everyone's points at a glance, in turn order. */
export const ScoreStrip: React.FC<{ pub: JewelsPublicState; meId: string | undefined; seatOf: SeatOf }> = ({ pub, meId, seatOf }) => {
  const { pick } = useI18n();
  return (
    <ol className="flex gap-1.5">
      {pub.players.map(({ playerId, points }) => {
        const active = pub.currentPlayerId === playerId;
        return (
          <li
            key={playerId}
            aria-label={`${seatOf(playerId)?.name}, ${pick(T.points(points))}`}
            className={`@container flex min-w-0 flex-1 items-center justify-center gap-1 rounded-full border py-0.5 ${
              active ? 'border-gold-bright bg-gold/20' : 'border-white/10 bg-panel/80'
            }`}
          >
            <Face seat={seatOf(playerId)} className="h-5 w-5 @min-[3.1rem]:h-7 @min-[3.1rem]:w-7" />
            <span
              className={`title-display text-base leading-none tabular-nums @min-[3.1rem]:text-lg ${playerId === meId ? 'text-gold-soft' : 'text-ivory'}`}
            >
              {points}
            </span>
          </li>
        );
      })}
    </ol>
  );
};

export const GuestList: React.FC<{ pub: JewelsPublicState; me: JewelsPlayerPublic | undefined }> = ({ pub, me }) => {
  const { pick } = useI18n();
  return (
    <section>
      <h3 className="mb-1.5 text-xs font-bold text-gold">{pick(pub.guests.length ? T.guests : T.noGuests)}</h3>
      <ul className="grid grid-cols-2 gap-1.5">
        {pub.guests.map((guestId) => (
          <li key={guestId} className="flex min-w-0 items-center gap-2 rounded-xl border border-white/10 bg-panel/85 px-2 py-1.5">
            <GuestPortrait guestId={guestId} className="h-9 w-9" />
            <span className="min-w-0 flex-1 space-y-1">
              <span className="block truncate text-2xs text-slate-300">{pick(GUEST_NAMES[guestId])}</span>
              <GuestWish guestId={guestId} have={me?.discounts} className="h-5 w-6 text-xs" />
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
};

/** For tables without a TV: what everybody owns. */
export const PlayerList: React.FC<{ pub: JewelsPublicState; meId: string | undefined; seatOf: SeatOf }> = ({ pub, meId, seatOf }) => {
  const { pick } = useI18n();
  return (
    <section>
      <h3 className="mb-1.5 text-xs font-bold text-gold">{pick(T.players)}</h3>
      <ul className="space-y-1.5">
        {pub.players.map((player) => {
          const { playerId, guests, reserved, points } = player;
          return (
            <li
              key={playerId}
              className={`rounded-2xl border bg-panel/85 px-2.5 py-2 ${
                pub.currentPlayerId === playerId ? 'border-gold-bright' : 'border-white/10'
              }`}
            >
              <div className="mb-1.5 flex items-center gap-2">
                <Face seat={seatOf(playerId)} className="h-7 w-7" />
                <span className={`min-w-0 flex-1 truncate text-sm font-bold ${playerId === meId ? 'text-gold-soft' : ''}`}>
                  {playerId === meId ? pick(T.you) : seatOf(playerId)?.name}
                </span>
                {guests.map((id) => (
                  <GuestPortrait key={id} guestId={id} className="h-7 w-7" />
                ))}
                <span className="title-display text-lg text-ivory">{pick(T.points(points))}</span>
              </div>
              <Holdings player={player} />
              {reserved.length > 0 && (
                <div className="mt-2 flex items-center gap-1.5">
                  <span className="text-2xs text-slate-300">{pick(T.reservedBy)}</span>
                  {reserved.map(({ cardId, level }, i) =>
                    cardId === null ? (
                      <UnseenCard key={i} level={level} className="aspect-[4/5] w-13" />
                    ) : (
                      <CardFace key={i} cardId={cardId} className="aspect-[4/5] w-13" />
                    ),
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
};

export const UnseenCard: React.FC<{ level: 1 | 2 | 3; className?: string }> = ({ level, className = '' }) => {
  const { pick } = useI18n();
  return (
    <span
      aria-label={pick(T.unseen(pick(LEVEL_NAMES[level])))}
      role="img"
      className={`flex flex-col items-center justify-center gap-[10%] rounded-[0.4rem] border border-gold/40 bg-panel-raised text-gold-soft ${className}`}
    >
      <LevelIcon level={level} className="h-2/5 w-2/5" />
      <Lock className="h-1/4 w-1/4" aria-hidden />
    </span>
  );
};

/** One sentence about a move, with its gems drawn. */
export const MoveLine: React.FC<{ move: JewelsMove; name: string; gem?: string }> = ({ move, name, gem = 'h-5 w-5' }) => {
  const { pick } = useI18n();
  const { kind, gained, returned, cardId, guestId } = move;
  return (
    <span className="inline-flex max-w-full items-center gap-[0.4em]">
      <span className="min-w-0 truncate">
        <span className="font-bold text-ivory">{name}</span> {pick(moveText(move))}
      </span>
      {cardId !== null && <Gem token={JEWELS_CARDS[cardId].color} className={gem} />}
      {kind === 'reserve' && gained.length > 0 && '+'}
      {gained.length > 0 && <GemCounts tokens={gained} className={gem} />}
      {kind !== 'buy' && returned.length > 0 && (
        <>
          <span className="shrink-0">{pick(T.returned)}</span>
          <GemCounts tokens={returned} className={gem} />
        </>
      )}
      {guestId && <span className="shrink-0 font-bold text-gold-soft">· {pick(T.guestCame(pick(GUEST_NAMES[guestId])))}</span>}
    </span>
  );
};

export const MoveList: React.FC<{ pub: JewelsPublicState; nameOf: (id: string) => string }> = ({ pub, nameOf }) => {
  const { pick } = useI18n();
  if (pub.moves.length === 0) return null;
  return (
    <section className="velvet-panel px-3 py-2.5">
      <h3 className="mb-1.5 text-xs font-bold text-gold">{pick(T.moves)}</h3>
      <ol className="space-y-1.5 text-xs text-slate-300">
        {[...pub.moves].reverse().map((move) => (
          <li key={move.turn}>
            <MoveLine move={move} name={nameOf(move.playerId)} />
          </li>
        ))}
      </ol>
    </section>
  );
};
