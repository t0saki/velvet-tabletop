import type { LocalizedText } from '../../shared/types/common.js';
import {
  DERBY_AWAY_SECONDS,
  DERBY_BOARD_SIDES,
  DERBY_EARLY_PLAYERS,
  DERBY_FINISH,
  DERBY_LINEUP,
  DERBY_PILES,
  DERBY_ROLLS,
  DERBY_SLIPS,
  DERBY_START_COINS,
  DERBY_TORTOISES,
  DERBY_WRONG_COSTS,
  applyMove,
  canPlaceBoard,
  diceLeftIn,
  finaleTimeline,
  legTimeline,
  moveMs,
  placeGroup,
  racePayFor,
  resolveMove,
  slipGain,
  tortoiseOrder,
  type DerbyBoard,
  type DerbyBoardSide,
  type DerbyDraw,
  type DerbyEvent,
  type DerbyLegResult,
  type DerbyMove,
  type DerbyOdds,
  type DerbyOptions,
  type DerbyPayout,
  type DerbyPhase,
  type DerbyPile,
  type DerbyPrivateState,
  type DerbyPublicState,
  type DerbyRanking,
  type DerbyReveal,
  type DerbySlip,
  type DerbyTortoise,
  type DerbyTrack,
} from '../../shared/types/derby.js';
import type { PlayerSeat } from '../../shared/types.js';
import { chooseDerbyMove } from '../data/derbyBots.js';
import { legOdds } from '../data/derbyOdds.js';
import { pickOne, randomInt, shuffle } from '../lib/random.js';
import type { GameDefinition, GameStep, GameStepResult } from './engine.js';

/** On top of the turn time while everybody meets the game for the first time. */
const FIRST_TURN_EXTRA_MS = 15_000;
/** With `turnSeconds: 0`: a big table plays a little faster, or a round takes too long. */
const turnSecondsFor = (players: number) => (players >= 7 ? 20 : 30);
const LOG_LENGTH = 12;

interface DerbyBet {
  playerId: string;
  pile: DerbyPile;
  tortoise: DerbyTortoise;
}

export interface DerbyState {
  options: DerbyOptions;
  phase: DerbyPhase;
  leg: number;
  turn: number;
  /** When the running turn began, so that AI players can give people time to look. */
  turnStartedAt: number;
  seatOrder: string[];
  currentPlayerId: string;
  awayIds: string[];
  track: DerbyTrack;
  lineup: DerbyDraw[];
  drawn: DerbyDraw[];
  boards: Record<string, DerbyBoard>;
  slipsLeft: Record<DerbyTortoise, number[]>;
  slips: Record<string, DerbySlip[]>;
  coins: Record<string, number>;
  /** In the order they were placed. */
  bets: DerbyBet[];
  move: DerbyMove | null;
  log: DerbyEvent[];
  odds: DerbyOdds;
  legResult: DerbyLegResult | null;
  finale: DerbyReveal[] | null;
  rankings: DerbyRanking[] | null;
  phaseDeadline?: number;
}

export type DerbyAction =
  | { type: 'draw'; turn: number }
  | { type: 'slip'; turn: number; tortoise: DerbyTortoise }
  | { type: 'board'; turn: number; space: number; side: DerbyBoardSide }
  | { type: 'bet'; turn: number; pile: DerbyPile; tortoise: DerbyTortoise }
  /** "I am still here", from somebody whose turns have become short. */
  | { type: 'back' };

type Step = GameStep<DerbyState>;

const REFUSED = {
  notYourTurn: { zh: '还没轮到你', en: 'It is not your turn' },
  invalid: { zh: '不能这样做', en: 'That is not possible' },
  noSlip: { zh: '这只乌龟的票已经拿完了', en: 'No slips are left for this tortoise' },
  noBoard: {
    zh: '机关要放在空格上，不能挨着别人的机关，也不能放在第 1 格',
    en: 'A board needs an empty space, not next to another board and not space 1',
  },
  sameBoard: { zh: '你的机关已经是这样了', en: 'Your board is already there' },
  cardUsed: { zh: '这只乌龟你已经暗押过了', en: 'You have already bet on this tortoise' },
} satisfies Record<string, LocalizedText>;

