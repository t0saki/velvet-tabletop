import React, { useEffect, useState } from 'react';
import {
  MONOPOLY_BAIL,
  MONOPOLY_TILES,
  canBuildOn,
  isIn,
  minBidOf,
  type MonopolyAction,
  type MonopolyPlayerPublic,
  type MonopolyProperty,
  type MonopolyPublicState,
} from '../../../shared/types/monopoly.js';
import { useI18n } from '../../i18n/useI18n.js';
import { ConfirmButton } from '../../ui/ConfirmButton.js';
import { T, yen } from './text.js';

export type Act = (action: MonopolyAction) => void;

/**
 * New buttons do not react for a moment, so a tap meant for what was there before does nothing.
 * Remount it with a key for every new decision.
 */
export const Guarded: React.FC<{ ms?: number; children: React.ReactNode }> = ({ ms = 600, children }) => {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setReady(true), ms);
    return () => clearTimeout(timer);
  }, [ms]);
  return (
    <div inert={!ready} className={`transition-opacity duration-200 ${ready ? '' : 'opacity-60'}`}>
      {children}
    </div>
  );
};

const canBuildAnywhere = (pub: MonopolyPublicState, me: MonopolyPlayerPublic) =>
  MONOPOLY_TILES.some((t) => canBuildOn(pub.properties, me, t));
const canOffer = (pub: MonopolyPublicState, me: MonopolyPlayerPublic) =>
  me.cash >= 100 &&
  Object.values(pub.properties).some((h) => h.ownerId !== null && h.ownerId !== me.playerId);

export const canDoExtra = (pub: MonopolyPublicState, me: MonopolyPlayerPublic) =>
  !pub.extraUsed && (canBuildAnywhere(pub, me) || canOffer(pub, me));

export const RollControls: React.FC<{
  pub: MonopolyPublicState;
  me: MonopolyPlayerPublic;
  act: Act;
  onBuild: () => void;
  onOffer: () => void;
}> = ({ pub, me, act, onBuild, onOffer }) => {
  const { pick } = useI18n();
  const { turn } = pub;
  const builds = !pub.extraUsed && canBuildAnywhere(pub, me);
  const offers = !pub.extraUsed && canOffer(pub, me);
  return (
    <div className="space-y-2">
      {(builds || offers || me.inJail) && (
        <div className="flex flex-wrap gap-2">
          {me.inJail && me.pardons > 0 && (
            <button type="button" onClick={() => act({ type: 'bail', turn, pay: 'card' })} className="btn-ghost min-h-11 flex-1 px-2 text-sm">
              {pick(T.usePardon)}
            </button>
          )}
          {me.inJail && me.pardons === 0 && me.cash >= MONOPOLY_BAIL && (
            <ConfirmButton onConfirm={() => act({ type: 'bail', turn, pay: 'cash' })} className="btn-ghost min-h-11 flex-1 px-2 text-sm">
              {pick(T.payBail)}
            </ConfirmButton>
          )}
          {builds && (
            <button type="button" onClick={onBuild} className="btn-ghost min-h-11 flex-1 px-2 text-sm">
              {pick(T.build)}
            </button>
          )}
          {offers && (
            <button type="button" onClick={onOffer} className="btn-ghost min-h-11 flex-1 px-2 text-sm">
              {pick(T.makeOffer)}
            </button>
          )}
        </div>
      )}
      <button type="button" onClick={() => act({ type: 'roll', turn })} className="btn-gold min-h-13 w-full text-lg">
        {pick(me.inJail ? T.rollInJail : T.roll)}
      </button>
    </div>
  );
};

export const BuyControls: React.FC<{ pub: MonopolyPublicState; tile: MonopolyProperty; act: Act }> = ({ pub, tile, act }) => {
  const { pick } = useI18n();
  return (
    <div className="grid grid-cols-2 gap-2">
      <button type="button" onClick={() => act({ type: 'decline', turn: pub.turn })} className="btn-ghost min-h-13 px-2 text-sm">
        {pick(T.dontBuy)}
      </button>
      <button type="button" onClick={() => act({ type: 'buy', turn: pub.turn })} className="btn-gold min-h-13 px-2 text-base">
        {pick(T.buyFor(tile.price))}
      </button>
    </div>
  );
};

const RAISES = [0, 200, 500];

export const BidControls: React.FC<{ pub: MonopolyPublicState; me: MonopolyPlayerPublic; act: Act }> = ({ pub, me, act }) => {
  const { pick } = useI18n();
  const auction = pub.auction!;
  const least = minBidOf(auction);
  return (
    <div className="space-y-2">
      {/* The amounts have just changed under the finger: wait until they can have been read. */}
      <Guarded key={auction.highestBid} ms={450}>
        <div className="grid grid-cols-3 gap-2">
          {RAISES.map((more) => (
            <button
              key={more}
              type="button"
              disabled={least + more > me.cash}
              onClick={() => act({ type: 'bid', auction: auction.no, amount: least + more })}
              className="btn-gold min-h-13 text-base tabular-nums"
            >
              {yen(least + more)}
            </button>
          ))}
        </div>
      </Guarded>
      {/* Lowest, where the last button of the turn before was: a stray tap must not cost money. */}
      <button type="button" onClick={() => act({ type: 'leave', auction: auction.no })} className="btn-ghost min-h-11 w-full text-sm">
        {pick(T.leave)}
      </button>
    </div>
  );
};

export const AnswerControls: React.FC<{ pub: MonopolyPublicState; act: Act }> = ({ pub, act }) => {
  const { pick } = useI18n();
  const answer = (accept: boolean) => act({ type: 'answer', turn: pub.turn, accept });
  return (
    <div className="grid grid-cols-2 gap-2">
      <button type="button" onClick={() => answer(false)} className="btn-ghost min-h-13 text-base">
        {pick(T.refuse)}
      </button>
      <ConfirmButton
        onConfirm={() => answer(true)}
        prompt={pick(T.sellSure)}
        className="btn-gold min-h-13 px-2 text-base"
        armedClassName="btn-gold min-h-13 px-2 text-base ring-4 ring-gold/50"
      >
        {pick(T.accept(pub.offer!.price))}
      </ConfirmButton>
    </div>
  );
};

/** Whether this player could still bid in the auction that is running. */
export const canBid = (pub: MonopolyPublicState, me: MonopolyPlayerPublic) =>
  pub.auction !== null &&
  isIn(me) &&
  pub.auction.leaderId !== me.playerId &&
  (me.away || !pub.auction.outIds.includes(me.playerId)) &&
  me.cash >= minBidOf(pub.auction);
