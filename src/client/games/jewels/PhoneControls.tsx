import React, { useEffect, useState } from 'react';
import { Star } from 'lucide-react';
import {
  JEWELS_CARDS,
  JEWELS_COLORS,
  JEWELS_LEVELS,
  JEWELS_MAX_RESERVED,
  JEWELS_MAX_TOKENS,
  JEWELS_PAIR_FROM,
  countTokens,
  guestIsPleased,
  mustPass,
  quoteFor,
  surplusTokens,
  type JewelsAction,
  type JewelsColor,
  type JewelsPlayerPublic,
  type JewelsPrivateState,
  type JewelsPublicState,
} from '../../../shared/types/jewels.js';
import type { LocalizedText } from '../../../shared/types/common.js';
import type { Reply } from '../../../shared/protocol.js';
import { useI18n } from '../../i18n/useI18n.js';
import { Ledger } from './Ledger.js';
import { Gem, GemCounts, GuestPortrait, GuestWish, tokensIn } from './look.js';
import { GUEST_NAMES, LEVEL_NAMES, MOMENT_DELAY_MS, T } from './text.js';
import type { GemPlan, Planning } from './usePlan.js';

/** Somebody may still be tapping on what was here a moment ago when their turn begins. */
const IGNORE_TAPS_MS = 500;

type WithoutTurn<T> = T extends { turn: number } ? Omit<T, 'turn'> : T;
export type Act = (action: WithoutTurn<JewelsAction>) => void;

/** Sends moves with the turn they belong to, one per turn, and not in the first moment of a turn. */
export function useMoves(
  pub: JewelsPublicState,
  onAction: (action: Record<string, unknown>) => Promise<Reply<object>>,
): { act: Act; ready: boolean } {
  const decision = `${pub.turn}-${pub.phase}`;
  const [settled, setSettled] = useState('');
  const [sent, setSent] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => setSettled(decision), IGNORE_TAPS_MS);
    return () => clearTimeout(timer);
  }, [decision]);
  return {
    ready: settled === decision && sent !== decision,
    act: (action) => {
      if (action.type === 'goal' || action.type === 'back') {
        void onAction(action);
        return;
      }
      setSent(decision);
      void onAction({ ...action, turn: pub.turn }).then((reply) => {
        if (!reply.ok) setSent('');
      });
    },
  };
}

export interface DecisionProps {
  pub: JewelsPublicState;
  me: JewelsPlayerPublic;
  priv: JewelsPrivateState;
  myTurn: boolean;
  planning: Planning;
}

const goalOf = ({ goal }: JewelsPrivateState) => (goal && !goal.takenBy ? JEWELS_CARDS[goal.cardId] : null);

/** Gems still needed for the card that matters now: the one just tapped, or else the goal. */
function gemsNeeded({ planning: { plan }, priv, me }: DecisionProps): readonly JewelsColor[] {
  const card = plan.kind === 'card' ? JEWELS_CARDS[plan.cardId] : goalOf(priv);
  const quote = card && quoteFor(card, me);
  return quote && quote.short > 0 ? quote.lacking : [];
}

const canBuySomething = ({ pub, me, priv }: DecisionProps) =>
  [...JEWELS_LEVELS.flatMap((level) => pub.shop[level]), ...priv.reserved].some(
    (id) => id !== null && quoteFor(JEWELS_CARDS[id], me).short === 0,
  );

/** A guest came, or the last round was called. It waits as long as the TV does to show it. */
export const MomentPrompt: React.FC<{
  pub: JewelsPublicState;
  meId: string | undefined;
  nameOf: (id: string | null) => string;
}> = ({ pub, meId, nameOf }) => {
  const { pick } = useI18n();
  const player = pub.players.find((p) => p.playerId === pub.currentPlayerId);
  if (!player) return null;
  const guestId = pub.phase === 'visit' ? player.guests.at(-1) : undefined;
  const mine = player.playerId === meId;
  const name = nameOf(player.playerId);
  return (
    <span
      key={pub.phase}
      className="animate-card-deal flex items-center gap-2 text-gold-soft"
      style={{ animationDelay: `${MOMENT_DELAY_MS}ms` }}
    >
      {guestId && <GuestPortrait guestId={guestId} className="h-9 w-9" />}
      {guestId
        ? pick(mine ? T.guestVisitsYou(pick(GUEST_NAMES[guestId])) : T.guestVisitsOther(pick(GUEST_NAMES[guestId]), name))
        : `${pick(mine ? T.lastCallYou(player.points) : T.lastCall(name, player.points))} · ${pick(T.lastRound)}`}
    </span>
  );
};

