import type { LocalizedText } from '../../shared/types/common.js';
import {
  MAX_CLUE_COUNT,
  cleanClue,
  codewordsClueProblem,
  type CodewordsClue,
  type CodewordsOwner,
  type CodewordsPrivateState,
  type CodewordsPublicState,
  type CodewordsTarget,
  type CodewordsTeam,
  type CodewordsTurnedCard,
  type CodewordsWinReason,
} from '../../shared/types/codewords.js';
import type { PlayerSeat } from '../../shared/types.js';
import { CODEWORDS } from '../data/codewords.js';
import { CLUE_IDEAS, fit, senseOfClue, type ClueSense } from '../data/codewordsLinks.js';
import { toSimplified } from '../lib/hanzi.js';
import { pickOne, randomInt, shuffle } from '../lib/random.js';
import type { GameDefinition, GameStep, GameStepResult } from './engine.js';

const BOARD_SIZE = 25;
const FIRST_TEAM_CARDS = 9;
const SECOND_TEAM_CARDS = 8;
const BYSTANDERS = 7;

const SETUP_MS = 45_000;
const TURNING_MS = 1_400;
const REVEAL_HIT_MS = 1_800;
const REVEAL_MISS_MS = 3_200;
/** The first look at 25 words takes longer. */
const FIRST_CLUE_FACTOR = 1.5;
const MIN_GUESS_MS = 45_000;
/** A card one person points at may be turned once nobody has disagreed for this long. */
const UNOPPOSED_MS = 5_000;
/** AI teammates keep quiet at first, then show the people on their team an idea. */
const BOT_HINT_MS = 25_000;
/** If everyone who guesses has gone dark, the AI waits for them until this much time is left. */
const BOT_STAND_IN_MS = 30_000;
/** Turns in a row without a single card turned before the match is called off. */
const MAX_IDLE_TURNS = 6;
const WIN_POINTS = 2;

interface CodewordsOptions {
  clueSeconds: number;
  guessSeconds: number;
}

interface Team {
  memberIds: string[];
  captainId: string;
}

interface Card {
  word: LocalizedText;
  owner: CodewordsOwner;
  turned: boolean;
}

export interface CodewordsState {
  options: CodewordsOptions;
  phase: CodewordsPublicState['phase'];
  teams: Record<CodewordsTeam, Team>;
  readyIds: string[];
  switchIds: string[];
  turn: CodewordsTeam;
  /** Drawn for this match, laid out once the teams are fixed. */
  words: LocalizedText[];
  cards: Card[];
  clues: CodewordsClue[];
  guessesLeft: number;
  pointers: CodewordsPublicState['pointers'];
  voterIds: string[];
  unopposedAt?: number;
  guessStartedAt?: number;
  /** Clock left when a card was taken, given back after it is shown. */
  guessMsLeft: number;
  lastTurned?: CodewordsTurnedCard;
  lastEnd?: CodewordsPublicState['lastEnd'];
  idleTurns: number;
  winner?: CodewordsTeam;
  winReason?: CodewordsWinReason;
  points?: Record<string, number>;
  phaseDeadline?: number;
}

export type CodewordsAction =
  | { type: 'ready'; ready: boolean }
  | { type: 'switch_team'; wish: boolean }
  | { type: 'take_captain' }
  | { type: 'pass_captain' }
  | { type: 'give_clue'; word: string | LocalizedText; count: number }
  | { type: 'point'; target: CodewordsTarget | null }
  | { type: 'confirm'; target: CodewordsTarget };

type Step = GameStep<CodewordsState>;
type StepResult = GameStepResult<CodewordsState>;

const TEAMS: readonly CodewordsTeam[] = ['ruby', 'sapphire'];
const other = (team: CodewordsTeam): CodewordsTeam => (team === 'ruby' ? 'sapphire' : 'ruby');

