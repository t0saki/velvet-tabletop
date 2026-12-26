import React from 'react';
import type { SilencePublicState } from '../../../shared/types/silence.js';
import { useI18n } from '../../i18n/useI18n.js';
import { Face } from '../../ui/Face.js';
import type { Seats } from '../../ui/useSeats.js';
import { NumberCard } from './parts.js';
import { T, closeCallText, hastiestText, longWaitText } from './text.js';

interface EndProps {
  pub: SilencePublicState;
  seats: Seats;
  /** For the TV. */
  large?: boolean;
}

export const LevelsDone: React.FC<{ done: number; of: number; className: string }> = ({ done, of, className }) => (
  <p className={`title-display leading-none whitespace-nowrap text-gold-soft tabular-nums ${className}`}>
    {done}
    <span className="text-[0.4em] text-slate-300"> / {of}</span>
  </p>
);

/** Everybody who made it. */
export const Team: React.FC<EndProps> = ({ pub: { seatOrder }, seats: { seatOf, nameOf }, large = false }) => {
  const perRow = large || seatOrder.length <= 5 ? seatOrder.length : Math.ceil(seatOrder.length / 2);
  return (
    <ul
      className="grid justify-center gap-x-2 gap-y-2"
      style={{ gridTemplateColumns: `repeat(${perRow}, minmax(0, ${large ? 9 : 4.5}rem))` }}
    >
      {seatOrder.map((id) => (
        <li key={id} className="flex flex-col items-center gap-1">
          <Face seat={seatOf(id)} className={large ? 'h-20 w-20' : 'h-12 w-12'} ring="border-2 border-gold-bright" />
          <span className={`w-full truncate text-center text-ivory ${large ? 'text-base' : 'text-xs'}`}>{nameOf(id)}</span>
        </li>
      ))}
    </ul>
  );
};

const Moment: React.FC<{
  picture: React.ReactNode;
  title: string;
  fact?: string;
  line: string;
  large: boolean;
  /** On the TV: a line of its own. */
  isWide?: boolean;
}> = ({ picture, title, fact, line, large, isWide = false }) => (
  <section
    className={`velvet-panel flex items-center ${
      large ? `gap-8 px-6 py-4 ${isWide ? 'basis-full' : 'min-w-0 flex-1'}` : 'gap-5 px-4 py-3'
    }`}
  >
    <span className={`flex shrink-0 ${large ? 'gap-4' : 'gap-3'}`}>{picture}</span>
    <div className="min-w-0 flex-1">
      <h3 className={`font-bold text-gold ${large ? 'text-base' : 'text-sm'}`}>{title}</h3>
      {fact && (
        <p className={`title-display text-gold-soft tabular-nums ${large ? 'text-3xl' : 'text-2xl'}`}>{fact}</p>
      )}
      <p className={`leading-snug ${large ? 'text-lg text-ivory' : 'text-sm text-slate-200'}`}>{line}</p>
    </div>
  </section>
);

/** What is worth telling after a silent match. */
export const Moments: React.FC<EndProps> = ({ pub, seats: { seatOf, nameOf }, large = false }) => {
  const { pick } = useI18n();
  const { closeCall, longestWait, result } = pub;
  const hastiest = result!.hastiest;
  const cardWithFace = ({ card, playerId }: { card: number; playerId: string }) => (
    <span key={card} className="relative inline-flex shrink-0">
      <NumberCard card={card} className={large ? 'h-20' : 'h-15'} />
      <Face seat={seatOf(playerId)} className={`!absolute -right-3 -bottom-3 ${large ? 'h-10 w-10' : 'h-6 w-6'}`} />
    </span>
  );
  return (
    <div className={large ? 'flex flex-wrap gap-4' : 'space-y-3'}>
      {closeCall && (
        <Moment
          large={large}
          isWide
          picture={[closeCall.low, closeCall.high].map(cardWithFace)}
          title={pick(T.bestMoment)}
          line={pick(closeCallText(closeCall, nameOf))}
        />
      )}
      {longestWait && (
        <Moment
          large={large}
          picture={cardWithFace(longestWait.broken)}
          title={pick(T.longestSilence)}
          fact={pick(T.secondsLong(longestWait.ms))}
          line={pick(longWaitText(longestWait, nameOf))}
        />
      )}
      {hastiest && (
        <Moment
          large={large}
          picture={hastiest.playerIds.map((id) => (
            <Face key={id} seat={seatOf(id)} className={large ? 'h-20 w-20' : 'h-12 w-12'} />
          ))}
          title={pick(T.hastiest)}
          fact={pick(T.timesTooEarly(hastiest.times))}
          line={pick(hastiestText(hastiest, nameOf))}
        />
      )}
    </div>
  );
};

/**
 * What nobody got to play. The sizes for the TV are such that the largest hand of five or more
 * players stays on one line; with two lines each they would not fit on the screen.
 */
export const HandsLeft: React.FC<EndProps> = ({ pub, seats: { seatOf, nameOf }, large = false }) => {
  const { pick } = useI18n();
  const hands = Object.entries(pub.result!.handsLeft).filter(([, hand]) => hand.length > 0);
  if (hands.length === 0) return null;
  return (
    <section className={`velvet-panel ${large ? 'px-6 py-4' : 'px-4 py-3'}`}>
      <h3 className={`font-bold text-gold ${large ? 'text-base' : 'text-sm'}`}>{pick(T.handsLeft)}</h3>
      <ul className={`mt-2 grid ${large ? 'grid-cols-2 gap-x-6 gap-y-2.5' : 'gap-y-2'}`}>
        {hands.map(([id, hand]) => (
          <li key={id} className="flex min-w-0 items-center gap-2">
            <Face seat={seatOf(id)} className={large ? 'h-9 w-9' : 'h-7 w-7'} />
            <span className={`truncate ${large ? 'w-27 text-base' : 'w-18 text-xs'}`}>{nameOf(id)}</span>
            <span className={`flex flex-wrap ${large ? 'gap-0.5' : 'gap-1'}`}>
              {hand.map((card) => (
                <NumberCard key={card} card={card} className={large ? 'h-9' : 'h-8'} />
              ))}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
};
