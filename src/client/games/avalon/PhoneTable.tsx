import React, { useState } from 'react';
import { NotebookPen, ScrollText } from 'lucide-react';
import type { AvalonAction, AvalonPrivateState, AvalonPublicState } from '../../../shared/types/avalon.js';
import type { LocalizedText } from '../../../shared/types/common.js';
import type { RoomPublicState } from '../../../shared/types.js';
import { useI18n } from '../../i18n/useI18n.js';
import { MatchEndActions } from '../../ui/MatchEndActions.js';
import { PhonePlay } from '../../ui/PlayLayout.js';
import type { SeatOf } from '../../ui/useSeats.js';
import type { GameViewProps } from '../viewProps.js';
import { DeckLine, NameTag, QuestCard, QuestMedal, RejectTrack, VoteToken } from './parts.js';
import { phoneControls } from './PhoneControls.js';
import { PhoneEnd } from './PhoneEnd.js';
import { HistorySheet, NotesSheet } from './PhoneSheets.js';
import { RoleCard } from './RoleCard.js';
import {
  TEXT,
  failCountText,
  headline,
  isEndgame,
  list,
  sideNote,
  upcomingLeaders,
  visibleDeadline,
  waitingFor,
  type NameOf,
} from './text.js';
import type { Reveal } from './useReveal.js';

interface PhoneProps {
  room: RoomPublicState;
  pub: AvalonPublicState;
  priv: AvalonPrivateState | null;
  seatOf: SeatOf;
  nameOf: NameOf;
  reveal: Reveal;
  isHost: boolean;
  onEmit: GameViewProps<unknown, unknown>['onEmit'];
  send: (action: AvalonAction) => void;
}

export const PhoneTable: React.FC<PhoneProps> = (props) => {
  const { room, pub, priv, seatOf, nameOf, reveal, isHost, onEmit, send } = props;
  const { pick } = useI18n();
  const [sheet, setSheet] = useState<'history' | 'notes' | null>(null);
  const over = pub.phase === 'game_over';
  const asked = priv !== null && pub.waitingIds.includes(priv.playerId);
  const controls = over ? (
    <MatchEndActions isHost={isHost} onEmit={onEmit} />
  ) : (
    priv && phoneControls({ pub, priv, seatOf, nameOf, send })
  );

  return (
    <PhonePlay
      prompt={pick(over ? pub.winReason : prompt(pub, priv, nameOf, reveal.verdictShown))}
      myTurn={asked}
      deadline={visibleDeadline(pub)}
      paused={room.status === 'paused'}
      controls={controls || undefined}
    >
      {over ? (
        <PhoneEnd pub={pub} seatOf={seatOf} me={priv?.playerId} />
      ) : (
        <>
          <Stage {...props} />
          {priv && <RoleCard pub={pub} priv={priv} seatOf={seatOf} />}
          <div className="velvet-panel space-y-2 p-3 text-xs">
            <p className="text-slate-400">{pick(TEXT.deck)}</p>
            <DeckLine pub={pub} />
          </div>
        </>
      )}
      <div className={`grid gap-3 ${priv && !over ? 'grid-cols-2' : ''}`}>
        <button
          type="button"
          onClick={() => setSheet('history')}
          className="btn-ghost inline-flex min-h-12 items-center justify-center gap-2 text-sm"
        >
          <ScrollText className="h-4 w-4 text-gold" />
          {pick(TEXT.history)}
        </button>
        {priv && !over && (
          <button
            type="button"
            onClick={() => setSheet('notes')}
            className="btn-ghost inline-flex min-h-12 items-center justify-center gap-2 text-sm"
          >
            <NotebookPen className="h-4 w-4 text-gold" />
            {pick(TEXT.notes)}
          </button>
        )}
      </div>
      <HistorySheet open={sheet === 'history'} onClose={() => setSheet(null)} pub={pub} seatOf={seatOf} nameOf={nameOf} />
      {priv && (
        <NotesSheet
          open={sheet === 'notes'}
          onClose={() => setSheet(null)}
          ids={pub.playerIds.filter((id) => id !== priv.playerId)}
          seatOf={seatOf}
          storageKey={`vt_avalon_notes_${room.roomCode}_${room.matchId}`}
        />
      )}
    </PhonePlay>
  );
};

