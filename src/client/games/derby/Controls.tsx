import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Dices, Milestone, ScrollText, Ticket } from 'lucide-react';
import type { LocalizedText } from '../../../shared/types/common.js';
import {
  DERBY_BOARD_SIDES,
  DERBY_PILES,
  DERBY_SPACES,
  DERBY_TORTOISES,
  canPlaceBoard,
  diceLeftIn,
  type DerbyBoardSide,
  type DerbyPile,
  type DerbyPrivateState,
  type DerbyPublicState,
  type DerbyTortoise,
} from '../../../shared/types/derby.js';
import type { Reply } from '../../../shared/protocol.js';
import { soundEngine } from '../../audio/soundEngine.js';
import { useI18n } from '../../i18n/useI18n.js';
import { mayFinish } from './pieces.js';
import { PILE_NAMES, SIDE_NAMES, T, TORTOISE_NAMES, payRange, percent, signed } from './text.js';
import { DieShape, Token } from './Tortoise.js';

type Tab = keyof typeof T.tabs;

/** What a player is looking at or getting ready. It survives the turns of the others. */
export interface Plan {
  tab: Tab | null;
  slip: DerbyTortoise | null;
  space: number | null;
  side: DerbyBoardSide;
  pile: DerbyPile;
  card: DerbyTortoise | null;
}

export const noPlan: Plan = { tab: null, slip: null, space: null, side: 'spring', pile: 'winner', card: null };

export const spacesFor = (pub: DerbyPublicState, me: string) =>
  Array.from({ length: DERBY_SPACES }, (_, i) => i + 1).filter((space) => canPlaceBoard(pub, me, space));

/** Where a board is worth most: the likeliest landing or, without the hint, the first space ahead of everybody. */
function likelySpace({ odds, track }: DerbyPublicState, legal: number[]): number | null {
  if (odds) return legal.reduce<number | null>((best, s) => (best === null || odds.hit[s] > odds.hit[best] ? s : best), null);
  const front = track.findLastIndex((stack) => stack.length > 0);
  return legal.find((s) => s > front) ?? legal.at(-1) ?? null;
}

const TAB_ICONS: Record<Tab, React.FC<{ className?: string }>> = {
  draw: Dices,
  slip: Ticket,
  board: Milestone,
  bet: ScrollText,
};

/**
 * The button that makes a move appears where the tiles were, and wakes up when a turn begins:
 * somebody may still be tapping there.
 */
const IGNORE_TAPS_MS = 500;

/** The move a plan stands for, and the words on the button that makes it. */
interface Proposal {
  label: LocalizedText;
  action: Record<string, unknown> | null;
}

function proposalOf(pub: DerbyPublicState, priv: DerbyPrivateState, plan: Plan): Proposal | null {
  switch (plan.tab) {
    case null:
      return null;
    case 'draw':
      return { label: T.drawNow, action: { type: 'draw' } };
    case 'slip': {
      const value = plan.slip && pub.slipsLeft[plan.slip][0];
      if (!plan.slip || !value) return { label: T.chooseTortoise, action: null };
      return { label: T.takeSlip(plan.slip, value), action: { type: 'slip', tortoise: plan.slip } };
    }
    case 'board': {
      const { space, side } = plan;
      if (space === null) return { label: T.noSpace, action: null };
      if (!canPlaceBoard(pub, priv.playerId, space)) return { label: T.spaceTaken(space), action: null };
      const old = pub.boards[priv.playerId];
      if (old?.space === space && old.side === side) return { label: T.boardThere, action: null };
      return { label: T.putBoard(side, space, old !== undefined), action: { type: 'board', space, side } };
    }
    case 'bet': {
      const { pile, card } = plan;
      if (priv.cards.length === 0) return { label: T.allUsed, action: null };
      if (!card || !priv.cards.includes(card)) return { label: T.chooseTortoise, action: null };
      return { label: T.placeBet(pile, card), action: { type: 'bet', pile, tortoise: card } };
    }
  }
}

