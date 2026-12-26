import React, { useRef } from 'react';
import { liftsFine } from '../../../shared/types/lifts.js';
import { Ticket } from './Guest.js';
import { useFlyTo, useWalkIn } from './motion.js';

/** Something that hops from a player's card to its place when it appears. */
export const WalkIn: React.FC<{
  /** The player whose card it comes from; left out for whoever was here before. */
  from?: string;
  className: string;
  style?: React.CSSProperties;
  children: React.ReactNode;
}> = ({ from, className, style, children }) => {
  const box = useRef<HTMLSpanElement>(null);
  useWalkIn(box, from);
  return (
    <span ref={box} className={className} style={style}>
      {children}
    </span>
  );
};

/** The ticket of a guest somebody has just paid for, on its way to that player's card. */
export const FlyingTicket: React.FC<{ card: number; to: string; delayMs: number; className: string }> = ({
  card,
  to,
  delayMs,
  className,
}) => {
  const box = useRef<HTMLSpanElement>(null);
  useFlyTo(box, to, delayMs);
  return (
    <span ref={box} className="inline-flex">
      <Ticket fines={liftsFine(card)} className={className} />
    </span>
  );
};
