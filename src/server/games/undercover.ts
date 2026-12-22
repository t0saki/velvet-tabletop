import type { LocalizedText } from '../../shared/types/common.js';
import type { Language, PlayerSeat } from '../../shared/types.js';
import {
  ELIMINATION,
  GUESS_REVEAL,
  MAX_CLUE_WIDTH,
  ballotTimeline,
  clueWidth,
  discussionIds,
  majorityOf,
  type UndercoverBallots,
  type UndercoverClue,
  type UndercoverEliminated,
  type UndercoverGuess,
  type UndercoverOptions,
  type UndercoverPhase,
  type UndercoverPrivateState,
  type UndercoverPublicState,
  type UndercoverResult,
  type UndercoverRole,
  type UndercoverSide,
} from '../../shared/types/undercover.js';
import { chooseClue, chooseGuess, chooseVote } from '../data/undercoverBots.js';
import { cleanLine, containsWord, isRightGuess } from '../data/undercoverText.js';
import { UNDERCOVER_WORD_PAIRS, type UndercoverWord } from '../data/undercoverWords.js';
import { pickOne, randomInt, shuffle } from '../lib/random.js';
import type { GameDefinition, GameStep, GameStepResult, MatchContext } from './engine.js';

const PEEK_MS = 45_000;
const VOTE_MS = 45_000;
/** Once every ballot is in, the last voter still gets a moment to change their mind. */
const LAST_CHANGE_MS = 2_500;
const GUESS_MS = 40_000;
/** Speeches in the extra round after a tie are short. */
const PK_SECONDS = 25;
/** An AI waits this long before it speaks, so that the clue before it can be read. */
const BOT_CLUE_MS = 4_000;

const ABSTAIN = 'abstain';

export interface UndercoverState {
  options: UndercoverOptions;
  language: Language;
  phase: UndercoverPhase;
  phaseDeadline?: number;
  round: number;
  lastRound: number;
  categoryId: string;
  civilianWord: UndercoverWord;
  undercoverWord: UndercoverWord;
  seatOrder: string[];
  roles: Record<string, UndercoverRole>;
  aliveIds: string[];
  eliminated: UndercoverEliminated[];
  readyIds: string[];
  /** Opened the last normal round; the next one starts with the seat after. */
  starterId: string;
  speakerIds: string[];
  currentSpeakerId: string | null;
  turnStartedAt: number;
  clues: UndercoverClue[];
  readyToVoteIds: string[];
  pkIds: string[] | null;
  /** A player id or ABSTAIN. */
  votes: Record<string, string>;
  ballots: UndercoverBallots[];
  guess: (UndercoverGuess & { text: string }) | null;
  result: UndercoverResult | null;
}

export type UndercoverAction =
  | { type: 'ready' }
  /** `turn` is the number of clues on the table, so that a late second tap changes nothing. */
  | { type: 'submit_clue'; turn: number; clue: string }
  | { type: 'spoken_clue'; turn: number }
  | { type: 'ready_to_vote'; ready: boolean }
  | { type: 'start_vote' }
  /** `ballot` is the number of votes held before; `targetId` null abstains. */
  | { type: 'cast_vote'; ballot: number; targetId: string | null }
  | { type: 'guess_word'; guess: string };

type Step = GameStep<UndercoverState>;
type StepResult = GameStepResult<UndercoverState>;

const refuse = (state: UndercoverState, zh: string, en: string): StepResult => ({
  state,
  error: { zh, en },
});

// ---------------------------------------------------------------- setup

/** What people see of a word; the rest is for the AI players and the guess. */
const onCard = ({ zh, en }: UndercoverWord): LocalizedText => ({ zh, en });

/** Sensible numbers for a table of this size, found by simulation. */
function defaultHidden(players: number): { undercover: number; blank: number } {
  if (players <= 5) return { undercover: 1, blank: 0 };
  if (players <= 7) return { undercover: 1, blank: 1 };
  return { undercover: 2, blank: 1 };
}

/** The hidden players are always fewer than half, or they would have won before the first vote. */
function hiddenCount(players: number, options: UndercoverOptions) {
  const auto = defaultHidden(players);
  const most = Math.floor((players - 1) / 2);
  const undercover = Math.min(options.undercovers || auto.undercover, most);
  const wantsBlank = options.blank === 'auto' ? auto.blank > 0 : options.blank === 'on';
  return { undercover, blank: wantsBlank && undercover < most ? 1 : 0 };
}

