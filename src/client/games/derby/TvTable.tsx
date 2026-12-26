import React from 'react';
import {
  DERBY_FINISH,
  DERBY_PILES,
  DERBY_TORTOISES,
  tortoiseOrder,
  type DerbyPile,
  type DerbyTortoise,
} from '../../../shared/types/derby.js';
import { useI18n } from '../../i18n/useI18n.js';
import { Face } from '../../ui/Face.js';
import { MatchEndActions } from '../../ui/MatchEndActions.js';
import { TvPlay } from '../../ui/PlayLayout.js';
import { useSeats, type SeatOf, type Seats } from '../../ui/useSeats.js';
import type { DerbyProps } from '../DerbyView.js';
import { News, Slips, chapterOf, headlineOf } from './pieces.js';
import { Die, Tortoise } from './Tortoise.js';
import { Track, DrawnDie, layTrack } from './Track.js';
import { TvFinale, TvPlaces } from './TvFinale.js';
import { TvPlayers } from './TvPlayers.js';
import { PILE_NAMES, SIDE_NAMES, T, percent, signed } from './text.js';

/** Room for all five on top of each other and the sign above them. */
const LAYOUT = layTrack({ width: 1314, tortoise: 138, labelSize: 25, headroom: 5.4 });

export const TvTable: React.FC<DerbyProps> = ({ room, pub, isHost, onEmit, stage }) => {
  const { pick } = useI18n();
  const { seatOf, nameOf } = useSeats(room);
  const isOver = pub.phase === 'game_over';

  return (
    <TvPlay
      title={chapterOf(pub).map(pick).join(' · ')}
      headline={<span className="-mb-1 block truncate pb-1">{pick(headlineOf(pub, stage, nameOf))}</span>}
      deadline={pub.phase === 'turn' ? pub.phaseDeadline : undefined}
      paused={room.status === 'paused'}
    >
      {isOver ? (
        <div className="flex h-full flex-col gap-5">
          <TvPlaces pub={pub} seatOf={seatOf} />
          <MatchEndActions isHost={isHost} onEmit={onEmit} />
        </div>
      ) : (
        <div className="grid h-full grid-cols-[minmax(0,1fr)_20rem] gap-5">
          {pub.phase === 'finale' ? (
            <TvFinale pub={pub} stage={stage} seatOf={seatOf} />
          ) : (
            <div className="flex min-h-0 min-w-0 flex-col justify-between">
              <Track layout={LAYOUT} pub={pub} stage={stage} seatOf={seatOf}>
                <Focus pub={pub} stage={stage} seatOf={seatOf} nameOf={nameOf} />
              </Track>
              {pub.legResult ? (
                <Payouts pub={pub} stage={stage} seatOf={seatOf} />
              ) : (
                <div className="grid h-34 grid-cols-[repeat(5,minmax(0,1fr))_12rem] gap-2.5">
                  {DERBY_TORTOISES.map((name) => (
                    <TortoiseCard key={name} pub={pub} name={name} />
                  ))}
                  <Piles pub={pub} seatOf={seatOf} />
                </div>
              )}
            </div>
          )}
          <TvPlayers pub={pub} stage={stage} seatOf={seatOf} />
        </div>
      )}
    </TvPlay>
  );
};

/** The middle of the track: the die, the board somebody steps on, the first two, or the last move. */
const Focus: React.FC<Pick<DerbyProps, 'pub' | 'stage'> & Seats> = ({ pub, stage, seatOf, nameOf }) => {
  const { pick } = useI18n();
  if (pub.phase === 'lineup') {
    return <p className="title-display text-3xl whitespace-nowrap text-gold-soft">{pick(T.nobodyOwns)}</p>;
  }
  if (pub.legResult) {
    const { order } = pub.legResult;
    return (
      <div className="animate-card-deal flex items-end gap-7 rounded-2xl bg-ink/80 px-4 py-0.5">
        {[T.first, T.second].map((label, i) => (
          <div key={label.en} className="flex flex-col items-center whitespace-nowrap">
            <span className="flex items-center gap-2">
              <span className="title-display text-2xl text-gold-soft">{pick(label)}</span>
              <Tortoise name={order[i]} className={i === 0 ? 'h-13' : 'h-10'} />
            </span>
            <span className="text-base text-slate-200">{pick(i === 0 ? T.paysFace : T.paysOne)}</span>
          </div>
        ))}
      </div>
    );
  }
  if (stage.track[DERBY_FINISH].length > 0) {
    return (
      <div className="animate-card-deal flex items-center gap-5 px-8">
        <Tortoise name={tortoiseOrder(stage.track)[0]} className="h-28" />
        <span className="title-display text-5xl whitespace-nowrap text-gold-bright">{pick(T.champion)}</span>
      </div>
    );
  }
  if (stage.die !== 'hidden') {
    const board = stage.onBoard ? pub.move!.board : null;
    return (
      <div className="flex items-center gap-5">
        <DrawnDie pub={pub} stage={stage} className="h-28 w-28" />
        {board && (
          <span className="title-display animate-card-deal flex items-center gap-3 rounded-2xl bg-ink/85 px-5 py-2 text-3xl whitespace-nowrap text-gold-bright">
            {pick(SIDE_NAMES[board.side])}
            <Face seat={seatOf(board.playerId)} className="h-12 w-12" />
            {signed(1)}
          </span>
        )}
      </div>
    );
  }
  if (pub.phase !== 'turn' || pub.log.length === 0) return null;
  return <News pub={pub} nameOf={nameOf} className="rounded-full bg-ink/80 px-6 py-2 text-xl whitespace-nowrap text-slate-200" />;
};

