import React from 'react';
import { Check } from 'lucide-react';
import { UNDERCOVER_CATEGORIES } from '../../../shared/options/undercover.js';
import {
  clueWidth,
  type UndercoverClue,
  type UndercoverPublicState,
} from '../../../shared/types/undercover.js';
import { useI18n } from '../../i18n/useI18n.js';
import { MatchEndActions } from '../../ui/MatchEndActions.js';
import { TvPlay } from '../../ui/PlayLayout.js';
import type { UndercoverProps } from '../UndercoverView.js';
import { Face } from '../../ui/Face.js';
import { Points } from '../../ui/results.js';
import { useSeats, type Seats } from '../../ui/useSeats.js';
import { ClueText, ROLE_LOOK, RoleCard, outcomeText, roleOf, useWord, votersFor } from './shared.js';
import { ROLE_NAME, T, guessResultText, hiddenText, reasonText, winnerText } from './text.js';

type Pub = UndercoverPublicState;
type TableProps = UndercoverProps & { seats: Seats };

/** Older rounds stay on the phones; on the TV every clue has to be readable from the sofa. */
const MAX_COLUMNS = 5;
/** Longer clues are set a little smaller when the columns are narrow, rather than being cut off. */
const LONG_CLUE = 30;

export const TvTable: React.FC<UndercoverProps> = (props) => {
  const { room, pub, reveal, out } = props;
  const { pick } = useI18n();
  const seats = useSeats(room);
  const showsReveal = ['vote_reveal', 'elimination_reveal', 'guess_reveal'].includes(pub.phase);
  const table = { ...props, seats };

  return (
    <TvPlay
      title={
        pub.phase === 'game_over' && pub.result
          ? pick(reasonText(pub.result))
          : [T.round(pub.round, pub.lastRound), hiddenText(pub), T.category(UNDERCOVER_CATEGORIES[pub.categoryId])]
              .map(pick)
              .join(' · ')
      }
      headline={
        // The clock is drawn larger than its box and reaches to the left.
        <div className="pr-16">
          <Headline {...table} />
        </div>
      }
      deadline={showsReveal ? undefined : pub.phaseDeadline}
      paused={room.status === 'paused'}
    >
      {pub.phase === 'word_peek' ? (
        <WordPeek {...table} />
      ) : pub.phase === 'vote_reveal' ? (
        <Ballots {...table} />
      ) : pub.phase === 'elimination_reveal' && out ? (
        <Spotlight card={<RoleCard role={out.role} open={reveal.flipped} className="h-full" />}>
          <Face seat={seats.seatOf(out.playerId)} className="h-32 w-32" />
          <p className="title-display text-5xl text-ivory">{seats.nameOf(out.playerId)}</p>
          <p className={`title-display text-5xl ${reveal.flipped ? ROLE_LOOK[out.role].text : 'text-slate-500'}`}>
            {reveal.flipped ? pick(ROLE_NAME[out.role]) : '…'}
          </p>
        </Spotlight>
      ) : pub.phase === 'guess_reveal' && pub.guess ? (
        <Spotlight card={<RoleCard role="blank" className="h-full" />}>
          <p className="text-3xl font-black text-ivory">
            {reveal.flipped && pub.guess.text ? pub.guess.text : seats.nameOf(pub.guess.playerId)}
          </p>
          <p className={`title-display text-5xl ${pub.guess.result === 'right' ? 'text-gold-soft' : 'text-slate-300'}`}>
            {reveal.flipped ? pick(guessResultText(pub.guess)) : '…'}
          </p>
        </Spotlight>
      ) : pub.phase === 'game_over' ? (
        <Result {...table} />
      ) : (
        <ClueTable {...table} />
      )}
    </TvPlay>
  );
};

