import React from 'react';
import { Check, ChevronRight, Crown, Droplets, Hourglass, Shield } from 'lucide-react';
import type { AvalonPublicState } from '../../../shared/types/avalon.js';
import type { RoomPublicState } from '../../../shared/types.js';
import { useI18n } from '../../i18n/useI18n.js';
import { TvPlay } from '../../ui/PlayLayout.js';
import { Face } from '../../ui/Face.js';
import type { SeatOf, Seats } from '../../ui/useSeats.js';
import type { GameViewProps } from '../viewProps.js';
import { DeckLine, NameTag, QuestCard, QuestMedal, RejectTrack, VoteToken } from './parts.js';
import {
  TEXT,
  failCountText,
  headline,
  isEndgame,
  isTeamPhase,
  questName,
  sideNote,
  upcomingLeaders,
  visibleDeadline,
  waitingFor,
  type NameOf,
} from './text.js';
import { TvEnd } from './TvEnd.js';
import type { Reveal } from './useReveal.js';

interface TableProps {
  room: RoomPublicState;
  pub: AvalonPublicState;
  seatOf: SeatOf;
  nameOf: NameOf;
  reveal: Reveal;
  isHost: boolean;
  onEmit: GameViewProps<unknown, unknown>['onEmit'];
}

export const TvTable: React.FC<TableProps> = (props) => {
  const { room, pub, nameOf, reveal, isHost, onEmit } = props;
  const { pick } = useI18n();
  const over = pub.phase === 'game_over';
  const note = sideNote(pub, nameOf);
  const waiting = waitingFor(pub, nameOf, 4);
  const showsCards = pub.phase === 'quest_reveal' || pub.phase === 'quest_result';
  return (
    <TvPlay
      title={pick(over ? note : isEndgame(pub) ? TEXT.lastStrike : questName(pub.questIndex))}
      headline={pick(headline(pub, nameOf, reveal.verdictShown))}
      deadline={visibleDeadline(pub)}
      paused={room.status === 'paused'}
    >
      {over ? (
        <TvEnd pub={pub} seatOf={props.seatOf} nameOf={nameOf} isHost={isHost} onEmit={onEmit} />
      ) : (
        <div className="flex h-full flex-col gap-4">
          <div className="flex min-h-0 flex-1 gap-6">
            <div className="flex min-w-0 flex-1 flex-col">
              {showsCards ? <CardRow {...props} /> : <Seats {...props} />}
              <div className="flex h-18 flex-col items-center justify-end gap-1 text-xl">
                {!showsCards && note && <span className="max-w-full truncate text-slate-200">{pick(note)}</span>}
                {waiting && (
                  <span className="flex max-w-full items-center gap-3 font-bold text-gold-soft">
                    <Hourglass className="h-5 w-5 shrink-0 text-gold" />
                    <span className="truncate">{pick(waiting)}</span>
                  </span>
                )}
              </div>
            </div>
            <QuestLog {...props} />
          </div>
          <BottomLine {...props} />
        </div>
      )}
    </TvPlay>
  );
};