const NOT_NOW = { zh: '现在还不能这么做', en: 'Not right now' };
const NOT_YOUR_TURN = { zh: '现在轮到对方', en: 'It is the other team’s turn' };
const CAPTAINS_WATCH = { zh: '队长只给提示，不能指卡', en: 'Captains give clues and keep their hands off the cards' };
const BAD_CARD = { zh: '这张卡不能选', en: 'You cannot pick that card' };
const TURN_ONE_FIRST = { zh: '至少先翻一张卡', en: 'Turn at least one card first' };
const NOT_AGREED = { zh: '队友还没同意，再等等', en: 'Your team has not agreed yet' };
const BAD_COUNT = { zh: '数字不能超过本队还没找到的卡数', en: 'The number cannot be higher than your cards left' };

// ------------------------------------------------------------------ people

const isPlayingHuman = (seat: PlayerSeat) => !seat.isBot && !seat.botTakeover && seat.connected;

function teamOf(state: CodewordsState, playerId: string): CodewordsTeam | undefined {
  return TEAMS.find((team) => state.teams[team].memberIds.includes(playerId));
}

const guessersOf = ({ memberIds, captainId }: Team) => memberIds.filter((id) => id !== captainId);

/** People decide. Where a team has nobody at the table to guess, its AI players do. */
function votersOf(state: CodewordsState, seats: PlayerSeat[]): string[] {
  const guessers = guessersOf(state.teams[state.turn]);
  const people = guessers.filter((id) => seats.some((s) => s.id === id && isPlayingHuman(s)));
  return people.length > 0 ? people : guessers;
}

const majorityOf = (voterIds: string[]) => Math.floor(voterIds.length / 2) + 1;

/** Keeps the captain while they are on the team, otherwise a person before an AI. */
function withCaptain(memberIds: string[], captainId: string, seats: PlayerSeat[]): Team {
  if (memberIds.includes(captainId)) return { memberIds, captainId };
  const isBot = (id: string) => seats.find((s) => s.id === id)?.isBot ?? true;
  return { memberIds, captainId: memberIds.find((id) => !isBot(id)) ?? memberIds[0] };
}

function dealTeams(seats: PlayerSeat[]): Record<CodewordsTeam, Team> {
  const people = shuffle(seats.filter((s) => !s.isBot));
  const bots = shuffle(seats.filter((s) => s.isBot));
  const first = pickOne(TEAMS);
  const members: Record<CodewordsTeam, string[]> = { ruby: [], sapphire: [] };
  [...people, ...bots].forEach((seat, i) => members[i % 2 === 0 ? first : other(first)].push(seat.id));
  // People are dealt first, so a team's first member is a person whenever it has one.
  return {
    ruby: { memberIds: members.ruby, captainId: members.ruby[0] },
    sapphire: { memberIds: members.sapphire, captainId: members.sapphire[0] },
  };
}

// ------------------------------------------------------------------- setup

function switchTeam(state: CodewordsState, playerId: string, wish: boolean, seats: PlayerSeat[]): CodewordsState {
  const readyIds = state.readyIds.filter((id) => id !== playerId);
  const others = state.switchIds.filter((id) => id !== playerId);
  if (!wish) return { ...state, switchIds: others };

  const from = teamOf(state, playerId)!;
  const to = other(from);
  const [mine, theirs] = [state.teams[from].memberIds, state.teams[to].memberIds];
  const partner =
    theirs.find((id) => others.includes(id)) ??
    (theirs.length < mine.length ? null : theirs.find((id) => seats.some((s) => s.id === id && s.isBot)));
  if (partner === undefined) return { ...state, readyIds, switchIds: [...others, playerId] };

  const move = (ids: string[], leaves: string | null, joins: string | null) => [
    ...ids.filter((id) => id !== leaves),
    ...(joins ? [joins] : []),
  ];
  return {
    ...state,
    teams: {
      ...state.teams,
      [from]: withCaptain(move(mine, playerId, partner), state.teams[from].captainId, seats),
      [to]: withCaptain(move(theirs, partner, playerId), state.teams[to].captainId, seats),
    },
    readyIds: readyIds.filter((id) => id !== partner),
    switchIds: others.filter((id) => id !== partner),
  };
}

function setCaptain(state: CodewordsState, team: CodewordsTeam, captainId: string): CodewordsState {
  return { ...state, teams: { ...state.teams, [team]: { ...state.teams[team], captainId } } };
}