const Headline: React.FC<TableProps> = ({ pub, seats, reveal, out }) => {
  const { pick } = useI18n();
  const name = seats.nameOf;
  switch (pub.phase) {
    case 'word_peek':
      return pick(T.peekTv);
    case 'clue_round': {
      const speaker = pub.currentSpeakerId ?? '';
      const next = pub.speakerIds[pub.speakerIds.indexOf(speaker) + 1];
      return (
        <span className="flex items-center gap-5">
          <Face key={speaker} seat={seats.seatOf(speaker)} ring="border-2 border-gold" className="animate-card-deal h-20 w-20" />
          <span className="min-w-0 truncate pb-1 text-5xl leading-tight text-gold-soft">
            {pick((pub.pkIds ? T.describingPk : T.describing)(name(speaker)))}
          </span>
          {next && <span className="shrink-0 text-lg text-slate-300">{pick(T.next(name(next)))}</span>}
        </span>
      );
    }
    case 'discussion':
      return pick(T.discuss);
    case 'vote_round':
      return pub.pkIds ? `${pick(T.votePk)} ${pub.pkIds.map(name).join(' / ')}` : pick(T.voteNow);
    case 'vote_reveal':
      return pick(reveal.counted && pub.ballots.length ? outcomeText(pub.ballots.at(-1)!, seats) : T.opening);
    case 'elimination_reveal':
      return out && pick((reveal.flipped ? T.wasRole : T.isOut)(name(out.playerId), out.role));
    case 'blank_guess':
      return (
        <>
          {pick(T.guessing(name(pub.guess?.playerId)))}
          <span className="ml-5 text-lg text-slate-300">{pick(T.keepQuiet)}</span>
        </>
      );
    case 'guess_reveal':
      return pick(T.guessed(name(pub.guess?.playerId)));
    case 'game_over':
      return pub.result && <span className="text-5xl text-gold-soft">{pick(winnerText(pub.result))}</span>;
  }
};

const WordPeek: React.FC<TableProps> = ({ pub, seats }) => {
  const { pick } = useI18n();
  return (
    <div className="flex h-full flex-col items-center justify-center gap-10">
      <ul className="flex flex-wrap justify-center gap-x-10 gap-y-8">
        {pub.seatOrder.map((id) => {
          const ready = pub.readyIds.includes(id);
          return (
            <li key={id} className={`w-36 text-center transition-opacity ${ready ? '' : 'opacity-45'}`}>
              <span className="relative inline-block">
                <Face seat={seats.seatOf(id)} className="h-24 w-24" />
                {ready && (
                  <span className="absolute -right-1 -bottom-1 flex h-9 w-9 items-center justify-center rounded-full bg-gold text-ink">
                    <Check aria-hidden className="h-6 w-6" />
                  </span>
                )}
              </span>
              <span className="mt-2 block truncate text-lg font-bold text-ivory">{seats.nameOf(id)}</span>
            </li>
          );
        })}
      </ul>
      <p className="title-display text-2xl text-gold-soft">{pick(T.gameOf(pub))}</p>
    </div>
  );
};

interface Column {
  round: number;
  isPk: boolean;
}

function columnsOf(pub: Pub): Column[] {
  const current = { round: pub.round, isPk: pub.pkIds !== null };
  const columns: Column[] = [];
  for (const { round, isPk } of [...pub.clues, current]) {
    if (!columns.some((c) => c.round === round && c.isPk === isPk)) columns.push({ round, isPk });
  }
  return columns.slice(-MAX_COLUMNS);
}

