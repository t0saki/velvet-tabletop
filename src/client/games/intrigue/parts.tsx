import React from 'react';
import { Coins, Mail, Shield, Sword, VenetianMask, type LucideIcon } from 'lucide-react';
import {
  INTRIGUE_COPIES,
  intrigueOpenCount,
  isIntrigueRole,
  type IntrigueClaim,
  type IntriguePublicState,
  type IntrigueRole,
} from '../../../shared/types/intrigue.js';
import { useI18n } from '../../i18n/useI18n.js';
import { ROLE_NAME, T } from './text.js';

const ROLE_LOOK: Record<IntrigueRole, { icon: LucideIcon; art: string; text: string; ink: string }> = {
  treasurer: { icon: Coins, art: 'treasurer', text: 'text-gold-bright', ink: 'text-amber-800' },
  assassin: { icon: Sword, art: 'cutthroat', text: 'text-rose-300', ink: 'text-rose-900' },
  thief: { icon: VenetianMask, art: 'thief', text: 'text-violet-300', ink: 'text-violet-950' },
  envoy: { icon: Mail, art: 'envoy', text: 'text-sky-300', ink: 'text-sky-950' },
  bodyguard: { icon: Shield, art: 'bodyguard', text: 'text-emerald-300', ink: 'text-emerald-950' },
};

export const RoleIcon: React.FC<{ role: IntrigueRole; className?: string }> = ({ role, className = '' }) => {
  const { icon: Icon, text } = ROLE_LOOK[role];
  return <Icon aria-hidden className={`shrink-0 ${text} ${className}`} />;
};

/** What shows until the portrait has loaded: the same frame, sun and ink as in the paintings. */
const Emblem: React.FC<{ role: IntrigueRole }> = ({ role }) => {
  const { icon: Icon, ink } = ROLE_LOOK[role];
  return (
    <svg aria-hidden viewBox="0 0 48 64" className={`absolute inset-0 h-full w-full ${ink}`}>
      <rect x="2" y="2" width="44" height="60" className="fill-none stroke-ink" strokeWidth="1.3" />
      <circle cx="24" cy="25" r="17" className="fill-gold" />
      <Icon x="12" y="13" width="24" height="24" strokeWidth={1.7} />
    </svg>
  );
};

/** A card face up. The caller sets width or height and the size of the text on it. */
export const RoleCard: React.FC<{
  role: IntrigueRole;
  className?: string;
  muted?: boolean;
  /** Where the name stands next to the card. */
  nameless?: boolean;
  children?: React.ReactNode;
}> = ({ role, className = '', muted, nameless, children }) => {
  const { pick, lang } = useI18n();
  const { art } = ROLE_LOOK[role];
  return (
    <span className={`relative block aspect-[3/4] shrink-0 overflow-hidden rounded-[0.5em] border border-gold/60 bg-paper shadow-lg ${className}`}>
      <span className={`absolute inset-0 ${muted ? 'opacity-60 grayscale' : ''}`}>
        <Emblem role={role} />
        <img
          src={`/images/roles/${art}.webp`}
          alt=""
          draggable={false}
          onError={(e) => {
            e.currentTarget.style.visibility = 'hidden';
          }}
          className="absolute inset-0 h-full w-full object-cover object-top"
        />
        {!nameless && (
          <span className="title-display absolute inset-x-0 bottom-0 bg-ink/90 py-[0.25em] text-center leading-tight whitespace-nowrap text-ivory">
            <span className={lang === 'en' ? 'text-[0.78em] tracking-normal' : ''}>{pick(ROLE_NAME[role])}</span>
          </span>
        )}
      </span>
      {children}
    </span>
  );
};

export const CardBack: React.FC<{ className?: string }> = ({ className = '' }) => (
  <span
    className={`block aspect-[3/4] shrink-0 rounded-[0.5em] border border-gold/50 bg-cover bg-center shadow-lg ${className}`}
    style={{ backgroundImage: 'url(/images/card-back.webp)' }}
  />
);

const TREMBLE = `
@keyframes intrigue-tremble {
  0%, 100% { transform: rotate(0) scale(1); }
  20% { transform: rotate(-1.6deg) scale(1.02); }
  45% { transform: rotate(1.8deg) scale(1.04); }
  70% { transform: rotate(-1.4deg) scale(1.03); }
}`;

/** Trembles while everybody waits, and turns over when `open` changes. The face is only on the page once it may be seen. */
export const FlipCard: React.FC<{ open: boolean; className?: string; children: React.ReactNode }> = ({
  open,
  className = '',
  children,
}) => (
  <span
    className={`perspective-1000 relative block aspect-[3/4] shrink-0 ${className}`}
    style={open ? undefined : { animation: 'intrigue-tremble 0.55s ease-in-out infinite' }}
  >
    <style href="intrigue-tremble" precedence="default">
      {TREMBLE}
    </style>
    <span className={`preserve-3d absolute inset-0 transition-transform duration-500 ${open ? 'rotate-y-180' : ''}`}>
      <CardBack className="backface-hidden absolute inset-0" />
      {open && <span className="backface-hidden rotate-y-180 absolute inset-0">{children}</span>}
    </span>
  </span>
);

