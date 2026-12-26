import React from 'react';
import { onenightKnownRole, onenightTeamOf, type OnenightPrivateState } from '../../../shared/types/onenight.js';
import { PrivacyPeekCard } from '../../components/PrivacyPeekCard.js';
import { useI18n } from '../../i18n/useI18n.js';
import { RoleArt, RoleName, roleColor } from './parts.js';
import { ROLES, TEAMS, goalOf, type NameOf } from './roles.js';
import { myNightText } from './storyText.js';
import { T } from './text.js';

/**
 * The card as far as this player knows it, and from dawn on what the night has brought. Whoever saw
 * another card in its place finds that one here, for it says which side to play for.
 */
export const SecretCard: React.FC<{ priv: OnenightPrivateState; isMorning: boolean; nameOf: NameOf }> = ({
  priv,
  isMorning,
  nameOf,
}) => {
  const { pick } = useI18n();
  const role = onenightKnownRole(priv);
  const isChanged = role !== priv.role;
  /** The drunk cannot know which side the new card belongs to. */
  const isSure = !(role === 'drunk' && priv.story?.swapped);
  return (
    <PrivacyPeekCard title={pick(T.myCard)}>
      <div className="flex items-start gap-3">
        <RoleArt role={role} className="w-20" />
        <div className="min-w-0 flex-1">
          <p className="text-xs text-slate-400">{pick(isChanged ? T.nowYouAre : T.dealtAs)}</p>
          <p className="flex flex-wrap items-baseline gap-x-2">
            <RoleName role={role} className="title-display text-2xl leading-tight max-[340px]:text-xl" />
            {isSure && (
              <span className={`text-xs font-bold ${roleColor(role)}`}>{pick(TEAMS[onenightTeamOf(role)])}</span>
            )}
          </p>
          <p className="mt-1 text-sm leading-snug text-slate-200">{pick(isMorning ? goalOf(priv) : ROLES[role].power)}</p>
          {!isMorning && <p className="mt-1 text-sm leading-snug font-bold text-ivory">{pick(goalOf(priv))}</p>}
          {isChanged && <p className="mt-1 text-xs text-slate-400">{pick(T.wasDealt(priv.role))}</p>}
        </div>
      </div>
      {isMorning && (
        <p className="mt-2.5 rounded-xl border border-gold/40 bg-gold/10 px-3 py-2 text-base leading-snug font-bold text-gold-soft">
          <span className="mr-2 text-xs font-normal text-slate-300">{pick(T.lastNight)}</span>
          {pick(myNightText(priv.story, priv.playerId, nameOf))}
        </p>
      )}
      <p className="mt-2 text-xs leading-snug text-slate-300">{pick(T.cardMoves)}</p>
    </PrivacyPeekCard>
  );
};
