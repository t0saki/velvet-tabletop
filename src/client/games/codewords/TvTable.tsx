import React from 'react';
import type { CodewordsPublicState, CodewordsTeam } from '../../../shared/types/codewords.js';
import type { RoomPublicState } from '../../../shared/types.js';
import { useI18n } from '../../i18n/useI18n.js';
import { MatchEndActions } from '../../ui/MatchEndActions.js';
import { TvPlay } from '../../ui/PlayLayout.js';
import { Face } from '../../ui/Face.js';
import { Points } from '../../ui/results.js';
import { useSeats } from '../../ui/useSeats.js';
import type { GameViewProps } from '../viewProps.js';
import {
  CaptainMark,
  OWNER_LOOK,
  StopVotes,
  activeClue,
  captainRing,
  endingText,
  lastEndText,
  pointersAt,
  revealText,
  useWords,
} from './shared.js';
import { WordCard } from './WordCard.js';

const TEXT = {
  left: { zh: '张还没找到', en: 'cards to find' },
};

const TeamPanel: React.FC<{ room: RoomPublicState; pub: CodewordsPublicState; team: CodewordsTeam }> = ({
  room,
  pub,
  team,
}) => {
  const { pick } = useI18n();
  const { seatOf } = useSeats(room);
  const look = OWNER_LOOK[team];
  const { memberIds, captainId } = pub.teams[team];
  const active = pub.phase === 'game_over' ? pub.winner === team : pub.turn === team;
  return (
    <aside
      className={`flex w-40 shrink-0 flex-col items-center rounded-3xl border-2 px-2 py-4 transition-opacity duration-500 ${look.panel} ${
        active ? 'shadow-[0_0_2.5rem_-0.5rem_rgb(212_175_55/0.6)]' : 'opacity-70'
      }`}
    >
      <div className={`title-display flex items-center gap-2 text-xl ${look.text}`}>
        <look.Icon className="h-5 w-5" />
        {pick(look.name)}
      </div>
      <div className="text-6xl leading-tight font-black tabular-nums text-ivory">{pub.remaining[team]}</div>
      <div className="text-sm text-slate-300">{pick(TEXT.left)}</div>
      <ul className="mt-4 flex min-h-0 w-full flex-1 flex-col justify-evenly">
        {memberIds.map((id) => {
          const seat = seatOf(id);
          return (
            <li key={id} className="flex items-center gap-2">
              <Face seat={seat} ring={captainRing(id === captainId)} className="h-11 w-11" />
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1 text-base leading-tight">
                  <span className="truncate">{seat?.name}</span>
                  {id === captainId && <CaptainMark className="h-4 w-4" />}
                </span>
                <Points value={pub.points?.[id]} className="block text-base leading-tight" />
              </span>
            </li>
          );
        })}
      </ul>
    </aside>
  );
};

const isAssassinShown = (pub: CodewordsPublicState): boolean =>
  pub.phase === 'reveal' && pub.lastTurned !== undefined && pub.cards[pub.lastTurned.card].owner === 'assassin';

const Headline: React.FC<{ room: RoomPublicState; pub: CodewordsPublicState }> = ({ room, pub }) => {
  const { pick } = useI18n();
  const { word } = useWords(room);
  const { seatOf } = useSeats(room);
  const look = OWNER_LOOK[pub.turn];
  const clue = activeClue(pub);

  if (pub.phase === 'game_over') {
    const { title, reason } = endingText(pub);
    return (
      <span className="flex items-baseline gap-6">
        <span className="text-6xl text-gold-soft">{pick(title)}</span>
        <span className="text-2xl">{pick(reason)}</span>
      </span>
    );
  }
  if (!clue) {
    const captain = seatOf(pub.teams[pub.turn].captainId)?.name ?? '';
    return (
      <span className="flex h-16 items-center gap-6">
        <span className="text-4xl">
          <span className={look.text}>{pick(look.name)}</span>{' '}
          {pick({ zh: `队长 ${captain} 正在想提示`, en: `captain ${captain} is thinking of a clue` })}
        </span>
        {pub.lastEnd && <span className="text-xl text-slate-300">{pick(lastEndText(pub))}</span>}
      </span>
    );
  }
  if (isAssassinShown(pub)) {
    return (
      <span className="flex h-16 items-center gap-6">
        <OWNER_LOOK.assassin.Icon className="h-14 w-14 shrink-0 text-rose-300" />
        <span className="text-6xl text-rose-200">{pick(revealText(pub))}</span>
      </span>
    );
  }
  const asking = pub.phase === 'guess';
  const text = word(clue.word);
  // The clock beside the headline is drawn larger than the room it takes.
  return (
    <span className="flex h-16 items-center gap-6 pr-14">
      <look.Icon className={`h-12 w-12 shrink-0 ${look.text}`} />
      <span
        className={`font-sans leading-none font-black whitespace-nowrap text-gold-soft ${text.length > 14 ? 'text-4xl' : text.length > 10 ? 'text-5xl' : 'text-6xl'}`}
      >
        {text} · {clue.count}
      </span>
      <span className="min-w-0 flex-1 truncate text-3xl leading-normal">
        {asking
          ? pick({ zh: `还能翻 ${pub.guessesLeft} 张`, en: `up to ${pub.guessesLeft} more` })
          : pick(revealText(pub))}
      </span>
      {asking && (
        <span className="text-2xl">
          <StopVotes room={room} pub={pub} large />
        </span>
      )}
    </span>
  );
};

export const TvTable: React.FC<GameViewProps<CodewordsPublicState, unknown> & { title: string }> = ({
  room,
  pub,
  title,
  isHost,
  onEmit,
}) => {
  const { word } = useWords(room);
  // Everything else steps back while a card is being turned, and stays back for the assassin.
  const inQuestion = pub.phase === 'turning' || isAssassinShown(pub) ? pub.lastTurned?.card : undefined;
  return (
    <TvPlay
      title={title}
      headline={<Headline room={room} pub={pub} />}
      deadline={pub.phase === 'clue' || pub.phase === 'guess' ? pub.phaseDeadline : undefined}
      paused={room.status === 'paused'}
    >
      <div className="flex h-full flex-col gap-4">
        <div className="flex min-h-0 flex-1 gap-5">
          <TeamPanel room={room} pub={pub} team="ruby" />
          <div className="grid min-w-0 flex-1 auto-rows-fr grid-cols-5 gap-3">
            {pub.cards.map((card, i) => (
              <WordCard
                key={i}
                large
                card={card}
                word={word(card.word)}
                keyOwner={card.turned ? undefined : card.owner}
                pointers={pointersAt(room, pub, i)}
                spotlight={pub.phase !== 'game_over' && pub.lastTurned?.card === i}
                faded={inQuestion !== undefined && inQuestion !== i}
              />
            ))}
          </div>
          <TeamPanel room={room} pub={pub} team="sapphire" />
        </div>
        {pub.phase === 'game_over' && <MatchEndActions isHost={isHost} onEmit={onEmit} />}
      </div>
    </TvPlay>
  );
};
