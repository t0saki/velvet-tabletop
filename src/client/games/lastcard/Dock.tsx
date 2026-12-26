import React, { useEffect, useRef } from 'react';
import { ChevronRight, Hand as HandIcon, Volume2 } from 'lucide-react';
import {
  LASTCARD_COLORS,
  lastcardFace,
  type LastcardCard,
  type LastcardColor,
  type LastcardPublicState,
} from '../../../shared/types/lastcard.js';
import { useI18n } from '../../i18n/useI18n.js';
import { Face } from '../../ui/Face.js';
import type { Seats } from '../../ui/useSeats.js';
import { ColorSymbol, INKS } from './cards.js';
import { othersOf } from './PhoneSeats.js';
import { COLOR_NAMES, T, cardName } from './text.js';

/** The rest of a double tap must not hit the button that has just taken the place of another. */
const SETTLE_MS = 350;

/** Wraps a tap so that it only counts once the buttons for `step` have been there for a moment. */
function useSettled(step: string): (tap: () => void) => () => void {
  const since = useRef(0);
  useEffect(() => {
    since.current = performance.now();
  }, [step]);
  return (tap) => () => {
    if (performance.now() - since.current >= SETTLE_MS) tap();
  };
}

export interface Choice {
  color?: LastcardColor;
  swapWith?: string;
}

/** What has to be chosen along with a card before it can be played. */
export function choiceFor(card: LastcardCard, pub: LastcardPublicState, handSize: number): 'color' | 'swap' | null {
  if (handSize === 1) return null;
  const { color, rank } = lastcardFace(card);
  if (color === null) return 'color';
  return pub.options.swaps && rank === 7 ? 'swap' : null;
}

const ROW = 'min-h-13 rounded-2xl px-2 text-base';

/** The buttons for a turn: draw or keep on the left, play on the right. */
export const TurnButtons: React.FC<{
  pub: LastcardPublicState;
  me: string;
  seats: Seats;
  handSize: number;
  /** The card that is about to be played, if it fits. */
  card: LastcardCard | null;
  myTurn: boolean;
  /** Some card in the hand fits. */
  canPlay: boolean;
  calls: boolean;
  onPlay: (choice: Choice) => void;
  onDraw: () => void;
  onKeep: () => void;
}> = ({ pub, me, seats, handSize, card, myTurn, canPlay, calls, onPlay, onDraw, onKeep }) => {
  const { pick } = useI18n();
  const deciding = myTurn && pub.deciding;
  const choice = card === null ? null : choiceFor(card, pub, handSize);
  const settled = useSettled(`${pub.turn}/${choice}`);
  const keep = deciding && (
    <button type="button" onClick={settled(onKeep)} className={`btn-ghost shrink-0 ${ROW} ${choice ? 'w-16' : 'w-1/3'}`}>
      {pick(T.keep)}
    </button>
  );

  if (choice === 'color') {
    return (
      <div className="flex gap-2">
        {keep}
        {LASTCARD_COLORS.map((color) => (
          <button
            key={color}
            type="button"
            aria-label={pick(COLOR_NAMES[color])}
            onClick={settled(() => onPlay({ color }))}
            className="flex min-h-16 min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-2xl border-2 border-paper/80 text-sm font-black text-paper active:scale-95"
            style={{ backgroundColor: INKS[color].field }}
          >
            <ColorSymbol color={color} className="h-6 w-6" />
            {pick(COLOR_NAMES[color])}
          </button>
        ))}
      </div>
    );
  }
  if (choice === 'swap') {
    return (
      <div className="flex gap-2">
        {keep}
        <div className="grid flex-1 grid-cols-5 gap-2">
          {othersOf(pub, me).map((id) => (
            <button
              key={id}
              type="button"
              onClick={settled(() => onPlay({ swapWith: id }))}
              className="btn-ghost flex min-h-16 min-w-0 flex-col items-center justify-center px-0.5"
            >
              <Face seat={seats.seatOf(id)} className="h-7 w-7" />
              <span className="w-full truncate text-center text-3xs">{seats.nameOf(id)}</span>
              <span className="text-2xs text-gold-soft">{pick(T.cards(pub.counts[id]))}</span>
            </button>
          ))}
        </div>
      </div>
    );
  }
  const playLabel = !myTurn ? T.jump : handSize === 1 ? T.playAndWin : calls ? T.playAndCall : card !== null ? T.playThis(cardName(card)) : T.play;
  return (
    <div className="flex gap-2">
      {keep}
      {myTurn && !deciding && (
        <button
          type="button"
          onClick={settled(onDraw)}
          className={`${canPlay ? 'btn-ghost w-1/3 shrink-0' : 'btn-gold flex-1'} ${ROW}`}
        >
          {pick(pub.closed ? T.pass : pub.debt ? T.drawMany(pub.debt.amount) : T.drawOne)}
        </button>
      )}
      {canPlay && (
        <button type="button" disabled={card === null} onClick={settled(() => onPlay({}))} className={`btn-gold min-w-0 flex-1 truncate ${ROW}`}>
          {pick(playLabel)}
        </button>
      )}
    </div>
  );
};