/** The more people are hiding, the more votes the civilians get; also found by simulation. */
const lastRoundFor = (hidden: number) => (hidden === 1 ? 2 : Math.min(5, hidden + 2));

function drawPair(categoryId: string, usedContent: readonly string[]) {
  const inCategory = UNDERCOVER_WORD_PAIRS.filter((p) => p.categoryId === categoryId);
  const pool = inCategory.length > 0 ? inCategory : UNDERCOVER_WORD_PAIRS;
  const fresh = pool.filter((p) => !usedContent.includes(p.id));
  if (fresh.length > 0) return pickOne(fresh);
  // Everything has been played: take one from the older half.
  const oldestFirst = [...pool].sort((a, b) => usedContent.lastIndexOf(a.id) - usedContent.lastIndexOf(b.id));
  return pickOne(oldestFirst.slice(0, Math.ceil(oldestFirst.length / 2)));
}

// ---------------------------------------------------------------- clues

const seatedFrom = (order: string[], startId: string): string[] => {
  const at = Math.max(0, order.indexOf(startId));
  return [...order.slice(at), ...order.slice(0, at)];
};

function giveTurn(state: UndercoverState, now: number): UndercoverState {
  const seconds = state.pkIds
    ? Math.min(PK_SECONDS, state.options.clueSeconds)
    : state.options.clueSeconds;
  return { ...state, turnStartedAt: now, phaseDeadline: now + seconds * 1_000 };
}

function startClues(state: UndercoverState, now: number, speakerIds: string[]): UndercoverState {
  return giveTurn(
    {
      ...state,
      phase: 'clue_round',
      speakerIds,
      currentSpeakerId: speakerIds[0],
      readyToVoteIds: [],
      votes: {},
    },
    now,
  );
}

function startFirstRound(state: UndercoverState, now: number): Step {
  // A Blank with nothing to listen to first would be found out at once.
  const starterId = pickOne(state.seatOrder.filter((id) => state.roles[id] !== 'blank'));
  return {
    state: startClues({ ...state, starterId }, now, seatedFrom(state.seatOrder, starterId)),
    sfx: 'cardFlip',
  };
}

function startNextRound(state: UndercoverState, now: number): Step {
  // By seat, never by role: who starts must not tell anybody anything.
  const isAlive = (id: string) => state.aliveIds.includes(id);
  const starterId = seatedFrom(state.seatOrder, state.starterId).slice(1).find(isAlive) ?? state.aliveIds[0];
  const speakers = seatedFrom(state.seatOrder, starterId).filter(isAlive);
  return {
    state: startClues({ ...state, round: state.round + 1, pkIds: null, starterId }, now, speakers),
    sfx: 'cardSlide',
  };
}

function addClue(
  state: UndercoverState,
  now: number,
  said: Pick<UndercoverClue, 'kind' | 'text'>,
): Step {
  const { currentSpeakerId, speakerIds, round, pkIds } = state;
  if (!currentSpeakerId) return { state };
  const clue = { round, isPk: pkIds !== null, playerId: currentSpeakerId, ...said };
  const next = { ...state, clues: [...state.clues, clue] };
  const nextSpeaker = speakerIds[speakerIds.indexOf(currentSpeakerId) + 1];
  if (nextSpeaker) {
    return { state: giveTurn({ ...next, currentSpeakerId: nextSpeaker }, now), sfx: 'buttonTap' };
  }
  const done = { ...next, currentSpeakerId: null };
  if (pkIds) return startVote(done, now);
  return {
    state: {
      ...done,
      phase: 'discussion',
      phaseDeadline: now + state.options.discussSeconds * 1_000,
    },
    voiceClip: 'undercover_discuss',
    sfx: 'gavelBang',
  };
}

// ---------------------------------------------------------------- vote

function startVote(state: UndercoverState, now: number): Step {
  return {
    state: { ...state, phase: 'vote_round', votes: {}, phaseDeadline: now + VOTE_MS },
    voiceClip: state.pkIds ? undefined : 'undercover_vote',
    sfx: 'gavelBang',
  };
}

