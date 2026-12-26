import React, { useEffect, useRef, useState } from 'react';
import { Check } from 'lucide-react';
import type { SilencePublicState } from '../../../shared/types/silence.js';
import { soundEngine } from '../../audio/soundEngine.js';
import { useI18n } from '../../i18n/useI18n.js';
import { NumberCard, StarIcon, type SilenceProps } from './parts.js';
import { T } from './text.js';

/** A finger still on its way to the last card must not play the next one. */
const IGNORE_TAPS_MS = 400;
/** If the card is still here after this long, the table was interrupted and it was not played. */
const COMES_BACK_MS = 300;

/** Leaves the table above about as much room as the dock takes, on short phones too. */
const LOWEST_SIZE = 'h-[clamp(7rem,calc(50dvh-9.5rem),15rem)]';
/** The dock never changes its height during a level, or the table above it would jump. */
const DOCK_SIZE = 'h-[calc(clamp(7rem,calc(50dvh-9.5rem),15rem)+3.125rem)]';

/** The lowest card is one big target: a single touch plays it. The others only wait. */
export const MyCards: React.FC<{
  pub: SilencePublicState;
  hand: number[];
  /** AI plays these cards until they are touched. */
  isAway: boolean;
  onAction: SilenceProps['onAction'];
}> = ({ pub, hand, isAway, onAction }) => {
  const [lowest, ...rest] = hand;
  return (
    <div className={`flex flex-col items-center gap-2.5 ${DOCK_SIZE}`}>
      {lowest === undefined ? (
        <EmptyHand />
      ) : (
        <LowestCard key={`${lowest}-${pub.stretch}`} card={lowest} pub={pub} isAway={isAway} onAction={onAction} />
      )}
      <SmallCards cards={rest} />
    </div>
  );
};

const SmallCards: React.FC<{ cards: number[] }> = ({ cards }) => (
  <div className="flex h-10 w-full justify-center gap-1">
    {cards.map((card) => (
      <span key={card} className="flex max-w-8 min-w-0 flex-1 justify-center opacity-80 [container-type:inline-size]">
        <NumberCard card={card} className="h-[133cqw]" />
      </span>
    ))}
  </div>
);

const LowestCard: React.FC<{
  card: number;
  pub: SilencePublicState;
  isAway: boolean;
  onAction: SilenceProps['onAction'];
}> = ({ card, pub, isAway, onAction }) => {
  const [isSent, setIsSent] = useState(false);
  const shownAt = useRef(performance.now());
  const comesBack = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(comesBack.current), []);
  const isLive = pub.phase === 'play';

  const play = async () => {
    if (!isLive || isSent || performance.now() - shownAt.current < IGNORE_TAPS_MS) return;
    if (isAway) {
      // Coming back must not cost a card: this touch only says that somebody is here again.
      await onAction({ type: 'hold', level: pub.level, on: false });
      return;
    }
    setIsSent(true);
    soundEngine.haptic(20);
    await onAction({ type: 'play', stretch: pub.stretch, card });
    comesBack.current = setTimeout(() => setIsSent(false), COMES_BACK_MS);
  };

  return (
    <button
      type="button"
      disabled={!isLive}
      aria-label={String(card)}
      // Not on click: in this game the moment of the touch is the move.
      onPointerDown={() => void play()}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') void play();
      }}
      onContextMenu={(e) => e.preventDefault()}
      className={`flex w-full touch-none justify-center rounded-3xl transition duration-300 select-none ${
        isSent ? '-translate-y-16 scale-75 opacity-0' : isLive ? '' : 'opacity-60 brightness-75'
      }`}
    >
      <NumberCard card={card} className={`animate-card-deal ${LOWEST_SIZE}`} />
    </button>
  );
};

const EmptyHand: React.FC = () => {
  const { pick } = useI18n();
  return (
    <div className={`flex aspect-[3/4] items-center justify-center rounded-2xl border-2 border-dashed border-white/20 p-3 text-center text-sm text-balance text-slate-300 ${LOWEST_SIZE}`}>
      {pick(T.noCards)}
    </div>
  );
};

/** These buttons appear where the card was that somebody may be about to touch. */
const IGNORE_VOTES_MS = 600;

/** Agreeing can be taken back until the last person has agreed. */
export const StarVote: React.FC<{
  stretch: number;
  hand: number[];
  hasAgreed: boolean;
  onAction: SilenceProps['onAction'];
}> = ({ stretch, hand, hasAgreed, onAction }) => {
  const { pick } = useI18n();
  const shownAt = useRef(performance.now());
  const answer = (agree: boolean) => () => {
    if (performance.now() - shownAt.current < IGNORE_VOTES_MS) return;
    void onAction({ type: 'answer_star', stretch, agree });
  };
  return (
    <div className={`animate-card-deal flex flex-col justify-between gap-3 ${DOCK_SIZE}`}>
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-1.5">
        <p className="text-center text-sm leading-snug text-slate-300">{pick(T.starTakes(hand[0]))}</p>
        <NumberCard card={hand[0]} className="max-h-24 min-h-0 flex-1" />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <button type="button" onClick={answer(false)} className="btn-ghost min-h-14 text-base">
          {pick(hasAgreed ? T.takeBack : T.refuse)}
        </button>
        <button
          type="button"
          disabled={hasAgreed}
          onClick={answer(true)}
          className={`inline-flex min-h-14 items-center justify-center gap-2 text-base ${
            hasAgreed ? 'rounded-2xl border border-gold/60 font-bold text-gold-soft' : 'btn-gold'
          }`}
        >
          {hasAgreed ? <Check className="h-5 w-5" strokeWidth={2.8} /> : <StarIcon className="h-5 w-5" />}
          {pick(hasAgreed ? T.hasAgreed : T.agree)}
        </button>
      </div>
    </div>
  );
};
