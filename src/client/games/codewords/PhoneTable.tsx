import React, { useRef } from 'react';
import type {
  CodewordsOwner,
  CodewordsPrivateState,
  CodewordsPublicState,
  CodewordsTeam,
} from '../../../shared/types/codewords.js';
import type { RoomPublicState } from '../../../shared/types.js';
import { soundEngine } from '../../audio/soundEngine.js';
import { useI18n } from '../../i18n/useI18n.js';
import { MatchEndActions } from '../../ui/MatchEndActions.js';
import { PhonePlay } from '../../ui/PlayLayout.js';
import { Face } from '../../ui/Face.js';
import { Points, pointsEach } from '../../ui/results.js';
import { useSeats, type SeatOf } from '../../ui/useSeats.js';
import type { GameViewProps } from '../viewProps.js';
import { KeyControls, useKeyCover } from './CaptainKey.js';
import { ClueForm } from './ClueForm.js';
import { GuessControls } from './GuessControls.js';
import {
  CaptainMark,
  OWNER_LOOK,
  StopVotes,
  TEAMS,
  activeClue,
  endingText,
  lastEndText,
  pointersAt,
  revealText,
  useWords,
} from './shared.js';
import { WordCard } from './WordCard.js';

const TEXT = {
  thinking: { zh: '队长在想提示', en: 'Captain is thinking' },
  history: { zh: '给过的提示', en: 'Clues so far' },
  yourClue: { zh: '轮到你给提示：一个词，几张卡', en: 'Your clue: a word and a number' },
  pickCard: { zh: '和队友商量，点一张卡', en: 'Talk it over and tap a card' },
  yourTeamGuesses: { zh: '队友在猜，别说话也别给眼色', en: 'Your team is guessing. No hints, no faces' },
};

/** Tapping your card again takes your finger off it, unless it was just a nervous double tap. */
const DOUBLE_TAP_MS = 600;

const TeamScore: React.FC<{ pub: CodewordsPublicState; team: CodewordsTeam }> = ({ pub, team }) => {
  const { pick } = useI18n();
  const look = OWNER_LOOK[team];
  const active = pub.phase !== 'game_over' && pub.turn === team;
  return (
    <div
      className={`flex w-16 shrink-0 flex-col items-center justify-center rounded-xl border ${look.panel} ${
        active ? '' : 'opacity-60'
      }`}
    >
      <span className={`text-2xs font-bold ${look.text}`}>{pick(look.name)}</span>
      <span className="flex items-center gap-1 text-xl leading-tight font-black tabular-nums text-ivory">
        <look.Icon aria-hidden className={`h-4 w-4 ${look.text}`} />
        {pub.remaining[team]}
      </span>
    </div>
  );
};

const Scoreboard: React.FC<{ room: RoomPublicState; pub: CodewordsPublicState }> = ({ room, pub }) => {
  const { pick } = useI18n();
  const { word, translation } = useWords(room);
  const clue = activeClue(pub);
  const look = OWNER_LOOK[pub.turn];
  // The whole team wins the same.
  const prize = Object.values(pub.points ?? {})[0];
  return (
    <div className="flex h-14 gap-2">
      <TeamScore pub={pub} team="ruby" />
      <div className="flex min-w-0 flex-1 flex-col items-center justify-center text-center" aria-live="polite">
        {clue ? (
          <>
            <p
              className={`flex max-w-full gap-1.5 leading-tight font-black text-gold-soft ${
                word(clue.word).length > 12 ? 'text-sm' : 'text-xl'
              }`}
            >
              <span className="truncate">{word(clue.word)}</span>
              <span className="shrink-0">· {clue.count}</span>
            </p>
            <p className={`max-w-full truncate text-2xs ${look.text}`}>
              {translation(clue.word) && `${translation(clue.word)} · `}
              {pick(
                pub.guessesLeft > 0
                  ? { zh: `${look.name.zh}还能翻 ${pub.guessesLeft} 张`, en: `${look.name.en}: up to ${pub.guessesLeft} more` }
                  : { zh: `${look.name.zh}这轮结束`, en: `${look.name.en}: turn over` },
              )}
            </p>
          </>
        ) : pub.phase === 'game_over' ? (
          <>
            <p className="title-display text-lg leading-tight text-gold-soft">{pick(endingText(pub).title)}</p>
            {prize && <p className="text-xs font-bold text-gold-soft">{pick(pointsEach(prize))}</p>}
          </>
        ) : (
          <>
            <p className={`text-sm font-bold ${look.text}`}>
              {pick(look.name)} · {pick(TEXT.thinking)}
            </p>
            {pub.lastEnd && <p className="max-w-full truncate text-2xs text-slate-300">{pick(lastEndText(pub))}</p>}
          </>
        )}
      </div>
      <TeamScore pub={pub} team="sapphire" />
    </div>
  );
};

