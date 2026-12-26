import React, { useRef } from 'react';
import { Bookmark } from 'lucide-react';
import {
  JEWELS_CARDS,
  JEWELS_LEVELS,
  JEWELS_TOKENS,
  type JewelsPlayerPublic,
  type JewelsPublicState,
} from '../../../shared/types/jewels.js';
import type { PlayerSeat } from '../../../shared/types.js';
import { useI18n } from '../../i18n/useI18n.js';
import { Face } from '../../ui/Face.js';
import { TvPlay } from '../../ui/PlayLayout.js';
import { useSeats } from '../../ui/useSeats.js';
import type { JewelsProps } from '../JewelsView.js';
import { CardFace, ReservedTag } from './Card.js';
import { Flights, spot } from './Flights.js';
import { Gem, GuestPicture, GuestPortrait, GuestWish, LevelIcon } from './look.js';
import { Holdings, MoveLine, UnseenCard } from './People.js';
import { GUEST_NAMES, LEVEL_NAMES, T, lastRoundReason, winnersOf } from './text.js';
import { TvMoments } from './TvMoments.js';
import { TvResults, WinnerReveal } from './TvResults.js';

export const TvTable: React.FC<JewelsProps> = ({ room, pub, isHost, onEmit }) => {
  const { pick } = useI18n();
  const { seatOf, nameOf } = useSeats(room);
  const stage = useRef<HTMLDivElement>(null);
  const paused = room.status === 'paused';

  if (pub.phase === 'game_over') {
    return (
      <TvPlay
        title={pick(T.results)}
        headline={<WinnerReveal pub={pub}>{pick(T.winner(winnersOf(pub, nameOf)))}</WinnerReveal>}
        paused={paused}
      >
        <TvResults pub={pub} seatOf={seatOf} isHost={isHost} onEmit={onEmit} />
      </TvPlay>
    );
  }

  const last = pub.moves.at(-1);
  const name = nameOf(pub.currentPlayerId);
  const headline = {
    turn: T.turnOf(name),
    guest: T.guestChoosing(name),
    visit: T.guestAtDoor,
    last_call: T.lastRound,
    closing: T.closing,
  }[pub.phase];
  const title = pub.lastRound ? [T.lastRound, lastRoundReason(pub)].map(pick).join(' · ') : pick(T.round(pub.round, pub.target));
  return (
    <TvPlay
      title={<span className={pub.lastRound ? 'text-amber-200' : ''}>{title}</span>}
      headline={
        <span className="flex items-center gap-6">
          <span className="max-w-[50%] shrink-0 truncate">{pick(headline)}</span>
          {last && (
            <span key={last.turn} className="animate-card-deal min-w-0 font-sans text-lg font-normal text-slate-300">
              <MoveLine move={last} name={nameOf(last.playerId)} gem="h-7 w-7" />
            </span>
          )}
        </span>
      }
      deadline={pub.phase === 'turn' || pub.phase === 'guest' ? pub.phaseDeadline : undefined}
      paused={paused}
    >
      <div ref={stage} className="grid h-full grid-cols-[4.4rem_minmax(0,1fr)_25.5rem] gap-5">
        <Bank pub={pub} />
        <div className="flex min-h-0 flex-col gap-2.5">
          <Guests pub={pub} />
          {[...JEWELS_LEVELS].reverse().map((level) => (
            <ShopRow key={level} pub={pub} level={level} />
          ))}
        </div>
        <ul className="flex min-h-0 flex-col gap-2">
          {pub.players.map((player) => (
            <PlayerPanel
              key={player.playerId}
              player={player}
              seat={seatOf(player.playerId)}
              active={pub.currentPlayerId === player.playerId}
              target={pub.target}
            />
          ))}
          <RecentMoves pub={pub} nameOf={nameOf} />
        </ul>
        <Flights pub={pub} stage={stage} />
        <TvMoments pub={pub} seatOf={seatOf} nameOf={nameOf} />
      </div>
    </TvPlay>
  );
};

/** Fills the space that small tables leave under the players. */
const MOVES_SHOWN: Record<number, number> = { 2: 7, 3: 3 };
const RecentMoves: React.FC<{ pub: JewelsPublicState; nameOf: (id: string) => string }> = ({ pub, nameOf }) => {
  const { pick } = useI18n();
  const shown = MOVES_SHOWN[pub.players.length] ?? 0;
  if (shown === 0 || pub.moves.length === 0) return null;
  return (
    <li className="velvet-panel min-h-0 flex-1 overflow-hidden px-4 py-3 text-base text-slate-300">
      <h3 className="mb-1.5 font-bold text-gold">{pick(T.moves)}</h3>
      <ol className="space-y-1.5">
        {pub.moves
          .slice(-shown)
          .reverse()
          .map((move) => (
            <li key={move.turn}>
              <MoveLine move={move} name={nameOf(move.playerId)} gem="h-6 w-6" />
            </li>
          ))}
      </ol>
    </li>
  );
};