const isTortoise = (value: unknown): value is DerbyTortoise =>
  (DERBY_TORTOISES as readonly unknown[]).includes(value);

const fullSlips = () =>
  Object.fromEntries(DERBY_TORTOISES.map((t) => [t, [...DERBY_SLIPS]])) as Record<DerbyTortoise, number[]>;

const cardsOf = (state: DerbyState, playerId: string) =>
  DERBY_TORTOISES.filter((t) => !state.bets.some((b) => b.playerId === playerId && b.tortoise === t));

const oddsOf = ({ track, boards, drawn }: Pick<DerbyState, 'track' | 'boards' | 'drawn'>) =>
  legOdds({ track, boards, diceLeft: diceLeftIn(drawn) });

function playerAfter({ seatOrder }: DerbyState, playerId: string): string {
  return seatOrder[(seatOrder.indexOf(playerId) + 1) % seatOrder.length];
}

const withEvent = (state: DerbyState, event: DerbyEvent) => [...state.log, event].slice(-LOG_LENGTH);

function turnMs(state: DerbyState, playerId: string, turn: number): number {
  if (state.awayIds.includes(playerId)) return DERBY_AWAY_SECONDS * 1_000;
  const extra = turn <= state.seatOrder.length ? FIRST_TURN_EXTRA_MS : 0;
  return (state.options.turnSeconds || turnSecondsFor(state.seatOrder.length)) * 1_000 + extra;
}

function startTurn(state: DerbyState, playerId: string, now: number): DerbyState {
  const turn = state.turn + 1;
  return {
    ...state,
    phase: 'turn',
    currentPlayerId: playerId,
    turn,
    turnStartedAt: now,
    move: null,
    legResult: null,
    phaseDeadline: now + turnMs(state, playerId, turn),
  };
}

const passOn = (state: DerbyState, now: number) =>
  startTurn(state, playerAfter(state, state.currentPlayerId), now);

/* ------------------------------------------------------------------------------- the four moves */

function drawDie(state: DerbyState, now: number, timedOut?: boolean): Step {
  const draw: DerbyDraw = { tortoise: pickOne(diceLeftIn(state.drawn)), roll: pickOne(DERBY_ROLLS) };
  const move: DerbyMove = {
    playerId: state.currentPlayerId,
    ...(timedOut && { timedOut }),
    ...resolveMove(state.track, state.boards, draw),
  };
  return {
    state: { ...state, phase: 'moving', move, phaseDeadline: now + moveMs(move) },
    sfx: 'diceRoll',
  };
}

function takeSlip(state: DerbyState, tortoise: DerbyTortoise, now: number): Step {
  const { currentPlayerId: playerId, turn } = state;
  const [value, ...rest] = state.slipsLeft[tortoise];
  const next: DerbyState = {
    ...state,
    slipsLeft: { ...state.slipsLeft, [tortoise]: rest },
    slips: { ...state.slips, [playerId]: [...state.slips[playerId], { tortoise, value }] },
    log: withEvent(state, { turn, playerId, kind: 'slip', tortoise, value }),
  };
  return { state: passOn(next, now), sfx: 'chipClink' };
}

function placeBoard(state: DerbyState, board: DerbyBoard, now: number): Step {
  const { currentPlayerId: playerId, turn } = state;
  const boards = { ...state.boards, [playerId]: board };
  const next: DerbyState = {
    ...state,
    boards,
    odds: oddsOf({ ...state, boards }),
    log: withEvent(state, { turn, playerId, kind: 'board', ...board }),
  };
  return { state: passOn(next, now), sfx: 'cardSlide' };
}

function betOnRace(state: DerbyState, pile: DerbyPile, tortoise: DerbyTortoise, now: number): Step {
  const { currentPlayerId: playerId, turn } = state;
  const next: DerbyState = {
    ...state,
    bets: [...state.bets, { playerId, pile, tortoise }],
    log: withEvent(state, { turn, playerId, kind: 'bet', pile }),
  };
  return { state: passOn(next, now), sfx: 'cardFlip' };
}

