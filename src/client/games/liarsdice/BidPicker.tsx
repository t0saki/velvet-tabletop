import React, { useRef, useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import {
  DIE_FACES,
  minCountFor,
  smallestBid,
  type DieFace,
  type LiarsdicePublicState,
} from '../../../shared/types/liarsdice.js';
import type { Reply } from '../../../shared/protocol.js';
import { soundEngine } from '../../audio/soundEngine.js';
import { useI18n } from '../../i18n/useI18n.js';
import { ConfirmButton } from '../../ui/ConfirmButton.js';
import { Die } from './Dice.js';
import { T, stakesText } from './text.js';

/** Somebody may still be tapping on what was here a moment ago when their turn begins. */
const IGNORE_TAPS_MS = 500;

/** The decision of one turn. Mount it with the turn as key, so every turn starts afresh. */
export const BidPicker: React.FC<{
  pub: LiarsdicePublicState;
  onAction: (action: Record<string, unknown>) => Promise<Reply<object>>;
}> = ({ pub, onAction }) => {
  const { pick } = useI18n();
  const last = pub.bids.at(-1);
  const lowest = smallestBid(last, pub);
  const [face, setFace] = useState<DieFace>(lowest?.face ?? 6);
  const [wanted, setWanted] = useState(lowest?.count ?? 0);
  const [sent, setSent] = useState(false);
  const openedAt = useRef(Date.now());

  const send = async (action: Record<string, unknown>) => {
    if (sent || Date.now() - openedAt.current < IGNORE_TAPS_MS) return;
    setSent(true);
    const reply = await onAction({ ...action, turn: pub.turn });
    if (!reply.ok) setSent(false);
  };

  const callButton = (className: string) => (
    <ConfirmButton
      onConfirm={() => void send({ type: 'call' })}
      prompt={pick(T.confirmCall)}
      disabled={sent}
      className={`title-display min-h-13 rounded-2xl border border-rose-400/60 bg-rose-950/80 text-lg text-rose-100 disabled:opacity-40 ${className}`}
    >
      {pick(T.call)}
    </ConfirmButton>
  );

  if (!lowest) {
    return (
      <div className="space-y-2">
        <p className="text-center text-sm text-slate-300">{pick(T.mustCall)}</p>
        {callButton('w-full')}
      </div>
    );
  }

  const least = (f: DieFace) => minCountFor(f, last, pub.openingCount);
  const count = Math.max(wanted, least(face));
  const step = (by: number) => {
    soundEngine.playSfx('buttonTap');
    setWanted(count + by);
  };
  const stepper = 'flex h-13 w-20 items-center justify-center rounded-2xl border border-gold/40 bg-white/5 text-gold-soft active:bg-gold/20 disabled:opacity-25';

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <button
          type="button"
          aria-label={pick(T.fewer)}
          disabled={sent || count <= least(face)}
          onClick={() => step(-1)}
          className={stepper}
        >
          <Minus className="h-6 w-6" />
        </button>
        <div className="flex items-center gap-2.5" aria-live="polite">
          <span className="title-display text-4xl leading-none text-ivory tabular-nums">{count}</span>
          <span className="text-base text-slate-300">{pick(T.unit)}</span>
          <Die face={face} className="h-10 w-10" />
        </div>
        <button
          type="button"
          aria-label={pick(T.more)}
          disabled={sent || count >= pub.totalDice}
          onClick={() => step(1)}
          className={stepper}
        >
          <Plus className="h-6 w-6" />
        </button>
      </div>

      <div className="grid grid-cols-6 gap-1.5 min-[360px]:gap-2">
        {DIE_FACES.map((f) => (
          <button
            key={f}
            type="button"
            aria-pressed={f === face}
            aria-label={String(f)}
            disabled={sent || least(f) > pub.totalDice}
            onClick={() => {
              soundEngine.playSfx('buttonTap');
              setFace(f);
            }}
            className={`flex h-12 min-w-11 items-center justify-center rounded-xl border-2 disabled:opacity-25 ${
              f === face ? 'border-gold-bright bg-gold/20' : 'border-white/10 bg-white/5'
            }`}
          >
            <Die face={f} className="h-8 w-8" />
          </button>
        ))}
      </div>

      <p
        className={`text-center text-xs ${
          pub.round >= pub.suddenDeathFrom ? 'font-bold text-rose-300' : 'text-slate-300'
        }`}
      >
        {pick(face === 1 && pub.onesWild ? T.killsWild : stakesText(pub))}
      </p>

      <div className="flex gap-4">
        {last && callButton('w-24')}
        <button
          type="button"
          disabled={sent}
          onClick={() => void send({ type: 'bid', count, face })}
          className="btn-gold min-h-13 flex-1 text-lg"
        >
          {pick(T.makeBid({ count, face }))}
        </button>
      </div>
    </div>
  );
};