/** Whoever became or stopped being captain through somebody else's tap has to say "ready" again. */
function askMovedCaptainsAgain(before: CodewordsState, after: CodewordsState, actorId: string): CodewordsState {
  const moved = TEAMS.filter((team) => before.teams[team].captainId !== after.teams[team].captainId).flatMap((team) => [
    before.teams[team].captainId,
    after.teams[team].captainId,
  ]);
  return { ...after, readyIds: after.readyIds.filter((id) => id === actorId || !moved.includes(id)) };
}

/** A captain who left, or went dark without saying "ready", makes way for somebody who is here. */
function withPresentCaptain(team: Team, readyIds: string[], seats: PlayerSeat[]): Team {
  const captain = seats.find((s) => s.id === team.captainId);
  if (!captain || captain.isBot || isPlayingHuman(captain)) return team;
  if (!captain.botTakeover && readyIds.includes(captain.id)) return team;
  const here = seats.find((s) => team.memberIds.includes(s.id) && isPlayingHuman(s));
  return here ? { ...team, captainId: here.id } : team;
}

function passCaptain(state: CodewordsState, team: CodewordsTeam, seats: PlayerSeat[]): CodewordsState {
  const { memberIds, captainId } = state.teams[team];
  const at = memberIds.indexOf(captainId);
  const queue = [...memberIds.slice(at + 1), ...memberIds.slice(0, at)];
  const isPerson = (id: string) => seats.some((s) => s.id === id && !s.isBot);
  return setCaptain(state, team, queue.find(isPerson) ?? queue[0]);
}

function applySetup(state: CodewordsState, playerId: string, action: CodewordsAction, seats: PlayerSeat[]): StepResult {
  const team = teamOf(state, playerId)!;
  switch (action.type) {
    case 'ready': {
      if (typeof action.ready !== 'boolean') return { state, error: NOT_NOW };
      const rest = state.readyIds.filter((id) => id !== playerId);
      const next = { ...state, readyIds: action.ready ? [...rest, playerId] : rest };
      return everyoneReady(next, seats) ? deal(next, Date.now(), seats) : { state: next };
    }
    case 'switch_team':
      if (typeof action.wish !== 'boolean') return { state, error: NOT_NOW };
      return { state: askMovedCaptainsAgain(state, switchTeam(state, playerId, action.wish, seats), playerId) };
    case 'take_captain':
      return { state: askMovedCaptainsAgain(state, setCaptain(state, team, playerId), playerId) };
    case 'pass_captain':
      if (state.teams[team].captainId !== playerId) return { state };
      return { state: askMovedCaptainsAgain(state, passCaptain(state, team, seats), playerId) };
    default:
      return { state, error: NOT_NOW };
  }
}

function everyoneReady(state: CodewordsState, seats: PlayerSeat[]): boolean {
  const people = seats.filter(isPlayingHuman);
  return people.length > 0 && people.every((s) => state.readyIds.includes(s.id));
}

function overlaps(a: LocalizedText, b: LocalizedText): boolean {
  const within = (x: string, y: string) => x.includes(y) || y.includes(x);
  return within(a.zh, b.zh) || within(a.en.toLowerCase(), b.en.toLowerCase());
}

/** New words first, then the ones this room has not seen for the longest time. */
function drawWords(usedContent: readonly string[]): LocalizedText[] {
  const lastSeen = new Map(usedContent.map((id, at) => [id, at]));
  const seenAt = (id: string) => lastSeen.get(id) ?? -1;
  const words: LocalizedText[] = [];
  for (const { zh, en } of shuffle(CODEWORDS).sort((x, y) => seenAt(x.en) - seenAt(y.en))) {
    if (words.length === BOARD_SIZE) break;
    if (!words.some((word) => overlaps(word, { zh, en }))) words.push({ zh, en });
  }
  return shuffle(words);
}

