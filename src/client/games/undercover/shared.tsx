import React from 'react';
import type { LocalizedText } from '../../../shared/types/common.js';
import type {
  UndercoverBallots,
  UndercoverClue,
  UndercoverPublicState,
  UndercoverRole,
} from '../../../shared/types/undercover.js';
import { useI18n } from '../../i18n/useI18n.js';
import type { Seats } from '../../ui/useSeats.js';
import { ROLE_NAME, T } from './text.js';

export const ROLE_LOOK: Record<UndercoverRole, { text: string; border: string }> = {
  civilian: { text: 'text-sky-200', border: 'border-sky-300/50' },
  undercover: { text: 'text-fuchsia-200', border: 'border-fuchsia-300/60' },
  blank: { text: 'text-ivory', border: 'border-white/50' },
};

/** A painted card that lies face down until it is turned over. */
export const RoleCard: React.FC<{ role: UndercoverRole; open?: boolean; className?: string }> = ({
  role,
  open = true,
  className = '',
}) => {
  const { pick } = useI18n();
  return (
    <img
      key={open ? role : 'back'}
      src={open ? `/images/roles/${role}.webp` : '/images/card-back.webp'}
      alt={open ? pick(ROLE_NAME[role]) : ''}
      className={`aspect-[3/4] rounded-2xl border-2 object-cover shadow-2xl ${
        open ? `animate-flip-in ${ROLE_LOOK[role].border}` : 'border-gold/40'
      } ${className}`}
    />
  );
};

export const ClueText: React.FC<{ clue: UndercoverClue }> = ({ clue }) => {
  const { pick } = useI18n();
  if (clue.kind === 'text') return <span className="text-ivory">{clue.text}</span>;
  return clue.kind === 'spoken' ? (
    <span className="pr-0.5 text-slate-300 italic">{pick(T.spoken)}</span>
  ) : (
    <span className="text-amber-300/80">{pick(T.timedOut)}</span>
  );
};

/** Word in this device's language, with the other language for mixed tables. */
export function useWord() {
  const { lang } = useI18n();
  return (word: LocalizedText) => ({
    main: word[lang],
    other: word.zh === word.en ? '' : word[lang === 'zh' ? 'en' : 'zh'],
  });
}

export const roleOf = (pub: UndercoverPublicState, id: string): UndercoverRole | undefined =>
  pub.result?.roles[id] ?? pub.eliminated.find((e) => e.playerId === id)?.role;

export const votersFor = (ballots: UndercoverBallots, id: string): string[] =>
  Object.keys(ballots.votes).filter((voter) => ballots.votes[voter] === id);

/** What a vote led to, in one line. */
export function outcomeText(ballots: UndercoverBallots, seats: Seats): LocalizedText {
  if (ballots.eliminatedId) return T.mostVotes(seats.nameOf(ballots.eliminatedId));
  if (ballots.tiedIds.length === 0) return T.nobodyVoted;
  return ballots.isPk ? T.tieAgain : T.tie(ballots.tiedIds.map(seats.nameOf));
}