const candidates = (state: UndercoverState): string[] => state.pkIds ?? state.aliveIds;

/** In the extra round the tied players do not vote, unless there is nobody else. */
function voters(state: UndercoverState): string[] {
  const { pkIds, aliveIds } = state;
  const others = aliveIds.filter((id) => !pkIds?.includes(id));
  return others.length > 0 ? others : aliveIds;
}

function countVotes(state: UndercoverState): UndercoverBallots {
  const voterIds = voters(state);
  const votes = Object.fromEntries(
    voterIds.filter((id) => (state.votes[id] ?? ABSTAIN) !== ABSTAIN).map((id) => [id, state.votes[id]]),
  );
  const tally = (id: string) => Object.values(votes).filter((v) => v === id).length;
  const most = Math.max(...candidates(state).map(tally));
  const top = most > 0 ? candidates(state).filter((id) => tally(id) === most) : [];
  return {
    round: state.round,
    isPk: state.pkIds !== null,
    votes,
    abstainedIds: voterIds.filter((id) => !(id in votes)),
    eliminatedId: top.length === 1 ? top[0] : null,
    tiedIds: top.length > 1 ? top : [],
  };
}

function openBallots(state: UndercoverState, now: number): Step {
  const ballots = countVotes(state);
  const { totalMs } = ballotTimeline(Object.keys(ballots.votes).length);
  return {
    state: {
      ...state,
      phase: 'vote_reveal',
      ballots: [...state.ballots, ballots],
      phaseDeadline: now + totalMs,
    },
    sfx: 'cardSlide',
  };
}

function afterBallots(state: UndercoverState, now: number): Step {
  const { eliminatedId, tiedIds, isPk } = state.ballots[state.ballots.length - 1];
  if (eliminatedId) {
    const out = { playerId: eliminatedId, role: state.roles[eliminatedId], round: state.round };
    return {
      state: {
        ...state,
        phase: 'elimination_reveal',
        aliveIds: state.aliveIds.filter((id) => id !== eliminatedId),
        eliminated: [...state.eliminated, out],
        phaseDeadline: now + ELIMINATION.totalMs,
      },
      sfx: 'revealDrum',
    };
  }
  if (tiedIds.length > 1 && !isPk) {
    return {
      state: startClues({ ...state, pkIds: tiedIds }, now, tiedIds),
      voiceClip: 'undercover_pk',
      sfx: 'gavelBang',
    };
  }
  return settle(state, now);
}

// ---------------------------------------------------------------- the Blank's guess

function afterElimination(state: UndercoverState, now: number): Step {
  const out = state.eliminated[state.eliminated.length - 1];
  return out.role === 'blank' ? startGuess(state, now, out.playerId) : settle(state, now);
}

function startGuess(state: UndercoverState, now: number, playerId: string): Step {
  return {
    state: {
      ...state,
      phase: 'blank_guess',
      guess: { playerId, result: 'pending', text: '' },
      phaseDeadline: now + GUESS_MS,
    },
    voiceClip: 'undercover_guess',
    sfx: 'gavelBang',
  };
}

function closeGuess(state: UndercoverState, now: number, text: string): Step {
  if (!state.guess) return settle(state, now);
  const right = isRightGuess(text, state.civilianWord);
  const result = !text ? 'timeout' : right ? 'right' : 'wrong';
  return {
    state: {
      ...state,
      phase: 'guess_reveal',
      guess: { ...state.guess, result, text },
      phaseDeadline: now + GUESS_REVEAL.totalMs,
    },
    sfx: 'revealDrum',
  };
}

// ---------------------------------------------------------------- end