function deal(state: CodewordsState, now: number, seats: PlayerSeat[]): Step {
  const first = pickOne(TEAMS);
  const owners = shuffle<CodewordsOwner>([
    ...Array<CodewordsOwner>(FIRST_TEAM_CARDS).fill(first),
    ...Array<CodewordsOwner>(SECOND_TEAM_CARDS).fill(other(first)),
    ...Array<CodewordsOwner>(BYSTANDERS).fill('bystander'),
    'assassin',
  ]);
  const cards = state.words.map((word, i) => ({ word, owner: owners[i], turned: false }));
  const teams = {
    ruby: withPresentCaptain(state.teams.ruby, state.readyIds, seats),
    sapphire: withPresentCaptain(state.teams.sapphire, state.readyIds, seats),
  };
  return {
    state: startClue({ ...state, teams, words: [], cards, readyIds: [], switchIds: [] }, first, now),
    sfx: 'cardSlide',
    usedContent: state.words.map((word) => word.en),
  };
}

// ------------------------------------------------------------------- turns

function remainingOf(cards: Card[], team: CodewordsTeam): number {
  return cards.filter((card) => card.owner === team && !card.turned).length;
}

const openWords = (cards: Card[]) => cards.filter((card) => !card.turned).map((card) => card.word);

function startClue(state: CodewordsState, team: CodewordsTeam, now: number): CodewordsState {
  const factor = state.clues.some((clue) => clue.team === team) ? 1 : FIRST_CLUE_FACTOR;
  return {
    ...state,
    phase: 'clue',
    turn: team,
    guessesLeft: 0,
    pointers: [],
    voterIds: [],
    unopposedAt: undefined,
    lastTurned: undefined,
    phaseDeadline: now + state.options.clueSeconds * 1_000 * factor,
  };
}

function startGuess(state: CodewordsState, ms: number, now: number, seats: PlayerSeat[]): CodewordsState {
  return {
    ...state,
    phase: 'guess',
    pointers: [],
    voterIds: votersOf(state, seats),
    unopposedAt: undefined,
    lastTurned: undefined,
    lastEnd: undefined,
    guessStartedAt: now,
    phaseDeadline: now + ms,
  };
}

function endTurn(state: CodewordsState, now: number, reason?: NonNullable<CodewordsState['lastEnd']>['reason']): Step {
  const playedACard = reason !== 'clue_timeout' && (currentClue(state)?.cards.length ?? 0) > 0;
  const idleTurns = playedACard ? 0 : state.idleTurns + 1;
  if (idleTurns >= MAX_IDLE_TURNS) return finish(state, 'idle');
  const lastEnd = reason && { team: state.turn, reason };
  return { state: startClue({ ...state, idleTurns, lastEnd }, other(state.turn), now), sfx: 'gavelBang' };
}

function finish(state: CodewordsState, winReason: CodewordsWinReason, winner?: CodewordsTeam): Step {
  const points = winner && Object.fromEntries(state.teams[winner].memberIds.map((id) => [id, WIN_POINTS]));
  return {
    state: {
      ...state,
      phase: 'game_over',
      winner,
      winReason,
      points,
      pointers: [],
      voterIds: [],
      unopposedAt: undefined,
      phaseDeadline: undefined,
    },
    voiceClip: winner && `codewords_${winner}_wins`,
    sfx: winner ? 'victoryFanfare' : 'gavelBang',
    scoreDeltas: points,
  };
}

function readClue(word: unknown): LocalizedText | null {
  if (typeof word === 'string') return { zh: cleanClue(word), en: cleanClue(word) };
  const { zh, en } = (word ?? {}) as Partial<Record<'zh' | 'en', unknown>>;
  return typeof zh === 'string' && typeof en === 'string' ? { zh: cleanClue(zh), en: cleanClue(en) } : null;
}

