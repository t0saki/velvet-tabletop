import React, { useState } from 'react';
import { Check } from 'lucide-react';
import type { LocalizedText } from '../../../shared/types/common.js';
import {
  INTRIGUE_MOVES,
  claimedRole,
  intrigueCanBet,
  intrigueLiving,
  type IntrigueAction,
  type IntriguePrivateState,
  type IntriguePublicState,
} from '../../../shared/types/intrigue.js';
import { useI18n } from '../../i18n/useI18n.js';
import { ConfirmButton } from '../../ui/ConfirmButton.js';
import type { Seats } from '../../ui/useSeats.js';
import { FacePicker } from './FacePicker.js';
import { headline, mustBanish, newsFor } from './lines.js';
import { T } from './text.js';
import { TurnMenu } from './TurnMenu.js';

export interface DockProps {
  pub: IntriguePublicState;
  priv: IntriguePrivateState;
  seats: Seats;
  send: (action: IntrigueAction) => void;
}

interface Dock {
  prompt: LocalizedText;
  controls?: React.ReactNode;
  /** The table is waiting for this player. */
  mine: boolean;
}

/**
 * What this player is asked right now. Everything here can be read by a neighbour, so it depends
 * on the public table only, never on the cards in hand.
 */
export function dockFor({ priv, ...rest }: Omit<DockProps, 'priv'> & { priv: IntriguePrivateState | null }): Dock {
  const { pub, seats } = rest;
  const news = priv && newsFor(pub, priv.playerId, seats.nameOf);
  const watching: Dock = { prompt: news ?? headline(pub, seats.nameOf), mine: false };
  if (!priv) return watching;
  const props: DockProps = { ...rest, priv };
  const me = priv.playerId;
  const { step } = pub;
  const { place } = pub.players[me];

  if (pub.phase === 'game_over') {
    const mine = pub.rankings?.find((r) => r.playerId === me);
    return { prompt: mine?.place === 1 ? T.youWin : T.yourPlace(mine?.place ?? 0), mine: false };
  }
  // The one who has just gone out hears that first, and may bet a moment later.
  if (place !== undefined && news === null) {
    if (!intrigueCanBet(pub, me)) return { prompt: T.outWait(seats.nameOf(pub.currentPlayerId)), mine: false };
    const turnsLeft = pub.players[me].bet!.lastTurn - pub.turn + 1;
    return { prompt: T.betNow(turnsLeft), controls: <BetPicker {...props} />, mine: true };
  }
  switch (pub.phase) {
    case 'peek':
      return pub.readyIds.includes(me)
        ? { prompt: T.readyWait(pub.readyIds.length, pub.seatOrder.length), mine: false }
        : { prompt: T.lookFirst, controls: <ReadyButton {...props} />, mine: true };
    case 'turn':
      return pub.currentPlayerId === me
        ? {
            prompt: mustBanish(pub, me) ? T.yourBanish : T.yourTurn,
            controls: <TurnMenu key={step} {...props} />,
            mine: true,
          }
        : { prompt: T.waitTurn(seats.nameOf(pub.currentPlayerId)), mine: false };
    case 'claim':
    case 'last_word':
    case 'block': {
      const { askedIds, passedIds } = pub.window!;
      if (!askedIds.includes(me)) {
        return {
          prompt:
            pub.phase === 'last_word' ? T.waitTurn(seats.nameOf(pub.play!.targetId)) : T.waitObjections(passedIds.length, askedIds.length),
          mine: false,
        };
      }
      const passed = passedIds.includes(me);
      return {
        prompt: passed ? T.youPassed : question(pub, me, seats),
        controls: <Objections key={step} {...props} passed={passed} />,
        mine: !passed,
      };
    }
    case 'lose_card':
      return pub.losing?.playerId === me
        ? { prompt: T.youLose(pub.losing.reason), controls: <LosePicker key={step} {...props} />, mine: true }
        : watching;
    case 'exchange':
      return pub.currentPlayerId === me
        ? { prompt: T.keep(priv.hand.length), controls: <KeepPicker key={step} {...props} />, mine: true }
        : watching;
    default:
      return watching;
  }
}

function question(pub: IntriguePublicState, me: string, { nameOf }: Seats): LocalizedText {
  const { actorId, move, targetId, block } = pub.play!;
  if (block) return T.askClaim(nameOf(block.playerId), block.role);
  if (targetId === me) return move === 'assassin' ? T.askStab(nameOf(actorId)) : T.askTheft(nameOf(actorId), stolen(pub, me));
  const role = claimedRole(move);
  return role ? T.askClaim(nameOf(actorId), role) : T.askAid(nameOf(actorId));
}

const stolen = (pub: IntriguePublicState, id: string) => Math.min(INTRIGUE_MOVES.thief.gain, pub.players[id].coins);

const ReadyButton: React.FC<DockProps> = ({ send }) => {
  const { pick } = useI18n();
  return (
    <button type="button" onClick={() => send({ type: 'ready' })} className="btn-gold min-h-13 w-full text-lg">
      {pick(T.ready)}
    </button>
  );
};

const BUTTON = 'btn-ghost min-h-13 w-full px-2 text-base leading-tight';
const ARMED = 'min-h-13 w-full rounded-2xl border border-rose-300 bg-rose-600 px-2 text-base leading-tight font-bold text-white';