export const Controls: React.FC<{
  pub: DerbyPublicState;
  priv: DerbyPrivateState;
  myTurn: boolean;
  plan: Plan;
  onPlan: (plan: Plan) => void;
  onAction: (action: Record<string, unknown>) => Promise<Reply<object>>;
}> = ({ pub, priv, myTurn, plan, onPlan, onAction }) => {
  const { pick } = useI18n();
  const [isReady, setReady] = useState(false);
  const [sentTurn, setSentTurn] = useState(0);
  const isAway = pub.awayIds.includes(priv.playerId);

  useEffect(() => {
    setReady(false);
    if (!myTurn) return;
    const timer = setTimeout(() => setReady(true), IGNORE_TAPS_MS);
    return () => clearTimeout(timer);
  }, [myTurn, pub.turn, plan.tab]);

  const change = (part: Partial<Plan>) => {
    soundEngine.playSfx('buttonTap');
    onPlan({ ...plan, ...part });
  };
  const openTab = (tab: Tab) => {
    if (tab === plan.tab) return change({ tab: null });
    // Every choice is made with the track in view.
    window.scrollTo({ top: 0, behavior: 'smooth' });
    if (tab !== 'board') return change({ tab });
    const legal = spacesFor(pub, priv.playerId);
    change({ tab, space: plan.space && legal.includes(plan.space) ? plan.space : likelySpace(pub, legal) });
  };

  if (isAway) {
    return (
      <button type="button" onClick={() => void onAction({ type: 'back' })} className="btn-gold min-h-13 w-full text-lg">
        {pick(T.back)}
      </button>
    );
  }

  const proposal = proposalOf(pub, priv, plan);
  const isSent = sentTurn === pub.turn;
  const send = async () => {
    if (!proposal?.action || isSent) return;
    setSentTurn(pub.turn);
    const reply = await onAction({ ...proposal.action, turn: pub.turn });
    if (reply.ok) onPlan(noPlan);
    else setSentTurn(0);
  };

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-4 gap-2">
        {(Object.keys(T.tabs) as Tab[]).map((tab) => {
          const Icon = TAB_ICONS[tab];
          const { title, hint } = T.tabs[tab];
          const isOpen = tab === plan.tab;
          return (
            <button
              key={tab}
              type="button"
              aria-expanded={isOpen}
              onClick={() => openTab(tab)}
              className={`flex min-h-14 min-w-0 flex-col items-center justify-center rounded-2xl border px-0.5 ${
                isOpen ? 'border-gold-bright bg-gold/20' : myTurn ? 'border-gold/45 bg-white/5' : 'border-white/15 bg-white/5'
              }`}
            >
              <span className="flex items-center gap-1 text-sm font-bold whitespace-nowrap text-ivory">
                <Icon className="h-4 w-4 shrink-0 text-gold max-[359px]:hidden" />
                {pick(title)}
              </span>
              <span className="text-2xs whitespace-nowrap text-slate-300">{pick(hint)}</span>
            </button>
          );
        })}
      </div>
      {plan.tab && (
        <>
          <div className="flex min-h-27 flex-col justify-center gap-2">
            {plan.tab === 'draw' && <DrawPanel pub={pub} />}
            {plan.tab === 'slip' && <SlipPanel pub={pub} plan={plan} onChange={change} />}
            {plan.tab === 'board' && <BoardPanel pub={pub} me={priv.playerId} plan={plan} onChange={change} />}
            {plan.tab === 'bet' && <BetPanel pub={pub} priv={priv} plan={plan} onChange={change} />}
          </div>
          <button
            type="button"
            disabled={!myTurn || !isReady || isSent || !proposal?.action}
            onClick={() => void send()}
            className="btn-gold min-h-13 w-full px-2 text-base"
          >
            {pick(myTurn || !proposal?.action ? proposal!.label : T.notYet)}
          </button>
        </>
      )}
    </div>
  );
};

type Change = (part: Partial<Plan>) => void;
const Line: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <p className="min-h-4 text-center text-xs text-slate-200">{children}</p>
);

const DrawPanel: React.FC<{ pub: DerbyPublicState }> = ({ pub }) => {
  const { pick } = useI18n();
  return (
    <>
      <div className="flex justify-center gap-2.5">
        {diceLeftIn(pub.drawn).map((name) => (
          <svg key={name} viewBox="-26 -26 52 52" className="h-10 w-10" role="img" aria-label={pick(TORTOISE_NAMES[name])}>
            <DieShape name={name} />
          </svg>
        ))}
      </div>
      <Line>{pick(T.drawHow)}</Line>
      {mayFinish(pub) && <Line>{pick(T.mayFinish(pub.odds!.finish))}</Line>}
    </>
  );
};

/** Five tortoises in a row, each with what speaks for it. */
const TortoiseRow: React.FC<{
  picked: DerbyTortoise | null;
  onPick: (name: DerbyTortoise) => void;
  noteOf: (name: DerbyTortoise) => React.ReactNode;
  isOut: (name: DerbyTortoise) => boolean;
}> = ({ picked, onPick, noteOf, isOut }) => (
  <div className="grid grid-cols-5 gap-2">
    {DERBY_TORTOISES.map((name) => (
      <button
        key={name}
        type="button"
        aria-pressed={picked === name}
        disabled={isOut(name)}
        onClick={() => onPick(name)}
        className={`flex min-h-16 min-w-0 flex-col items-center justify-center gap-0.5 rounded-xl border-2 disabled:opacity-35 ${
          picked === name ? 'border-gold-bright bg-gold/20' : 'border-white/10 bg-white/5'
        }`}
      >
        <Token name={name} className="h-7 w-7" />
        {noteOf(name)}
      </button>
    ))}
  </div>
);

