import React, { useState } from 'react';
import { BookOpen, Check, MessageSquareQuote } from 'lucide-react';
import type { LocalizedText } from '../../../shared/types/common.js';
import { ONENIGHT_NOBODY } from '../../../shared/types/onenight.js';
import { discussionIds, majorityOf } from '../../../shared/types/undercover.js';
import { useI18n } from '../../i18n/useI18n.js';
import { ConfirmButton } from '../../ui/ConfirmButton.js';
import { Face } from '../../ui/Face.js';
import { MatchEndActions } from '../../ui/MatchEndActions.js';
import { PhonePlay } from '../../ui/PlayLayout.js';
import { Sheet } from '../../ui/Sheet.js';
import type { OnenightProps } from '../OnenightView.js';
import { ClaimSheet } from './ClaimSheet.js';
import { PhoneClaims, PhoneDeck } from './PhoneClaims.js';
import { PhoneCards, PhoneEnd, PhoneReplay, PhoneVotes, PhoneWinner } from './PhoneReveal.js';
import { SecretCard } from './SecretCard.js';
import { T, visibleDeadline } from './text.js';
import { useSettled } from './useSettled.js';

interface Dock {
  prompt: LocalizedText;
  myTurn?: boolean;
  controls?: React.ReactNode;
}

/** Only from public facts and whose phone this is, never from the card on it. */
function dockFor(props: OnenightProps, openClaim: () => void): Dock {
  const { pub, priv, seats, isHost, onAction, onEmit } = props;
  const me = priv?.playerId;
  switch (pub.phase) {
    case 'role_peek': {
      const missing = pub.playerIds.filter((id) => !pub.readyIds.includes(id));
      if (!me || !missing.includes(me)) return { prompt: T.waitingFor(missing.map(seats.nameOf)) };
      return {
        prompt: T.peekNow,
        myTurn: true,
        controls: (
          <button
            type="button"
            onClick={() => void onAction({ type: 'ready' })}
            className="btn-gold min-h-13 w-full text-base"
          >
            <Label text={T.peekDone} />
          </button>
        ),
      };
    }
    case 'dawn':
      return { prompt: me ? T.dawnPrompt : T.dawnTv };
    case 'discussion':
      if (!me) return { prompt: T.talkTv };
      return { prompt: T.talkPrompt, controls: <TalkControls {...props} me={me} onClaim={openClaim} /> };
    case 'vote': {
      const count = [pub.votedIds.length, pub.playerIds.length] as const;
      if (!me) return { prompt: T.voteWaiting(...count) };
      return {
        prompt: priv.vote ? T.voteDone(...count) : T.votePrompt,
        myTurn: !priv.vote,
        controls: <VoteGrid {...props} me={me} />,
      };
    }
    case 'vote_reveal':
      return { prompt: T.opening };
    case 'cards':
      return { prompt: T.turningCards };
    case 'winner':
      return { prompt: outcomeFor(props) };
    case 'replay':
      return { prompt: T.replay };
    case 'game_over':
      return { prompt: outcomeFor(props), controls: <MatchEndActions isHost={isHost} onEmit={onEmit} /> };
    default:
      return { prompt: T.nightTv };
  }
}

function outcomeFor({ pub, priv }: OnenightProps): LocalizedText {
  if (!priv) return T.verdict;
  return pub.result?.winnerIds.includes(priv.playerId) ? T.youWin : T.youLose;
}

const Label: React.FC<{ text: LocalizedText }> = ({ text }) => <>{useI18n().pick(text)}</>;

export const PhoneTable: React.FC<OnenightProps> = (props) => {
  const { room, pub, priv, seats, onAction } = props;
  const { pick } = useI18n();
  const [sheet, setSheet] = useState<'claim' | 'roles' | null>(null);
  const close = () => setSheet(null);
  const dock = dockFor(props, () => setSheet('claim'));
  const isSettled = useSettled(`${pub.phase} ${sheet}`);
  const isTalk = pub.phase === 'discussion' || pub.phase === 'vote';
  const isQuiet = pub.phase === 'role_peek' || pub.phase === 'night' || pub.phase === 'dawn';
  const claims = isTalk && <PhoneClaims key="claims" {...props} />;
  const secret = priv && (isTalk || isQuiet) && (
    <SecretCard key="secret" priv={priv} isMorning={pub.phase !== 'role_peek'} nameOf={seats.nameOf} />
  );

  return (
    <PhonePlay
      prompt={pick(dock.prompt)}
      myTurn={dock.myTurn}
      deadline={visibleDeadline(pub)}
      paused={room.status === 'paused'}
      controls={dock.controls && <div inert={!isSettled}>{dock.controls}</div>}
    >
      {/* For the vote, what everybody said matters more than the own card. */}
      {pub.phase === 'vote' ? [claims, secret] : [secret, claims]}
      {pub.phase === 'vote_reveal' && <PhoneVotes {...props} />}
      {pub.phase === 'cards' && <PhoneCards {...props} />}
      {pub.phase === 'winner' && <PhoneWinner {...props} />}
      {pub.phase === 'replay' && <PhoneReplay {...props} />}
      {pub.phase === 'game_over' && <PhoneEnd {...props} />}
      {isQuiet && (
        <section className="velvet-panel p-3">
          <PhoneDeck deck={pub.deck} />
        </section>
      )}
      {(isTalk || pub.phase === 'game_over') && (
        <button
          type="button"
          onClick={() => setSheet('roles')}
          className="btn-ghost inline-flex min-h-11 w-full items-center justify-center gap-2 text-sm"
        >
          <BookOpen className="h-4 w-4 text-gold" />
          {pick(T.deckButton)}
        </button>
      )}
      <Sheet open={sheet === 'roles'} onClose={close} title={pick(T.deckTitle)}>
        <PhoneDeck deck={pub.deck} />
      </Sheet>
      {priv && (
        <ClaimSheet
          open={sheet === 'claim' && pub.phase === 'discussion'}
          onClose={close}
          pub={pub}
          me={priv.playerId}
          seats={seats}
          onClaim={(story) => onAction({ type: 'claim', story })}
        />
      )}
    </PhonePlay>
  );
};