function endMatch(
  state: UndercoverState,
  winner: UndercoverSide,
  reason: UndercoverResult['reason'],
): Step {
  const { roles, seatOrder, aliveIds } = state;
  const points: Record<string, number> = {};
  for (const id of seatOrder) {
    const role = roles[id];
    if (winner === 'civilians' && role === 'civilian') points[id] = 2;
    if (winner === 'undercover' && role === 'undercover') points[id] = 3;
    // A Blank who is still there when the undercovers win has fooled everybody too.
    if (winner === 'undercover' && role === 'blank' && aliveIds.includes(id)) points[id] = 2;
    if (winner === 'blank' && role === 'blank') points[id] = 3;
  }
  const voiceClip = { civilians: 'civilians_win', undercover: 'undercover_wins', blank: 'blank_wins' }[winner];
  return {
    state: {
      ...state,
      phase: 'game_over',
      phaseDeadline: undefined,
      currentSpeakerId: null,
      result: {
        winner,
        reason,
        winnerIds: Object.keys(points),
        points,
        roles,
        civilianWord: onCard(state.civilianWord),
        undercoverWord: onCard(state.undercoverWord),
      },
    },
    voiceClip,
    sfx: 'victoryFanfare',
    scoreDeltas: points,
  };
}

/** After every vote: has somebody won, or does the next round start? */
function settle(state: UndercoverState, now: number): Step {
  if (state.guess?.result === 'right') return endMatch(state, 'blank', 'guessed');
  const alive = (role: UndercoverRole) => state.aliveIds.filter((id) => state.roles[id] === role);
  const undercovers = alive('undercover').length;
  if (undercovers === 0) {
    const [blankId] = alive('blank');
    return blankId && !state.guess ? startGuess(state, now, blankId) : endMatch(state, 'civilians', 'all_found');
  }
  if (undercovers >= alive('civilian').length) return endMatch(state, 'undercover', 'outnumbered');
  if (state.round >= state.lastRound) return endMatch(state, 'undercover', 'last_round');
  return startNextRound(state, now);
}

/** The clock ran out, or the host skips: go on without whoever is missing. */
function moveOn(state: UndercoverState, now: number): Step {
  switch (state.phase) {
    case 'word_peek':
      return startFirstRound(state, now);
    case 'clue_round':
      return addClue(state, now, { kind: 'timeout', text: '' });
    case 'discussion':
      return startVote(state, now);
    case 'vote_round':
      return openBallots(state, now);
    case 'vote_reveal':
      return afterBallots(state, now);
    case 'elimination_reveal':
      return afterElimination(state, now);
    case 'blank_guess':
      return closeGuess(state, now, '');
    case 'guess_reveal':
      return settle(state, now);
    case 'game_over':
      return { state };
  }
}

// ---------------------------------------------------------------- what players send

type Raw = { type: string } & Record<string, unknown>;

const wordOf = (state: UndercoverState, id: string): UndercoverWord | null => {
  const role = state.roles[id];
  if (role === 'blank') return null;
  return role === 'undercover' ? state.undercoverWord : state.civilianWord;
};

function takeClue(state: UndercoverState, actorId: string, action: Raw, now: number): StepResult {
  if (state.phase !== 'clue_round' || action.turn !== state.clues.length) return { state };
  if (actorId !== state.currentSpeakerId) return refuse(state, '还没轮到你', 'It is not your turn yet');
  if (action.type === 'spoken_clue') return addClue(state, now, { kind: 'spoken', text: '' });

  const text = cleanLine(action.clue);
  if (!text) return refuse(state, '先写一句，或者直接说出来', 'Write something, or say it out loud');
  if (clueWidth(text) > MAX_CLUE_WIDTH) return refuse(state, '太长了，短一点', 'Too long, make it shorter');
  const own = wordOf(state, actorId);
  if (own && containsWord(text, own)) {
    return refuse(state, '不能说出自己的词，换个说法', 'That gives your word away. Put it differently.');
  }
  return addClue(state, now, { kind: 'text', text });
}

function takeReadyToVote(
  state: UndercoverState,
  actorId: string,
  action: Raw,
  seats: PlayerSeat[],
  now: number,
): Step {
  if (state.phase !== 'discussion' || !state.aliveIds.includes(actorId)) return { state };
  if (typeof action.ready !== 'boolean') return { state };
  const others = state.readyToVoteIds.filter((id) => id !== actorId);
  const readyToVoteIds = action.ready ? [...others, actorId] : others;
  const next = { ...state, readyToVoteIds };
  const counting = discussionIds(state.aliveIds, seats);
  const agreed = counting.filter((id) => readyToVoteIds.includes(id)).length;
  return agreed >= majorityOf(counting.length) ? startVote(next, now) : { state: next };
}