const Board: React.FC<{
  room: RoomPublicState;
  pub: CodewordsPublicState;
  colours?: CodewordsOwner[];
  myTarget?: number;
  compact: boolean;
  onTap?: (card: number) => void;
}> = ({ room, pub, colours, myTarget, compact, onTap }) => {
  const { word, translation } = useWords(room);
  return (
    <div className={`-mx-1 grid auto-rows-fr grid-cols-5 gap-1.5 ${compact ? 'h-[17rem] [@media(max-height:600px)]:h-[12.5rem]' : 'h-[19rem]'}`}>
      {pub.cards.map((card, i) => (
        <WordCard
          key={i}
          card={card}
          word={word(card.word)}
          translation={translation(card.word)}
          keyOwner={card.turned ? undefined : (colours?.[i] ?? card.owner)}
          pointers={pointersAt(room, pub, i)}
          spotlight={pub.lastTurned?.card === i && pub.phase !== 'game_over'}
          mine={myTarget === i}
          onTap={onTap && !card.turned ? () => onTap(i) : undefined}
        />
      ))}
    </div>
  );
};

const ClueHistory: React.FC<{ room: RoomPublicState; pub: CodewordsPublicState }> = ({ room, pub }) => {
  const { pick } = useI18n();
  const { word } = useWords(room);
  if (pub.clues.length === 0) return null;
  return (
    <section className="velvet-panel p-4">
      <h3 className="text-sm font-bold text-gold">{pick(TEXT.history)}</h3>
      <ul className="mt-2 space-y-2">
        {pub.clues
          .map((clue, i) => {
            const look = OWNER_LOOK[clue.team];
            return (
              <li key={i} className="flex flex-wrap items-center gap-1.5 text-sm">
                <look.Icon aria-label={pick(look.name)} className={`h-4 w-4 ${look.text}`} />
                <span className="mr-1 font-bold">
                  {word(clue.word)} · {clue.count}
                </span>
                {clue.cards.map((card) => {
                  const { owner, word: name } = pub.cards[card];
                  return (
                    <span key={card} className={`rounded-md border px-1.5 py-0.5 text-xs ${owner ? OWNER_LOOK[owner].face : ''}`}>
                      {word(name)}
                    </span>
                  );
                })}
              </li>
            );
          })
          .reverse()}
      </ul>
    </section>
  );
};

const TeamRow: React.FC<{ pub: CodewordsPublicState; seatOf: SeatOf; team: CodewordsTeam }> = ({
  pub,
  seatOf,
  team,
}) => {
  const { pick } = useI18n();
  const look = OWNER_LOOK[team];
  return (
    <div className="flex items-start gap-2 text-sm">
      <look.Icon aria-label={pick(look.name)} className={`mt-1.5 h-4 w-4 shrink-0 ${look.text}`} />
      <ul className="flex flex-wrap gap-x-3 gap-y-1">
        {pub.teams[team].memberIds.map((id) => (
          <li key={id} className="flex min-h-7 items-center gap-1.5">
            <Face seat={seatOf(id)} className="h-6 w-6" />
            <span>{seatOf(id)?.name}</span>
            {id === pub.teams[team].captainId && <CaptainMark className="h-3.5 w-3.5" />}
            <Points value={pub.points?.[id]} className="text-xs" />
          </li>
        ))}
      </ul>
    </div>
  );
};

