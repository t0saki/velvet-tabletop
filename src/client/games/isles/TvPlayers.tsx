import React from 'react';
import { cardCount, type IslesGain, type IslesPlayerPublic, type IslesPublicState } from '../../../shared/types/isles.js';
import { useI18n } from '../../i18n/useI18n.js';
import type { SeatOf } from '../../ui/useSeats.js';
import { CardList, Settler } from './look.js';
import { LandmarkBadge, Legend, Stats } from './Players.js';
import { T, gainsOf } from './text.js';
import { TvReply, kindsIn } from './TvOffer.js';
import { landmarksShown, type FinaleStage } from './useFinale.js';
import type { ThrowView } from './useThrow.js';

/** The line below a name: whatever the table wants to know about this player at the moment. */
const Details: React.FC<{
  pub: IslesPublicState;
  p: IslesPlayerPublic;
  gains: readonly IslesGain[];
  landmarks: number;
}> = ({ pub, p, gains, landmarks }) => {
  const { pick } = useI18n();
  const drop = pub.discards[p.playerId];
  if (pub.offer && p.playerId !== pub.activeId) return <TvReply reply={pub.offer.replies[p.playerId]} />;
  if (drop) return <span className="font-bold text-rose-300">{pick(T.mustDrop(drop))}</span>;
  if (landmarks > 0) return <LandmarkBadge count={landmarks} />;
  const got = gainsOf(gains, p.playerId);
  if (cardCount(got) === 0) return <Stats pub={pub} p={p} />;
  return (
    <>
      <Stats pub={pub} p={p} brief />
      <span className="animate-card-deal flex gap-1">
        <CardList cards={got} iconClass="h-5 w-5" />
      </span>
    </>
  );
};

function frameOf(pub: IslesPublicState, p: IslesPlayerPublic): string {
  if (p.playerId === pub.activeId) return 'border-gold-bright bg-gold/15 shadow-[0_0_1.5rem_rgb(212_175_55/0.35)]';
  const reply = pub.offer?.replies[p.playerId];
  return `bg-panel/85 ${reply && reply !== 'no' ? 'border-emerald-300/80' : 'border-white/10'}`;
}

/** Other terms with many kinds of cards need the whole width. */
function needsRoom(pub: IslesPublicState, p: IslesPlayerPublic): boolean {
  const reply = pub.offer?.replies[p.playerId];
  return typeof reply === 'object' && kindsIn(reply) > 3;
}

export const TvPlayers: React.FC<{
  pub: IslesPublicState;
  dice: ThrowView;
  finale: FinaleStage;
  seatOf: SeatOf;
}> = ({ pub, dice, finale, seatOf }) => {
  const { pick } = useI18n();
  // Stays readable until something else happens.
  const last = pub.log.at(-1);
  const gains = last?.kind === 'threw' && (dice.stage === null || dice.stage === 'fly') ? last.gains : [];
  return (
    <ol className="flex min-h-0 flex-col justify-center gap-2.5">
      {pub.players.map((p) => {
        const landmarks = landmarksShown(p, finale);
        return (
          <li
            key={p.playerId}
            data-settler={p.playerId}
            className={`flex max-h-28 min-h-0 flex-1 items-center gap-3 rounded-2xl border-2 px-3 ${frameOf(pub, p)}`}
          >
            <Settler seat={seatOf(p.playerId)} color={p.color} className="h-14 w-14" />
            <div className="min-w-0 flex-1 space-y-1">
              <p className="flex items-center gap-2 text-xl leading-tight font-bold text-ivory">
                <span className="truncate">{seatOf(p.playerId)?.name}</span>
                {p.away && <span className="shrink-0 text-base text-amber-200">{pick(T.away)}</span>}
              </p>
              <div className="flex h-7 items-center gap-3 text-base text-slate-200">
                <Details pub={pub} p={p} gains={gains} landmarks={landmarks} />
              </div>
            </div>
            {!needsRoom(pub, p) && (
              <p
                key={landmarks}
                className={`title-display text-5xl leading-none tabular-nums text-gold-soft ${landmarks > 0 ? 'animate-flip-in' : ''}`}
              >
                {p.points + landmarks}
              </p>
            )}
          </li>
        );
      })}
      <li className="shrink-0">
        <Legend className="gap-x-3 text-base" />
      </li>
    </ol>
  );
};