/** One tortoise in the betting: its die in this leg, its chance, and the slips that are left. */
const TortoiseCard: React.FC<Pick<DerbyProps, 'pub'> & { name: DerbyTortoise }> = ({ pub, name }) => {
  const { pick } = useI18n();
  const left = pub.slipsLeft[name];
  return (
    <div className="velvet-panel flex min-w-0 flex-col justify-between !rounded-2xl px-2.5 py-2.5">
      <div className="flex items-center justify-between">
        <Tortoise name={name} className="h-8.5" />
        <Die name={name} roll={pub.drawn.find((d) => d.tortoise === name)?.roll} className="h-8.5 w-8.5" />
      </div>
      {pub.odds && (
        <p className="flex items-baseline gap-1.5 leading-none">
          <span className="title-display text-2xl text-ivory tabular-nums">{percent(pub.odds.lead[name])}</span>
          <span className="truncate text-base text-slate-300">{pick(T.leads)}</span>
        </p>
      )}
      <div className="flex h-7 items-center gap-1">
        {left.map((value, i) => (
          <span
            key={left.length - i}
            className={`flex h-7 items-center justify-center rounded-md font-black tabular-nums ${
              i === 0 ? 'w-9 bg-gold-bright text-xl text-ink' : 'w-6 bg-white/15 text-base text-slate-200'
            }`}
          >
            {value}
          </span>
        ))}
        {left.length === 0 && <span className="text-base text-slate-400">{pick(T.noSlips)}</span>}
      </div>
    </div>
  );
};

/** Who has bet on the race so far; what they bet on stays face down. */
const Piles: React.FC<Pick<DerbyProps, 'pub'> & { seatOf: SeatOf }> = ({ pub, seatOf }) => {
  const { pick } = useI18n();
  return (
    <div className="velvet-panel flex min-w-0 flex-col justify-between !rounded-2xl px-3 py-2">
      <p className="text-base font-bold text-gold">{pick(T.secretBets)}</p>
      {DERBY_PILES.map((pile) => (
        <PileRow key={pile} pile={pile} ids={pub.piles[pile]} seatOf={seatOf} />
      ))}
    </div>
  );
};

const FACES_SHOWN = 4;

const PileRow: React.FC<{ pile: DerbyPile; ids: string[]; seatOf: SeatOf }> = ({ pile, ids, seatOf }) => {
  const { pick } = useI18n();
  return (
    <div className="flex h-9 items-center gap-2">
      <span className="w-13 shrink-0 text-base whitespace-nowrap text-slate-200">{pick(PILE_NAMES[pile])}</span>
      <span className="title-display w-6 text-center text-2xl text-ivory tabular-nums">{ids.length}</span>
      <span className="flex min-w-0 -space-x-3">
        {ids.slice(-FACES_SHOWN).map((id, i) => (
          <Face key={i} seat={seatOf(id)} className="h-7 w-7" />
        ))}
      </span>
    </div>
  );
};

/** The end of a leg: everybody with slips is paid, one after the other. */
const Payouts: React.FC<Pick<DerbyProps, 'pub' | 'stage'> & { seatOf: SeatOf }> = ({ pub, stage, seatOf }) => {
  const { pick } = useI18n();
  const { payouts } = pub.legResult!;
  if (payouts.length === 0) {
    return <p className="flex h-34 items-center justify-center text-2xl text-slate-300">{pick(T.nobodyBet)}</p>;
  }
  const isRoomy = payouts.length <= 4;
  return (
    <ol className={`grid h-34 grid-cols-4 gap-2.5 ${isRoomy ? '' : 'grid-rows-2'}`}>
      {payouts.map(({ playerId, slips, gain }, i) => {
        const isPaid = i < stage.beat;
        const kinds = new Set(slips.map((slip) => slip.tortoise)).size;
        return (
          <li
            key={playerId}
            className={`flex min-h-0 min-w-0 items-center gap-2 rounded-2xl border bg-panel/90 px-2.5 py-1 ${
              isPaid && gain > 0 ? 'border-gold' : 'border-white/10'
            }`}
          >
            <Face seat={seatOf(playerId)} className={isRoomy ? 'h-13 w-13' : 'h-9 w-9'} />
            <div className="min-w-0 flex-1">
              {isRoomy && <p className="truncate text-lg font-bold text-ivory">{seatOf(playerId)?.name}</p>}
              <div className="flex items-center gap-2">
                <div className="flex min-w-0 flex-1 flex-wrap gap-1">
                  <Slips slips={slips} isPaid={isPaid} className={isRoomy || kinds <= 2 ? 'text-base' : kinds <= 4 ? 'text-xs' : 'text-3xs'} />
                </div>
                <span
                  className={`title-display h-10 shrink-0 text-3xl leading-10 tabular-nums ${gain > 0 ? 'text-gold-bright' : 'text-slate-300'}`}
                >
                  {isPaid && <span className="animate-card-deal inline-block">{signed(gain)}</span>}
                </span>
              </div>
            </div>
          </li>
        );
      })}
    </ol>
  );
};
