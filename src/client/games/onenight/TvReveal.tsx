import React from 'react';
import { Ban, Crosshair } from 'lucide-react';
import { ONENIGHT_NOBODY, onenightVotedOut } from '../../../shared/types/onenight.js';
import { useI18n } from '../../i18n/useI18n.js';
import { Face } from '../../ui/Face.js';
import { Points } from '../../ui/results.js';
import type { OnenightProps } from '../OnenightView.js';
import { FlipCard, RoleArt, RoleName, TileGrid, shownOuts } from './parts.js';
import { T, winnerText } from './text.js';

/** One ballot after the other lands on whoever it names. */
export const TvVotes: React.FC<OnenightProps> = ({ pub, seats, reveal }) => {
  const { pick } = useI18n();
  const votes = pub.votes ?? {};
  const opened = pub.playerIds.slice(0, reveal.opened);
  const latest = opened.at(-1);
  const outs = reveal.counted ? onenightVotedOut(pub.playerIds, votes) : [];
  const targets = [...pub.playerIds, ONENIGHT_NOBODY];
  const isRoomy = targets.length <= 8;
  return (
    <TileGrid items={targets} columns={isRoomy ? Math.ceil(targets.length / 2) : 4}>
      {(id, style) => {
        const voters = opened.filter((voter) => votes[voter] === id);
        const isOut = outs.includes(id);
        const isHit = !reveal.counted && latest !== undefined && votes[latest] === id;
        return (
          <li
            key={id}
            style={style}
            className={`velvet-panel flex min-h-0 flex-col items-center justify-center gap-2 p-3 transition-all duration-300 ${
              isOut ? 'border-rose-400! bg-rose-950/80!' : isHit ? 'border-gold! bg-gold/15!' : ''
            } ${outs.length > 0 && !isOut ? 'opacity-45' : ''}`}
          >
            <div className="flex max-w-full items-center gap-3">
              {id === ONENIGHT_NOBODY ? (
                <Ban className="h-12 w-12 shrink-0 text-gold/70" strokeWidth={1.5} />
              ) : (
                <Face seat={seats.seatOf(id)} className={isRoomy ? 'h-20 w-20' : 'h-14 w-14'} />
              )}
              <span className="min-w-0 truncate text-2xl font-bold text-ivory">
                {id === ONENIGHT_NOBODY ? pick(T.voteNobody) : seats.nameOf(id)}
              </span>
              {voters.length > 0 && (
                <span className="title-display text-4xl text-gold-soft tabular-nums">{voters.length}</span>
              )}
            </div>
            {/* Many faces overlap, for a second row would not fit. */}
            <div className={`flex justify-center ${isRoomy ? 'h-13' : 'h-9'} ${voters.length > 4 ? '-space-x-2.5' : 'gap-1.5'}`}>
              {voters.map((voter) => (
                <span key={voter} className="animate-card-deal">
                  <Face seat={seats.seatOf(voter)} className={isRoomy ? 'h-13 w-13' : 'h-9 w-9'} />
                </span>
              ))}
            </div>
            {isOut && <span className="title-display text-2xl text-rose-200">{pick(T.out)}</span>}
          </li>
        );
      }}
    </TileGrid>
  );
};

/** The one moment that decides it, as large as the screen allows. */
export const TvCards: React.FC<OnenightProps> = ({ pub, seats, reveal }) => {
  const { pick } = useI18n();
  const outs = shownOuts(pub, reveal);
  const size = outs.length <= 3 ? 'w-68' : outs.length <= 4 ? 'w-56' : 'w-44';
  return (
    <ul className="flex h-full min-h-0 items-center justify-center gap-10">
      {outs.map(({ playerId, role, shotBy }, i) => (
        <li
          key={playerId}
          className={`relative flex flex-col items-center gap-3 transition-opacity duration-300 ${i < reveal.called ? '' : 'opacity-35'}`}
        >
          <FlipCard role={role} open={i < reveal.turned} className={size} />
          <span className="flex max-w-68 items-center gap-3">
            <Face seat={seats.seatOf(playerId)} className="h-12 w-12" />
            <span className="truncate text-2xl font-bold text-ivory">{seats.nameOf(playerId)}</span>
          </span>
          {shotBy && (
            <span className="absolute top-full mt-2 flex items-center gap-2 text-lg whitespace-nowrap text-rose-200">
              <Crosshair className="h-6 w-6" />
              {pick(T.shotBy(seats.nameOf(shotBy)))}
            </span>
          )}
        </li>
      ))}
    </ul>
  );
};

export const TvWinner: React.FC<OnenightProps> = ({ pub, seats }) => {
  const { pick } = useI18n();
  const { result } = pub;
  if (!result) return null;
  const isCrowded = result.winnerIds.length > 6;
  return (
    <div className="flex h-full min-h-0 flex-col items-center justify-center gap-10">
      <p className="title-display animate-card-deal text-center text-8xl text-gold-soft">{pick(winnerText(result))}</p>
      <ul className={`flex justify-center ${isCrowded ? 'gap-2' : 'gap-6'}`}>
        {result.winnerIds.map((id) => (
          <li key={id} className="animate-card-deal flex flex-col items-center gap-2">
            <Face seat={seats.seatOf(id)} className={isCrowded ? 'h-20 w-20' : 'h-28 w-28'} ring="border-3 border-gold" />
            <span className={`truncate text-center font-bold text-ivory ${isCrowded ? 'w-30 text-lg' : 'w-36 text-xl'}`}>
              {seats.nameOf(id)}
            </span>
            <Points value={result.points[id]} className="text-xl" />
          </li>
        ))}
      </ul>
      {result.wolfIds.length > 0 && (
        <ul className="flex justify-center gap-8">
          {result.wolfIds.map((id) => (
            <li key={id} className="flex items-center gap-3 rounded-2xl border border-rose-400/50 bg-rose-950/50 py-2 pr-5 pl-2">
              <RoleArt role="werewolf" className="h-20" />
              <span className="text-xl font-bold text-ivory">{seats.nameOf(id)}</span>
              <RoleName role="werewolf" className="text-xl" />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