const SlipPanel: React.FC<{ pub: DerbyPublicState; plan: Plan; onChange: Change }> = ({ pub, plan, onChange }) => {
  const { pick } = useI18n();
  const value = plan.slip && pub.slipsLeft[plan.slip][0];
  return (
    <>
      <TortoiseRow
        picked={plan.slip}
        onPick={(slip) => onChange({ slip })}
        isOut={(name) => pub.slipsLeft[name].length === 0}
        noteOf={(name) => (
          <>
            <span className="text-xs leading-tight font-bold whitespace-nowrap text-ivory">
              {pub.slipsLeft[name].length > 0 ? signed(pub.slipsLeft[name][0]) : '–'}
            </span>
            {pub.odds && <span className="text-2xs leading-tight text-slate-300 tabular-nums">{percent(pub.odds.lead[name])}</span>}
          </>
        )}
      />
      <Line>{pick(value ? T.slipPays(value) : T.slipHow)}</Line>
    </>
  );
};

const Toggle = <V extends string>({
  values,
  picked,
  onPick,
  labelOf,
}: {
  values: readonly V[];
  picked: V;
  onPick: (value: V) => void;
  labelOf: (value: V) => [LocalizedText, LocalizedText];
}) => {
  const { pick } = useI18n();
  return (
    <div className="grid grid-cols-2 gap-2">
      {values.map((value) => (
        <button
          key={value}
          type="button"
          aria-pressed={picked === value}
          onClick={() => onPick(value)}
          className={`min-h-11 rounded-xl border-2 px-1 leading-tight ${
            picked === value ? 'border-gold-bright bg-gold/20' : 'border-white/10 bg-white/5'
          }`}
        >
          <b className="block text-sm leading-tight text-ivory">{pick(labelOf(value)[0])}</b>
          <span className="block text-2xs leading-tight text-slate-300">{pick(labelOf(value)[1])}</span>
        </button>
      ))}
    </div>
  );
};

const BoardPanel: React.FC<{ pub: DerbyPublicState; me: string; plan: Plan; onChange: Change }> = ({ pub, me, plan, onChange }) => {
  const { pick } = useI18n();
  const legal = spacesFor(pub, me);
  const { space } = plan;
  const before = space === null ? undefined : legal.findLast((s) => s < space);
  const after = space === null ? undefined : legal.find((s) => s > space);
  const arrow = 'flex h-11 w-14 shrink-0 items-center justify-center rounded-xl border border-gold/40 bg-white/5 text-gold-soft disabled:opacity-25';
  return (
    <>
      <Toggle
        values={DERBY_BOARD_SIDES}
        picked={plan.side}
        onPick={(side) => onChange({ side })}
        labelOf={(side) => [SIDE_NAMES[side], T.boardEffect[side]]}
      />
      <div className="flex items-center gap-2">
        <button type="button" aria-label={pick(T.previousSpace)} disabled={before === undefined} onClick={() => onChange({ space: before })} className={arrow}>
          <ChevronLeft className="h-5 w-5" />
        </button>
        <p className="min-w-0 flex-1 text-center leading-tight" aria-live="polite">
          {space !== null && (
            <>
              <b className="block text-base text-ivory">{pick(T.space(space))}</b>
              <span className="text-xs text-slate-200">{pick(pub.odds ? T.hitChance(pub.odds.hit[space]) : T.hitPays)}</span>
            </>
          )}
        </p>
        <button type="button" aria-label={pick(T.nextSpace)} disabled={after === undefined} onClick={() => onChange({ space: after })} className={arrow}>
          <ChevronRight className="h-5 w-5" />
        </button>
      </div>
    </>
  );
};

const BetPanel: React.FC<{ pub: DerbyPublicState; priv: DerbyPrivateState; plan: Plan; onChange: Change }> = ({
  pub,
  priv,
  plan,
  onChange,
}) => {
  const { pick } = useI18n();
  return (
    <>
      <Toggle
        values={DERBY_PILES}
        picked={plan.pile}
        onPick={(pile) => onChange({ pile })}
        labelOf={(pile) => [PILE_NAMES[pile], T.betOn[pile]]}
      />
      <TortoiseRow
        picked={plan.card}
        onPick={(card) => onChange({ card })}
        isOut={(name) => !priv.cards.includes(name)}
        noteOf={(name) => {
          const mine = priv.bets.find((bet) => bet.tortoise === name);
          return mine && <span className="text-2xs font-bold whitespace-nowrap text-slate-200">{pick(PILE_NAMES[mine.pile])}</span>;
        }}
      />
      <Line>{pick(payRange(pub.piles[plan.pile].length))}</Line>
    </>
  );
};
