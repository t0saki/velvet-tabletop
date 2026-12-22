import React from 'react';
import { Check } from 'lucide-react';
import { UNDERCOVER_CATEGORIES } from '../../../shared/options/undercover.js';
import type { LocalizedText } from '../../../shared/types/common.js';
import type {
  UndercoverBallots,
  UndercoverEliminated,
  UndercoverPrivateState,
  UndercoverPublicState,
} from '../../../shared/types/undercover.js';
import { PrivacyPeekCard } from '../../components/PrivacyPeekCard.js';
import { useI18n } from '../../i18n/useI18n.js';
import { MatchEndActions } from '../../ui/MatchEndActions.js';
import { PhonePlay } from '../../ui/PlayLayout.js';
import type { UndercoverProps } from '../UndercoverView.js';
import { Face } from '../../ui/Face.js';
import { Points } from '../../ui/results.js';
import { useSeats, type Seats } from '../../ui/useSeats.js';
import { ClueForm, DiscussControls, GuessForm, VoteGrid } from './PhoneControls.js';
import { ClueText, ROLE_LOOK, RoleCard, outcomeText, roleOf, useWord, votersFor } from './shared.js';
import type { Reveal } from './useReveal.js';
import { ROLE_NAME, T, guessResultText, hiddenText, reasonText, winnerText } from './text.js';

type Pub = UndercoverPublicState;

interface Dock {
  prompt: LocalizedText;
  myTurn?: boolean;
  controls?: React.ReactNode;
}

/** Only from public facts and whose phone this is, never from the word on it. */
function dockFor(props: UndercoverProps, seats: Seats): Dock {
  const { pub, priv, isHost, onAction, onEmit, reveal, out } = props;
  const me = priv?.playerId;
  const isAlive = me !== undefined && pub.aliveIds.includes(me);
  const ballots = pub.ballots.at(-1);

  switch (pub.phase) {
    case 'word_peek': {
      const missing = pub.seatOrder.filter((id) => !pub.readyIds.includes(id));
      if (!me || pub.readyIds.includes(me)) return { prompt: T.waitingFor(missing.map(seats.nameOf)) };
      return {
        prompt: T.peekNow,
        myTurn: true,
        controls: (
          <button type="button" onClick={() => void onAction({ type: 'ready' })} className="btn-gold min-h-12 w-full text-sm">
            <PeekLabel />
          </button>
        ),
      };
    }
    case 'clue_round': {
      if (me && pub.currentSpeakerId === me) {
        return {
          prompt: pub.pkIds ? T.yourPkClue : T.yourClue,
          myTurn: true,
          controls: <ClueForm key={pub.clues.length} {...props} />,
        };
      }
      return { prompt: (pub.pkIds ? T.describingPk : T.describing)(seats.nameOf(pub.currentSpeakerId)) };
    }
    case 'discussion':
      return {
        prompt: T.discuss,
        controls: isHost || isAlive ? <DiscussControls {...props} /> : undefined,
      };
    case 'vote_round': {
      const done = pub.votedIds.length;
      const all = pub.voterIds.length;
      if (!me || !pub.voterIds.includes(me)) {
        return { prompt: isAlive ? T.tiedCannotVote : T.waitVotes(done, all) };
      }
      return {
        prompt: done === all ? T.allVoted : priv?.myVote ? T.voted(done, all) : pub.pkIds ? T.votePk : T.voteNow,
        myTurn: !priv?.myVote,
        controls: <VoteGrid {...props} seats={seats} />,
      };
    }
    case 'vote_reveal':
      return { prompt: reveal.counted && ballots ? outcomeText(ballots, seats) : T.opening };
    case 'elimination_reveal':
      if (!out) return { prompt: T.opening };
      if (out.playerId === me) return { prompt: T.youAreOut };
      return { prompt: (reveal.flipped ? T.wasRole : T.isOut)(seats.nameOf(out.playerId), out.role) };
    case 'blank_guess':
      return pub.guess?.playerId === me
        ? { prompt: T.guessNow, myTurn: true, controls: <GuessForm {...props} /> }
        : { prompt: T.guessing(seats.nameOf(pub.guess?.playerId)) };
    case 'guess_reveal':
      return { prompt: reveal.flipped && pub.guess ? guessResultText(pub.guess) : T.guessed(seats.nameOf(pub.guess?.playerId)) };
    case 'game_over':
      return {
        prompt: pub.result ? winnerText(pub.result) : T.opening,
        controls: <MatchEndActions isHost={isHost} onEmit={onEmit} />,
      };
  }
}