/** One line: what to do next, or what the chosen card costs. */
export const TurnPrompt: React.FC<DecisionProps & { nameOf: (id: string | null) => string }> = (props) => {
  const { pub, me, priv, myTurn, planning, nameOf } = props;
  const { plan, owed } = planning;
  const { pick } = useI18n();

  if (pub.phase === 'visit' || pub.phase === 'last_call') return <MomentPrompt pub={pub} meId={me.playerId} nameOf={nameOf} />;
  if (pub.phase === 'guest') return pick(myTurn ? T.chooseGuest : T.guestChoosing(nameOf(pub.currentPlayerId)));
  if (owed > 0) return pick(T.giveBack(owed));
  if (plan.kind === 'gems') return pick(gemPrompt(pub, plan, myTurn));
  if (plan.kind === 'deck') return pick(T.drawInfo(pick(LEVEL_NAMES[plan.level])));
  if (plan.kind === 'card' && plan.reserving) return pick(T.reserveReady);
  if (plan.kind === 'card') return <CardPrice {...props} cardId={plan.cardId} />;
  if (pub.idleIds.includes(me.playerId)) return pick(myTurn ? T.idleNow : T.idleNext);
  if (priv.goal?.takenBy) return pick(T.goalGone(nameOf(priv.goal.takenBy)));
  if (!myTurn) return pick(T.waiting(nameOf(pub.currentPlayerId)));
  if (mustPass(pub, me, priv.reserved)) return pick(T.mustPass);
  if (canBuySomething(props)) return pick(T.startRich);
  const colors = JEWELS_COLORS.filter((color) => pub.bank[color] > 0).length;
  if (colors === 0) return pick(T.startEmpty);
  if (countTokens(me.tokens) >= JEWELS_MAX_TOKENS) return pick(T.startFull);
  return pick(colors < 3 ? T.startFew : T.start);
};

function gemPrompt(pub: JewelsPublicState, { gems, giveBack }: GemPlan, myTurn: boolean): LocalizedText {
  const done = myTurn ? T.ready : T.planned;
  if (giveBack.length > 0) return done;
  if (gems.length === 1) return pub.bank[gems[0]] >= JEWELS_PAIR_FROM ? T.twoMore : T.onePlain;
  return gems.length === 2 && gems[0] !== gems[1] ? T.oneMore : done;
}

const CardPrice: React.FC<DecisionProps & { cardId: number }> = ({ pub, me, cardId }) => {
  const { pick } = useI18n();
  const card = JEWELS_CARDS[cardId];
  const { pay, lacking, short } = quoteFor(card, me);
  if (short > 0) {
    return (
      <span className="flex flex-wrap items-center gap-x-1.5">
        {pick(T.lacks(lacking.length))}
        <GemCounts tokens={lacking} className="h-6 w-6" />
        {pay.gold > 0 && <span className="text-xs font-normal">{pick(T.goldHelps(pay.gold))}</span>}
      </span>
    );
  }
  const paid = tokensIn(pay);
  const discounts = { ...me.discounts, [card.color]: me.discounts[card.color] + 1 };
  const guest = pub.guests.find((id) => guestIsPleased(id, discounts));
  return (
    <span className="flex flex-wrap items-center gap-x-1.5">
      {pick(paid.length ? T.pay : T.payNothing)}
      <GemCounts tokens={paid} className="h-6 w-6" />
      <span className="inline-flex items-center gap-1 text-xs font-normal">
        {guest ? (
          pick(T.guestWillCome(pick(GUEST_NAMES[guest])))
        ) : (
          <>
            {pick(T.savesLater)}
            <Gem token={card.color} className="h-4.5 w-4.5" />
          </>
        )}
      </span>
    </span>
  );
};