const Objections: React.FC<DockProps & { passed: boolean }> = ({ pub, priv, send, passed }) => {
  const { pick } = useI18n();
  const { step } = pub;
  const me = priv.playerId;
  const { mayBlockIds, blockRoles, mayChallenge } = pub.window!;
  const { move, targetId, block } = pub.play!;
  const blocks = mayBlockIds.includes(me) ? blockRoles : [];
  const iAmTarget = !block && targetId === me;
  const lastCard = pub.players[me].cards === 1;
  const give = !iAmTarget
    ? T.pass
    : move === 'thief'
      ? T.acceptTheft(stolen(pub, me))
      : lastCard
        ? T.acceptStabOut
        : T.acceptStab;
  const risks = [
    mayChallenge && T.challengeRisk,
    blocks.length > 0 && (move === 'assassin' && !lastCard ? T.blockRiskStab : T.blockRisk),
  ].filter((risk) => risk !== false);

  const pass = () => send({ type: 'pass', step });
  return (
    <div className="space-y-2.5">
      <div className="space-y-0.5 text-xs leading-snug text-slate-300">
        {risks.map((risk) => (
          <p key={risk.en}>{pick(risk)}</p>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-2.5">
        {blocks.map((role) => (
          <ConfirmButton
            key={role}
            onConfirm={() => send({ type: 'block', step, role })}
            prompt={pick(T.confirmBlock(role))}
            className={`${BUTTON} ${blocks.length === 1 && mayChallenge ? 'col-span-2' : ''}`}
            armedClassName={`${ARMED} ${blocks.length === 1 && mayChallenge ? 'col-span-2' : ''}`}
          >
            {pick(T.block(role))}
          </ConfirmButton>
        ))}
        {mayChallenge && (
          <ConfirmButton onConfirm={() => send({ type: 'challenge', step })} prompt={pick(T.confirmChallenge)} className={BUTTON} armedClassName={ARMED}>
            {pick(T.challenge)}
          </ConfirmButton>
        )}
        {iAmTarget && move === 'assassin' && !passed ? (
          <ConfirmButton onConfirm={pass} prompt={pick(T.confirmAccept)} className={BUTTON} armedClassName={ARMED}>
            {pick(give)}
          </ConfirmButton>
        ) : (
          <button
            type="button"
            aria-pressed={passed}
            onClick={passed ? undefined : pass}
            className={`${BUTTON} ${passed ? '!border-gold !bg-gold/20 !text-gold-soft' : ''}`}
          >
            {passed && <Check aria-hidden className="mr-1 inline h-4 w-4" />}
            {pick(passed ? T.passed : give)}
          </button>
        )}
      </div>
    </div>
  );
};

const LosePicker: React.FC<DockProps> = ({ pub, send }) => {
  const { pick } = useI18n();
  return (
    <div className="grid grid-cols-2 gap-2.5">
      {[T.left, T.right].map((label, card) => (
        <ConfirmButton
          key={label.en}
          onConfirm={() => send({ type: 'lose', step: pub.step, card })}
          prompt={pick(T.confirmTurn)}
          className={BUTTON}
          armedClassName={ARMED}
        >
          {pick(label)}
        </ConfirmButton>
      ))}
    </div>
  );
};

/** By number only: the cards themselves stay under the hold. */
const KeepPicker: React.FC<DockProps> = ({ pub, priv, send }) => {
  const { pick } = useI18n();
  const size = priv.hand.length;
  const [kept, setKept] = useState<number[]>(() => priv.hand.map((_, i) => i));
  const toggle = (i: number) =>
    setKept((now) => (now.includes(i) ? now.filter((x) => x !== i) : size === 1 ? [i] : now.length < size ? [...now, i] : now));
  const sorted = [...kept].sort();
  const missing = size - kept.length;
  return (
    <div>
      <div className="grid gap-2.5" style={{ gridTemplateColumns: `repeat(${size + priv.drawn.length}, minmax(0, 1fr))` }}>
        {[...priv.hand, ...priv.drawn].map((_, i) => {
          const on = kept.includes(i);
          return (
            <button
              key={i}
              type="button"
              aria-pressed={on}
              disabled={missing === 0 && !on && size > 1}
              onClick={() => toggle(i)}
              className={`btn-ghost title-display min-h-13 text-xl ${on ? '!border-gold !bg-gold/25 !text-gold-soft' : ''}`}
            >
              {i + 1}
            </button>
          );
        })}
      </div>
      <button
        type="button"
        disabled={missing > 0}
        onClick={() => send({ type: 'keep', step: pub.step, cards: sorted })}
        className="btn-gold mt-3 min-h-12 w-full text-base"
      >
        {pick(missing > 0 ? T.keepMore(missing) : T.keepThese(sorted))}
      </button>
    </div>
  );
};

const BetPicker: React.FC<DockProps> = ({ pub, seats, send }) => {
  const { pick } = useI18n();
  const [picked, setPicked] = useState<string | null>(null);
  const living = intrigueLiving(pub);
  const onId = picked && living.includes(picked) ? picked : null;
  return (
    <div>
      <FacePicker ids={living} picked={onId} pub={pub} seats={seats} onPick={setPicked} />
      <ConfirmButton
        key={onId}
        disabled={!onId}
        onConfirm={() => onId && send({ type: 'bet', onId })}
        prompt={pick(T.confirmBet)}
        className="btn-gold mt-3 min-h-12 w-full truncate px-3 text-base"
      >
        {pick(onId ? T.bet(seats.nameOf(onId)) : T.pickTarget)}
      </ConfirmButton>
    </div>
  );
};