const QUEUE_SHOWN = 4;

/** While others play: who comes next, up to this player. Shows the direction at the same time. */
export const UpNext: React.FC<{ pub: LastcardPublicState; me: string; seats: Seats }> = ({ pub, me, seats }) => {
  const { pick } = useI18n();
  const { seatOrder, direction, currentPlayerId } = pub;
  const n = seatOrder.length;
  const from = seatOrder.indexOf(currentPlayerId ?? me);
  const queue: string[] = [];
  for (let i = 0; i < n; i++) {
    const id = seatOrder[(from + direction * i + n * n) % n];
    if (id === me) break;
    queue.push(id);
  }
  return (
    <div className="flex min-h-13 items-center gap-0.5 overflow-hidden pl-1">
      <span className="mr-1 shrink-0 text-xs text-slate-400 max-[340px]:hidden">{pick(T.upNext)}</span>
      {queue.slice(0, QUEUE_SHOWN).map((id, i) => (
        <React.Fragment key={id}>
          <Face
            seat={seats.seatOf(id)}
            className="h-7 w-7"
            ring={i === 0 ? 'ring-2 ring-gold-bright' : 'border border-white/25'}
          />
          <ChevronRight className="h-3.5 w-3.5 shrink-0 text-gold" />
        </React.Fragment>
      ))}
      {queue.length > QUEUE_SHOWN && (
        <>
          <span className="shrink-0 text-xs text-slate-300">+{queue.length - QUEUE_SHOWN}</span>
          <ChevronRight className="h-3.5 w-3.5 shrink-0 text-gold" />
        </>
      )}
      <span className="shrink-0 rounded-full border border-gold/60 px-2.5 py-1 text-sm font-bold text-gold-soft">{pick(T.you)}</span>
    </div>
  );
};

/** Above the other buttons, so that nothing moves under a finger when it appears. */
export const LastCardAlarm: React.FC<{
  pub: LastcardPublicState;
  me: string;
  seats: Seats;
  /** With two cards left the call can be prepared. */
  armed: boolean | null;
  onArm: (armed: boolean) => void;
  onCall: () => void;
  onCatch: () => void;
}> = ({ pub, me, seats, armed, onArm, onCall, onCatch }) => {
  const { pick } = useI18n();
  const { exposedId } = pub;
  const look = 'mb-2 flex min-h-14 w-full items-center justify-center gap-2.5 rounded-2xl border-2 px-3 font-black';
  if (exposedId === me) {
    return (
      <button
        type="button"
        onClick={onCall}
        className={`${look} btn-gold !min-h-16 border-paper text-2xl`}
        style={{ animation: 'lc-alarm 0.6s ease-in-out infinite' }}
      >
        <Volume2 className="h-7 w-7" />
        {pick(T.call)}
      </button>
    );
  }
  if (exposedId) {
    return (
      <button
        type="button"
        onClick={onCatch}
        className={`${look} border-rose-300 bg-rose-700 text-lg text-white`}
        style={{ animation: 'lc-alarm 0.6s ease-in-out infinite' }}
      >
        <HandIcon className="h-6 w-6 shrink-0" />
        <span className="min-w-0 truncate">{pick(T.catchHim(seats.nameOf(exposedId)))}</span>
      </button>
    );
  }
  if (armed === null) return null;
  return (
    <label className="mb-2 flex min-h-11 items-center gap-3 rounded-2xl border border-gold/40 bg-gold/10 px-3 text-sm font-bold text-gold-soft">
      <input type="checkbox" checked={armed} onChange={(e) => onArm(e.target.checked)} className="h-6 w-6 shrink-0 accent-gold" />
      {pick(T.callToggle)}
    </label>
  );
};
