import React from 'react';
import { Check } from 'lucide-react';
import { useI18n } from '../../i18n/useI18n.js';
import { Face } from '../../ui/Face.js';
import type { OnenightProps } from '../OnenightView.js';
import { RoleArt, RoleName, TileGrid, columnsFor } from './parts.js';
import { ClaimLines, ClaimedRole } from './PhoneClaims.js';
import { T, deckCounts } from './text.js';

/** What everybody says, and below it how that fits the cards in this match. */
export const TvTalk: React.FC<OnenightProps> = ({ pub, seats }) => {
  const { pick } = useI18n();
  const isVote = pub.phase === 'vote';
  const marked = isVote ? pub.votedIds : pub.readyIds;
  const columns = columnsFor(pub.playerIds.length);
  const isRoomy = columns < 5;
  return (
    <div className="flex h-full min-h-0 flex-col gap-4">
      <div className="min-h-0 flex-1">
        <TileGrid items={pub.playerIds} columns={columns}>
          {(id, style) => {
            const claim = pub.claims[id];
            const isMarked = marked.includes(id);
            const mark = isMarked && (
              <span className="flex items-center gap-1 text-base leading-tight font-bold text-gold-soft">
                <Check className="h-4 w-4" strokeWidth={4} />
                {pick(isVote ? T.hasVoted : T.readyToVote)}
              </span>
            );
            const tile = `velvet-panel flex min-h-0 flex-col gap-1.5 overflow-hidden p-4 ${isMarked ? 'border-gold!' : ''}`;
            if (!claim) {
              return (
                <li key={id} style={style} className={`${tile} items-center justify-center text-center`}>
                  <Face seat={seats.seatOf(id)} className={isRoomy ? 'h-24 w-24' : 'h-20 w-20'} />
                  <p className="max-w-full truncate text-2xl leading-tight font-bold text-ivory">{seats.nameOf(id)}</p>
                  {mark || <p className="text-base leading-tight text-slate-400">{pick(T.noClaim)}</p>}
                </li>
              );
            }
            return (
              <li key={id} style={style} className={tile}>
                <div className="flex items-center gap-2.5">
                  <Face seat={seats.seatOf(id)} className="h-12 w-12" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xl leading-tight font-bold text-ivory">{seats.nameOf(id)}</p>
                    {mark}
                  </div>
                </div>
                <div className="flex min-h-0 flex-1 items-center gap-4">
                  {claim.story && isRoomy && <RoleArt role={claim.story.role} className="h-28 max-h-full" />}
                  <div className="min-w-0 flex-1">
                    <ClaimedRole
                      claim={claim}
                      className={`title-display block leading-tight ${isRoomy ? 'text-3xl' : 'text-2xl'}`}
                    />
                    <ClaimLines
                      claim={claim}
                      nameOf={seats.nameOf}
                      className={`mt-1 ${isRoomy ? 'text-lg leading-snug' : 'text-base leading-tight'}`}
                    />
                  </div>
                </div>
              </li>
            );
          }}
        </TileGrid>
      </div>
      <DeckStrip pub={pub} seats={seats} />
    </div>
  );
};

/** Every role with its count and whoever claims it, so that one seer too many is easy to see. */
const DeckStrip: React.FC<Pick<OnenightProps, 'pub' | 'seats'>> = ({ pub, seats }) => (
  <ul className="flex gap-2">
    {deckCounts(pub.deck).map(({ role, count }) => (
      <li key={role} className="flex-auto rounded-xl border border-white/10 bg-ink/60 px-2 py-1.5">
        <p className="text-base leading-tight font-bold whitespace-nowrap">
          <RoleName role={role} />
          {count > 1 && <span className="ml-1 text-gold-soft">×{count}</span>}
        </p>
        <div className="mt-1 flex items-center pr-3">
          <RoleArt role={role} className="mr-2 h-12" />
          {pub.playerIds
            .filter((id) => pub.claims[id]?.story?.role === role)
            .map((id) => (
              <span key={id} className="animate-card-deal -mr-3">
                <Face seat={seats.seatOf(id)} className="h-9 w-9" />
              </span>
            ))}
        </div>
      </li>
    ))}
  </ul>
);