const ClueTable: React.FC<TableProps> = ({ pub, seats }) => {
  const { pick } = useI18n();
  const columns = columnsOf(pub);
  const voting = pub.phase === 'vote_round';
  const lastVotes = pub.ballots.at(-1)?.votes;
  const extra = voting ? T.voteColumn : lastVotes ? T.lastVote : null;
  // With many rounds the clues need the width more than the names of the voted.
  const crowded = columns.length > 3;
  const roomy = pub.seatOrder.length <= 6 && columns.length <= 3;
  const clueOf = (id: string, column: Column): UndercoverClue | undefined =>
    pub.clues.find((c) => c.playerId === id && c.round === column.round && c.isPk === column.isPk);

  return (
    <div
      className="velvet-panel grid h-full overflow-hidden px-4 pb-2"
      style={{
        gridTemplateColumns: `${crowded ? 12 : 13}rem repeat(${columns.length}, minmax(0, 1fr))${extra ? (crowded ? ' 6.5rem' : ' 10rem') : ''}`,
        gridTemplateRows: `2.25rem repeat(${pub.seatOrder.length}, minmax(0, 7rem))`,
      }}
    >
      <span />
      {columns.map((c) => (
        <span key={`${c.round}${c.isPk}`} className="self-center px-2 text-base font-bold text-gold">
          {pick((c.isPk ? T.pkShort : T.roundShort)(c.round))}
        </span>
      ))}
      {extra && <span className="self-center px-2 whitespace-nowrap text-base font-bold text-gold">{pick(extra)}</span>}

      {pub.seatOrder.map((id) => {
        const role = roleOf(pub, id);
        const speaking = pub.currentSpeakerId === id;
        const tied = pub.pkIds?.includes(id);
        const cell = `flex min-w-0 items-center border-t px-2 ${
          speaking ? 'border-gold/60 bg-gold/20' : tied ? 'border-white/10 bg-rose-500/15' : 'border-white/10'
        }`;
        const dimmed = role ? 'opacity-50' : '';
        return (
          <React.Fragment key={id}>
            <span className={`${cell} gap-3`}>
              <Face seat={seats.seatOf(id)} className={`${roomy ? 'h-14 w-14' : 'h-11 w-11'} ${dimmed}`} />
              <span className="min-w-0">
                <span className={`block truncate font-bold text-ivory ${dimmed} ${roomy ? 'text-xl' : 'text-lg leading-tight'}`}>
                  {seats.nameOf(id)}
                </span>
                {role && (
                  <span className={`block text-base leading-tight ${ROLE_LOOK[role].text}`}>{pick(ROLE_NAME[role])}</span>
                )}
              </span>
            </span>
            {columns.map((c, i) => {
              const clue = clueOf(id, c);
              const small = crowded && clue && clueWidth(clue.text) > LONG_CLUE;
              const size = roomy || columns.length === 1 ? 'text-2xl' : small ? 'text-sm' : 'text-base';
              const now = speaking && i === columns.length - 1;
              return (
                <span key={`${c.round}${c.isPk}`} className={`${cell} ${dimmed}`}>
                  <span
                    key={clue ? 'said' : 'open'}
                    className={`${pub.seatOrder.length > 7 ? 'line-clamp-2' : 'line-clamp-3'} min-w-0 leading-tight break-words ${size} ${clue ? 'animate-card-deal' : ''}`}
                  >
                    {clue && <ClueText clue={clue} />}
                    {now && <span className="animate-pulse text-3xl text-gold-soft">…</span>}
                  </span>
                </span>
              );
            })}
            {extra && (
              <span className={`${cell} gap-2 text-base`}>
                {voting ? <VoteState pub={pub} id={id} /> : lastVotes?.[id] && <VotedFor seats={seats} id={lastVotes[id]} named={!crowded} />}
              </span>
            )}
          </React.Fragment>
        );
      })}
    </div>
  );
};

const VotedFor: React.FC<{ seats: Seats; id: string; named: boolean }> = ({ seats, id, named }) => (
  <>
    <Face seat={seats.seatOf(id)} className="h-9 w-9" />
    {named && <span className="truncate text-slate-200">{seats.nameOf(id)}</span>}
  </>
);

const VoteState: React.FC<{ pub: Pub; id: string }> = ({ pub, id }) => {
  const { pick } = useI18n();
  if (!pub.voterIds.includes(id)) return null;
  return pub.votedIds.includes(id) ? (
    <span className="flex items-center gap-1.5 font-bold text-gold-soft">
      <Check aria-hidden className="h-6 w-6" />
      {pick(T.hasVoted)}
    </span>
  ) : (
    <span className="text-slate-400">{pick(T.thinking)}</span>
  );
};