/* --------------------------------------------------------------------- what follows from a move */

function finishMove(state: DerbyState, now: number): Step {
  const { move, turn } = state;
  if (!move) return { state };
  const { playerId, tortoise, roll, board, timedOut } = move;
  const coins = { ...state.coins };
  coins[playerId] += 1;
  if (board) coins[board.playerId] += 1;
  const track = applyMove(state.track, move);
  const drawn = [...state.drawn, { tortoise, roll }];
  const next: DerbyState = {
    ...state,
    track,
    drawn,
    coins,
    log: withEvent(state, { turn, playerId, kind: 'draw', tortoise, roll, board, ...(timedOut && { timedOut }) }),
  };
  if (drawn.length === DERBY_TORTOISES.length || move.to === DERBY_FINISH) return endLeg(next, now);
  return { state: passOn({ ...next, odds: oddsOf(next) }, now) };
}

function endLeg(state: DerbyState, now: number): Step {
  const order = tortoiseOrder(state.track);
  const raceOver = state.track[DERBY_FINISH].length > 0;
  const payouts = state.seatOrder
    .filter((id) => state.slips[id].length > 0)
    .map((playerId): DerbyPayout => {
      const slips = state.slips[playerId].map((slip) => ({ ...slip, gain: slipGain(slip, order) }));
      const coins = Math.max(0, state.coins[playerId] + slips.reduce((sum, s) => sum + s.gain, 0));
      return { playerId, slips, gain: coins - state.coins[playerId], coins };
    })
    .sort((a, b) => a.gain - b.gain);
  const legResult: DerbyLegResult = { order, payouts, raceOver };
  return {
    state: {
      ...state,
      phase: 'leg_end',
      move: null,
      legResult,
      phaseDeadline: now + legTimeline(legResult).totalMs,
    },
    sfx: 'gavelBang',
    voiceClip: raceOver ? 'derby_finish' : 'derby_leg',
  };
}

function afterLeg(state: DerbyState, now: number): Step {
  const { legResult } = state;
  if (!legResult) return { state };
  const paid: DerbyState = {
    ...state,
    coins: { ...state.coins, ...Object.fromEntries(legResult.payouts.map((p) => [p.playerId, p.coins])) },
    slips: Object.fromEntries(state.seatOrder.map((id) => [id, []])),
  };
  if (legResult.raceOver) return paid.bets.length > 0 ? openFinale(paid, now) : finishMatch(paid);
  const fresh = { ...paid, leg: state.leg + 1, drawn: [], boards: {}, slipsLeft: fullSlips() };
  return { state: passOn({ ...fresh, odds: oddsOf(fresh) }, now) };
}

/** The bets on the last come first, those on the winner are the climax. */
function openFinale(state: DerbyState, now: number): Step {
  const order = tortoiseOrder(state.track);
  const answers: Record<DerbyPile, DerbyTortoise> = { last: order[order.length - 1], winner: order[0] };
  const coins = { ...state.coins };
  const finale = (['last', 'winner'] as const).flatMap((pile) => {
    let right = 0;
    return state.bets
      .filter((bet) => bet.pile === pile)
      .map((bet): DerbyReveal => {
        const change = bet.tortoise === answers[pile] ? racePayFor(right++) : -DERBY_WRONG_COSTS;
        const before = coins[bet.playerId];
        coins[bet.playerId] = Math.max(0, before + change);
        return { ...bet, gain: coins[bet.playerId] - before, coins: coins[bet.playerId] };
      });
  });
  return {
    state: { ...state, phase: 'finale', finale, phaseDeadline: now + finaleTimeline(finale).totalMs },
    sfx: 'revealDrum',
    voiceClip: 'derby_finale',
  };
}

/** 3, 2, 1 for a full table; fewer players share out fewer points. */
function pointsFor(place: number, players: number): number {
  const podium = players >= 5 ? [3, 2, 1] : [2, 1];
  return podium[place - 1] ?? 0;
}