function giveClue(state: CodewordsState, action: { word: unknown; count: unknown }, seats: PlayerSeat[]): StepResult {
  const { word: raw, count } = action;
  const word = readClue(raw);
  if (!word) return { state, error: codewordsClueProblem('', []) ?? NOT_NOW };
  const open = openWords(state.cards);
  const problem = codewordsClueProblem(toSimplified(word.zh), open) ?? codewordsClueProblem(toSimplified(word.en), open);
  if (problem) return { state, error: problem };
  const highest = Math.min(MAX_CLUE_COUNT, remainingOf(state.cards, state.turn));
  if (typeof count !== 'number' || !Number.isInteger(count) || count < 1 || count > highest) {
    return { state, error: BAD_COUNT };
  }
  const clue: CodewordsClue = { team: state.turn, word, count, cards: [] };
  const next = { ...state, clues: [...state.clues, clue], guessesLeft: count + 1 };
  return { state: startGuess(next, state.options.guessSeconds * 1_000, Date.now(), seats), sfx: 'revealDrum' };
}

// ------------------------------------------------------------------ guesses

const currentClue = (state: CodewordsState): CodewordsClue | undefined => state.clues.at(-1);

const votes = (state: CodewordsState) => state.pointers.filter((p) => state.voterIds.includes(p.playerId));

/** The one thing everybody who has an opinion points at. */
function soleTarget(state: CodewordsState): CodewordsTarget | undefined {
  const targets = new Set(votes(state).map((p) => p.target));
  return targets.size === 1 ? [...targets][0] : undefined;
}

function withPointers(state: CodewordsState, change: Partial<CodewordsState>, now: number): CodewordsState {
  const next = { ...state, ...change };
  const sole = soleTarget(next);
  if (sole === undefined) return { ...next, unopposedAt: undefined };
  return sole === soleTarget(state) ? next : { ...next, unopposedAt: now + UNOPPOSED_MS };
}

/** People drop out, come back and hand over to the AI in the middle of a turn. */
function refreshVoters(state: CodewordsState, seats: PlayerSeat[], now: number): CodewordsState {
  const voterIds = votersOf(state, seats);
  return voterIds.join() === state.voterIds.join() ? state : withPointers(state, { voterIds }, now);
}

function isAgreed(state: CodewordsState, target: CodewordsTarget, now: number): boolean {
  const support = votes(state).filter((p) => p.target === target).length;
  if (support >= majorityOf(state.voterIds)) return true;
  return soleTarget(state) === target && state.unopposedAt !== undefined && now >= state.unopposedAt;
}

function targetProblem(state: CodewordsState, target: unknown): LocalizedText | null {
  if (target === 'stop') return currentClue(state)?.cards.length ? null : TURN_ONE_FIRST;
  if (typeof target !== 'number' || !Number.isInteger(target)) return BAD_CARD;
  const card = state.cards[target];
  return card && !card.turned ? null : BAD_CARD;
}

function applyGuess(state: CodewordsState, playerId: string, action: CodewordsAction): StepResult {
  if (action.type !== 'point' && action.type !== 'confirm') return { state, error: NOT_NOW };
  const team = state.teams[state.turn];
  if (!team.memberIds.includes(playerId)) return { state, error: NOT_YOUR_TURN };
  if (team.captainId === playerId) return { state, error: CAPTAINS_WATCH };

  const now = Date.now();
  const { target } = action;
  const rest = state.pointers.filter((p) => p.playerId !== playerId);
  if (action.type === 'point' && target === null) return { state: withPointers(state, { pointers: rest }, now) };
  const problem = targetProblem(state, target);
  if (problem || target === null) return { state, error: problem ?? BAD_CARD };
  const mine = state.pointers.find((p) => p.playerId === playerId)?.target;
  if (action.type === 'point') {
    if (mine === target) return { state };
    return { state: withPointers(state, { pointers: [...rest, { playerId, target }] }, now) };
  }

  if (!state.voterIds.includes(playerId) || mine !== target || !isAgreed(state, target, now)) {
    return { state, error: NOT_AGREED };
  }
  return target === 'stop' ? endTurn(state, now, 'stopped') : takeCard(state, target, playerId, now);
}

function takeCard(state: CodewordsState, card: number, playerId: string, now: number): Step {
  return {
    state: {
      ...state,
      phase: 'turning',
      lastTurned: { card, team: state.turn, playerId },
      unopposedAt: undefined,
      guessMsLeft: Math.max(0, (state.phaseDeadline ?? now) - now),
      phaseDeadline: now + TURNING_MS,
    },
    sfx: 'revealDrum',
  };
}