/** The ballots land one by one next to the player they name. */
const Ballots: React.FC<TableProps> = ({ pub, seats, reveal }) => {
  const { pick } = useI18n();
  const ballots = pub.ballots.at(-1);
  if (!ballots) return null;
  const open = Object.keys(ballots.votes).slice(0, reveal.opened);
  const targets = pub.pkIds ?? pub.aliveIds;
  return (
    <div className="flex h-full flex-col justify-center gap-3">
      <ul className="grid min-h-0 flex-1 content-center gap-2" style={{ gridAutoRows: 'minmax(0, 6rem)' }}>
        {targets.map((id) => {
          const voters = votersFor(ballots, id).filter((v) => open.includes(v));
          const top = reveal.counted && (ballots.eliminatedId === id || ballots.tiedIds.includes(id));
          return (
            <li
              key={id}
              className={`flex min-h-0 items-center gap-4 rounded-2xl border px-4 transition-colors duration-500 ${
                top ? 'border-rose-400 bg-rose-950/80' : 'border-gold/25 bg-panel/90'
              }`}
            >
              <Face seat={seats.seatOf(id)} className="h-12 w-12" />
              <span className="w-44 shrink-0 truncate text-xl font-bold text-ivory">{seats.nameOf(id)}</span>
              <span className="flex min-w-0 flex-1 gap-2">
                {voters.map((v) => (
                  <span
                    key={v}
                    className="animate-card-deal flex min-w-0 items-center gap-2 rounded-full border border-gold/40 bg-black/40 py-1 pr-3 pl-1"
                  >
                    <Face seat={seats.seatOf(v)} className="h-9 w-9" />
                    <span className="truncate text-base text-ivory">{seats.nameOf(v)}</span>
                  </span>
                ))}
              </span>
              <span className={`title-display w-14 shrink-0 text-right text-4xl tabular-nums ${voters.length ? 'text-gold-soft' : 'text-slate-600'}`}>
                {voters.length}
              </span>
            </li>
          );
        })}
      </ul>
      <p className="min-h-7 text-center text-lg text-slate-300">
        {reveal.counted && ballots.abstainedIds.length > 0 && pick(T.abstained(ballots.abstainedIds.map(seats.nameOf)))}
      </p>
    </div>
  );
};

const Spotlight: React.FC<{ card: React.ReactNode; children: React.ReactNode }> = ({ card, children }) => (
  <div className="flex h-full items-center justify-center gap-16">
    <div className="h-[92%]">{card}</div>
    <div className="flex w-[26rem] flex-col items-start gap-6">{children}</div>
  </div>
);

const Result: React.FC<TableProps> = ({ pub, seats, isHost, onEmit }) => {
  const { pick } = useI18n();
  const say = useWord();
  const { result, guess } = pub;
  if (!result) return null;
  const perRow = pub.seatOrder.length > 5 ? Math.ceil(pub.seatOrder.length / 2) : pub.seatOrder.length;
  return (
    <div className="flex h-full flex-col gap-4">
      <div className="grid shrink-0 grid-cols-2 gap-6">
        {(['civilian', 'undercover'] as const).map((role) => {
          const word = say(role === 'civilian' ? result.civilianWord : result.undercoverWord);
          return (
            <div key={role} className={`rounded-2xl border-2 bg-panel/90 px-6 py-3 ${ROLE_LOOK[role].border}`}>
              <p className={`text-lg ${ROLE_LOOK[role].text}`}>{pick(T.wordOf(role))}</p>
              <p className="flex items-baseline gap-4 leading-tight font-bold text-slate-400">
                <span className={`font-black text-ivory ${clueWidth(word.main) > 16 ? 'text-2xl' : 'text-4xl'}`}>
                  {word.main}
                </span>
                <span className="text-lg">{word.other}</span>
              </p>
            </div>
          );
        })}
      </div>
      <ul
        className="grid min-h-0 flex-1 gap-3"
        style={{ gridTemplateColumns: `repeat(${perRow}, minmax(0, 1fr))`, gridAutoRows: 'minmax(0, 1fr)' }}
      >
        {pub.seatOrder.map((id) => {
          const role = result.roles[id];
          return (
            <li
              key={id}
              className={`flex min-h-0 items-center gap-4 overflow-hidden rounded-2xl border bg-panel/90 pr-3 ${ROLE_LOOK[role].border}`}
            >
              <img
                src={`/images/roles/${role}.webp`}
                alt=""
                className="h-full w-[38%] max-w-60 shrink-0 object-cover object-[50%_20%]"
              />
              <div className="min-w-0">
                <p className="truncate text-xl font-bold text-ivory">{seats.nameOf(id)}</p>
                <p className={`text-lg ${ROLE_LOOK[role].text}`}>{pick(ROLE_NAME[role])}</p>
                <Points value={result.points[id]} className="text-lg" />
              </div>
            </li>
          );
        })}
      </ul>
      {guess?.text && (
        <p className="text-center text-lg text-slate-300">{pick(T.blankGuessed(seats.nameOf(guess.playerId), guess.text))}</p>
      )}
      <MatchEndActions isHost={isHost} onEmit={onEmit} />
    </div>
  );
};