const Bank: React.FC<{ pub: JewelsPublicState }> = ({ pub }) => (
  <ul className="velvet-panel flex flex-col items-center justify-around py-2">
    {JEWELS_TOKENS.map((token) => (
      <li key={token} data-spot={spot.bank(token)} className={pub.bank[token] === 0 ? 'opacity-25' : ''}>
        <Gem token={token} count={pub.bank[token]} className="h-15 w-15 drop-shadow-lg" />
      </li>
    ))}
  </ul>
);

const Guests: React.FC<{ pub: JewelsPublicState }> = ({ pub }) => {
  const { pick } = useI18n();
  return (
    <ul className="flex h-21 justify-center gap-2">
      {pub.guests.map((guestId) => (
        <li
          key={guestId}
          className={`@container min-w-0 max-w-[8.4rem] flex-1 overflow-hidden rounded-2xl border ${
            pub.guestChoice.includes(guestId) ? 'border-gold-bright bg-gold/30' : 'border-gold/35 bg-panel/90'
          }`}
        >
          <span className="flex h-full">
            <span className="relative w-[62cqw]">
              <GuestPicture
                guestId={guestId}
                className="h-full w-full border-0 pb-5"
                crop="origin-[50%_40%] scale-115 object-cover object-[50%_25%]"
              />
              <span className="absolute inset-x-0 bottom-0 bg-ink/80 text-center text-[min(11.6cqw,1rem)] leading-[1.5] font-bold whitespace-nowrap text-ivory">
                {pick(GUEST_NAMES[guestId])}
              </span>
            </span>
            <span className="flex flex-1 items-center justify-center">
              <GuestWish guestId={guestId} stacked className="h-5.5 w-7 text-base" />
            </span>
          </span>
        </li>
      ))}
    </ul>
  );
};

const ShopRow: React.FC<{ pub: JewelsPublicState; level: 1 | 2 | 3 }> = ({ pub, level }) => {
  const { pick } = useI18n();
  const left = pub.deckLeft[level];
  return (
    <div className="grid min-h-0 flex-1 grid-cols-[5.7rem_repeat(4,minmax(0,1fr))] gap-2.5">
      <div
        data-spot={spot.deck(level)}
        className={`flex flex-col items-center justify-center gap-1 rounded-2xl border border-gold/35 bg-panel/90 text-gold-soft ${left === 0 ? 'opacity-40' : ''}`}
      >
        <LevelIcon level={level} className="h-9 w-9" />
        <span className="title-display text-[0.9rem]">{pick(LEVEL_NAMES[level])}</span>
        <span className="text-base text-slate-300 tabular-nums">{left}</span>
      </div>
      {pub.shop[level].map((cardId, slot) => (
        <span key={slot} data-spot={spot.card(level, slot)} className="flex min-h-0 justify-center">
          {cardId === null ? (
            <span className="flex h-full w-full items-center justify-center rounded-2xl border border-dashed border-white/15 text-base text-slate-400">
              {pick(T.empty)}
            </span>
          ) : (
            <CardFace
              key={cardId}
              cardId={cardId}
              className="animate-flip-in h-full w-full border border-gold/40 shadow-xl"
            />
          )}
        </span>
      ))}
    </div>
  );
};

const PlayerPanel: React.FC<{
  player: JewelsPlayerPublic;
  seat: PlayerSeat | undefined;
  active: boolean;
  target: number;
}> = ({ player, seat, active, target }) => {
  const { playerId, points, guests, reserved } = player;
  return (
    <li
      data-spot={spot.player(playerId)}
      className={`relative flex max-h-32 min-h-0 flex-1 flex-col justify-center gap-1.5 overflow-hidden rounded-2xl border-2 px-3 ${
        active ? 'border-gold-bright bg-gold/15 shadow-[0_0_1.6rem_rgb(212_175_55/0.35)]' : 'border-white/10 bg-panel/90'
      }`}
    >
      <div className="flex items-center gap-2">
        <Face seat={seat} className="h-9 w-9" />
        <span
          className={`min-w-0 flex-1 truncate font-bold text-ivory ${(seat?.name.length ?? 0) > 10 ? 'text-base' : 'text-lg'}`}
        >
          {seat?.name}
        </span>
        {reserved.length > 0 && <Bookmark className="-mr-1 h-5 w-5 shrink-0 text-slate-400" aria-hidden />}
        {reserved.map(({ cardId, level }, i) =>
          cardId === null ? (
            <UnseenCard key={i} level={level} className="h-8.5 w-6.5" />
          ) : (
            <ReservedTag key={i} card={JEWELS_CARDS[cardId]} className="h-8.5 w-6.5" />
          ),
        )}
        {guests.map((id) => (
          <GuestPortrait key={id} guestId={id} className="h-8 w-8" />
        ))}
        <span key={points} className="title-display animate-card-deal min-w-9 text-right text-3xl leading-none text-gold-soft tabular-nums">
          {points}
        </span>
      </div>
      <Holdings player={player} className="gap-1" chip="h-6 w-7.5 text-base" gem="h-7 w-7" />
      {/* How close everybody is to ending the match. */}
      <span className="absolute inset-x-0 bottom-0 h-1 bg-white/5" aria-hidden>
        <span
          className="block h-full bg-gold transition-[width] duration-700"
          style={{ width: `${Math.min(100, (100 * points) / target)}%` }}
        />
      </span>
    </li>
  );
};