function showCard(state: CodewordsState, now: number): Step {
  const { card } = state.lastTurned!;
  const { owner } = state.cards[card];
  const hit = owner === state.turn;
  const clue = currentClue(state)!;
  return {
    state: {
      ...state,
      phase: 'reveal',
      cards: state.cards.map((c, i) => (i === card ? { ...c, turned: true } : c)),
      clues: [...state.clues.slice(0, -1), { ...clue, cards: [...clue.cards, card] }],
      guessesLeft: hit ? state.guessesLeft - 1 : 0,
      pointers: [],
      phaseDeadline: now + (hit ? REVEAL_HIT_MS : REVEAL_MISS_MS),
    },
    sfx: hit ? 'chipClink' : owner === 'assassin' ? 'swordClash' : 'gavelBang',
    voiceClip: owner === 'assassin' ? 'codewords_assassin' : undefined,
  };
}

function afterReveal(state: CodewordsState, now: number, seats: PlayerSeat[]): Step {
  const { owner } = state.cards[state.lastTurned!.card];
  if (owner === 'assassin') return finish(state, 'assassin', other(state.turn));
  const winner = TEAMS.find((team) => remainingOf(state.cards, team) === 0);
  if (winner) return finish(state, winner === state.turn ? 'all_found' : 'found_by_opponent', winner);
  if (state.guessesLeft === 0) return endTurn(state, now);
  return { state: startGuess(state, Math.max(state.guessMsLeft, MIN_GUESS_MS), now, seats) };
}

/** What happens when the clock runs out, or the host moves things along. */
function advance(state: CodewordsState, now: number, seats: PlayerSeat[]): Step {
  switch (state.phase) {
    case 'setup':
      return deal(state, now, seats);
    case 'clue':
      return endTurn(state, now, 'clue_timeout');
    case 'guess':
      return endTurn(state, now, 'guess_timeout');
    case 'turning':
      return showCard(state, now);
    case 'reveal':
      return afterReveal(state, now, seats);
    case 'game_over':
      return { state };
  }
}

// ---------------------------------------------------------------------- AI

const BOT_MAX_COUNT = 3;
const CLEAR_FIT = 0.7;
/** The least a card must have to do with a clue to be counted in its number. */
const LINKED_FIT = 0.45;

/** Finding several cards at once is what the game is about, for AI captains too. */
const EXTRA_CARD_VALUE = 0.7;

/**
 * Rates how many own cards a clue finds before it leads to the other team or the assassin.
 * Like a person, it takes its chances with bystanders when enough is to be won.
 */
function rateIdea(state: CodewordsState, sense: ClueSense): { count: number; value: number } {
  const fits: Record<CodewordsOwner, number[]> = { ruby: [], sapphire: [], bystander: [], assassin: [] };
  for (const { word, owner, turned } of state.cards) {
    if (!turned) fits[owner].push(fit(word, sense));
  }
  const mine = fits[state.turn].sort((a, b) => b - a);
  const theirs = Math.max(0, ...fits[other(state.turn)]);
  const assassin = Math.max(0, ...fits.assassin);
  const found = mine
    .filter((f) => f >= Math.max(theirs + 0.1, assassin + 0.2, LINKED_FIT))
    .slice(0, BOT_MAX_COUNT);
  const weakest = found.at(-1) ?? mine[0];
  const bystanders = fits.bystander.filter((f) => f >= weakest - 0.1).length;
  const count = Math.max(1, found.length);
  const gain = found.reduce((sum, f) => sum + f, 0) + mine[0] * 0.3 + (count - 1) * EXTRA_CARD_VALUE;
  return { count, value: gain - bystanders * 0.25 - theirs * 0.5 - assassin * 2 };
}