export const CoinCount: React.FC<{ coins: number; className?: string }> = ({ coins, className = '' }) => {
  const { pick } = useI18n();
  return (
    <span className={`inline-flex items-center gap-[0.3em] font-bold text-gold-soft tabular-nums ${className}`} aria-label={pick(T.coins(coins))}>
      <CoinShape className="h-[0.9em] w-[0.9em]" />
      {coins}
    </span>
  );
};

export const CoinShape: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg aria-hidden viewBox="0 0 24 24" className={`shrink-0 ${className}`}>
    <circle cx="12" cy="12" r="11" className="fill-gold stroke-ink" strokeWidth="1.5" />
    <circle cx="12" cy="12" r="7.5" className="fill-none stroke-ink/70" strokeWidth="1.4" />
    <path d="M8.2 14.8h7.6M8.2 14.8l-.7-5 2.6 2 1.9-3.2 1.9 3.2 2.6-2-.7 5" className="fill-none stroke-ink/80" strokeWidth="1.4" strokeLinejoin="round" />
  </svg>
);

/** What a player has claimed so far. A claim that was shown to be a lie is struck through. */
export const ClaimMarks: React.FC<{ claims: readonly IntrigueClaim[]; className?: string; markClass: string }> = ({
  claims,
  className = '',
  markClass,
}) => {
  const { pick } = useI18n();
  return (
    <span className={`flex ${className}`}>
      {claims.map(({ role, exposed }) => (
        <span
          key={role}
          role="img"
          aria-label={pick(T.claimedRole(role, exposed))}
          title={pick(T.claimedRole(role, exposed))}
          className={`relative flex shrink-0 items-center justify-center rounded-full border bg-ink/80 ${
            exposed ? 'border-rose-400/80' : 'border-white/25'
          } ${markClass}`}
        >
          <RoleIcon role={role} className={`h-3/5 w-3/5 ${exposed ? 'opacity-50' : ''}`} />
          {exposed && <span className="absolute h-[2px] w-full -rotate-45 bg-rose-400" />}
        </span>
      ))}
    </span>
  );
};

/** Stamped across a claimed role once the answer is known: one Chinese character, or a short English word. */
export const Verdict: React.FC<{ truthful: boolean; big?: boolean }> = ({ truthful, big }) => {
  const { pick, lang } = useI18n();
  const size = lang === 'zh' ? (big ? 'text-6xl' : 'text-xl') : big ? 'text-4xl' : 'text-xs';
  return (
    <span className="animate-flip-in absolute inset-x-0 bottom-[8%] flex justify-center">
      <span
        className={`title-display -rotate-12 rounded-[0.3em] border-[0.12em] px-[0.3em] leading-tight tracking-normal ${size} ${
          truthful ? 'border-gold bg-ink/90 text-gold-bright' : 'border-rose-300 bg-rose-800/95 text-rose-50'
        }`}
      >
        {pick(truthful ? T.isTrue : T.isLie)}
      </span>
    </span>
  );
};

/** A small honour on the end screen. */
export const TopLiar: React.FC<{ className: string }> = ({ className }) => {
  const { pick } = useI18n();
  return (
    <span className={`shrink-0 rounded-full border border-rose-400/70 bg-rose-900/60 font-bold whitespace-nowrap text-rose-100 ${className}`}>
      {pick(T.topLiar)}
    </span>
  );
};

/** How many of a role lie face up. With all three out, any claim to it is a lie. */
export const FaceUp: React.FC<{ pub: IntriguePublicState; role: IntrigueRole; className?: string }> = ({ pub, role, className = '' }) => {
  const { pick } = useI18n();
  const open = intrigueOpenCount(pub, role);
  const look = open === INTRIGUE_COPIES ? 'font-bold text-rose-300' : open > 0 ? 'text-gold-soft' : 'text-slate-400';
  return <span className={`tabular-nums ${look} ${className}`}>{pick(T.faceUp(open))}</span>;
};

/** The role the table is talking about right now, if any. */
export function roleInQuestion(pub: IntriguePublicState): IntrigueRole | null {
  const { play } = pub;
  if (!play) return null;
  const asked = play.challenges.at(-1);
  if (asked && (pub.phase === 'challenge' || pub.phase === 'proof')) return asked.role;
  if (pub.phase === 'block' || play.result === 'blocked') return play.block?.role ?? null;
  return isIntrigueRole(play.move) ? play.move : null;
}