/** What this player should do, or whom the table is waiting for. The same for every role. */
function prompt(
  pub: AvalonPublicState,
  priv: AvalonPrivateState | null,
  nameOf: NameOf,
  verdictShown: boolean,
): LocalizedText {
  const waiting = waitingFor(pub, nameOf) ?? headline(pub, nameOf, verdictShown);
  const me = priv?.playerId;
  if (!me) return waiting;
  if (pub.waitingIds.includes(me)) {
    const size = pub.quests[pub.questIndex].teamSize;
    switch (pub.phase) {
      case 'role_peek':
        return TEXT.peekFirst;
      case 'team_propose':
        return { zh: `你是队长：选 ${size} 个人，边选边聊`, en: `You lead: pick ${size} players and talk it over` };
      case 'team_vote': {
        const team = list(pub.teamIds.map(nameOf));
        return { zh: `让 ${team.zh} 去，同意吗？`, en: `Send ${team.en}?` };
      }
      case 'quest_execute':
        return TEXT.chooseCard;
      case 'lady_peek':
        return { zh: '湖中仙女在你手上，查谁？', en: 'You hold the Lady. Whom will you check?' };
      case 'lady_result':
        return TEXT.readLady;
      case 'assassin_shot':
        return TEXT.assassinPick;
    }
  }
  if (pub.phase === 'team_vote') return TEXT.canChange;
  if (pub.phase === 'quest_execute' && pub.teamIds.includes(me)) {
    return { zh: `${TEXT.cardIn.zh}，${waiting.zh}`, en: `${TEXT.cardIn.en}. ${waiting.en}` };
  }
  return waiting;
}

/** The public table in one panel, for phones and for rooms without a TV. */
const Stage: React.FC<PhoneProps> = ({ pub, seatOf, nameOf, reveal }) => {
  const { pick } = useI18n();
  const note = sideNote(pub, nameOf);
  return (
    <section className="velvet-panel p-3">
      <div className="flex items-start justify-between">
        {pub.quests.map((quest) => (
          <div key={quest.questIndex} className="flex w-1/5 flex-col items-center gap-1">
            <QuestMedal quest={quest} className="h-9 w-9 text-lg" />
            <span
              className={`text-center text-2xs leading-tight ${quest.status === 'fail' ? 'text-rose-300' : 'text-slate-400'}`}
            >
              {quest.teamIds.length > 0
                ? pick(failCountText(quest.failCount))
                : quest.requiredFails > 1 && pick(TEXT.twoFailsShort)}
            </span>
          </div>
        ))}
      </div>
      <div className="mt-2 border-t border-white/10 pt-2">
        <p className="title-display text-lg leading-snug text-ivory" aria-live="polite">
          {pick(headline(pub, nameOf, reveal.verdictShown))}
        </p>
        {note && <p className="mt-0.5 text-xs text-slate-300">{pick(note)}</p>}
        <StageDetail pub={pub} seatOf={seatOf} reveal={reveal} />
      </div>
      {!isEndgame(pub) && (
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-white/10 pt-2 text-2xs text-slate-400">
          <span className="flex items-center gap-2 whitespace-nowrap">
            {pick(TEXT.rejections)}
            <RejectTrack count={pub.rejectTrack} className="text-xs" />
          </span>
          <span className="max-w-full truncate">
            {pick(TEXT.nextLeader)}{' '}
            <span className="text-slate-200">{upcomingLeaders(pub).slice(0, 3).map(nameOf).join(' › ')}</span>
          </span>
        </div>
      )}
    </section>
  );
};

const StageDetail: React.FC<Pick<PhoneProps, 'pub' | 'seatOf' | 'reveal'>> = ({ pub, seatOf, reveal }) => {
  const { pick } = useI18n();
  const { voteResult, questCards } = pub;
  if (voteResult) {
    return (
      <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs">
        {pub.playerIds.map((id) => (
          <div key={id} className="flex items-center justify-between gap-1.5">
            <NameTag seat={seatOf(id)} />
            <VoteToken vote={voteResult.votes[id]} open={reveal.votesOpen} iconOnly className="h-7 w-10 shrink-0 text-sm" />
          </div>
        ))}
      </div>
    );
  }
  if (questCards) {
    return (
      <div className="mt-2 flex justify-center gap-2">
        {questCards.map((card, i) => (
          <QuestCard key={i} card={card} open={i < reveal.cardsOpen} className={`w-14 ${questCards.length > 4 ? 'text-[0.5rem]' : 'text-2xs'}`} />
        ))}
      </div>
    );
  }
  const drafting = pub.phase === 'team_propose';
  if (!drafting && pub.phase !== 'team_vote' && pub.phase !== 'quest_execute') return null;
  const team = drafting ? pub.draftTeamIds : pub.teamIds;
  return (
    <div className="mt-2 flex min-h-7 flex-wrap items-center gap-1.5 text-sm">
      {team.map((id) => (
        <NameTag key={id} seat={seatOf(id)} leader={id === pub.leaderId} className="max-w-[45%]" />
      ))}
      {team.length === 0 && <span className="text-xs text-slate-400">{pick(TEXT.noTeamYet)}</span>}
      {!team.includes(pub.leaderId) && !drafting && (
        <span className="text-xs text-slate-400">
          {pick(TEXT.leader)} {seatOf(pub.leaderId)?.name}
        </span>
      )}
    </div>
  );
};