const PeekLabel = () => <>{useI18n().pick(T.remembered)}</>;

export const PhoneTable: React.FC<UndercoverProps> = (props) => {
  const { room, pub, priv, reveal, out } = props;
  const { pick } = useI18n();
  const seats = useSeats(room);
  const dock = dockFor(props, seats);
  const showsReveal = ['vote_reveal', 'elimination_reveal', 'guess_reveal'].includes(pub.phase);
  const latest = pub.ballots.at(-1);

  const word = priv && pub.phase !== 'game_over' && <WordCard key="word" priv={priv} />;
  const clues = pub.phase !== 'word_peek' && <ClueList key="clues" pub={pub} seats={seats} me={priv?.playerId} />;
  // While people compare clues, those come first; before and during a turn it is the word.
  const comparing = ['discussion', 'vote_round', 'blank_guess'].includes(pub.phase) || showsReveal;

  return (
    <PhonePlay
      prompt={pick(dock.prompt)}
      myTurn={dock.myTurn}
      deadline={showsReveal ? undefined : pub.phaseDeadline}
      paused={room.status === 'paused'}
      controls={dock.controls}
    >
      {pub.phase !== 'game_over' && (
        <p className="text-center text-xs text-balance text-slate-300">
          {(pub.phase === 'word_peek'
            ? [T.category(UNDERCOVER_CATEGORIES[pub.categoryId])]
            : [T.round(pub.round, pub.lastRound), hiddenText(pub), UNDERCOVER_CATEGORIES[pub.categoryId]]
          )
            .map(pick)
            .join(' · ')}
        </p>
      )}
      {pub.phase === 'vote_reveal' && latest && (
        <BallotBoard ballots={latest} pub={pub} seats={seats} reveal={reveal} />
      )}
      {out && <OutCard out={out} seats={seats} open={reveal.flipped} />}
      {pub.phase === 'guess_reveal' && <GuessCard {...props} seats={seats} />}
      {pub.phase === 'game_over' && <Result pub={pub} seats={seats} />}
      {comparing ? [clues, word] : [word, clues]}
      {pub.phase === 'word_peek' && <ReadyRow pub={pub} seats={seats} />}
      <PastVotes pub={pub} seats={seats} />
    </PhonePlay>
  );
};

const WordCard: React.FC<{ priv: UndercoverPrivateState }> = ({ priv }) => {
  const { pick } = useI18n();
  const say = useWord();
  const word = priv.word && say(priv.word);
  return (
    <PrivacyPeekCard title={pick(T.yourWord)}>
      <div className="text-center">
        <p className={`font-black text-gold-soft ${word ? 'text-3xl' : 'text-xl'}`}>
          {word ? word.main : pick(T.youAreBlank)}
        </p>
        {word?.other && <p className="mt-0.5 text-sm text-slate-300">{word.other}</p>}
        <p className="mt-2 text-xs leading-relaxed text-balance text-slate-300">{pick(word ? T.nobodyKnows : T.blankHelp)}</p>
      </div>
    </PrivacyPeekCard>
  );
};

