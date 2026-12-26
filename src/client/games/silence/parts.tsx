import React, { useState } from 'react';
import { Check, Fingerprint } from 'lucide-react';
import { getGameCatalogEntry } from '../../../shared/catalog.js';
import {
  SILENCE_BREATH_MS,
  silenceTimeline,
  type SilenceCard,
  type SilencePrivateState,
  type SilencePublicState,
} from '../../../shared/types/silence.js';
import { remainingMs, serverNow } from '../../lib/clock.js';
import type { GameViewProps } from '../viewProps.js';

export type SilenceProps = GameViewProps<SilencePublicState, SilencePrivateState>;

const CALM_MS = 6_400;
const RESTLESS_BREATH_MS = 2_600;

const KEYFRAMES = `
@keyframes silence-breathe { 0%, 100% { transform: scale(0.9); opacity: 0.35; } 50% { transform: scale(1); opacity: 1; } }
@keyframes silence-one-breath { 0%, 100% { transform: scale(0.72); opacity: 0.3; } 50% { transform: scale(1); opacity: 1; } }
@keyframes silence-land { from { transform: scale(1.35); opacity: 0; } }
@keyframes silence-turn { from { transform: translateY(30%) rotateY(88deg); opacity: 0; } }
@keyframes silence-flicker { 0%, 100% { transform: scale(1); } 40% { transform: scale(0.93, 1.05) skewX(2deg); } 70% { transform: scale(1.04, 0.95) skewX(-2deg); } }
@keyframes silence-snuff { from { transform: scale(1.2); opacity: 1; } to { transform: scale(0.2, 0); opacity: 0; } }
@keyframes silence-smoke { from { transform: translateY(35%); opacity: 0; } 35% { opacity: 0.9; } to { transform: translateY(-20%); opacity: 0.35; } }
`;

export const Keyframes: React.FC = () => (
  <style href="silence" precedence="default">
    {KEYFRAMES}
  </style>
);

/** With this many candles the room is as bright as it gets. */
const BRIGHT_CANDLES = 4;

/**
 * The scenery answers: it goes dark after a slip and warm after a finished level. On the TV the
 * room itself is lit by the candles that are left.
 */
export const Light: React.FC<{ pub: SilencePublicState; showRoom?: boolean }> = ({
  pub: { phase, candles },
  showRoom = false,
}) => {
  const layer = 'fixed inset-0 -z-10 transition-opacity duration-700';
  return (
    <div aria-hidden>
      {showRoom && (
        <img
          src={getGameCatalogEntry('silence').stageImage}
          alt=""
          className={`${layer} h-full w-full object-cover`}
          style={{ opacity: 0.25 + 0.6 * Math.min(1, candles / BRIGHT_CANDLES) }}
        />
      )}
      <div className={`${layer} bg-black ${phase === 'slip' ? 'opacity-80' : 'opacity-0'}`} />
      <div
        className={`${layer} bg-[radial-gradient(circle_at_50%_45%,rgb(212_175_55/0.42),rgb(212_175_55/0.1)_45%,transparent_72%)] ${
          phase === 'level_done' ? 'opacity-100' : 'opacity-0'
        }`}
      />
    </div>
  );
};

export type RingMood = 'calm' | 'restless' | 'breath' | 'still' | 'dark' | 'bright';

/**
 * The circle in the middle of every screen. It breathes by the server's clock, so the TV and all
 * phones breathe together. Its contents are measured in cqh, a hundredth of its size.
 */
export const Ring: React.FC<{
  mood: RingMood;
  deadline?: number;
  /** Lights up for a moment. */
  isGlowing?: boolean;
  children: React.ReactNode;
}> = ({ mood, deadline, isGlowing = false, children }) => (
  <div className="flex h-full w-full items-center justify-center [container-type:size]">
    <div className="relative aspect-square w-[min(100cqw,100cqh)] [container-type:size]">
      <Rings key={mood === 'breath' ? deadline : mood} mood={mood} deadline={deadline} />
      <div
        aria-hidden
        className={`absolute inset-[2%] rounded-full bg-[radial-gradient(circle,rgb(243_224_159/0.42),rgb(212_175_55/0.2)_60%,transparent_72%)] transition-opacity duration-500 ${
          isGlowing ? 'opacity-100' : 'opacity-0'
        }`}
      />
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">{children}</div>
    </div>
  </div>
);

