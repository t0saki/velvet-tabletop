import React from 'react';
import { Check, X } from 'lucide-react';
import type { LocalizedText } from '../../../shared/types/common.js';
import {
  DERBY_FINISH,
  DERBY_PILES,
  DERBY_TORTOISES,
  diceLeftIn,
  tortoiseOrder,
  type DerbyPile,
  type DerbyPublicState,
  type DerbyReveal,
  type DerbySlip,
  type DerbyTortoise,
} from '../../../shared/types/derby.js';
import { useI18n } from '../../i18n/useI18n.js';
import { TORTOISE_COLORS, Token } from './Tortoise.js';
import { PILE_NAMES, T, eventText, signed, type NameOf } from './text.js';
import { latestBet, type Stage } from './useStage.js';

/**
 * Betting slips, those on the same tortoise together in its colour. Once the leg is paid they show
 * what they brought instead of what they promise.
 */
export const Slips: React.FC<{ slips: ReadonlyArray<DerbySlip & { gain?: number }>; isPaid?: boolean; className?: string }> = ({
  slips,
  isPaid = false,
  className = 'text-xs',
}) => (
  <>
    {DERBY_TORTOISES.map((name) => {
      const mine = slips.filter((slip) => slip.tortoise === name);
      if (mine.length === 0) return null;
      const gain = mine.reduce((sum, slip) => sum + (slip.gain ?? 0), 0);
      const isWrong = isPaid && gain < 0;
      return (
        <span
          key={name}
          className={`inline-flex h-[1.7em] shrink-0 items-center gap-[0.4em] rounded-[0.35em] pr-[0.4em] pl-[0.2em] font-black tabular-nums ${className} ${
            isWrong ? 'bg-white/10 text-slate-300' : 'text-ink'
          }`}
          style={isWrong ? undefined : { background: TORTOISE_COLORS[name] }}
        >
          <Token name={name} className="-mr-[0.2em] h-[1.35em] w-[1.35em]" />
          {isPaid ? signed(gain) : mine.map((slip, i) => <span key={i}>{slip.value}</span>)}
        </span>
      );
    })}
  </>
);

/** The opened race bets of one player, pile by pile: on which tortoise, and whether it was right. */
export const OpenBets: React.FC<{ bets: DerbyReveal[]; className?: string }> = ({ bets, className = '' }) => {
  const { pick } = useI18n();
  return (
    <span className={`flex flex-wrap items-center gap-x-[1em] gap-y-1 empty:hidden ${className}`}>
      {DERBY_PILES.map((pile) => {
        const mine = bets.filter((bet) => bet.pile === pile);
        if (mine.length === 0) return null;
        return (
          <span key={pile} className="flex flex-wrap items-center gap-[0.4em] whitespace-nowrap text-slate-300">
            {pick(PILE_NAMES[pile])}
            {mine.map(({ tortoise, gain }) => {
              const Mark = gain > 0 ? Check : X;
              return (
                <span key={tortoise} className={`flex items-center ${gain > 0 ? 'text-gold-bright' : 'text-slate-400'}`}>
                  <Token name={tortoise} className="h-[1.4em] w-[1.4em]" />
                  <Mark className="h-[1.1em] w-[1.1em]" strokeWidth={3.5} />
                </span>
              );
            })}
          </span>
        );
      })}
    </span>
  );
};

/** The race may be over within this leg. Only told where the odds are shown. */
export const mayFinish = ({ odds }: Pick<DerbyPublicState, 'odds'>) => odds !== null && odds.finish >= 0.005;

/** Where the match stands, in small print. */
export function chapterOf(pub: DerbyPublicState): LocalizedText[] {
  if (pub.phase === 'game_over') return [T.results];
  if (pub.phase === 'finale') return [T.secretBets];
  if (pub.legResult) return [T.leg(pub.leg), T.settling];
  if (pub.phase === 'moving') return [T.leg(pub.leg)];
  const now = [T.leg(pub.leg), T.diceToCome(diceLeftIn(pub.drawn).length)];
  return pub.phase === 'turn' && mayFinish(pub) ? [...now, T.mayFinish(pub.odds!.finish)] : now;
}

/** The one line that says what is happening, on the TV and on phones that have nothing to decide. */
export function headlineOf(pub: DerbyPublicState, stage: Stage, nameOf: NameOf): LocalizedText {
  switch (pub.phase) {
    case 'lineup':
      return stage.beat < pub.lineup.length ? T.lineup : T.starts(nameOf(pub.currentPlayerId));
    case 'turn':
      return T.turnOf(nameOf(pub.currentPlayerId));
    case 'moving': {
      const move = pub.move!;
      if (stage.die === 'rolling') return (move.timedOut ? T.autoDrawing : T.drawing)(nameOf(move.playerId));
      if (stage.track[DERBY_FINISH].length > 0) return T.crosses(tortoiseOrder(stage.track)[0]);
      return move.board && stage.beat >= 1 + move.landed - move.from
        ? T.onBoard(move.board.side, nameOf(move.board.playerId))
        : T.walks(move);
    }
    case 'leg_end': {
      const { order, raceOver } = pub.legResult!;
      return raceOver ? T.raceDone(order[0], order[order.length - 1]) : T.legDone(order[0], order[1]);
    }
    case 'finale': {
      const { pile } = stage.finale!;
      const bet = latestBet(pub, stage);
      return bet ? T.hadBet(nameOf(bet.playerId), bet.tortoise, pile) : T.reveal(pile, answerOf(pub, pile));
    }
    case 'game_over': {
      const winners = pub.rankings!.filter((r) => r.place === 1);
      return T.wins(winners.map((r) => nameOf(r.playerId)), winners[0].coins);
    }
  }
}

export function answerOf(pub: DerbyPublicState, pile: DerbyPile): DerbyTortoise {
  const order = tortoiseOrder(pub.track);
  return pile === 'winner' ? order[0] : order[order.length - 1];
}

/** The last thing somebody did, for everybody who looked away. */
export const News: React.FC<{ pub: DerbyPublicState; nameOf: NameOf; className?: string }> = ({
  pub,
  nameOf,
  className = '',
}) => {
  const { pick } = useI18n();
  const last = pub.log.at(-1);
  if (!last) return null;
  return (
    <span key={last.turn} className={`animate-card-deal max-w-full truncate ${className}`}>
      <b className="text-ivory">{nameOf(last.playerId)}</b> {pick(eventText(last))}
    </span>
  );
};
