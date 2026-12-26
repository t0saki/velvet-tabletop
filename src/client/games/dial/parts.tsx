import React from 'react';
import { Lock, PencilLine, Target, Volume2 } from 'lucide-react';
import {
  dialMedian,
  type DialEnds,
  type DialNeedle,
  type DialPrivateState,
  type DialPublicState,
  type DialRound,
} from '../../../shared/types/dial.js';
import { useI18n } from '../../i18n/useI18n.js';
import { Face } from '../../ui/Face.js';
import type { SeatOf } from '../../ui/useSeats.js';
import type { GameViewProps } from '../viewProps.js';
import type { DialNeedleView } from './Dial.js';
import { T } from './text.js';
import type { RevealStage } from './useReveal.js';

export type DialViewProps = GameViewProps<DialPublicState, DialPrivateState>;

const TABLE_NEEDLE = 'table';

/** The two opposites, each below its own end of the dial. */
export const Ends: React.FC<{ scale: DialEnds; className: string; style?: React.CSSProperties }> = ({ scale, className, style }) => {
  const { pick } = useI18n();
  return (
    <div className={`flex items-start gap-3 leading-tight text-balance text-ivory ${className}`} style={style}>
      <span className="flex min-w-0 flex-1 items-baseline gap-[0.35em]">
        <Arrow className="-scale-x-100" />
        {pick(scale.left)}
      </span>
      <span className="flex min-w-0 flex-1 items-baseline justify-end gap-[0.35em] text-right">
        {pick(scale.right)}
        <Arrow />
      </span>
    </div>
  );
};

const Arrow: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg viewBox="0 0 8 10" className={`h-[0.6em] shrink-0 fill-gold ${className}`} aria-hidden>
    <path d="M0 0L8 5L0 10Z" />
  </svg>
);

/** The needles of the round everybody is looking at, as far as they have come. */
export function revealedNeedles(round: DialRound, stage: RevealStage, seatOf: SeatOf, myId?: string): DialNeedleView[] {
  const needles = round.needles.map(({ playerId, value }, i): DialNeedleView => {
    const swing = stage.swing[i] ?? 1;
    const start = value < 50 ? 0 : 100;
    return {
      id: playerId,
      value: Math.max(0, Math.min(100, start + (value - start) * swing)),
      restsAt: value,
      isAway: swing === 0,
      seat: seatOf(playerId),
      look: playerId === myId ? 'own' : undefined,
    };
  });
  const allIn = stage.swing.every((swing) => swing === 1);
  return round.tableNeedle && allIn
    ? [...needles, { id: TABLE_NEEDLE, value: round.tableNeedle.value, look: 'table' }]
    : needles;
}

/** `together`, while guessing: everybody's needle, and the one in the middle that counts. */
export function liveNeedles(needles: DialNeedle[], seatOf: SeatOf, myId?: string): DialNeedleView[] {
  const middle = dialMedian(needles.map((needle) => needle.value));
  return [
    ...needles.map(({ playerId, value }): DialNeedleView => ({
      id: playerId,
      value,
      seat: seatOf(playerId),
      look: playerId === myId ? 'own' : undefined,
    })),
    ...(middle === undefined ? [] : [{ id: TABLE_NEEDLE, value: middle, look: 'table' } as const]),
  ];
}

/** Roughly how wide a text is, measured in its own font size. */
const widthInEm = (text: string) => [...text].reduce((sum, char) => sum + (char.charCodeAt(0) > 0x2e80 ? 1 : 0.56), 0);

/** The font size at which each of these texts stays on one line that takes up `share` percent of the @container. */
export const lineSize = (texts: string[], max: string, share = 92) =>
  `min(${max}, ${(share / Math.max(...texts.map(widthInEm))).toFixed(2)}cqw)`;

/** The same for a hint, which may also break into two smaller lines. */
export const hintSize = (hint: string, max: string) => `max(${lineSize([hint], max)}, ${lineSize([hint], `${max} * 0.72`, 160)})`;

/** What the hinter wrote, or that everybody should listen. It fits itself into the nearest @container. */
export const Hint: React.FC<{ hint: { text?: string }; max: string }> = ({ hint, max }) => {
  const { pick } = useI18n();
  const shared = 'title-display max-w-full leading-tight text-gold-soft';
  if (hint.text === undefined) {
    const text = pick(T.saidAloud);
    return (
      <span
        className={`flex items-center gap-[0.3em] whitespace-nowrap ${shared}`}
        style={{ fontSize: lineSize([text], `${max} * 0.8`, 75) }}
      >
        <Volume2 className="h-[0.9em] w-[0.9em] shrink-0" />
        {text}
      </span>
    );
  }
  return (
    <span className={`block text-balance break-words ${shared}`} style={{ fontSize: hintSize(hint.text, max) }}>
      {hint.text}
    </span>
  );
};

