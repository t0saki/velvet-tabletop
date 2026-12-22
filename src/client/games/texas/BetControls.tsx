import React, { useEffect, useState } from 'react';
import { Check, Minus, Plus } from 'lucide-react';
import type { TexasPlan, TexasPrivateState, TexasPublicState, TexasTurn } from '../../../shared/types/texas.js';
import { useI18n } from '../../i18n/useI18n.js';
import { ConfirmButton } from '../../ui/ConfirmButton.js';
import type { GameViewProps } from '../viewProps.js';
import { T, chips } from './text.js';

type OnAction = GameViewProps<TexasPublicState, TexasPrivateState>['onAction'];

const BIG = 'min-h-13 min-w-0 flex-1 px-2 text-base leading-tight';
const GHOST = `btn-ghost ${BIG}`;
const GOLD = `btn-gold ${BIG}`;
const ARMED = `btn-ghost ${BIG} !border-rose-400 !bg-rose-700 !text-white`;

const SETTLE_MS = 500;

/**
 * Keeps new buttons from taking taps for a moment: they appear where other buttons just were, and
 * a double tap or a finger already on its way must not hit them. Mount it with a key per set.
 */
export const Settle: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(true), SETTLE_MS);
    return () => clearTimeout(timer);
  }, []);
  return <div inert={!settled}>{children}</div>;
};

const momentOf = ({ handNumber, street }: TexasPublicState) => ({ hand: handNumber, street });

export const TurnControls: React.FC<{
  pub: TexasPublicState;
  turn: TexasTurn;
  stack: number;
  onAction: OnAction;
}> = ({ pub, turn, stack, onAction }) => {
  const { pick } = useI18n();
  const [sent, setSent] = useState(false);
  const [raising, setRaising] = useState(false);

  const send = (type: string, more: object = {}) => {
    setSent(true);
    void onAction({ type, ...momentOf(pub), ...more }).then((reply) => {
      if (!reply.ok) setSent(false);
    });
  };

  const { toCall, canRaise } = turn;
  const free = toCall === 0;
  const callIsAllIn = toCall >= stack;
  const buttons = (
    <div className="flex gap-2">
      {!free && (
        <button type="button" onClick={() => send('fold')} className={GHOST}>
          {pick(T.fold)}
        </button>
      )}
      {free ? (
        <button type="button" onClick={() => send('check')} className={GOLD}>
          {pick(T.check)}
        </button>
      ) : callIsAllIn ? (
        <ConfirmButton onConfirm={() => send('call')} prompt={pick(T.sureAllIn)} className={GOLD} armedClassName={ARMED}>
          {pick(T.callAllIn(stack))}
        </ConfirmButton>
      ) : (
        <button type="button" onClick={() => send('call')} className={GOLD}>
          {pick(T.call(toCall))}
        </button>
      )}
      {canRaise && (
        <button type="button" onClick={() => setRaising(true)} className={GHOST}>
          {pick(pub.currentBet > 0 ? T.raise : T.bet)}
        </button>
      )}
    </div>
  );
  return (
    <div inert={sent} className={sent ? 'opacity-50' : ''}>
      {raising ? (
        <Settle>
          <RaisePanel
            pub={pub}
            turn={turn}
            onBack={() => setRaising(false)}
            onRaise={(amount) => send('raise_to', { amount })}
          />
        </Settle>
      ) : (
        buttons
      )}
    </div>
  );
};