/** The whole table in seat order: who leads, who is on the team, who is still thinking. */
const Seats: React.FC<TableProps> = ({ pub, seatOf, reveal }) => {
  const { pick } = useI18n();
  const ids = pub.playerIds;
  const columns = ids.length > 8 ? 5 : ids.length > 6 ? 4 : ids.length === 5 ? 5 : 3;
  const endgame = isEndgame(pub);
  const named = pub.phase === 'team_propose' ? pub.draftTeamIds : pub.teamIds;
  const team = isTeamPhase(pub) ? named : [];
  const inspected = pub.phase === 'lady_result' ? pub.lady?.holderId : undefined;
  const asksEveryone = pub.phase === 'role_peek' || pub.phase === 'team_vote';

  return (
    <div
      className="grid min-h-0 flex-1 content-evenly justify-items-center gap-x-2 gap-y-2"
      style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
    >
      {ids.map((id) => {
        const seat = seatOf(id);
        const onTeam = team.includes(id);
        const aimed = pub.assassinTargetId === id;
        const lit = onTeam || id === inspected || (endgame && id === pub.assassinId);
        const asked = asksEveryone || (pub.phase === 'quest_execute' && onTeam);
        const done = asked && !pub.waitingIds.includes(id);
        const aside = pub.phase === 'quest_execute' && !onTeam;
        return (
          <div key={id} className={`flex w-full flex-col items-center gap-1.5 ${aside ? 'opacity-45' : ''}`}>
            <div className="relative">
              <Face
                seat={seat}
                ring={`border-4 ${
                  aimed
                    ? 'border-rose-400 shadow-[0_0_2.5rem_rgb(225_29_72/0.6)]'
                    : lit
                      ? 'border-gold shadow-[0_0_2rem_rgb(212_175_55/0.5)]'
                      : 'border-white/20'
                }`}
                className={`${ids.length === 5 ? 'h-36 w-36' : 'h-26 w-26'} transition-all duration-300`}
              />
              {id === pub.leaderId && !endgame && (
                <span className="absolute -top-2 left-1/2 flex -translate-x-1/2 items-center gap-1 rounded-full bg-gold px-2.5 py-0.5 text-base font-black whitespace-nowrap text-ink shadow-lg">
                  <Crown className="h-4 w-4" />
                  {pick(TEXT.leader)}
                </span>
              )}
              {onTeam && (
                <span className="absolute -right-2 bottom-0 flex h-9 w-9 items-center justify-center rounded-full border-2 border-gold bg-ink text-gold">
                  <Shield className="h-5 w-5" />
                </span>
              )}
              {pub.lady?.holderId === id && (
                <span className="absolute bottom-0 -left-2 flex h-9 w-9 items-center justify-center rounded-full border-2 border-sky-200/80 bg-ink text-sky-200">
                  <Droplets className="h-5 w-5" />
                </span>
              )}
            </div>
            <div className="flex max-w-full items-center gap-1.5 px-1.5 text-xl leading-tight font-bold text-ivory">
              <span className="truncate">{seat?.name}</span>
            </div>
            <div className="flex h-9 items-center text-base">
              {pub.voteResult ? (
                <VoteToken vote={pub.voteResult.votes[id]} open={reveal.votesOpen} className="h-9 w-31" />
              ) : (
                asked && (
                  <span className={`flex items-center gap-1.5 ${done ? 'text-gold-soft' : 'text-slate-400'}`}>
                    {done ? <Check className="h-5 w-5" strokeWidth={3} /> : <Hourglass className="h-4 w-4" />}
                    {pick(done ? TEXT.done : TEXT.thinking)}
                  </span>
                )
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};

/** The quest cards, turned over one by one. They are shuffled, so the team stands apart from them. */
const CardRow: React.FC<TableProps> = ({ pub, seatOf, reveal }) => {
  const { pick } = useI18n();
  const cards = pub.questCards ?? [];
  const quest = pub.quests[pub.questIndex];
  const announced = pub.phase === 'quest_result';
  return (
    <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-6">
      <div className="flex justify-center gap-4">
        {cards.map((card, i) => (
          <QuestCard key={i} card={card} open={i < reveal.cardsOpen} className={`text-xl ${cards.length > 4 ? 'w-34' : 'w-40'}`} />
        ))}
      </div>
      <div className="title-display h-12 text-3xl leading-tight">
        {announced && (
          <span className={quest.status === 'success' ? 'text-gold-soft' : 'text-rose-300'}>
            {pick(failCountText(quest.failCount))}
          </span>
        )}
      </div>
      <div className="flex flex-wrap justify-center gap-3 text-xl">
        {pub.teamIds.map((id) => (
          <NameTag key={id} seat={seatOf(id)} leader={id === pub.leaderId} />
        ))}
      </div>
    </div>
  );
};

const QuestLog: React.FC<TableProps> = ({ pub, seatOf }) => {
  const { pick } = useI18n();
  return (
    <div className="velvet-panel flex w-[26rem] shrink-0 flex-col justify-around px-4 py-2">
      {pub.quests.map((quest) => {
        const played = quest.teamIds.length > 0;
        const active = quest.status === 'active';
        return (
          <div key={quest.questIndex} className="flex items-center gap-4">
            <QuestMedal quest={quest} className="h-14 w-14 text-2xl" />
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-2 text-base">
                <span className={`font-bold ${active ? 'text-gold-soft' : 'text-slate-200'}`}>
                  {pick(questName(quest.questIndex))}
                </span>
                <span className={quest.status === 'fail' ? 'font-bold text-rose-300' : 'text-slate-300'}>
                  {played
                    ? pick(failCountText(quest.failCount))
                    : quest.requiredFails > 1
                      ? pick(TEXT.twoFails)
                      : active && pick(TEXT.current)}
                </span>
              </div>
              {played && (
                <div className="mt-1 flex flex-wrap gap-1.5 text-base">
                  {quest.teamIds.map((id) => (
                    <NameTag
                      key={id}
                      seat={seatOf(id)}
                      className={pub.playerIds.length > 7 ? 'max-w-[6.2rem]' : 'max-w-[9rem]'}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};

const BottomLine: React.FC<TableProps> = ({ pub, seatOf }) => {
  const { pick } = useI18n();
  const label = 'text-base text-slate-400 whitespace-nowrap';
  return (
    <div className="flex h-14 items-center gap-8 border-t border-gold/25 pt-2 text-base leading-tight">
      {!isEndgame(pub) && (
        <>
          <span className="flex items-center gap-3">
            <span className={label}>{pick(TEXT.rejections)}</span>
            <RejectTrack count={pub.rejectTrack} className="text-xl" />
          </span>
          <span className="flex shrink-0 items-center gap-1.5">
            <span className={`${label} mr-1.5`}>{pick(TEXT.nextLeaders)}</span>
            {upcomingLeaders(pub)
              .slice(0, 3)
              .map((id, i) => (
                <React.Fragment key={id}>
                  {i > 0 && <ChevronRight className="h-4 w-4 shrink-0 text-slate-500" />}
                  <NameTag seat={seatOf(id)} className="max-w-28" />
                </React.Fragment>
              ))}
          </span>
        </>
      )}
      <span className="ml-auto flex min-w-0 justify-end text-right">
        <DeckLine pub={pub} />
      </span>
    </div>
  );
};