function chooseClue(state: CodewordsState): CodewordsAction | null {
  const open = openWords(state.cards);
  const said = new Set(state.clues.flatMap((clue) => [clue.word.zh, clue.word.en]));
  const usable = (name: string) => !said.has(name) && !codewordsClueProblem(name, open);
  const ideas = CLUE_IDEAS.map((idea) => {
    const { count, value } = rateIdea(state, idea.sense);
    return { idea, count, value: value + randomInt(30) / 100 };
  }).sort((a, b) => b.value - a.value);
  for (const { idea, count } of ideas) {
    const zh = idea.zh.find(usable);
    const en = idea.en.find(usable);
    if (zh && en) return { type: 'give_clue', word: { zh, en }, count };
  }
  return null;
}

/** Uses only what lies open on the table: words, turned cards and past clues. */
function chooseTarget(state: CodewordsState): CodewordsTarget {
  const open = state.cards.flatMap((card, i) => (card.turned ? [] : [i]));
  const best = (score: (word: LocalizedText) => number) =>
    open
      .map((card) => ({ card, score: score(state.cards[card].word), draw: randomInt(1_000) }))
      .sort((a, b) => b.score - a.score || b.draw - a.draw)[0];
  const scoreBy = (clues: CodewordsClue[]) => {
    const senses = clues.map((clue) => senseOfClue(clue.word));
    return (word: LocalizedText) => Math.max(0, ...senses.map((sense) => fit(word, sense)));
  };
  // Nobody reads a clue exactly the way it was meant.
  const hesitant = (score: (word: LocalizedText) => number) => (word: LocalizedText) =>
    score(word) - randomInt(35) / 100;

  const clue = currentClue(state)!;
  const unfinished = state.clues
    .slice(0, -1)
    .filter((c) => c.team === state.turn)
    .filter((c) => c.cards.filter((card) => state.cards[card].owner === c.team).length < c.count);

  if (clue.cards.length < clue.count) {
    const guess = best(hesitant(scoreBy([clue])));
    if (guess.score > 0.1) return guess.card;
    if (clue.cards.length > 0) return 'stop';
  }
  const leftover = best(scoreBy(unfinished));
  if (leftover.score >= CLEAR_FIT) return leftover.card;
  if (clue.cards.length > 0) return 'stop';
  // The clue means nothing to it: stay away from what the other team is after.
  const theirs = scoreBy(state.clues.filter((c) => c.team !== state.turn));
  return best((word) => -theirs(word)).card;
}

function botGuess(state: CodewordsState, botId: string, seats: PlayerSeat[]): CodewordsAction | null {
  const now = Date.now();
  const guessers = guessersOf(state.teams[state.turn]);
  if (!guessers.includes(botId)) return null;
  const someoneMayReturn = seats.some((s) => guessers.includes(s.id) && !s.isBot && !s.botTakeover && !s.connected);
  if (someoneMayReturn && (state.phaseDeadline ?? now) - now > BOT_STAND_IN_MS) return null;
  const mine = state.pointers.find((p) => p.playerId === botId)?.target;

  if (!state.voterIds.includes(botId)) {
    const waited = now - (state.guessStartedAt ?? now) >= BOT_HINT_MS;
    if (!waited || state.pointers.length > 0) return null;
    const idea = chooseTarget(state);
    return idea === 'stop' ? null : { type: 'point', target: idea };
  }

  const leading = votes(state)[0]?.target;
  if (mine === undefined) return { type: 'point', target: leading ?? chooseTarget(state) };
  if (isAgreed(state, mine, now)) return { type: 'confirm', target: mine };
  return leading !== undefined && leading !== mine ? { type: 'point', target: leading } : null;
}

// -------------------------------------------------------------- definition

/** Right a moment ago, but somebody else or the clock was faster. No reason to complain. */
function isLateTap(state: CodewordsState, action: CodewordsAction): boolean {
  if (state.phase === 'setup') return false;
  switch (action.type) {
    case 'ready':
    case 'switch_team':
    case 'take_captain':
    case 'pass_captain':
      return true;
    case 'point':
    case 'confirm':
      return state.phase !== 'guess';
    default:
      return false;
  }
}

const shift = (at: number | undefined, deltaMs: number) => (at === undefined ? undefined : at + deltaMs);

