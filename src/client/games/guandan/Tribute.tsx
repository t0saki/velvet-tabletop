import React from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import type { GuandanCard, GuandanPublicState } from '../../../shared/types/guandan.js';
import { useI18n } from '../../i18n/useI18n.js';
import { Face } from '../../ui/Face.js';
import type { SeatOf } from '../../ui/useSeats.js';
import { CardBack, CardFan } from './cards.js';
import { TEAM_LOOK, teamOf } from './shared.js';
import { T } from './text.js';

interface TributeProps {
  pub: GuandanPublicState;
  seatOf: SeatOf;
}

/** A card that changes hands. Its back is faint until somebody has put it down. */
const GiftCard: React.FC<{
  card: GuandanCard | null;
  isDown: boolean;
  timedOut: boolean | undefined;
  level: number;
  width: number;
  label: React.ReactNode;
}> = ({ card, isDown, timedOut, level, width, label }) => {
  const { pick } = useI18n();
  return (
    <span className="flex flex-col items-center gap-0.5">
      {card === null ? (
        <span style={{ width: `${width}rem`, height: `${width * 1.42}rem` }} className={`flex ${isDown ? '' : 'opacity-35'}`}>
          <CardBack className="h-full w-full" />
        </span>
      ) : (
        <span key={card} className="animate-flip-in">
          <CardFan cards={[{ card }]} level={level} width={width} maxWidth={width} />
        </span>
      )}
      <span className="flex items-center gap-1 whitespace-nowrap text-gold-soft [@media(max-height:600px)]:hidden">{label}</span>
      {timedOut && <span className="text-amber-200">{pick(T.timedOut)}</span>}
    </span>
  );
};

/** The card given and the card returned, side by side. */
const Exchange: React.FC<{
  pub: GuandanPublicState;
  gift: NonNullable<GuandanPublicState['tribute']>['gifts'][number];
  width: number;
  arrow: string;
}> = ({ pub, gift, width, arrow }) => {
  const { pick } = useI18n();
  const gave = pub.phase !== 'tribute' || !pub.pendingIds.includes(gift.fromId);
  return (
    <>
      <GiftCard
        card={gift.card}
        isDown={gave}
        timedOut={gift.giveTimedOut}
        level={pub.level}
        width={width}
        label={<>{pick(T.gave)} <ArrowRight className={arrow} /></>}
      />
      <GiftCard
        card={gift.back}
        isDown={false}
        timedOut={gift.backTimedOut}
        level={pub.level}
        width={width}
        label={<><ArrowLeft className={arrow} /> {pick(T.gaveBack)}</>}
      />
    </>
  );
};

export const TvTribute: React.FC<TributeProps> = ({ pub, seatOf }) => {
  const person = (id: string | null) => (
    <span className="flex w-32 min-w-0 flex-col items-center gap-1">
      {id && (
        <>
          <Face seat={seatOf(id)} ring={TEAM_LOOK[teamOf(pub, id)].ring} className="h-16 w-16" />
          <span className="max-w-full truncate text-lg">{seatOf(id)?.name}</span>
        </>
      )}
    </span>
  );
  return (
    <ul className="flex flex-col gap-5">
      {pub.tribute?.gifts.map((gift) => (
        <li key={gift.fromId} className="flex items-center justify-center gap-8 text-base">
          {person(gift.fromId)}
          <Exchange pub={pub} gift={gift} width={4.6} arrow="h-7 w-7 text-gold" />
          {person(gift.toId)}
        </li>
      ))}
    </ul>
  );
};

/** Two gifts share one row, which leaves the height to the hand. */
export const PhoneTribute: React.FC<TributeProps> = ({ pub, seatOf }) => {
  const gifts = pub.tribute?.gifts ?? [];
  const person = (id: string) => (
    <span className={`min-w-0 truncate font-bold ${TEAM_LOOK[teamOf(pub, id)].text}`}>{seatOf(id)?.name}</span>
  );
  return (
    <ul className={`grid gap-3 ${gifts.length > 1 ? 'grid-cols-2' : ''}`}>
      {gifts.map((gift) => (
        <li key={gift.fromId} className="min-w-0 space-y-1">
          <p className="flex items-center justify-center gap-1.5 text-xs">
            {person(gift.fromId)}
            {gift.toId && (
              <>
                <ArrowRight className="h-3.5 w-3.5 shrink-0 text-gold" />
                {person(gift.toId)}
              </>
            )}
          </p>
          <div className="flex justify-center gap-4 text-2xs">
            <Exchange pub={pub} gift={gift} width={2} arrow="h-3.5 w-3.5 text-gold" />
          </div>
        </li>
      ))}
    </ul>
  );
};
