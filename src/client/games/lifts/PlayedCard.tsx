import React from 'react';
import { AlarmClock } from 'lucide-react';
import type { LiftsPlayed, LiftsPublicState } from '../../../shared/types/lifts.js';
import { useI18n } from '../../i18n/useI18n.js';
import { CardBack, GuestCard, Ticket } from './Guest.js';
import { playedMark } from './motion.js';
import { LIFT_NAMES, T } from './text.js';
import type { Boarding } from './useBoarding.js';

/**
 * A card of this turn: face down, then up. Once its guest has walked off it turns pale and says
 * which lift the guest took, or what the player had to pay. The marks are sized by the font size.
 */
export const PlayedCard: React.FC<{ played: LiftsPlayed; pub: LiftsPublicState; boarding: Boarding }> = ({
  played: { playerId, card, timedOut },
  pub,
  boarding,
}) => {
  const { turnedUp, step, paid } = boarding;
  const faceUp = pub.played.findIndex((p) => p.playerId === playerId) < turnedUp;
  const at = pub.steps.findIndex((s) => s.playerId === playerId);
  const gone = at >= 0 && at <= step;
  return (
    <span
      {...playedMark(playerId)}
      className={`relative block rounded-[14%/11%] ${gone && at === step ? 'ring-3 ring-gold-bright' : ''}`}
    >
      {faceUp ? (
        <span className="animate-flip-in block">
          <span className={`block transition-opacity duration-300 ${gone ? 'opacity-40' : ''}`}>
            <GuestCard card={card} />
          </span>
        </span>
      ) : (
        <CardBack />
      )}
      {gone && (
        // Over the face, so that the number below stays readable
        <span className="absolute inset-x-0 top-[8%] flex h-[42%] items-center justify-center">
          {paid[playerId] ? (
            <Ticket fines={paid[playerId]} className="animate-card-deal text-[1.35em] shadow-lg" />
          ) : (
            <span className="title-display flex h-[1.5em] w-[1.5em] items-center justify-center rounded-[0.35em] border border-gold bg-ink/90 leading-none text-gold-soft">
              {LIFT_NAMES[pub.steps[at].lift]}
            </span>
          )}
        </span>
      )}
      {timedOut && <LateMark />}
    </span>
  );
};

/** This card was picked for a player whose time ran out. */
const LateMark: React.FC = () => {
  const { pick } = useI18n();
  return (
    <span
      role="img"
      aria-label={pick(T.timedOut)}
      className="absolute -top-[0.3em] -right-[0.3em] h-[1.3em] w-[1.3em] rounded-full bg-ink p-[0.15em] text-amber-300"
    >
      <AlarmClock className="h-full w-full" />
    </span>
  );
};