/** What a player got in the round that has just been shown. Nothing at all when their needle was never turned. */
export function gainOf(round: DialRound | undefined, playerId: string): { points: number; closest: boolean } | undefined {
  if (!round || round.skipped || round.tableNeedle) return undefined;
  if (round.hinterId === playerId) return { points: round.hinterPoints, closest: false };
  const needle = round.needles.find((one) => one.playerId === playerId);
  return needle && { points: needle.points + (needle.closest ? 1 : 0), closest: needle.closest };
}

const RowStatus: React.FC<{ pub: DialPublicState; playerId: string; large?: boolean }> = ({ pub, playerId, large }) => {
  const { pick } = useI18n();
  const icon = large ? 'h-6 w-6' : 'h-4.5 w-4.5';
  const round = pub.phase === 'result' ? pub.history.at(-1) : undefined;
  const gain = gainOf(round, playerId);
  if (gain) {
    return (
      <span className={`animate-card-deal flex items-center gap-1 font-bold tabular-nums ${gain.points > 0 ? 'text-gold-soft' : 'text-slate-400'}`}>
        {playerId === pub.hinterId && <PencilLine className={`${icon} text-gold`} aria-label={pick(T.hinterGets)} />}
        {gain.closest ? (
          <span className="flex items-center gap-0.5 rounded-full bg-gold px-1.5 text-ink" title={pick(T.closestExtra)}>
            <Target className={large ? 'h-5 w-5' : 'h-3.5 w-3.5'} strokeWidth={2.5} />+{gain.points}
          </span>
        ) : (
          `+${gain.points}`
        )}
      </span>
    );
  }
  if (playerId === pub.hinterId && pub.phase !== 'game_over') {
    return <PencilLine className={`${icon} text-gold`} aria-label={pick(T.hinterGets)} />;
  }
  if (round && !round.needles.some((needle) => needle.playerId === playerId) && !round.skipped) {
    return <span className="text-slate-400">{pick(T.notTurned)}</span>;
  }
  if (pub.phase !== 'guess') return null;
  return pub.lockedIds.includes(playerId) ? (
    <Lock className={`${icon} text-gold-soft`} strokeWidth={2.5} aria-label={pick(T.lock)} />
  ) : (
    <span className="font-black tracking-widest text-slate-500">···</span>
  );
};

/**
 * Everybody, the leader on top: who gives the hint, who is locked in, who got what. The rows
 * slide to their new place when the scores change.
 */
export const PlayerList: React.FC<{ pub: DialPublicState; seatOf: SeatOf; myId?: string; large?: boolean }> = ({
  pub,
  seatOf,
  myId,
  large,
}) => {
  const isRoomy = large && pub.seatOrder.length <= 7;
  const rowRem = isRoomy ? 4 : large ? 2.9 : 2.6;
  const isSolo = pub.mode === 'solo';
  const order = isSolo ? [...pub.seatOrder].sort((a, b) => pub.scores[b] - pub.scores[a]) : pub.seatOrder;
  return (
    <ul className="relative" style={{ height: `${rowRem * pub.seatOrder.length}rem` }}>
      {pub.seatOrder.map((id) => (
        <li
          key={id}
          className={`absolute inset-x-0 flex items-center transition-transform duration-700 ${isRoomy ? 'gap-3 text-xl' : large ? 'gap-2.5 text-lg' : 'gap-2.5 text-sm'}`}
          style={{ height: `${rowRem}rem`, transform: `translateY(${order.indexOf(id) * 100}%)` }}
        >
          <Face seat={seatOf(id)} className={isRoomy ? 'h-11 w-11' : large ? 'h-9 w-9' : 'h-8 w-8'} />
          <span className={`min-w-0 flex-1 truncate ${id === myId ? 'font-bold text-gold-soft' : 'text-ivory'}`}>{seatOf(id)?.name}</span>
          <RowStatus pub={pub} playerId={id} large={large} />
          {isSolo && (
            <span className={`title-display shrink-0 text-right text-ivory tabular-nums ${large ? 'w-9 text-2xl' : 'w-8 text-lg'}`}>
              {pub.scores[id]}
            </span>
          )}
        </li>
      ))}
    </ul>
  );
};
