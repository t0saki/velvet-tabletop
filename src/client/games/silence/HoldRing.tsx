import React, { useEffect, useRef, useState } from 'react';
import { Fingerprint } from 'lucide-react';
import type { SilencePublicState } from '../../../shared/types/silence.js';
import { soundEngine } from '../../audio/soundEngine.js';
import { useI18n } from '../../i18n/useI18n.js';
import { Ring, type SilenceProps } from './parts.js';
import { T } from './text.js';

/** Everybody keeps a finger on this circle until the whole table does. */
export const HoldRing: React.FC<{
  pub: SilencePublicState;
  /** Missing for guests who only watch. */
  me: string | undefined;
  isPaused: boolean;
  onAction: SilenceProps['onAction'];
}> = ({ pub: { level, holdingIds, awayIds, seatOrder }, me, isPaused, onAction }) => {
  const { pick } = useI18n();
  const [isPressed, setIsPressed] = useState(false);
  const isHolding = me !== undefined && holdingIds.includes(me);
  const isAway = me !== undefined && awayIds.includes(me);

  const press = (on: boolean) => {
    if (!me || isPressed === on) return;
    setIsPressed(on);
    if (on) soundEngine.haptic(15);
  };

  const send = useRef(onAction);
  send.current = onAction;
  useEffect(() => {
    // Not from the touch itself: the finger may also have moved during a pause, or the page was loaded anew.
    if (!me || isPaused) return;
    // While AI holds for this phone, only a real finger takes it back.
    if (isAway ? isPressed : isPressed !== isHolding) void send.current({ type: 'hold', level, on: isPressed });
  }, [me, level, isPaused, isPressed, isHolding, isAway]);

  useEffect(() => {
    // The phone was locked with the finger still on it: no pointer event tells us.
    const onHide = () => document.visibilityState === 'hidden' && setIsPressed(false);
    document.addEventListener('visibilitychange', onHide);
    return () => document.removeEventListener('visibilitychange', onHide);
  }, []);

  return (
    <div
      role={me ? 'button' : undefined}
      tabIndex={me ? 0 : undefined}
      aria-pressed={me ? isHolding : undefined}
      aria-label={me ? pick(T.holdHere) : undefined}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        press(true);
      }}
      onPointerUp={() => press(false)}
      onPointerCancel={() => press(false)}
      onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => {
        if (e.key === ' ' || e.key === 'Enter') press(true);
      }}
      onKeyUp={() => press(false)}
      onBlur={() => press(false)}
      className="h-full w-full touch-none rounded-3xl select-none"
      style={{ WebkitTouchCallout: 'none' }}
    >
      <Ring mood={isHolding ? 'bright' : 'calm'}>
        <Fingerprint className={`h-[31cqh] w-[31cqh] ${isHolding ? 'text-gold-bright' : 'text-ivory'}`} strokeWidth={1.4} />
        <span className="title-display text-[13cqh] leading-tight text-ivory">
          {pick(me && !isHolding ? T.holdHere : T.holding)}
        </span>
        <span className="title-display text-[max(10cqh,0.75rem)] leading-tight text-gold-soft tabular-nums">
          {holdingIds.length} / {seatOrder.length}
        </span>
      </Ring>
    </div>
  );
};
