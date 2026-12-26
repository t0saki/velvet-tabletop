import React, { useRef } from 'react';
import { FlyingTicket, WalkIn } from './Flying.js';
import { Guest } from './Guest.js';
import { ALARM_BORDER } from './look.js';
import { useShake } from './motion.js';

/** Guests stand a little closer than their coats are wide. */
const CROWDED = 1.3;

/**
 * The inside of a lift with its guests standing side by side, seen from the lobby. Fills its parent.
 * The newcomer walks in from the player's card to the next free place, or stays in the door.
 */
export const Cab: React.FC<{
  guests: readonly number[];
  room: number;
  newcomer?: { card: number; playerId: string } | null;
  /** Somebody is one too many, or throws everybody out: red light, open mouths and a good shake. */
  alarmed?: boolean;
  /** The guests this player has just paid for; their tickets fly over. */
  paying?: { playerId: string; cards: readonly number[] } | null;
}> = ({ guests, room, newcomer = null, alarmed = false, paying = null }) => {
  const box = useRef<HTMLDivElement>(null);
  useShake(box, alarmed);
  const placeWidth = 96 / room;
  const columns = { gridTemplateColumns: `repeat(${room}, minmax(0, 1fr))` };
  const newcomerLeft = guests.length < room ? 2 + guests.length * placeWidth : 98 - placeWidth * 0.3;
  return (
    <div
      ref={box}
      className={`relative h-full w-full rounded-t-[1em] border-x-[0.35em] border-t-[0.35em] bg-linear-to-b from-[#c98f35] via-[#8d5a1c] to-[#5a3410] ${
        alarmed ? ALARM_BORDER : 'border-gold'
      }`}
    >
      <Fittings alarmed={alarmed} />
      <div className="absolute inset-x-[2%] bottom-[2%] grid items-end" style={columns}>
        {Array.from({ length: room }, (_, i) => {
          if (i < guests.length) return <Standing key={guests[i]} card={guests[i]} alarmed={alarmed} />;
          return <EmptyPlace key={`empty-${i}`} hidden={newcomer !== null && i === guests.length} />;
        })}
      </div>
      {newcomer && (
        <div
          key={newcomer.card}
          className="absolute bottom-[2%] z-10 transition-[left] duration-400"
          style={{ width: `${placeWidth}%`, left: `${newcomerLeft}%` }}
        >
          <Standing card={newcomer.card} alarmed={alarmed} from={newcomer.playerId} />
        </div>
      )}
      {paying && (
        <div className="absolute inset-x-[2%] bottom-[12%] z-20 grid" style={columns}>
          {paying.cards.map((card, i) => (
            <span key={card} className="justify-self-center">
              <FlyingTicket card={card} to={paying.playerId} delayMs={i * 55} className="text-[1.3em] shadow-lg" />
            </span>
          ))}
        </div>
      )}
    </div>
  );
};

/** Lamp, mirror, handrail and carpet. */
const Fittings: React.FC<{ alarmed: boolean }> = ({ alarmed }) => (
  <div aria-hidden className="absolute inset-0 overflow-hidden rounded-t-[0.7em]">
    <span
      className={`absolute top-0 left-1/2 h-[45%] w-[90%] -translate-x-1/2 ${
        alarmed
          ? 'bg-[radial-gradient(ellipse_at_50%_0%,rgb(230_70_45/0.85),transparent_70%)]'
          : 'bg-[radial-gradient(ellipse_at_50%_0%,rgb(255_236_180/0.75),transparent_70%)]'
      }`}
    />
    <span className={`absolute top-0 left-1/2 h-[0.45em] w-[22%] -translate-x-1/2 rounded-b-full ${alarmed ? 'bg-[#ff8a6b]' : 'bg-[#fff3cf]'}`} />
    <span className="absolute inset-x-[7%] top-[13%] bottom-[24%] border-2 border-[#5a3410]/50" />
    <span className="absolute inset-x-0 bottom-0 h-[9%] border-t-2 border-cover-ink/60 bg-[#7d1f1a]" />
  </div>
);

const standingWidth = { width: `${CROWDED * 100}%`, marginLeft: `${(1 - CROWDED) * 50}%` };

const Standing: React.FC<{ card: number; alarmed: boolean; from?: string }> = ({ card, alarmed, from }) => (
  <WalkIn from={from} className="block" style={standingWidth}>
    <Guest card={card} alarmed={alarmed} className="mx-auto block w-full max-w-[4.6em]" />
  </WalkIn>
);

/** Two footprints: somebody still fits in here. */
const EmptyPlace: React.FC<{ hidden: boolean }> = ({ hidden }) => (
  <svg viewBox="0 0 58 20" aria-hidden className={`w-full max-w-[4.6em] justify-self-center fill-[#f3ead6]/35 ${hidden ? 'invisible' : ''}`}>
    <ellipse cx="20" cy="10" rx="6" ry="4" />
    <ellipse cx="38" cy="10" rx="6" ry="4" />
  </svg>
);
