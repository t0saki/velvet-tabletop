import React from 'react';
import {
  claimedRole,
  type IntriguePrivateState,
  type IntriguePublicState,
  type IntrigueRole,
} from '../../../shared/types/intrigue.js';
import { useI18n } from '../../i18n/useI18n.js';
import { Face } from '../../ui/Face.js';
import type { Seats } from '../../ui/useSeats.js';
import { RoleCard, RoleIcon } from './parts.js';
import { MOVE_EFFECT, ROLE_BLOCKS, ROLE_NAME, T } from './text.js';

/** One's own cards, only ever inside a PrivacyPeekCard. The marks match the buttons in the dock. */
export const HandCards: React.FC<{ priv: IntriguePrivateState }> = ({ priv }) => {
  const { pick } = useI18n();
  const { hand, drawn } = priv;
  const choosing = drawn.length > 0;
  const mark = (i: number) => (choosing ? String(i + 1) : hand.length > 1 ? pick(i === 0 ? T.leftIs : T.rightIs) : null);
  return (
    <ul className="grid grid-cols-2 gap-x-3 gap-y-2.5">
      {[...hand, ...drawn].map((role, i) => (
        <li key={i} className="flex min-w-0 items-start gap-2">
          <span className="relative">
            <RoleCard role={role} nameless className={choosing ? 'h-14' : 'h-20 [@media(max-height:600px)]:h-16'} />
            {mark(i) && (
              <span className="absolute -bottom-1.5 -left-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-gold px-1 text-xs font-black text-ink">
                {mark(i)}
              </span>
            )}
          </span>
          <span className="min-w-0 pt-1 text-2xs leading-snug text-slate-200">
            <b className="block text-xs text-ivory">{pick(ROLE_NAME[role])}</b>
            {choosing && <span className="block text-gold-soft">{pick(i < hand.length ? T.wasYours : T.isNew)}</span>}
            {!choosing && powersOf(role).map((line) => <span key={line.en} className="block">{pick(line)}</span>)}
          </span>
        </li>
      ))}
    </ul>
  );
};

const powersOf = (role: IntrigueRole) =>
  [role === 'bodyguard' ? null : MOVE_EFFECT[role], ROLE_BLOCKS[role]].filter((line) => line !== null);

/** For players who are out. The role that is being claimed right now is marked as true or not. */
export const AllHands: React.FC<{
  pub: IntriguePublicState;
  court: Record<string, IntrigueRole[]>;
  seats: Seats;
}> = ({ pub, court, seats }) => {
  const { pick } = useI18n();
  const { play } = pub;
  const claims = play && (pub.phase === 'claim' || pub.phase === 'block') ? currentClaim(play) : null;
  return (
    <ul className="space-y-1.5">
      {pub.seatOrder
        .filter((id) => court[id].length > 0)
        .map((id) => {
          const claim = claims?.playerId === id ? claims.role : null;
          return (
            <li key={id} className="flex items-center gap-2 text-sm">
              <Face seat={seats.seatOf(id)} className="h-7 w-7" />
              <span className="min-w-0 flex-1 truncate text-slate-200">{seats.nameOf(id)}</span>
              {claim && (
                <b className={court[id].includes(claim) ? 'text-gold-soft' : 'text-rose-300'}>
                  {pick(court[id].includes(claim) ? T.isTrue : T.isLie)}
                </b>
              )}
              {court[id].map((role, i) => (
                <span key={i} className="flex items-center gap-1 rounded-md border border-white/15 bg-black/30 px-1.5 py-1 text-xs text-ivory">
                  <RoleIcon role={role} className="h-3.5 w-3.5" />
                  {pick(ROLE_NAME[role])}
                </span>
              ))}
            </li>
          );
        })}
    </ul>
  );
};

function currentClaim(play: NonNullable<IntriguePublicState['play']>): { playerId: string; role: IntrigueRole } | null {
  if (play.block) return play.block;
  const role = claimedRole(play.move);
  return role && { playerId: play.actorId, role };
}