function finishMatch(state: DerbyState): Step {
  const coins = { ...state.coins };
  for (const reveal of state.finale ?? []) coins[reveal.playerId] = reveal.coins;
  const sorted = [...state.seatOrder].sort((a, b) => coins[b] - coins[a]);
  const rankings = sorted.map((playerId): DerbyRanking => {
    const place = sorted.findIndex((id) => coins[id] === coins[playerId]) + 1;
    return { playerId, place, coins: coins[playerId], points: pointsFor(place, sorted.length) };
  });
  return {
    state: { ...state, phase: 'game_over', coins, rankings, phaseDeadline: undefined },
    sfx: 'victoryFanfare',
    voiceClip: 'derby_winner',
    scoreDeltas: Object.fromEntries(rankings.filter((r) => r.points > 0).map((r) => [r.playerId, r.points])),
  };
}

function drawForAbsent(state: DerbyState, now: number): Step {
  const awayIds = [...new Set([...state.awayIds, state.currentPlayerId])];
  return drawDie({ ...state, awayIds }, now, true);
}

function advance(state: DerbyState, now: number): Step {
  switch (state.phase) {
    case 'lineup':
      return { state: startTurn(state, state.currentPlayerId, now) };
    case 'turn':
      return drawForAbsent(state, now);
    case 'moving':
      return finishMove(state, now);
    case 'leg_end':
      return afterLeg(state, now);
    case 'finale':
      return finishMatch(state);
    case 'game_over':
      return { state };
  }
}

/* --------------------------------------------------------------------------- what phones may send */

function takeTurn(
  state: DerbyState,
  actorId: string,
  action: Exclude<DerbyAction, { type: 'back' }>,
  now: number,
): GameStepResult<DerbyState> {
  const refuse = (error: LocalizedText) => ({ state, error });
  if (state.phase !== 'turn') return { state };
  if (typeof action.turn === 'number' && action.turn < state.turn) return { state };
  if (actorId !== state.currentPlayerId) return refuse(REFUSED.notYourTurn);
  if (action.turn !== state.turn) return refuse(REFUSED.invalid);

  switch (action.type) {
    case 'draw':
      return drawDie(state, now);
    case 'slip': {
      const { tortoise } = action;
      if (!isTortoise(tortoise)) return refuse(REFUSED.invalid);
      return state.slipsLeft[tortoise].length > 0 ? takeSlip(state, tortoise, now) : refuse(REFUSED.noSlip);
    }
    case 'board': {
      const { space, side } = action;
      if (!DERBY_BOARD_SIDES.includes(side)) return refuse(REFUSED.invalid);
      if (!canPlaceBoard(state, actorId, space)) return refuse(REFUSED.noBoard);
      const old = state.boards[actorId];
      if (old?.space === space && old.side === side) return refuse(REFUSED.sameBoard);
      return placeBoard(state, { space, side }, now);
    }
    case 'bet': {
      const { pile, tortoise } = action;
      if (!DERBY_PILES.includes(pile) || !isTortoise(tortoise)) return refuse(REFUSED.invalid);
      return cardsOf(state, actorId).includes(tortoise)
        ? betOnRace(state, pile, tortoise, now)
        : refuse(REFUSED.cardUsed);
    }
  }
}

/** Somebody who had put the phone down is here again, and gets the usual time from now on. */
function welcomeBack(state: DerbyState, actorId: string, now: number): DerbyState {
  if (!state.awayIds.includes(actorId)) return state;
  const back = { ...state, awayIds: state.awayIds.filter((id) => id !== actorId) };
  if (state.phase !== 'turn' || state.currentPlayerId !== actorId) return back;
  return { ...back, phaseDeadline: now + turnMs(back, actorId, state.turn) };
}

/**
 * Turns often pass without a change of phase, so an AI has to wait here until the table has read
 * the last move. Once nobody but AI players is left, there is no reason to linger.
 */
function thinkingMs({ turn }: DerbyState, seats: readonly PlayerSeat[]): number {
  const peoplePlay = seats.some((s) => !s.isBot && !s.botTakeover);
  return peoplePlay ? 1_900 + ((turn * 737) % 1_300) : 900;
}