function takeVote(state: UndercoverState, actorId: string, action: Raw, now: number): StepResult {
  if (state.phase !== 'vote_round' || action.ballot !== state.ballots.length) return { state };
  const voterIds = voters(state);
  if (!voterIds.includes(actorId)) return refuse(state, '这一轮你不投票', 'You do not vote this time');
  const { targetId } = action;
  if (targetId !== null) {
    if (targetId === actorId) return refuse(state, '不能投自己', 'You cannot vote for yourself');
    if (typeof targetId !== 'string' || !candidates(state).includes(targetId)) {
      return refuse(state, '不能投这个人', 'You cannot vote for that player');
    }
  }
  const before = state.votes[actorId];
  const votes = { ...state.votes, [actorId]: targetId ?? ABSTAIN };
  const allIn = voterIds.every((id) => votes[id]);
  const phaseDeadline = allIn
    ? Math.min(state.phaseDeadline ?? Infinity, now + LAST_CHANGE_MS)
    : state.phaseDeadline;
  return { state: { ...state, votes, phaseDeadline }, sfx: before ? undefined : 'buttonTap' };
}

function takeGuess(state: UndercoverState, actorId: string, action: Raw, now: number): StepResult {
  if (state.phase !== 'blank_guess' || state.guess?.playerId !== actorId) return { state };
  const text = cleanLine(action.guess);
  if (!text) return refuse(state, '先写下你猜的词', 'Write down your guess first');
  if (clueWidth(text) > MAX_CLUE_WIDTH) return refuse(state, '只猜一个词', 'One word only');
  return closeGuess(state, now, text);
}

export const undercoverGame: GameDefinition<
  UndercoverState,
  UndercoverOptions,
  UndercoverPublicState,
  UndercoverPrivateState,
  UndercoverAction