const RaisePanel: React.FC<{
  pub: TexasPublicState;
  turn: TexasTurn;
  onBack: () => void;
  onRaise: (amount: number) => void;
}> = ({ pub, turn, onBack, onRaise }) => {
  const { pick } = useI18n();
  const { minRaiseTo: min, maxRaiseTo: max, toCall } = turn;
  const [amount, setAmount] = useState(min);
  const isAllIn = amount === max;

  /** Round sums only, except at both ends. */
  const choose = (wanted: number) => {
    const round = Math.round(wanted / 5) * 5;
    setAmount(wanted >= max ? max : Math.min(max, Math.max(min, round)));
  };
  const ofPot = (share: number) => pub.currentBet + share * (pub.pot + toCall);
  const presets = [
    { label: T.minimum, value: min },
    { label: T.halfPot, value: ofPot(0.5) },
    { label: T.fullPot, value: ofPot(1) },
    { label: T.allIn, value: max },
  ];
  const stepper = 'btn-ghost flex h-11 w-11 shrink-0 items-center justify-center';

  return (
    // The button that places the bet sits on top, away from where "Raise" was just tapped.
    <div className="space-y-2.5">
      <div className="flex gap-2">
        <button type="button" onClick={onBack} className={`${GHOST} max-w-24`}>
          {pick(T.goBack)}
        </button>
        {isAllIn ? (
          <ConfirmButton key="all-in" onConfirm={() => onRaise(max)} prompt={pick(T.sureAllIn)} className={GOLD} armedClassName={ARMED}>
            {pick(T.allInFor(max))}
          </ConfirmButton>
        ) : (
          <button key="raise" type="button" onClick={() => onRaise(amount)} className={GOLD}>
            {pick((pub.currentBet > 0 ? T.raiseTo : T.betTo)(amount))}
          </button>
        )}
      </div>
      <div className="flex items-center gap-2">
        <button type="button" aria-label={pick(T.less)} onClick={() => choose(amount - pub.bigBlind)} className={stepper}>
          <Minus className="h-5 w-5" />
        </button>
        <input
          type="range"
          min={min}
          max={max}
          value={amount}
          aria-label={pick(T.amount)}
          aria-valuetext={chips(amount)}
          onChange={(e) => choose(Number(e.target.value))}
          className="h-11 min-w-0 flex-1 accent-gold"
        />
        <button type="button" aria-label={pick(T.more)} onClick={() => choose(amount + pub.bigBlind)} className={stepper}>
          <Plus className="h-5 w-5" />
        </button>
      </div>
      <div className="flex gap-2">
        {presets.map(({ label, value }) => (
          <button
            key={label.en}
            type="button"
            onClick={() => choose(value)}
            className="btn-ghost min-h-11 min-w-0 flex-1 px-1 text-sm"
          >
            {pick(label)}
          </button>
        ))}
      </div>
    </div>
  );
};

/** Same meaning in the same place as the real buttons: folding left, calling right. */
export const PlanControls: React.FC<{
  pub: TexasPublicState;
  plan: TexasPlan | null;
  onAction: OnAction;
}> = ({ pub, plan, onAction }) => {
  const { pick } = useI18n();
  const button = (value: TexasPlan, label: string) => (
    <button
      type="button"
      aria-pressed={plan === value}
      onClick={() => void onAction({ type: 'plan', plan: plan === value ? null : value, ...momentOf(pub) })}
      className="btn-ghost flex min-h-12 min-w-0 flex-1 items-center justify-center gap-2 px-2 text-sm"
    >
      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md border border-white/40">
        {plan === value && <Check className="h-4 w-4 text-gold-soft" />}
      </span>
      {label}
    </button>
  );
  return (
    <>
      <div className="flex gap-2">
        {button('check_fold', pick(T.planCheckFold))}
        {button('call_any', pick(T.planCallAny))}
      </div>
      <p className="mt-1.5 text-center text-xs text-slate-400">{pick(T.planHint)}</p>
    </>
  );
};

/** After the hand: read, show your cards if you like, and go on. */
export const ShowdownControls: React.FC<{
  pub: TexasPublicState;
  priv: TexasPrivateState;
  onAction: OnAction;
}> = ({ pub, priv, onAction }) => {
  const { pick } = useI18n();
  const isReady = pub.readyIds.includes(priv.playerId);
  const done = pub.waitingForIds.filter((id) => pub.readyIds.includes(id)).length;
  const hand = pub.handNumber;
  return (
    <div className="flex gap-2">
      {priv.canShow && (
        <ConfirmButton onConfirm={() => void onAction({ type: 'show_cards', hand })} prompt={pick(T.sureShow)} className={GHOST}>
          {pick(T.show)}
        </ConfirmButton>
      )}
      <button type="button" disabled={isReady} onClick={() => void onAction({ type: 'ready', hand })} className={GOLD}>
        {isReady ? pick(T.isReady) : pick(T.goOn(done, pub.waitingForIds.length))}
      </button>
    </div>
  );
};

export const RebuyControls: React.FC<{ pub: TexasPublicState; onAction: OnAction }> = ({ pub, onAction }) => {
  const { pick } = useI18n();
  return (
    <div className="flex gap-2">
      <button type="button" onClick={() => void onAction({ type: 'sit_out' })} className={GHOST}>
        {pick(T.sitOut)}
      </button>
      <button type="button" onClick={() => void onAction({ type: 'rebuy' })} className={GOLD}>
        {pick(T.rebuy(pub.startingChips))}
      </button>
    </div>
  );
};