const RING_SIZES = ['inset-0', 'inset-[7%]', 'inset-[14%]'];

function breathing(mood: RingMood, deadline: number | undefined): React.CSSProperties | undefined {
  if (mood === 'breath') {
    const elapsed = SILENCE_BREATH_MS - remainingMs(deadline ?? 0);
    return { animation: `silence-one-breath ${SILENCE_BREATH_MS}ms ease-in-out ${-elapsed}ms both` };
  }
  if (mood !== 'calm' && mood !== 'restless') return undefined;
  const period = mood === 'calm' ? CALM_MS : RESTLESS_BREATH_MS;
  return { animation: `silence-breathe ${period}ms ease-in-out ${-(serverNow() % period)}ms infinite` };
}

const Rings: React.FC<{ mood: RingMood; deadline?: number }> = ({ mood, deadline }) => {
  const [style] = useState(() => breathing(mood, deadline));
  const isDark = mood === 'dark';
  const glow = isDark
    ? ''
    : mood === 'bright'
      ? 'bg-[radial-gradient(circle,rgb(243_224_159/0.5),rgb(212_175_55/0.16)_55%,transparent_70%)]'
      : 'bg-[radial-gradient(circle,rgb(212_175_55/0.24),rgb(212_175_55/0.07)_50%,transparent_68%)]';
  return (
    <div aria-hidden className="absolute inset-0">
      <div data-clock className={`absolute inset-0 rounded-full ${glow}`} style={style} />
      {RING_SIZES.map((size, i) => (
        <div
          key={size}
          data-clock
          className={`absolute rounded-full border ${size} ${isDark ? 'border-slate-500/50' : 'border-gold'}`}
          style={{ ...style, borderWidth: i === 2 ? '0.12rem' : '0.06rem' }}
        />
      ))}
      <div className="absolute inset-[14%] rounded-full bg-ink/60" />
    </div>
  );
};

/** A card with its face up. Give it a height; the number follows. */
export const NumberCard: React.FC<{ card: number; className: string }> = ({ card, className }) => (
  <span className={`relative inline-block aspect-[3/4] shrink-0 [container-type:size] ${className}`}>
    <span className="absolute inset-0 rounded-[10cqw] bg-paper shadow-lg ring-1 ring-black/40" />
    <span className="absolute inset-[5cqw] rounded-[7cqw] border border-ink/35" />
    <span
      className="title-display absolute inset-0 flex items-center justify-center leading-none !tracking-tight text-ink tabular-nums"
      style={{ fontSize: card > 99 ? '44cqw' : '60cqw' }}
    >
      {card}
    </span>
  </span>
);

/** The cards a slip or the star lays aside turn up one after another, at the same moment everywhere. */
export const TurnedCard: React.FC<{ pub: SilencePublicState; card: number; className: string }> = ({
  pub,
  card,
  className,
}) => {
  const [style] = useState(() => {
    const cards = laidAside(pub);
    const { leadMs, stepMs, totalMs } = silenceTimeline(cards.length);
    const elapsed = totalMs - remainingMs(pub.phaseDeadline ?? 0);
    const delay = leadMs + cards.findIndex((c) => c.card === card) * stepMs - elapsed;
    return { animation: `silence-turn 380ms cubic-bezier(0.22, 1, 0.36, 1) ${delay}ms both` };
  });
  return (
    <span data-clock className="inline-flex" style={style}>
      <NumberCard card={card} className={className} />
    </span>
  );
};

export const holdersOf = ({ seatOrder, handCounts }: SilencePublicState): string[] =>
  seatOrder.filter((id) => handCounts[id] > 0);