> = {
  id: 'undercover',
  minPlayers: 3,
  maxPlayers: 10,
  defaultOptions: {
    category: 'all',
    undercovers: 0,
    blank: 'auto',
    clueSeconds: 30,
    discussSeconds: 90,
  },

  createInitialState(seats, rawOptions, context?: MatchContext) {
    const options = { ...this.defaultOptions, ...rawOptions };
    const pair = drawPair(options.category, context?.usedContent ?? []);
    const [civilianWord, undercoverWord] = randomInt(2) ? pair.words : [...pair.words].reverse();
    const seatOrder = seats.map((s) => s.id);
    const hidden = hiddenCount(seatOrder.length, options);
    const deck = seatOrder.map((_, i): UndercoverRole => {
      if (i < hidden.undercover) return 'undercover';
      return i < hidden.undercover + hidden.blank ? 'blank' : 'civilian';
    });
    const dealt = shuffle(deck);
    return {
      state: {
        options,
        language: context?.language ?? 'zh',
        phase: 'word_peek',
        phaseDeadline: Date.now() + PEEK_MS,
        round: 1,
        lastRound: lastRoundFor(hidden.undercover + hidden.blank),
        categoryId: pair.categoryId,
        civilianWord,
        undercoverWord,
        seatOrder,
        roles: Object.fromEntries(seatOrder.map((id, i) => [id, dealt[i]])),
        aliveIds: seatOrder,
        eliminated: [],
        readyIds: [],
        starterId: seatOrder[0],
        speakerIds: [],
        currentSpeakerId: null,
        turnStartedAt: 0,
        clues: [],
        readyToVoteIds: [],
        pkIds: null,
        votes: {},
        ballots: [],
        guess: null,
        result: null,
      },
      voiceClip: 'game_starting',
      usedContent: [pair.id],
    };
  },

  applyAction(state, actorId, action, seats): StepResult {
    const now = Date.now();
    if (!state.seatOrder.includes(actorId)) return { state };
    const raw = action as Raw;
    switch (raw.type) {
      case 'ready': {
        if (state.phase !== 'word_peek' || state.readyIds.includes(actorId)) return { state };
        const next = { ...state, readyIds: [...state.readyIds, actorId] };
        const everyone = next.readyIds.length === state.seatOrder.length;
        return everyone ? startFirstRound(next, now) : { state: next, sfx: 'buttonTap' };
      }
      case 'submit_clue':
      case 'spoken_clue':
        return takeClue(state, actorId, raw, now);
      case 'ready_to_vote':
        return takeReadyToVote(state, actorId, raw, seats, now);
      case 'start_vote': {
        if (state.phase !== 'discussion') return { state };
        const isHost = seats.some((s) => s.id === actorId && s.isHost);
        return isHost ? startVote(state, now) : refuse(state, '只有房主可以', 'Only the host can do that');
      }
      case 'cast_vote':
        return takeVote(state, actorId, raw, now);
      case 'guess_word':
        return takeGuess(state, actorId, raw, now);
      default:
        return { state };
    }
  },

  onTick(state, now) {
    if (!state.phaseDeadline || now < state.phaseDeadline) return null;
    return moveOn(state, now);
  },

  forceSkipCurrent: (state) => moveOn(state, Date.now()),

  shiftDeadlines: (state, deltaMs) => ({
    ...state,
    turnStartedAt: state.turnStartedAt + deltaMs,
    phaseDeadline: state.phaseDeadline && state.phaseDeadline + deltaMs,
  }),

  projectPublic(state) {
    const voting = state.phase === 'vote_round';
    const { guess } = state;
    const showGuess = guess && (guess.result === 'right' || state.phase === 'game_over');
    const count = (role: UndercoverRole) => state.seatOrder.filter((id) => state.roles[id] === role).length;
    return {
      phase: state.phase,
      phaseDeadline: state.phaseDeadline,
      round: state.round,
      lastRound: state.lastRound,
      categoryId: state.categoryId,
      hidden: { undercover: count('undercover'), blank: count('blank') },
      seatOrder: state.seatOrder,
      aliveIds: state.aliveIds,
      eliminated: state.eliminated,
      readyIds: state.readyIds,
      speakerIds: state.speakerIds,
      currentSpeakerId: state.currentSpeakerId,
      clues: state.clues,
      readyToVoteIds: state.readyToVoteIds,
      pkIds: state.pkIds,
      voterIds: voting ? voters(state) : [],
      candidateIds: voting ? candidates(state) : [],
      votedIds: voting ? Object.keys(state.votes) : [],
      ballots: state.ballots,
      guess: guess && { playerId: guess.playerId, result: guess.result, ...(showGuess ? { text: guess.text } : {}) },
      result: state.result,
    };
  },

  projectPrivate(state, playerId) {
    const word = wordOf(state, playerId);
    return {
      playerId,
      word: word && onCard(word),
      myVote: state.phase === 'vote_round' ? (state.votes[playerId] ?? null) : null,
      myGuess: state.guess?.playerId === playerId && state.guess.text ? state.guess.text : null,
    };
  },

  botPaceMs(state) {
    switch (state.phase) {
      case 'word_peek':
        return [1_500, 4_000];
      case 'discussion':
        return [9_000, 15_000];
      case 'vote_round':
        return [3_000, 10_000];
      case 'blank_guess':
        return [7_000, 12_000];
      default:
        return [700, 1_350];
    }
  },

  computeBotAction(state, botId, seats) {
    const pub = () => this.projectPublic(state);
    const priv = () => this.projectPrivate(state, botId);
    switch (state.phase) {
      case 'word_peek':
        return state.readyIds.includes(botId) ? null : { type: 'ready' };
      case 'clue_round':
        if (state.currentSpeakerId !== botId || Date.now() < state.turnStartedAt + BOT_CLUE_MS) return null;
        return {
          type: 'submit_clue',
          turn: state.clues.length,
          clue: chooseClue(pub(), priv(), state.language),
        };
      case 'discussion': {
        const mayAsk = discussionIds(state.aliveIds, seats).includes(botId);
        return mayAsk && !state.readyToVoteIds.includes(botId) ? { type: 'ready_to_vote', ready: true } : null;
      }
      case 'vote_round':
        if (!voters(state).includes(botId) || state.votes[botId]) return null;
        return { type: 'cast_vote', ballot: state.ballots.length, targetId: chooseVote(pub(), priv()) };
      case 'blank_guess':
        if (state.guess?.playerId !== botId) return null;
        return { type: 'guess_word', guess: chooseGuess(pub(), priv(), state.language) };
      default:
        return null;
    }
  },
};