export const PhoneTable: React.FC<GameViewProps<CodewordsPublicState, CodewordsPrivateState>> = ({
  room,
  pub,
  priv,
  isHost,
  onAction,
  onEmit,
}) => {
  const { pick } = useI18n();
  const { word } = useWords(room);
  const { seatOf } = useSeats(room);
  const cover = useKeyCover();

  const paused = room.status === 'paused';
  const me = priv?.playerId;
  const turnTeam = pub.teams[pub.turn];
  const turnName = OWNER_LOOK[pub.turn].name;
  const isCaptain = TEAMS.some((team) => pub.teams[team].captainId === me);
  const over = pub.phase === 'game_over';
  const givesClue = pub.phase === 'clue' && turnTeam.captainId === me;
  const guesses = pub.phase === 'guess' && !isCaptain && me !== undefined && turnTeam.memberIds.includes(me);
  const myTarget = pub.pointers.find((p) => p.playerId === me)?.target;

  const point = (target: number | 'stop' | null) => {
    soundEngine.playSfx('buttonTap');
    soundEngine.haptic();
    void onAction({ type: 'point', target });
  };

  const lastTap = useRef(0);
  const tapCard = (card: number) => {
    const isDoubleTap = Date.now() - lastTap.current < DOUBLE_TAP_MS;
    lastTap.current = Date.now();
    if (card !== myTarget) point(card);
    else if (!isDoubleTap) point(null);
  };

  const prompt = () => {
    if (over) return pick(endingText(pub).reason);
    if (givesClue) return pick(TEXT.yourClue);
    if (guesses) {
      return (
        <>
          {pick(TEXT.pickCard)} <StopVotes room={room} pub={pub} />
        </>
      );
    }
    if (pub.phase === 'clue') {
      const name = seatOf(turnTeam.captainId)?.name ?? '';
      return pick({ zh: `等${turnName.zh}队长 ${name} 给提示`, en: `Waiting for ${turnName.en}’s captain, ${name}` });
    }
    if (pub.phase !== 'guess') return pick(revealText(pub));
    if (turnTeam.captainId === me) return pick(TEXT.yourTeamGuesses);
    return pick({ zh: `${turnName.zh}在猜，先别出声`, en: `${turnName.en} is guessing. Keep quiet` });
  };

  const controls = () => {
    if (over) return <MatchEndActions isHost={isHost} onEmit={onEmit} />;
    if (givesClue) {
      return <ClueForm pub={pub} onGive={(text, count) => void onAction({ type: 'give_clue', word: text, count })} />;
    }
    if (!guesses) return undefined;
    return (
      <GuessControls
        pub={pub}
        myId={me}
        word={(card) => word(pub.cards[card].word)}
        onPoint={point}
        onConfirm={(target) => void onAction({ type: 'confirm', target })}
      />
    );
  };

  return (
    <PhonePlay
      prompt={prompt()}
      myTurn={givesClue || guesses}
      deadline={pub.phase === 'clue' || pub.phase === 'guess' ? pub.phaseDeadline : undefined}
      paused={paused}
      controls={controls()}
    >
      <Scoreboard room={room} pub={pub} />
      <Board
        room={room}
        pub={pub}
        colours={cover.open ? priv?.key : undefined}
        myTarget={typeof myTarget === 'number' ? myTarget : undefined}
        compact={isCaptain && !over}
        onTap={guesses && !paused ? tapCard : undefined}
      />
      {isCaptain && !over && <KeyControls cover={cover} />}
      <ClueHistory room={room} pub={pub} />
      <section className="velvet-panel space-y-2 p-4">
        {TEAMS.map((team) => (
          <TeamRow key={team} pub={pub} seatOf={seatOf} team={team} />
        ))}
      </section>
    </PhonePlay>
  );
};