export const derbyGame: GameDefinition<
  DerbyState,
  DerbyOptions,
  DerbyPublicState,
  DerbyPrivateState,
  DerbyAction
> = {
  id: 'derby',
  minPlayers: 3,
  maxPlayers: 8,
  defaultOptions: { turnSeconds: 0, showOdds: true },

  createInitialState(seats, rawOptions) {
    const now = Date.now();
    const seatOrder = seats.map((s) => s.id);
    const lineup = shuffle(DERBY_TORTOISES).map((tortoise) => ({ tortoise, roll: pickOne(DERBY_ROLLS) }));
    const nobody: DerbyTrack = Array.from({ length: DERBY_FINISH + 1 }, () => []);
    const track = lineup.reduce((t, { tortoise, roll }) => placeGroup(t, [tortoise], roll), nobody);
    const start = { track, boards: {}, drawn: [] };
    const starter = randomInt(seatOrder.length);
    /** Whoever comes late in the first round finds the best slips and bets taken. */
    const coinsFor = (seat: number) =>
      DERBY_START_COINS + ((seat - starter + seatOrder.length) % seatOrder.length >= DERBY_EARLY_PLAYERS ? 1 : 0);
    return {
      state: {
        ...start,
        options: { ...this.defaultOptions, ...rawOptions },
        phase: 'lineup',
        leg: 1,
        turn: 0,
        turnStartedAt: now,
        seatOrder,
        currentPlayerId: seatOrder[starter],
        awayIds: [],
        lineup,
        slipsLeft: fullSlips(),
        slips: Object.fromEntries(seatOrder.map((id) => [id, []])),
        coins: Object.fromEntries(seatOrder.map((id, seat) => [id, coinsFor(seat)])),
        bets: [],
        move: null,
        log: [],
        odds: oddsOf(start),
        legResult: null,
        finale: null,
        rankings: null,
        phaseDeadline: now + DERBY_LINEUP.totalMs,
      },
      sfx: 'diceRoll',
      voiceClip: 'derby_start',
    };
  },

  applyAction(state, actorId, action) {
    const now = Date.now();
    switch (action.type) {
      case 'back':
        return { state: welcomeBack(state, actorId, now) };
      case 'draw':
      case 'slip':
      case 'board':
      case 'bet': {
        const result = takeTurn(state, actorId, action, now);
        return result.state === state ? result : { ...result, state: welcomeBack(result.state, actorId, now) };
      }
      default:
        return { state };
    }
  },

  onTick(state, now) {
    if (!state.phaseDeadline || now < state.phaseDeadline) return null;
    return advance(state, now);
  },

  forceSkipCurrent(state) {
    return advance(state, Date.now());
  },

  projectPublic(state) {
    const { options, bets, odds, turnStartedAt: _startedAt, ...open } = state;
    const pile = (name: DerbyPile) => bets.filter((b) => b.pile === name).map((b) => b.playerId);
    return {
      ...open,
      piles: { winner: pile('winner'), last: pile('last') },
      odds: options.showOdds ? odds : null,
    };
  },

  projectPrivate(state, playerId) {
    return {
      playerId,
      cards: cardsOf(state, playerId),
      bets: state.bets
        .filter((b) => b.playerId === playerId)
        .map(({ pile, tortoise }) => ({ pile, tortoise })),
    };
  },

  computeBotAction(state, botId, seats) {
    if (state.phase !== 'turn' || state.currentPlayerId !== botId) return null;
    if (Date.now() < state.turnStartedAt + thinkingMs(state, seats)) return null;
    const choice = chooseDerbyMove({
      table: this.projectPublic(state),
      odds: state.odds,
      mine: this.projectPrivate(state, botId),
    });
    return { ...choice, turn: state.turn };
  },

  /** An AI waits from the start of the turn, not of the phase: see thinkingMs. */
  botPaceMs: () => [0, 0],

  shiftDeadlines(state, deltaMs) {
    return {
      ...state,
      turnStartedAt: state.turnStartedAt + deltaMs,
      phaseDeadline: state.phaseDeadline === undefined ? undefined : state.phaseDeadline + deltaMs,
    };
  },
};
