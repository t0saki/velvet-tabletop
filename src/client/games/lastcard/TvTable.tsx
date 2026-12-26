import React from 'react';
import type { LastcardPublicState } from '../../../shared/types/lastcard.js';
import { useI18n } from '../../i18n/useI18n.js';
import { TvPlay } from '../../ui/PlayLayout.js';
import { useSeats, type Seats } from '../../ui/useSeats.js';
import type { LastcardProps } from '../LastcardView.js';
import { ColorLight } from './motion.js';
import { T, eventText } from './text.js';
import { TvCentre } from './TvCentre.js';
import { TvFlights } from './TvFlights.js';
import { TvCount, TvPlaces } from './TvResults.js';
import { TvSeat, isRoomy } from './TvSeat.js';
import { useFreshEvents } from './useStage.js';

/** Seats run clockwise: left, across the top, right, back along the bottom. */
const TOP_AND_BOTTOM: Record<number, readonly [top: number, bottom: number]> = {
  2: [0, 0],
  3: [1, 0],
  4: [1, 1],
  5: [2, 1],
  6: [2, 2],
  7: [3, 2],
  8: [3, 3],
  9: [4, 3],
  10: [4, 4],
};

/** The middle of a seat, in percent of the table. */
export interface Spot {
  x: number;
  y: number;
}

/** The seats at the sides end where the title above begins. */
const sideFor = (players: number) => (isRoomy(players) ? 10.9 : 9.5);

function spotsFor(seatOrder: readonly string[]): Record<string, Spot> {
  const side = sideFor(seatOrder.length);
  const [top, bottom] = TOP_AND_BOTTOM[seatOrder.length] ?? [4, 4];
  const along = (n: number, y: number) =>
    Array.from({ length: n }, (_, i): Spot => ({ x: n === 1 ? 50 : 21 + (58 * i) / (n - 1), y }));
  const spots: Spot[] = [{ x: side, y: 50 }, ...along(top, 11), { x: 100 - side, y: 50 }, ...along(bottom, 89).reverse()];
  return Object.fromEntries(seatOrder.map((id, i) => [id, spots[i]]));
}

export function headline(pub: LastcardPublicState, { nameOf }: Seats) {
  const { phase, result, currentPlayerId, exposedId, debt, rankings } = pub;
  const name = nameOf(currentPlayerId);
  if (phase === 'deal') return T.starts(name);
  if (phase === 'deal_end') return result?.winnerId ? T.wentOut(nameOf(result.winnerId)) : T.stuck;
  if (phase === 'game_over') {
    const first = (rankings ?? []).filter((r) => r.place === 1).map((r) => nameOf(r.playerId));
    return first.length > 1 ? T.winners(first.join('、')) : T.winner(first[0]);
  }
  if (exposedId) return T.silent(nameOf(exposedId));
  if (debt) return T.mustAnswer(name, debt.sign === 'plus2' ? '+2' : '+4', debt.amount);
  return pub.deciding ? T.mayPlayDrawn(name) : T.turn(name);
}

export const TvTable: React.FC<LastcardProps> = ({ room, pub, isHost, onEmit, count }) => {
  const { pick } = useI18n();
  const seats = useSeats(room);
  const fresh = useFreshEvents(pub.events);
  const spots = spotsFor(pub.seatOrder);
  const { phase } = pub;
  const counting = phase === 'deal_end';
  const last = pub.events.at(-1);
  const aside = counting ? T.scale : phase === 'play' && last ? eventText(last, seats.nameOf) : null;

  return (
    <TvPlay
      title={
        <>
          {pick(phase === 'game_over' ? T.results : T.deal(pub.deal, pub.options.deals))} · {pick(T.fewestWin)}
          {phase === 'play' && pub.closed && (
            <span className="ml-4 rounded-full bg-rose-700 px-3 py-0.5 text-white">{pick(T.closedRule)}</span>
          )}
        </>
      }
      headline={
        <span className="flex items-baseline justify-between gap-10">
          <span className={`shrink-0 ${pub.exposedId ? 'text-rose-200' : ''}`}>{pick(headline(pub, seats))}</span>
          {aside && (
            <span key={last?.id} className="animate-card-deal min-w-0 truncate font-sans text-xl text-slate-200">
              {pick(aside)}
            </span>
          )}
        </span>
      }
      deadline={counting ? undefined : pub.phaseDeadline}
      paused={room.status === 'paused'}
    >
      {phase === 'game_over' ? (
        <TvPlaces pub={pub} seats={seats} isHost={isHost} onEmit={onEmit} />
      ) : counting ? (
        <TvCount pub={pub} seats={seats} count={count} />
      ) : (
        <div className="relative h-full">
          <ColorLight color={pub.color} className="-inset-x-8 -top-6 -bottom-10" />
          <TvCentre pub={pub} seats={seats} fresh={fresh} />
          {pub.seatOrder.map((id) => (
            <div
              key={id}
              className="absolute -translate-1/2"
              style={{ left: `${spots[id].x}%`, top: `${spots[id].y}%` }}
            >
              <TvSeat id={id} pub={pub} seat={seats.seatOf(id)} fresh={fresh} />
            </div>
          ))}
          <TvFlights fresh={fresh} spots={spots} />
        </div>
      )}
    </TvPlay>
  );
};