const TalkControls: React.FC<OnenightProps & { me: string; onClaim: () => void }> = ({
  pub,
  room,
  isHost,
  me,
  onClaim,
  onAction,
}) => {
  const { pick } = useI18n();
  const counting = discussionIds(pub.playerIds, room.seats);
  const agreed = counting.filter((id) => pub.readyIds.includes(id)).length;
  const count = <span className="ml-1.5 tabular-nums opacity-70">{agreed}/{majorityOf(counting.length)}</span>;
  const isReady = pub.readyIds.includes(me);
  const button = 'min-h-13 px-2 text-sm';
  return (
    <div className="grid grid-cols-[1.4fr_1fr] gap-3">
      <button type="button" onClick={onClaim} className={`btn-gold inline-flex items-center justify-center gap-2 ${button}`}>
        <MessageSquareQuote className="h-5 w-5" />
        {pick(pub.claims[me]?.story ? T.changeClaim : T.makeClaim)}
      </button>
      {isHost ? (
        <ConfirmButton
          onConfirm={() => void onAction({ type: 'start_vote' })}
          prompt={pick(T.startVoteSure)}
          className={`btn-ghost ${button}`}
        >
          {pick(T.startVote)}
          {counting.length > 1 && count}
        </ConfirmButton>
      ) : (
        <button
          type="button"
          aria-pressed={isReady}
          onClick={() => void onAction({ type: 'ready_to_vote', ready: !isReady })}
          className={`btn-ghost ${button} ${isReady ? 'border-gold! bg-gold/25! text-gold-soft!' : ''}`}
        >
          {isReady && <Check aria-hidden className="mr-1 inline h-4 w-4" />}
          {pick(T.readyToVote)}
          {count}
        </button>
      )}
    </div>
  );
};

const VoteGrid: React.FC<OnenightProps & { me: string }> = ({ pub, priv, me, seats, onAction }) => {
  const { pick } = useI18n();
  const targets = [...pub.playerIds.filter((id) => id !== me), ONENIGHT_NOBODY];
  const perRow = targets.length > 4 ? 3 : 2;
  const spare = (perRow - (targets.length % perRow)) % perRow;
  return (
    <div className={`grid gap-2 ${perRow === 3 ? 'grid-cols-3' : 'grid-cols-2'}`}>
      {targets.map((id) => {
        const isMine = priv?.vote === id;
        const isNobody = id === ONENIGHT_NOBODY;
        return (
          <button
            key={id}
            type="button"
            aria-pressed={isMine}
            onClick={() => void onAction({ type: 'cast_vote', targetId: id })}
            // The last one fills its row, so that no hole is left.
            style={isNobody ? { gridColumn: `span ${spare + 1}` } : undefined}
            className={`relative flex min-h-12 min-w-0 items-center gap-1.5 rounded-xl border px-1.5 text-sm font-bold ${
              isNobody ? 'justify-center' : ''
            } ${isMine ? 'border-gold bg-gold/25 text-gold-soft' : 'border-white/15 bg-white/5 text-ivory'}`}
          >
            {isMine ? (
              <span
                className={`flex shrink-0 items-center justify-center rounded-full bg-gold text-ink ${
                  isNobody ? 'absolute -top-1.5 -right-1.5 h-6 w-6' : 'h-7 w-7 max-[359px]:h-5 max-[359px]:w-5'
                }`}
              >
                <Check aria-hidden className="h-4 w-4" />
              </span>
            ) : (
              !isNobody && <Face seat={seats.seatOf(id)} className="h-7 w-7 max-[359px]:hidden" />
            )}
            <span className={`line-clamp-2 min-w-0 text-left break-words ${perRow === 3 ? 'text-xs leading-tight' : ''}`}>
              {isNobody ? pick(T.voteNobody) : seats.nameOf(id)}
            </span>
          </button>
        );
      })}
    </div>
  );
};
