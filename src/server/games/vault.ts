import {
  RELIC_WORTH,
  VAULT_DANGERS,
  VAULT_MAX_GUESS,
  afterTurn,
  cardsOfDanger,
  dangersMet,
  doorMs,
  doorsLeft,
  gemsOnFloor,
  relicsOnFloor,
  turnTiming,
  vaultPlaces,
  vaultRisk,
  type VaultChest,
  type VaultChoice,
  type VaultCollapse,
  type VaultDanger,
  type VaultFind,
  type VaultMemories,
  type VaultOptions,
  type VaultPhase,
  type VaultPrivateState,
  type VaultPublicState,
  type VaultRanking,
  type VaultRoom,
  type VaultTurn,
} from '../../shared/types/vault.js';
import type { LocalizedText } from '../../shared/types/common.js';
import { chooseVaultMove } from '../data/vaultBots.js';
import { pilesFor } from '../data/vaultFinds.js';
import { shuffle } from '../lib/random.js';
import type { GameDefinition, GameStep, GameStepResult } from './engine.js';

const FIRST_ENTER_MS = 7_500;
const ENTER_MS = 3_000;
const COLLAPSE_MS = 5_500;
const CAMP_MS = 5_000;

export interface VaultState {
  options: VaultOptions;
  phase: VaultPhase;
  seatOrder: string[];
  expedition: number;
  step: number;
  /** What is still hidden, the next door first. */
  deck: VaultFind[];
  vaultSize: number;
  removed: VaultDanger[];
  /** Relics nobody has come across yet. */
  hiddenRelics: number[];
  rooms: VaultRoom[];
  insideIds: string[];
  bags: Record<string, number>;
  chests: Record<string, VaultChest>;
  brought: Record<string, number>;
  choices: Record<string, VaultChoice>;
  guesses: Record<string, number>;
  turn: VaultTurn | null;
  collapse: VaultCollapse | null;
  memories: VaultMemories;
  rankings: VaultRanking[] | null;
  phaseDeadline?: number;
}

export type VaultAction =
  | { type: 'choose'; step: number; choice: VaultChoice }
  | { type: 'guess'; step: number; count: number };

const REFUSED = {
  noSuchMove: { zh: '没有这样的选择', en: 'That is not a possible choice' },
  atHome: { zh: '你已经到家了', en: 'You are already home' },
  stillInside: { zh: '你还在里面，先决定自己走不走', en: 'You are still inside: decide for yourself first' },
} satisfies Record<string, LocalizedText>;

const forEach = <T>(ids: readonly string[], value: (id: string) => T): Record<string, T> =>
  Object.fromEntries(ids.map((id) => [id, value(id)]));

function startExpedition(state: VaultState, now: number): GameStep<VaultState> {
  const expedition = state.expedition + 1;
  const hiddenRelics = [...state.hiddenRelics, RELIC_WORTH[expedition - 1]];
  const deck = shuffle<VaultFind>([
    ...pilesFor(state.seatOrder.length).map((value) => ({ kind: 'gems' as const, value })),
    ...VAULT_DANGERS.flatMap((danger) =>
      Array.from({ length: cardsOfDanger(danger, state.removed) }, () => ({ kind: 'danger' as const, danger })),
    ),
    ...hiddenRelics.map((value) => ({ kind: 'relic' as const, value })),
  ]);
  return {
    state: {
      ...state,
      phase: 'enter',
      expedition,
      deck,
      vaultSize: deck.length,
      hiddenRelics,
      rooms: [],
      insideIds: state.seatOrder,
      bags: forEach(state.seatOrder, () => 0),
      brought: {},
      turn: null,
      collapse: null,
      phaseDeadline: now + (expedition === 1 ? FIRST_ENTER_MS : ENTER_MS),
    },
    sfx: 'cardSlide',
    ...(expedition === state.options.expeditions && { voiceClip: 'vault_last' }),
  };
}

function approachDoor(state: VaultState, now: number): GameStep<VaultState> {
  return {
    state: { ...state, phase: 'door', turn: null, phaseDeadline: now + doorMs(state) },
    sfx: vaultRisk(state).deadly > 0 ? 'revealDrum' : 'cardSlide',
  };
}