const ReadyRow: React.FC<{ pub: Pub; seats: Seats }> = ({ pub, seats }) => {
  const { pick } = useI18n();
  return (
    <section className="velvet-panel p-3">
      <p className="mb-2 text-center text-sm text-balance font-bold text-ivory">{pick(T.gameOf(pub))}</p>
      <ul className="flex flex-wrap justify-center gap-2">
        {pub.seatOrder.map((id) => {
          const ready = pub.readyIds.includes(id);
          return (
            <li key={id} className={`w-[calc(20%-0.4rem)] text-center ${ready ? '' : 'opacity-50'}`}>
              <span className="relative inline-block">
                <Face seat={seats.seatOf(id)} className="h-10 w-10" />
                {ready && (
                  <span className="absolute -right-1 -bottom-1 flex h-4.5 w-4.5 items-center justify-center rounded-full bg-gold text-ink">
                    <Check aria-hidden className="h-3 w-3" />
                  </span>
                )}
              </span>
              <span className="block truncate text-2xs text-slate-200">{seats.nameOf(id)}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
};

const RoleTag: React.FC<{ pub: Pub; id: string }> = ({ pub, id }) => {
  const { pick } = useI18n();
  const role = roleOf(pub, id);
  if (!role) return null;
  return (
    <span className={`mt-1 inline-block rounded-full border px-1.5 text-2xs font-bold ${ROLE_LOOK[role].border} ${ROLE_LOOK[role].text}`}>
      {pick(ROLE_NAME[role])}
    </span>
  );
};

const ClueList: React.FC<{ pub: Pub; seats: Seats; me?: string }> = ({ pub, seats, me }) => {
  const { pick } = useI18n();
  const cluesOf = (id: string) => pub.clues.filter((c) => c.playerId === id);
  const rows = pub.seatOrder.filter((id) => cluesOf(id).length > 0 || pub.currentSpeakerId === id);
  return (
    <section className="velvet-panel p-3">
      <h2 className="mb-1 text-sm font-bold text-gold-soft">{pick(T.clues)}</h2>
      <ul className="divide-y divide-white/10">
        {rows.map((id) => {
          const speaking = pub.currentSpeakerId === id;
          const isOut = !pub.aliveIds.includes(id) && pub.phase !== 'game_over';
          return (
            <li
              key={id}
              className={`flex items-start gap-2 py-1.5 ${speaking ? '-mx-2 rounded-xl bg-gold/15 px-2' : ''} ${isOut ? 'opacity-55' : ''}`}
            >
              <div className="w-[6.25rem] shrink-0 text-xs font-bold text-slate-300">
                <p className="flex items-center gap-2">
                  <Face seat={seats.seatOf(id)} className="h-7 w-7" />
                  <span className="truncate">{id === me ? pick(T.you) : seats.nameOf(id)}</span>
                </p>
                <RoleTag pub={pub} id={id} />
              </div>
              <div className="min-w-0 flex-1 pt-1">
                {cluesOf(id).map((clue, i) => (
                  <p key={i} className="flex gap-1.5 text-sm leading-snug">
                    {(pub.round > 1 || pub.pkIds) && (
                      <span className="w-5 shrink-0 text-xs leading-5 text-slate-400 tabular-nums">
                        {clue.round}
                        {clue.isPk && '+'}
                      </span>
                    )}
                    <span className="min-w-0 break-words">
                      <ClueText clue={clue} />
                    </span>
                  </p>
                ))}
                {speaking && <p className="animate-pulse text-sm text-gold-soft">…</p>}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
};

/** Who voted for whom. With `reveal`, the ballots are still being opened. */
const BallotBoard: React.FC<{ ballots: UndercoverBallots; pub: Pub; seats: Seats; reveal?: Reveal }> = ({
  ballots,
  pub,
  seats,
  reveal,
}) => {
  const { pick } = useI18n();
  const open = Object.keys(ballots.votes).slice(0, reveal?.opened);
  const targets = pub.seatOrder.filter((id) => votersFor(ballots, id).some((v) => open.includes(v)));
  const counted = !reveal || reveal.counted;
  return (
    <div className={reveal ? 'velvet-panel min-h-40 p-3' : ''}>
      <ul className="space-y-2">
        {targets.map((id) => {
          const voters = votersFor(ballots, id).filter((v) => open.includes(v));
          const top = counted && (ballots.eliminatedId === id || ballots.tiedIds.includes(id));
          return (
            <li key={id} className="flex items-start gap-2 text-sm">
              <span className={`w-24 shrink-0 truncate font-bold ${top ? 'text-rose-300' : 'text-ivory'}`}>
                {seats.nameOf(id)}
              </span>
              <span className="w-8 shrink-0 text-right font-bold text-gold-soft tabular-nums">{pick(T.votes(voters.length))}</span>
              <span className="min-w-0 flex-1 text-slate-300">
                {voters.map((v) => (
                  <span key={v} className={`mr-2 inline-block ${reveal ? 'animate-card-deal' : ''}`}>
                    {seats.nameOf(v)}
                  </span>
                ))}
              </span>
            </li>
          );
        })}
      </ul>
      {counted && ballots.abstainedIds.length > 0 && (
        <p className="mt-2 text-xs text-slate-400">{pick(T.abstained(ballots.abstainedIds.map(seats.nameOf)))}</p>
      )}
    </div>
  );
};

const PastVotes: React.FC<{ pub: Pub; seats: Seats }> = ({ pub, seats }) => {
  const { pick } = useI18n();
  const past = pub.phase === 'vote_reveal' ? pub.ballots.slice(0, -1) : pub.ballots;
  if (past.length === 0) return null;
  return (
    <section className="velvet-panel space-y-3 p-3">
      <h2 className="text-sm font-bold text-gold-soft">{pick(T.ballots)}</h2>
      {past.toReversed().map((b) => (
        <div key={`${b.round}-${b.isPk}`}>
          <p className="mb-1 text-xs text-slate-400">
            {pick((b.isPk ? T.pkShort : T.roundShort)(b.round))} · {pick(outcomeText(b, seats))}
          </p>
          <BallotBoard ballots={b} pub={pub} seats={seats} />
        </div>
      ))}
    </section>
  );
};

const OutCard: React.FC<{ out: UndercoverEliminated; seats: Seats; open: boolean }> = ({ out, seats, open }) => {
  const { pick } = useI18n();
  return (
    <section className="velvet-panel flex flex-col items-center gap-3 p-4 text-center">
      <RoleCard role={out.role} open={open} className="h-60" />
      <p className="title-display text-xl text-ivory">
        {pick((open ? T.wasRole : T.isOut)(seats.nameOf(out.playerId), out.role))}
      </p>
    </section>
  );
};

const GuessCard: React.FC<UndercoverProps & { seats: Seats }> = ({ pub, priv, reveal, seats }) => {
  const { pick } = useI18n();
  const { guess } = pub;
  if (!guess) return null;
  return (
    <section className="velvet-panel flex flex-col items-center gap-3 p-4 text-center">
      <RoleCard role="blank" className="h-44" />
      <p className="title-display text-2xl text-gold-soft">
        {pick(reveal.flipped ? guessResultText(guess) : T.guessed(seats.nameOf(guess.playerId)))}
      </p>
      {reveal.flipped && guess.text && <p className="text-xl font-black text-ivory">{guess.text}</p>}
      {priv?.myGuess && !guess.text && <p className="text-sm text-slate-300">{pick(T.youGuessed(priv.myGuess))}</p>}
    </section>
  );
};

const Result: React.FC<{ pub: Pub; seats: Seats }> = ({ pub, seats }) => {
  const { pick } = useI18n();
  const say = useWord();
  const { result, guess } = pub;
  if (!result) return null;
  return (
    <section className="velvet-panel space-y-4 p-4 text-center">
      <div>
        <h1 className="title-display text-3xl text-balance text-gold-soft">{pick(winnerText(result))}</h1>
        <p className="mt-1 text-sm text-slate-300">{pick(reasonText(result))}</p>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {(['civilian', 'undercover'] as const).map((role) => {
          const word = say(role === 'civilian' ? result.civilianWord : result.undercoverWord);
          return (
            <div key={role} className={`rounded-xl border bg-black/30 p-2.5 ${ROLE_LOOK[role].border}`}>
              <p className={`text-xs ${ROLE_LOOK[role].text}`}>{pick(T.wordOf(role))}</p>
              <p className="text-lg leading-tight font-black break-words text-ivory">{word.main}</p>
              <p className="text-xs break-words text-slate-400">{word.other}</p>
            </div>
          );
        })}
      </div>
      {guess?.text && <p className="text-sm text-slate-300">{pick(T.blankGuessed(seats.nameOf(guess.playerId), guess.text))}</p>}
      <ul className="grid grid-cols-3 gap-2" aria-label={pick(T.everyone)}>
        {pub.seatOrder.map((id) => {
          const role = result.roles[id];
          return (
            <li key={id} className={`min-w-0 overflow-hidden rounded-xl border bg-black/30 pb-1.5 ${ROLE_LOOK[role].border}`}>
              <img src={`/images/roles/${role}.webp`} alt="" className="h-16 w-full object-cover object-[50%_22%]" />
              <p className="mt-1 truncate px-1 text-xs font-bold text-ivory">{seats.nameOf(id)}</p>
              <p className={`text-xs ${ROLE_LOOK[role].text}`}>
                {pick(ROLE_NAME[role])}
                <Points value={result.points[id]} className="ml-1" />
              </p>
            </li>
          );
        })}
      </ul>
    </section>
  );
};
