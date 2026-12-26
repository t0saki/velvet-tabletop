import React from 'react';
import type { LocalizedText } from '../../../shared/types/common.js';
import type { OnenightPhase, OnenightPublicState } from '../../../shared/types/onenight.js';
import { useI18n } from '../../i18n/useI18n.js';
import { MatchEndActions } from '../../ui/MatchEndActions.js';
import { TvPlay } from '../../ui/PlayLayout.js';
import type { OnenightProps } from '../OnenightView.js';
import { T, headlineOf, visibleDeadline } from './text.js';
import { TvEnd } from './TvEnd.js';
import { TvPeek } from './TvPeek.js';
import { TvCards, TvVotes, TvWinner } from './TvReveal.js';
import { TvRound } from './TvRound.js';
import { TvTalk } from './TvTalk.js';

export const TvTable: React.FC<OnenightProps> = (props) => {
  const { room, pub, seats, reveal, isHost, onEmit } = props;
  const { pick } = useI18n();
  const Scene = SCENES[pub.phase];
  return (
    <TvPlay
      title={pick(titleOf(pub))}
      headline={
        // The steps of the night can take two lines; the table below must not jump.
        <span className={pub.phase === 'replay' ? 'flex min-h-[2.5em] items-center text-2xl leading-tight' : ''}>
          {pick(headlineOf(pub, reveal, seats.nameOf))}
        </span>
      }
      deadline={visibleDeadline(pub)}
      paused={room.status === 'paused'}
    >
      <div className="flex h-full min-h-0 flex-col gap-4">
        <div className="min-h-0 flex-1">
          <Scene {...props} />
        </div>
        {pub.phase === 'game_over' && <MatchEndActions isHost={isHost} onEmit={onEmit} />}
      </div>
    </TvPlay>
  );
};

const SCENES: Record<OnenightPhase, React.FC<OnenightProps>> = {
  role_peek: TvPeek,
  night: TvRound,
  dawn: TvRound,
  discussion: TvTalk,
  vote: TvTalk,
  vote_reveal: TvVotes,
  cards: TvCards,
  winner: TvWinner,
  replay: TvRound,
  game_over: TvEnd,
};

/** The rule that matters in this phase. */
function titleOf({ phase, deck, claims }: OnenightPublicState): LocalizedText {
  switch (phase) {
    case 'role_peek':
      return T.deckNote(deck.length);
    case 'night':
      return T.nightTvNote;
    case 'dawn':
      return T.cardMoves;
    case 'discussion':
      return Object.keys(claims).length === 0 ? T.talkStart : T.cardMoves;
    case 'vote':
    case 'vote_reveal':
      return T.voteRule;
    case 'cards':
      return T.finalCounts;
    case 'winner':
      return T.verdict;
    case 'replay':
      return T.replay;
    case 'game_over':
      return T.finalCards;
  }
}