function openDoor(state: VaultState, now: number): GameStep<VaultState> {
  const [find, ...deck] = state.deck;
  if (find.kind === 'danger' && dangersMet(state.rooms).includes(find.danger)) {
    return collapse(state, find.danger, now);
  }
  const share = find.kind === 'gems' ? Math.floor(find.value / state.insideIds.length) : 0;
  const floor = find.kind === 'gems' ? find.value - share * state.insideIds.length : 0;
  const entered: VaultState = {
    ...state,
    step: state.step + 1,
    deck,
    hiddenRelics:
      find.kind === 'relic' ? state.hiddenRelics.filter((worth) => worth !== find.value) : state.hiddenRelics,
    rooms: [...state.rooms, { find, share, floor }],
    bags: forEach(state.insideIds, (id) => state.bags[id] + share),
    choices: {},
    guesses: {},
  };
  const next: GameStep<VaultState> =
    doorsLeft(entered.rooms) === 0
      ? partWays(entered, now)
      : { state: { ...entered, phase: 'choose', phaseDeadline: now + state.options.choiceSeconds * 1_000 } };
  return { ...next, sfx: { gems: 'chipClink', danger: 'swordClash', relic: 'cashRegister' }[find.kind] };
}

function collapse(state: VaultState, danger: VaultDanger, now: number): GameStep<VaultState> {
  const { buried } = state.memories;
  return {
    state: {
      ...state,
      phase: 'collapse',
      rooms: [...state.rooms, { find: { kind: 'danger', danger }, share: 0, floor: 0 }],
      removed: [...state.removed, danger],
      collapse: { danger, losses: state.bags },
      memories: {
        ...state.memories,
        buried: { ...buried, ...forEach(state.insideIds, (id) => buried[id] + state.bags[id]) },
      },
      phaseDeadline: now + COLLAPSE_MS,
    },
    sfx: 'gavelBang',
    voiceClip: 'vault_collapse',
  };
}

/** Shows who goes on and who goes home. Behind the last door nobody has a choice: they are all out. */
function partWays(state: VaultState, now: number): GameStep<VaultState> {
  const { insideIds, choices, guesses, rooms, bags } = state;
  const onIds = insideIds.filter((id) => choices[id] === 'on');
  const homeIds = insideIds.filter((id) => choices[id] !== 'on');
  const floorShare = homeIds.length > 0 ? Math.floor(gemsOnFloor(rooms) / homeIds.length) : 0;
  const turn: VaultTurn = {
    onIds,
    homeIds,
    timedOutIds: doorsLeft(rooms) === 0 ? [] : homeIds.filter((id) => !choices[id]),
    floorShare,
    hauls: forEach(homeIds, (id) => bags[id] + floorShare),
    relics: homeIds.length === 1 ? relicsOnFloor(rooms) : [],
    goodGuessIds: Object.keys(guesses).filter((id) => guesses[id] === Math.min(VAULT_MAX_GUESS, homeIds.length)),
  };
  return {
    state: { ...state, phase: 'turn', turn, phaseDeadline: now + turnTiming(state, turn).totalMs },
    sfx: 'cardFlip',
  };
}

function afterChoices(state: VaultState, turn: VaultTurn, now: number): GameStep<VaultState> {
  const { bestHaul, goodGuesses } = state.memories;
  const table = afterTurn(state, turn);
  const settled: VaultState = {
    ...state,
    ...table,
    memories: {
      ...state.memories,
      bestHaul: {
        ...bestHaul,
        ...forEach(turn.homeIds, (id) => Math.max(bestHaul[id], table.brought[id])),
      },
      goodGuesses: { ...goodGuesses, ...forEach(turn.goodGuessIds, (id) => goodGuesses[id] + 1) },
    },
  };
  return turn.onIds.length > 0 ? approachDoor(settled, now) : endExpedition(settled, now);
}

function endExpedition(state: VaultState, now: number): GameStep<VaultState> {
  const empty: VaultState = { ...state, insideIds: [], bags: {}, turn: null };
  if (state.expedition >= state.options.expeditions) return finishMatch(empty);
  return { state: { ...empty, phase: 'camp', phaseDeadline: now + CAMP_MS } };
}

function rank(state: VaultState): VaultRanking[] {
  const podium = state.seatOrder.length >= 5 ? [3, 2, 1] : [2, 1];
  return vaultPlaces(state).map((entry) => ({
    ...entry,
    points: entry.total > 0 ? (podium[entry.place - 1] ?? 0) : 0,
  }));
}

function finishMatch(state: VaultState): GameStep<VaultState> {
  const rankings = rank(state);
  return {
    state: { ...state, phase: 'game_over', rankings, phaseDeadline: undefined },
    sfx: 'victoryFanfare',
    voiceClip: 'vault_winner',
    scoreDeltas: Object.fromEntries(rankings.filter((r) => r.points > 0).map((r) => [r.playerId, r.points])),
  };
}