/** Who has done what the table is waiting for: holding the phone, or agreeing to the star. */
export const hasActed = ({ phase, holdingIds, vote }: SilencePublicState, id: string): boolean =>
  phase === 'focus' ? holdingIds.includes(id) : phase === 'vote' && Boolean(vote?.agreedIds.includes(id));

export const ActedIcon: React.FC<{ pub: SilencePublicState; className: string }> = ({ pub, className }) => {
  const Icon = pub.phase === 'focus' ? Fingerprint : Check;
  return <Icon className={className} strokeWidth={2.8} />;
};

/** What is being laid aside right now, lowest first. */
export const laidAside = ({ phase, slip, starCards }: SilencePublicState): SilenceCard[] =>
  phase === 'slip' ? (slip?.lower ?? []) : phase === 'star' ? starCards : [];

const FLAME = 'M12 2 C15 7 17.5 9.5 17.5 13.5 A5.5 5.5 0 0 1 6.5 13.5 C6.5 9.5 9.5 7.5 12 2 Z';

const Candle: React.FC<{ state: 'lit' | 'going_out'; className: string }> = ({ state, className }) => {
  const flame = (animation: string) => ({ animation, transformBox: 'fill-box', transformOrigin: '50% 100%' }) as const;
  const isLit = state === 'lit';
  return (
    <svg viewBox="0 0 24 48" className={className} aria-hidden>
      {!isLit && (
        <path
          d="M12 18 q-5 -4 0 -8 t0 -8"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          className="text-slate-300"
          style={{ animation: 'silence-smoke 1800ms ease-out both', transformBox: 'fill-box' }}
        />
      )}
      <g style={flame(isLit ? 'silence-flicker 2300ms ease-in-out infinite' : 'silence-snuff 420ms ease-in both')}>
        <path d={FLAME} fill="var(--color-gold)" />
        <path d="M12 9 C13.5 11.5 14.6 12.5 14.6 14.6 A2.6 2.6 0 0 1 9.4 14.6 C9.4 12.5 11 11.8 12 9 Z" fill="var(--color-paper)" />
      </g>
      <path d="M12 18 V24" stroke="var(--color-ink)" strokeWidth="1.6" />
      <path
        d="M5 25 Q7 22.5 12 23 T19 25 V47 H5 Z"
        fill="var(--color-paper)"
        className={isLit ? '' : 'opacity-50'}
      />
      <path d="M8.2 26 V33 M16 27 V31" stroke="var(--color-ink)" strokeWidth="1" strokeLinecap="round" opacity="0.45" />
    </svg>
  );
};

/** One candle is one mistake. The one that just went out is still smoking. */
export const Candles: React.FC<{
  pub: SilencePublicState;
  label: string;
  /** Beyond this many, one candle and a number take their place. */
  most: number;
  className: string;
  candleClass: string;
}> = ({ pub, label, most, className, candleClass }) => (
  <span role="img" aria-label={label} className={`flex items-end ${className}`}>
    {Array.from({ length: pub.candles > most ? 1 : pub.candles }, (_, i) => (
      <Candle key={i} state="lit" className={candleClass} />
    ))}
    {pub.candles > most && <span className="px-1 text-sm font-bold text-ivory">× {pub.candles}</span>}
    {pub.phase === 'slip' && <Candle key={`out-${pub.stretch}`} state="going_out" className={candleClass} />}
  </span>
);

export const CandleIcon: React.FC<{ className: string }> = ({ className }) => <Candle state="lit" className={className} />;

export const StarIcon: React.FC<{ className: string }> = ({ className }) => (
  <svg viewBox="0 0 48 48" className={className} aria-hidden>
    <path
      d="M31 3 L34.4 13.6 L45 17 L34.4 20.4 L31 31 L27.6 20.4 L17 17 L27.6 13.6 Z"
      fill="currentColor"
    />
    <g stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
      <path d="M22 26 L6 42" />
      <path d="M17.5 22.5 L6.5 33.5" opacity="0.7" />
      <path d="M25.5 30.5 L16.5 39.5" opacity="0.7" />
    </g>
  </svg>
);