export const codewordsGame: GameDefinition<
  CodewordsState,
  CodewordsOptions & Record<string, unknown>,
  CodewordsPublicState,
  CodewordsPrivateState,
  CodewordsAction
> = {
  id: 'codewords',
  minPlayers: 4,
  maxPlayers: 10,
  defaultOptions: { clueSeconds: 90, guessSeconds: 90 },

  createInitialState(seats, { clueSeconds, guessSeconds }, context) {
    return {
      state: {
        options: { clueSeconds, guessSeconds },
        phase: 'setup',
        teams: dealTeams(seats),
        readyIds: [],
        switchIds: [],
        turn: 'ruby',
        words: drawWords(context?.usedContent ?? []),
        cards: [],
        clues: [],
        guessesLeft: 0,
        pointers: [],
        voterIds: [],
        guessMsLeft: 0,
        idleTurns: 0,
        phaseDeadline: Date.now() + SETUP_MS,
      },
      voiceClip: 'codewords_teams',
    };
  },

  applyAction(state, actorId, action, seats) {
    const team = teamOf(state, actorId);
    if (!team) return { state, error: NOT_NOW };
    if (isLateTap(state, action)) return { state };
    switch (state.phase) {
      case 'setup':
        return applySetup(state, actorId, action, seats);
      case 'clue':
        if (action.type !== 'give_clue') return { state, error: NOT_NOW };
        if (state.teams[state.turn].captainId !== actorId) return { state, error: NOT_YOUR_TURN };
        return giveClue(state, action, seats);
      case 'guess': {
        const result = applyGuess(refreshVoters(state, seats, Date.now()), actorId, action);
        return result.error ? { state, error: result.error } : result;
      }
      default:
        return { state, error: NOT_NOW };
    }
  },

  projectPublic(state) {
    const over = state.phase === 'game_over';
    return {
      phase: state.phase,
      teams: state.teams,
      readyIds: state.readyIds,
      switchIds: state.switchIds,
      turn: state.turn,
      cards: state.cards.map(({ word, turned, owner }) => ({
        word,
        turned,
        ...(turned || over ? { owner } : {}),
      })),
      remaining: { ruby: remainingOf(state.cards, 'ruby'), sapphire: remainingOf(state.cards, 'sapphire') },
      clues: state.clues,
      guessesLeft: state.guessesLeft,
      pointers: state.pointers,
      voterIds: state.voterIds,
      majority: majorityOf(state.voterIds),
      unopposedAt: state.unopposedAt,
      lastTurned: state.lastTurned,
      lastEnd: state.lastEnd,
      winner: state.winner,
      winReason: state.winReason,
      points: state.points,
      phaseDeadline: state.phaseDeadline,
    };
  },

  projectPrivate(state, playerId) {
    const isCaptain = TEAMS.some((team) => state.teams[team].captainId === playerId);
    if (state.phase === 'setup' || !isCaptain) return { playerId };
    return { playerId, key: state.cards.map((card) => card.owner) };
  },

  computeBotAction(state, botId, seats) {
    if (state.phase === 'guess') return botGuess(state, botId, seats);
    if (state.phase === 'clue' && state.teams[state.turn].captainId === botId) return chooseClue(state);
    return null;
  },

  botPaceMs: (state) => (state.phase === 'clue' ? [5_000, 9_000] : [1_600, 2_800]),

  onTick(state, now, seats) {
    if (state.phaseDeadline !== undefined && now >= state.phaseDeadline) return advance(state, now, seats);
    if (state.phase === 'setup') return everyoneReady(state, seats) ? deal(state, now, seats) : null;
    if (state.phase !== 'guess') return null;
    const refreshed = refreshVoters(state, seats, now);
    return refreshed === state ? null : { state: refreshed };
  },

  forceSkipCurrent: (state, seats) => advance(state, Date.now(), seats),

  shiftDeadlines: (state, deltaMs) => ({
    ...state,
    phaseDeadline: shift(state.phaseDeadline, deltaMs),
    unopposedAt: shift(state.unopposedAt, deltaMs),
    guessStartedAt: shift(state.guessStartedAt, deltaMs),
  }),
};