/** Buttons under the ledger. Their number and place change only with what the player tapped. */
const Buttons: React.FC<DecisionProps & { act: Act; ready: boolean }> = (props) => {
  const { pub, me, priv, myTurn, planning, act, ready } = props;
  const { plan, owed } = planning;
  const { pick } = useI18n();
  const can = myTurn && ready;
  const giveBack = plan.kind === 'none' ? [] : plan.giveBack;
  const main = 'btn-gold min-h-12 flex-1 px-2 text-base';
  const side = 'btn-ghost min-h-12 px-4 text-sm';
  const clear = (
    <button type="button" onClick={planning.clear} className={side}>
      {pick(T.undo)}
    </button>
  );

  if (plan.kind === 'gems') {
    return (
      <>
        {clear}
        <button
          type="button"
          disabled={!can || owed > 0}
          onClick={() => act({ type: 'take', gems: plan.gems, giveBack })}
          className={main}
        >
          {pick(giveBack.length ? T.swap(plan.gems.length, giveBack.length) : T.take(plan.gems.length))}
        </button>
      </>
    );
  }

  const handFull = priv.reserved.length >= JEWELS_MAX_RESERVED;
  const reserveLabel = (
    <span className="inline-flex items-center gap-1.5">
      {pick(T.reserve)}
      {pub.bank.gold > 0 && (
        <>
          + <Gem token="gold" className="h-5 w-5" />
        </>
      )}
    </span>
  );
  if (plan.kind === 'deck' || (plan.kind === 'card' && plan.reserving)) {
    const source = plan.kind === 'deck' ? ({ type: 'draw', level: plan.level } as const) : ({ type: 'reserve', cardId: plan.cardId } as const);
    return (
      <>
        {clear}
        <button type="button" disabled={!can || owed > 0 || handFull} onClick={() => act({ ...source, giveBack })} className={main}>
          {handFull ? pick(T.handFull) : giveBack.length ? pick(T.reserveBack) : reserveLabel}
        </button>
      </>
    );
  }

  if (plan.kind === 'card') {
    const isGoal = priv.goal?.cardId === plan.cardId;
    const mine = priv.reserved.includes(plan.cardId);
    const wouldOwe = pub.bank.gold > 0 && surplusTokens(countTokens(me.tokens), 1) > 0;
    return (
      <>
        <button
          type="button"
          aria-pressed={isGoal}
          onClick={() => act({ type: 'goal', cardId: isGoal ? null : plan.cardId })}
          className={`${side} inline-flex items-center justify-center gap-1.5 !px-3 ${myTurn ? '' : 'flex-1'}`}
        >
          <Star className={`h-4 w-4 text-gold-bright ${isGoal ? 'fill-gold-bright' : ''}`} />
          {pick(myTurn ? T.goal : isGoal ? T.dropGoal : T.setGoal)}
        </button>
        {myTurn && !mine && (
          <button
            type="button"
            disabled={!can || handFull}
            onClick={() => (wouldOwe ? planning.startReserving() : act({ type: 'reserve', cardId: plan.cardId, giveBack: [] }))}
            className={`${side} flex-1 !px-1`}
          >
            {reserveLabel}
          </button>
        )}
        {myTurn && (
          <button
            type="button"
            disabled={!can || quoteFor(JEWELS_CARDS[plan.cardId], me).short > 0}
            onClick={() => act({ type: 'buy', cardId: plan.cardId })}
            className={main}
          >
            {pick(T.buy)}
          </button>
        )}
      </>
    );
  }

  if (pub.idleIds.includes(me.playerId)) {
    return (
      <button type="button" onClick={() => act({ type: 'back' })} className={main}>
        {pick(T.back)}
      </button>
    );
  }
  if (myTurn && mustPass(pub, me, priv.reserved)) {
    return (
      <button type="button" disabled={!can} onClick={() => act({ type: 'pass' })} className={main}>
        {pick(T.pass)}
      </button>
    );
  }
  return <GoalLine {...props} />;
};

/** Nothing is chosen: what the goal still needs, or how to set one. Tapping it shows the card's buttons. */
const GoalLine: React.FC<DecisionProps> = ({ me, priv, planning }) => {
  const { pick } = useI18n();
  const goal = goalOf(priv);
  if (!goal) return <p className="flex min-h-12 flex-1 items-center justify-center text-center text-xs text-slate-400">{pick(T.goalHint)}</p>;
  const { lacking, short } = quoteFor(goal, me);
  return (
    <button
      type="button"
      onClick={() => planning.tapCard(goal.id)}
      className="btn-ghost flex min-h-12 flex-1 items-center justify-center gap-2 px-3 text-sm"
    >
      <Star className="h-4 w-4 fill-gold-bright text-gold-bright" />
      {pick(short === 0 ? T.goalReady : T.goalLacks)}
      {short > 0 && <GemCounts tokens={lacking} className="h-6 w-6" />}
    </button>
  );
};

const GuestChoice: React.FC<{ pub: JewelsPublicState; act: Act; ready: boolean }> = ({ pub, act, ready }) => {
  const { pick } = useI18n();
  return (
    <div className="grid grid-cols-2 gap-2">
      {pub.guestChoice.map((guestId) => (
        <button
          key={guestId}
          type="button"
          disabled={!ready}
          onClick={() => act({ type: 'welcome', guestId })}
          className="btn-ghost flex min-h-14 items-center gap-2 px-2 text-left text-xs min-[360px]:gap-2.5 min-[360px]:px-2.5 min-[360px]:text-sm"
        >
          <GuestPortrait guestId={guestId} className="h-11 w-11" />
          <span className="min-w-0 space-y-1">
            <span className="block truncate">{pick(GUEST_NAMES[guestId])}</span>
            <GuestWish guestId={guestId} className="h-4.5 w-5.5 text-xs" />
          </span>
        </button>
      ))}
    </div>
  );
};

export const TurnControls: React.FC<DecisionProps & { act: Act; ready: boolean }> = (props) => {
  const { pub, me, myTurn, planning } = props;
  return (
    <div className="space-y-2">
      <Ledger pub={pub} me={me} planning={planning} lacking={gemsNeeded(props)} />
      {pub.phase === 'guest' && myTurn ? (
        <GuestChoice {...props} />
      ) : (
        <div className="flex gap-2">
          <Buttons {...props} />
        </div>
      )}
    </div>
  );
};
