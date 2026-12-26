import React from 'react';
import { Check } from 'lucide-react';
import type { OnenightClaim, OnenightRole } from '../../../shared/types/onenight.js';
import { useI18n } from '../../i18n/useI18n.js';
import { Face } from '../../ui/Face.js';
import type { OnenightProps } from '../OnenightView.js';
import { RoleArt, RoleName } from './parts.js';
import { ROLES, type NameOf } from './roles.js';
import { claimDetail } from './storyText.js';
import { T, deckCounts } from './text.js';

/** What everybody says about the night, for rooms without a TV as well. */
export const PhoneClaims: React.FC<OnenightProps> = ({ pub, priv, seats }) => {
  const { pick } = useI18n();
  return (
    <section className="velvet-panel p-3">
      <h2 className="mb-1 text-sm font-bold text-gold-soft">{pick(T.claims)}</h2>
      <ul className="divide-y divide-white/10">
        {pub.playerIds.map((id) => (
          <li key={id} className="flex min-h-14 items-center gap-2.5 py-1.5">
            <span className="relative shrink-0">
              <Face seat={seats.seatOf(id)} className="h-9 w-9" />
              {pub.votedIds.includes(id) && (
                <span className="absolute -right-1 -bottom-1 flex h-4.5 w-4.5 items-center justify-center rounded-full bg-gold text-ink">
                  <Check aria-label={pick(T.hasVoted)} className="h-3 w-3" strokeWidth={4} />
                </span>
              )}
            </span>
            <div className="min-w-0 flex-1">
              <p className="flex items-baseline gap-2">
                <span className={`max-w-28 truncate text-xs ${id === priv?.playerId ? 'font-bold text-gold-soft' : 'text-slate-300'}`}>
                  {id === priv?.playerId ? pick(T.you) : seats.nameOf(id)}
                </span>
                <ClaimedRole claim={pub.claims[id]} className="text-base font-bold" />
              </p>
              <ClaimLines claim={pub.claims[id]} nameOf={seats.nameOf} className="text-xs leading-snug" />
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
};

/** "Seer", or that this player has said nothing or taken it back. */
export const ClaimedRole: React.FC<{ claim: OnenightClaim | undefined; className: string }> = ({ claim, className }) => {
  const { pick } = useI18n();
  if (claim?.story) {
    const { role } = claim.story;
    return <RoleName key={role} role={role} className={`animate-card-deal ${className}`} />;
  }
  return <span className="text-[0.85em] text-slate-400">{pick(claim ? T.takenBack : T.noClaim)}</span>;
};

export const ClaimLines: React.FC<{ claim: OnenightClaim | undefined; nameOf: NameOf; className: string }> = ({
  claim,
  nameOf,
  className,
}) => {
  const { pick } = useI18n();
  const detail = claim?.story && claimDetail(claim.story, nameOf);
  return (
    <div className={className}>
      {detail && <p className="text-ivory">{pick(detail)}</p>}
      {claim && claim.earlier.length > 0 && <p className="text-amber-200">{pick(T.earlier(claim.earlier))}</p>}
    </div>
  );
};

/** Every role in this match and what it can do. */
export const PhoneDeck: React.FC<{ deck: OnenightRole[] }> = ({ deck }) => {
  const { pick } = useI18n();
  return (
    <>
      <p className="mb-2 text-xs text-slate-300">{pick(T.deckNote(deck.length))}</p>
      <ul className="space-y-2">
        {deckCounts(deck).map(({ role, count }) => (
          <li key={role} className="flex items-center gap-3">
            <RoleArt role={role} className="h-14" />
            <div className="min-w-0">
              <p className="text-sm font-bold">
                <RoleName role={role} />
                {count > 1 && <span className="ml-1 text-gold-soft">×{count}</span>}
              </p>
              <p className="text-xs leading-snug text-slate-200">{pick(ROLES[role].power)}</p>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
};