function advance(state: VaultState, now: number): GameStep<VaultState> {
  switch (state.phase) {
    case 'enter':
      return approachDoor(state, now);
    case 'door':
      return openDoor(state, now);
    case 'choose':
      return partWays(state, now);
    case 'turn':
      return state.turn ? afterChoices(state, state.turn, now) : { state };
    case 'collapse':
      return endExpedition(state, now);
    case 'camp':
      return startExpedition(state, now);
    case 'game_over':
      return { state };
  }
}

function refusal(state: VaultState, actorId: string, action: VaultAction): LocalizedText | null {
  const inside = state.insideIds.includes(actorId);
  if (action.step !== state.step) return REFUSED.noSuchMove;
  if (action.type === 'choose') {
    if (!inside) return REFUSED.atHome;
    return action.choice === 'on' || action.choice === 'home' ? null : REFUSED.noSuchMove;
  }
  if (inside) return REFUSED.stillInside;
  const highest = Math.min(VAULT_MAX_GUESS, state.insideIds.length);
  return Number.isInteger(action.count) && action.count >= 0 && action.count <= highest ? null : REFUSED.noSuchMove;
}

export const vaultGame: GameDefinition<
  VaultState,
  VaultOptions,
  VaultPublicState,
  VaultPrivateState,
  VaultAction
> = {
  id: 'vault',
  minPlayers: 3,
  maxPlayers: 10,
  defaultOptions: { expeditions: 5, choiceSeconds: 15, showRisk: true },

  createInitialState(seats, rawOptions) {
    const seatOrder = seats.map((s) => s.id);
    const none = forEach(seatOrder, () => 0);
    const table: VaultState = {
      options: { ...this.defaultOptions, ...rawOptions },
      phase: 'enter',
      seatOrder,
      expedition: 0,
      step: 0,
      deck: [],
      vaultSize: 0,
      removed: [],
      hiddenRelics: [],
      rooms: [],
      insideIds: [],
      bags: {},
      chests: forEach(seatOrder, () => ({ gems: 0, relics: [] })),
      brought: {},
      choices: {},
      guesses: {},
      turn: null,
      collapse: null,
      memories: { bestHaul: none, buried: none, goodGuesses: none },
      rankings: null,
    };
    return { ...startExpedition(table, Date.now()), voiceClip: 'vault_start' };
  },

  applyAction(state, actorId, action): GameStepResult<VaultState> {
    if (action.type !== 'choose' && action.type !== 'guess') return { state };
    if (state.phase !== 'choose' || !state.seatOrder.includes(actorId)) return { state };
    if (typeof action.step === 'number' && action.step < state.step) return { state };
    const error = refusal(state, actorId, action);
    if (error) return { state, error };
    if (action.type === 'guess') {
      return { state: { ...state, guesses: { ...state.guesses, [actorId]: action.count } } };
    }
    const next = { ...state, choices: { ...state.choices, [actorId]: action.choice } };
    return next.insideIds.every((id) => next.choices[id]) ? partWays(next, Date.now()) : { state: next };
  },

  onTick(state, now) {
    if (!state.phaseDeadline || now < state.phaseDeadline) return null;
    return advance(state, now);
  },

  forceSkipCurrent(state) {
    return advance(state, Date.now());
  },

  projectPublic(state) {
    return {
      phase: state.phase,
      seatOrder: state.seatOrder,
      expedition: state.expedition,
      expeditions: state.options.expeditions,
      showRisk: state.options.showRisk,
      step: state.step,
      vaultSize: state.vaultSize,
      removed: state.removed,
      rooms: state.rooms,
      insideIds: state.insideIds,
      bags: state.bags,
      chests: state.chests,
      brought: state.brought,
      chosenIds: state.phase === 'choose' ? state.insideIds.filter((id) => state.choices[id]) : [],
      turn: state.turn,
      collapse: state.collapse,
      memories: state.phase === 'game_over' ? state.memories : null,
      rankings: state.rankings,
      phaseDeadline: state.phaseDeadline,
    };
  },

  projectPrivate(state, playerId) {
    const { phase, choices, guesses } = state;
    return {
      playerId,
      choice: (phase === 'choose' && choices[playerId]) || null,
      guess: phase === 'choose' || phase === 'turn' ? (guesses[playerId] ?? null) : null,
      goodGuesses: state.memories.goodGuesses[playerId] ?? 0,
    };
  },

  computeBotAction(state, botId) {
    if (state.phase !== 'choose' || !state.insideIds.includes(botId) || state.choices[botId]) return null;
    return { type: 'choose', step: state.step, choice: chooseVaultMove(this.projectPublic(state), botId) };
  },

  /** Long enough to see what was behind the door, and unrelated to what the AI decides. */
  botPaceMs: () => [1_800, 4_500],
};
