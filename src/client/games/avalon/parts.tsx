import React from 'react';
import { Check, Crown, Minus, Shield, Skull, ThumbsDown, ThumbsUp, X } from 'lucide-react';
import {
  isEvilRole,
  type AvalonCard,
  type AvalonPublicState,
  type AvalonQuestRecord,
  type AvalonRole,
  type AvalonVote,
} from '../../../shared/types/avalon.js';
import type { PlayerSeat } from '../../../shared/types.js';
import { useI18n } from '../../i18n/useI18n.js';
import { Face } from '../../ui/Face.js';
import { ROLE_NAMES, TEXT } from './text.js';

/** A small face with a name, for teams in the log and on phones. */
export const NameTag: React.FC<{ seat?: PlayerSeat; leader?: boolean; className?: string }> = ({
  seat,
  leader,
  className = '',
}) => (
  <span
    className={`inline-flex min-w-0 items-center gap-1.5 rounded-full border bg-black/35 py-0.5 pr-2.5 pl-0.5 ${
      leader ? 'border-gold/70 text-gold-soft' : 'border-white/12 text-ivory'
    } ${className}`}
  >
    <Face seat={seat} className="h-[1.6em] w-[1.6em]" />
    <span className="truncate">{seat?.name}</span>
    {leader && <Crown className="h-[0.9em] w-[0.9em] shrink-0 text-gold" />}
  </span>
);

const VOTE_LOOK = {
  approve: { icon: ThumbsUp, text: TEXT.approve, look: 'border-gold bg-paper text-ink' },
  reject: { icon: ThumbsDown, text: TEXT.reject, look: 'border-rose-400/70 bg-rose-800 text-rose-50' },
  none: { icon: Minus, text: TEXT.noVote, look: 'border-white/20 bg-panel-raised text-slate-300' },
} as const;

/** A vote that lies face down until the whole table turns its votes over together. */
export const VoteToken: React.FC<{
  vote: AvalonVote | 'none';
  open: boolean;
  /** Where there is no room for the word. */
  iconOnly?: boolean;
  className?: string;
}> = ({ vote, open, iconOnly, className = '' }) => {
  const { pick } = useI18n();
  const { icon: Icon, text, look } = VOTE_LOOK[vote];
  const side = 'backface-hidden absolute inset-0 rounded-lg border';
  return (
    <span className={`perspective-1000 relative block ${className}`}>
      <span
        className={`preserve-3d absolute inset-0 transition-transform duration-500 ${open ? 'rotate-y-180' : ''}`}
      >
        <span
          className={`${side} border-gold/40 bg-cover bg-center`}
          style={{ backgroundImage: 'url(/images/card-back.webp)' }}
        />
        {open && (
          <span
            className={`${side} rotate-y-180 flex items-center justify-center gap-[0.35em] font-bold whitespace-nowrap ${look}`}
          >
            <Icon className="h-[1.1em] w-[1.1em]" aria-label={iconOnly ? pick(text) : undefined} />
            {!iconOnly && pick(text)}
          </span>
        )}
      </span>
    </span>
  );
};

/** One quest card. The caller sets the width; the face is only on the page once it is open. */
export const QuestCard: React.FC<{ card: AvalonCard; open: boolean; className?: string }> = ({
  card,
  open,
  className = '',
}) => {
  const { pick } = useI18n();
  const success = card === 'success';
  const Icon = success ? Shield : Skull;
  const side = 'backface-hidden absolute inset-0 rounded-[0.6em] border bg-cover bg-center';
  return (
    <span className={`perspective-1000 relative block aspect-[5/7] ${className}`}>
      <span
        className={`preserve-3d absolute inset-0 transition-transform duration-500 ${open ? 'rotate-y-180' : ''}`}
      >
        <span
          className={`${side} border-gold/50`}
          style={{ backgroundImage: 'url(/images/card-back.webp)' }}
        />
        {open && (
          <span
            className={`${side} rotate-y-180 flex flex-col items-center justify-center gap-[0.4em] ${
              success ? 'border-gold bg-paper text-blue-950' : 'border-rose-400/70 bg-rose-950 text-rose-50'
            }`}
          >
            <Icon className="h-[2.6em] w-[2.6em] shrink-0" strokeWidth={1.5} />
            <span className="title-display text-[1.25em] leading-none">{pick(TEXT[card])}</span>
          </span>
        )}
      </span>
    </span>
  );
};

