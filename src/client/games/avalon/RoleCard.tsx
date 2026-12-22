import React from 'react';
import type { AvalonPrivateState, AvalonPublicState } from '../../../shared/types/avalon.js';
import { PrivacyPeekCard } from '../../components/PrivacyPeekCard.js';
import { useI18n } from '../../i18n/useI18n.js';
import type { SeatOf } from '../../ui/useSeats.js';
import { NameTag, RoleArt, RoleName, sideColor } from './parts.js';
import { ROLE_GUIDE, TEXT } from './text.js';

/**
 * Who I am, whom I know and what to do about it. All of it stays under the hold. The facts come
 * before the advice: nobody can scroll while holding, and a small phone may not show it all.
 */
export const RoleCard: React.FC<{
  pub: AvalonPublicState;
  priv: AvalonPrivateState;
  seatOf: SeatOf;
}> = ({ pub, priv, seatOf }) => {
  const { pick } = useI18n();
  const evil = priv.faction === 'evil';
  const sees = priv.sees[0]?.as;
  const seesTitle =
    sees === 'evil' ? TEXT.seesEvil : sees === 'ally' ? TEXT.seesAlly : TEXT.seesPair;
  const inDeck = (role: 'mordred' | 'oberon') => pub.roleDeck.includes(role);
  const hidden =
    priv.role === 'merlin' && inDeck('mordred')
      ? TEXT.mordredHidden
      : evil && priv.role !== 'oberon' && inDeck('oberon')
        ? TEXT.oberonHidden
        : null;

  return (
    <PrivacyPeekCard title={pick(TEXT.peekTitle)} subtitle={pick(TEXT.peekHint)}>
      <div className="flex gap-3">
        <RoleArt role={priv.role} className="h-24 w-18 rounded-lg" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline gap-x-2">
            <RoleName role={priv.role} className="title-display text-2xl leading-tight" />
            <span className={`text-sm font-bold ${sideColor(evil)}`}>{pick(evil ? TEXT.evil : TEXT.good)}</span>
          </div>
          {priv.sees.length > 0 && (
            <>
              <p className="mt-1 mb-1 text-xs font-bold text-slate-300">{pick(seesTitle)}</p>
              <div className="flex flex-wrap gap-1.5 text-sm">
                {priv.sees.map((s) => (
                  <NameTag key={s.playerId} seat={seatOf(s.playerId)} />
                ))}
              </div>
            </>
          )}
        </div>
      </div>
      <Findings priv={priv} seatOf={seatOf} />
      <p className="mt-2 text-sm leading-relaxed text-slate-200">{pick(ROLE_GUIDE[priv.role])}</p>
      {hidden && <p className="mt-2 text-xs text-slate-300">{pick(hidden)}</p>}
    </PrivacyPeekCard>
  );
};

const Findings: React.FC<{ priv: AvalonPrivateState; seatOf: SeatOf }> = ({ priv, seatOf }) => {
  const { pick } = useI18n();
  if (priv.ladyFindings.length === 0) return null;
  return (
    <div className="mt-2">
      <p className="mb-1 text-xs font-bold text-slate-300">{pick(TEXT.ladySaid)}</p>
      {priv.ladyFindings.map((f) => (
        <div key={f.targetId} className="flex items-center gap-2 text-sm">
          <NameTag seat={seatOf(f.targetId)} />
          <span className={`font-bold ${sideColor(f.faction === 'evil')}`}>
            {pick(f.faction === 'evil' ? TEXT.evil : TEXT.good)}
          </span>
        </div>
      ))}
    </div>
  );
};
