import React, { useEffect, useRef, useState } from 'react';
import { LockOpen, Minus, Plus } from 'lucide-react';
import type { DialEnds, DialNeedle } from '../../../shared/types/dial.js';
import { soundEngine } from '../../audio/soundEngine.js';
import { useI18n } from '../../i18n/useI18n.js';
import type { SeatOf } from '../../ui/useSeats.js';
import { Dial, dialFrame } from './Dial.js';
import { valueAt } from './geometry.js';
import { Ends, liveNeedles } from './parts.js';
import { T } from './text.js';

const HUB = 26;
/** While the needle is moving, the others and the clock learn about it this often. */
const SEND_EVERY_MS = 350;
const FACE_SIZE = 15;

/**
 * Turned with the thumb anywhere on the dial, and with − and + for the last bit. Every position
 * is sent, so a needle still counts if the time runs out before it is locked.
 */
export const DialSetter: React.FC<{
  scale: DialEnds;
  initial: number | undefined;
  locked: boolean;
  /** One needle for the table: the others' needles are on this dial as well. */
  shared?: { needles: DialNeedle[]; seatOf: SeatOf; myId: string };
  onMove: (value: number) => void;
  onLock: (value: number) => void;
  onUnlock: () => void;
}> = ({ scale, initial, locked, shared, onMove, onLock, onUnlock }) => {
  const { pick } = useI18n();
  const [value, setValue] = useState(initial);
  const box = useRef<HTMLDivElement>(null);
  const lastSent = useRef(0);
  const unsent = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(unsent.current), []);

  const faceSize = shared ? FACE_SIZE : 0;
  const isTouched = value !== undefined;

  const turn = (next: number) => {
    if (locked || next === value) return;
    if (Math.floor(next / 5) !== Math.floor((value ?? 50) / 5)) soundEngine.haptic(6);
    setValue(next);
    clearTimeout(unsent.current);
    const send = () => {
      lastSent.current = Date.now();
      onMove(next);
    };
    unsent.current = setTimeout(send, Math.max(0, lastSent.current + SEND_EVERY_MS - Date.now()));
  };

  const follow = (e: React.PointerEvent) => {
    const rect = box.current!.getBoundingClientRect();
    const { side, below, height } = dialFrame(faceSize);
    const unit = rect.width / (2 * side);
    const hubY = rect.top + (rect.height * (height - below)) / height;
    turn(valueAt((e.clientX - rect.left - rect.width / 2) / unit, (e.clientY - hubY) / unit, HUB));
  };

  const step = (by: number) => {
    soundEngine.playSfx('tick');
    turn(Math.max(0, Math.min(100, (value ?? 50) + by)));
  };

  const mine = { id: 'mine', value: value ?? 50, look: 'own', isIdle: !isTouched } as const;
  const needles = shared
    ? [
        ...liveNeedles(
          [
            ...shared.needles.filter((needle) => needle.playerId !== shared.myId),
            ...(isTouched ? [{ playerId: shared.myId, value }] : []),
          ],
          shared.seatOf,
          shared.myId,
        ),
        ...(isTouched ? [] : [mine]),
      ]
    : [mine];

  const stepper =
    'flex h-13 w-16 shrink-0 items-center justify-center rounded-2xl border border-gold/40 bg-white/5 text-gold-soft active:bg-gold/20 disabled:opacity-25';

  return (
    <div>
      <div
        role="slider"
        tabIndex={0}
        aria-label={pick(T.needleOf)}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={value ?? 50}
        aria-disabled={locked}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          follow(e);
        }}
        onPointerMove={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) follow(e);
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowLeft') step(-1);
          if (e.key === 'ArrowRight') step(1);
        }}
        className={`touch-none select-none ${locked ? 'opacity-70' : 'cursor-pointer'}`}
      >
        <div ref={box} className="mx-auto" style={{ width: 'min(100%, 25rem, 58dvh)' }}>
          <Dial hub={HUB} lid={1} needles={needles} faceSize={faceSize} glides={Boolean(shared)} />
        </div>
        <Ends scale={scale} className="min-h-10 pt-1.5 text-base font-bold" />
      </div>
      <div className="mt-1.5 flex gap-2.5">
        <button type="button" aria-label={pick(T.less)} disabled={locked || value === 0} onClick={() => step(-1)} className={stepper}>
          <Minus className="h-6 w-6" />
        </button>
        {locked ? (
          <button type="button" onClick={onUnlock} className="btn-ghost inline-flex min-h-13 flex-1 items-center justify-center gap-2 text-base">
            <LockOpen className="h-5 w-5" />
            {pick(T.change)}
          </button>
        ) : (
          <button
            type="button"
            disabled={!isTouched}
            onClick={() => {
              clearTimeout(unsent.current);
              if (isTouched) onLock(value);
            }}
            className="btn-gold min-h-13 flex-1 text-lg"
          >
            {pick(T.lock)}
          </button>
        )}
        <button type="button" aria-label={pick(T.more)} disabled={locked || value === 100} onClick={() => step(1)} className={stepper}>
          <Plus className="h-6 w-6" />
        </button>
      </div>
    </div>
  );
};