/** One stop on the way to three: how many players it takes, or how it went. */
export const QuestMedal: React.FC<{ quest: AvalonQuestRecord; className?: string }> = ({
  quest,
  className = '',
}) => {
  const look = {
    success: 'border-gold bg-paper text-blue-950',
    fail: 'border-rose-400/80 bg-rose-950 text-rose-50',
    active: 'border-gold bg-gold/15 text-gold-soft',
    pending: 'border-white/20 bg-black/40 text-slate-400',
  }[quest.status];
  return (
    <span
      className={`title-display flex shrink-0 items-center justify-center rounded-full border-2 ${look} ${className}`}
    >
      {quest.status === 'success' ? (
        <Check className="h-[1.2em] w-[1.2em]" strokeWidth={3} />
      ) : quest.status === 'fail' ? (
        <X className="h-[1.2em] w-[1.2em]" strokeWidth={3} />
      ) : (
        quest.teamSize
      )}
    </span>
  );
};

/** Five notches; the fifth one ends the match. */
export const RejectTrack: React.FC<{ count: number; className?: string }> = ({ count, className = '' }) => (
  <span className={`inline-flex items-center gap-[0.35em] ${className}`} aria-label={`${count}/5`}>
    {[1, 2, 3, 4, 5].map((n) => (
      <span
        key={n}
        className={`h-[0.8em] w-[0.8em] rotate-45 border ${
          n <= count ? 'border-rose-300 bg-rose-500' : n === 5 ? 'border-rose-400/70' : 'border-white/30'
        }`}
      />
    ))}
  </span>
);

export const RoleArt: React.FC<{ role: AvalonRole; className?: string }> = ({ role, className = '' }) => (
  <img src={`/images/roles/${role}.webp`} alt="" className={`shrink-0 object-cover object-top ${className}`} />
);

/** For the final reveal: the winning side first, in seat order. */
export function winnersFirst(pub: AvalonPublicState): string[] {
  const won = (id: string) =>
    isEvilRole(pub.secrets?.roles[id] ?? 'loyal') === (pub.winner === 'evil');
  return [...pub.playerIds.filter(won), ...pub.playerIds.filter((id) => !won(id))];
}

export const sideColor = (evil: boolean) => (evil ? 'text-rose-300' : 'text-sky-200');

export const RoleName: React.FC<{ role: AvalonRole; className?: string }> = ({ role, className = '' }) => {
  const { pick } = useI18n();
  return <span className={`${sideColor(isEvilRole(role))} ${className}`}>{pick(ROLE_NAMES[role])}</span>;
};

/** Everyone in the deck, good first: "Merlin · Loyal Knight ×3 · Assassin". */
export const DeckLine: React.FC<{ pub: AvalonPublicState }> = ({ pub }) => {
  const roles = [...new Set(pub.roleDeck)];
  return (
    <span className="inline-flex flex-wrap gap-x-[0.7em] gap-y-0.5">
      {roles.map((role) => {
        const count = pub.roleDeck.filter((r) => r === role).length;
        return (
          <span key={role} className="whitespace-nowrap">
            <RoleName role={role} />
            {count > 1 && <span className="text-slate-300"> ×{count}</span>}
          </span>
        );
      })}
    </span>
  );
};

/** What one player put into one quest, shown when the match is over. */
export const CardMark: React.FC<{ card: AvalonCard | 'none' | undefined; className?: string }> = ({
  card,
  className = '',
}) => {
  const { pick } = useI18n();
  if (!card) return null;
  const failed = card === 'fail';
  const Icon = failed ? Skull : card === 'none' ? Minus : Shield;
  return (
    <span
      title={pick(card === 'none' ? TEXT.cardByClock : TEXT[card])}
      className={`inline-flex h-[1.6em] w-[1.6em] items-center justify-center rounded-md ${
        failed ? 'bg-rose-600 text-white' : 'bg-white/10 text-sky-200'
      } ${className}`}
    >
      <Icon className="h-[1em] w-[1em]" />
    </span>
  );
};

/** One vote in the end table. A gold edge marks teams this player was on. */
export const VoteMark: React.FC<{ vote: AvalonVote | 'none'; onTeam: boolean }> = ({ vote, onTeam }) => {
  const { icon: Icon, look } = VOTE_LOOK[vote];
  return (
    <span
      className={`inline-flex h-[1.4em] w-[1.4em] items-center justify-center rounded border-2 ${look} ${
        onTeam ? '!border-gold' : '!border-transparent'
      }`}
    >
      <Icon className="h-[0.9em] w-[0.9em]" />
    </span>
  );
};
