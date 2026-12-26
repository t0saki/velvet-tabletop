import type { LocalizedText } from '../../shared/types/common.js';
import {
  KAIJU_CARDS,
  KAIJU_FACES,
  KAIJU_MONSTERS,
  KAIJU_RULES,
  isKaijuUp,
  kaijuCardObstacle,
  kaijuDamage,
  kaijuFreePlace,
  kaijuHarbourOpen,
  kaijuHas,
  kaijuPrice,
  kaijuRivals,
  readKaijuDice,
  type KaijuBeat,
  type KaijuCardId,
  type KaijuChange,
  type KaijuEnding,
  type KaijuFace,
  type KaijuMonsterId,
  type KaijuOptions,
  type KaijuPhase,
  type KaijuPlayer,
  type KaijuPrivateState,
  type KaijuPublicState,
  type KaijuRanking,
} from '../../shared/types/kaiju.js';
import { kaijuBotAction } from '../data/kaijuBots.js';
import { randomInt, shuffle } from '../lib/random.js';
import type { GameDefinition, GameStep, GameStepResult, StepEffects } from './engine.js';

const CHOOSE_MS = 20_000;
const READY_MS = 10_000;
const ROLL_MS = 1_200;
const LANDED_MS = 1_200;
const FLEE_MS = 10_000;
const SHOP_MS = 25_000;
/** For somebody whose clock has already run out once and who has not come back since. */
const AWAY_MS = 6_000;
const WINNING_BEAT_MS = 2_000;

const BEAT_MS: Record<KaijuBeat['kind'], number> = {
  turn: WINNING_BEAT_MS,
  gain: 1_600,
  nothing: 1_300,
  claws: 1_700,
  knockout: 2_600,
  flight: 1_500,
  enter: 1_600,
  card: 2_100,
};

const BEAT_SFX: Record<KaijuBeat['kind'], string> = {
  turn: 'cardSlide',
  gain: 'chipClink',
  nothing: 'tick',
  claws: 'swordClash',
  knockout: 'gavelBang',
  flight: 'cardSlide',
  enter: 'revealDrum',
  card: 'cashRegister',
};

/** From this much fame on, the announcer warns the table. */
const CLOSE_TO_WINNING = 20;

/** What is still to happen in this turn, in this order. */
type TurnStep = 'gain' | 'claws' | 'knockouts' | 'flee' | 'enter' | 'shop';

/** Knockouts come twice: a monster that flees may still hurt whoever drove it out. */
const AFTER_ROLLING: TurnStep[] = ['gain', 'claws', 'knockouts', 'flee', 'knockouts', 'enter', 'shop'];
const AFTER_BUYING: TurnStep[] = ['knockouts', 'shop'];

interface Flight {
  attackerId: string;
  askedIds: string[];
  answers: Record<string, boolean>;
}

export interface KaijuState {
  options: KaijuOptions;
  phase: KaijuPhase;
  round: number;
  turn: number;
  /** In turn order; the first one starts every round. */
  players: KaijuPlayer[];
  activeId: string | null;
  dice: KaijuFace[];
  kept: number[];
  rollsMade: number;
  rollsLeft: number;
  timedOut: boolean;
  queue: TurnStep[];
  beat: KaijuBeat | null;
  flight: Flight | null;
  /** Hit by claws while in the city, in this turn. */
  corneredIds: string[];
  /** Who hit a monster last in this turn, and gets the fame if it falls. */
  hitBy: Record<string, string>;
  deck: KaijuCardId[];
  discard: KaijuCardId[];
  offer: KaijuCardId[];
  offerNo: number;
  /** The active player has bought one more turn. */
  encore: boolean;
  awayIds: string[];
  /** The turn in which a monster went out for good. */
  outInTurn: Record<string, number>;
  warned: boolean;
  rankings: KaijuRanking[] | null;
  ending: KaijuEnding | null;
  phaseDeadline?: number;
}

export type KaijuAction =
  | { type: 'choose'; monster: KaijuMonsterId }
  | { type: 'keep'; turn: number; roll: number; keep: number[] }
  | { type: 'roll'; turn: number; roll: number; keep: number[] }
  | { type: 'stop'; turn: number; roll: number }
  | { type: 'flee'; turn: number; flee: boolean }
  | { type: 'buy'; turn: number; offerNo: number; card: KaijuCardId }
  | { type: 'sweep'; turn: number; offerNo: number }
  | { type: 'done'; turn: number };

const REFUSED = {
  notYourTurn: { zh: '还没轮到你', en: 'It is not your turn' },
  taken: { zh: '这只已经有人选了', en: 'Somebody already has this one' },
  noSuchMonster: { zh: '没有这只怪兽', en: 'There is no such monster' },
  noSuchDice: { zh: '没有这样的骰子', en: 'Those are not your dice' },
  allKept: { zh: '至少要重掷一颗', en: 'Leave at least one die to reroll' },
  notAsked: { zh: '现在不用决定逃不逃', en: 'You have nothing to flee from now' },
  noSuchAnswer: { zh: '选留下或者逃走', en: 'Choose to stay or to flee' },
  noSuchCard: { zh: '台面上没有这张牌', en: 'That card is not on offer' },
  noEnergy: { zh: '电不够', en: 'Not enough energy' },
  useless: { zh: '这张牌现在用不上', en: 'That card does nothing for you now' },
} satisfies Record<string, LocalizedText>;

type Players = KaijuPlayer[];

const playerOf = (players: Players, id: string | null) => players.find((p) => p.playerId === id);

const patch = (players: Players, id: string, change: (p: KaijuPlayer) => Partial<KaijuPlayer>): Players =>
  players.map((p) => (p.playerId === id ? { ...p, ...change(p) } : p));

const addFame = (players: Players, id: string, n: number) =>
  patch(players, id, (p) => ({ fame: Math.max(0, p.fame + n) }));

const addEnergy = (players: Players, id: string, n: number) =>
  patch(players, id, (p) => ({ energy: Math.max(0, p.energy + n) }));

const heal = (players: Players, id: string, n: number) =>
  patch(players, id, (p) => ({ life: Math.min(p.maxLife, p.life + n) }));

const rollDie = (): KaijuFace => KAIJU_FACES[randomInt(KAIJU_FACES.length)];

const diceOf = (p: KaijuPlayer) => KAIJU_RULES.dice + (kaijuHas(p, 'second_head') ? KAIJU_CARDS.second_head.n : 0);
const rollsOf = (p: KaijuPlayer) => KAIJU_RULES.rolls + (kaijuHas(p, 'spring_legs') ? KAIJU_CARDS.spring_legs.n : 0);

/** Damage already reduced by armour. Remembers who dealt it, in case somebody falls. */
function hurt(state: KaijuState, attackerId: string, hits: Record<string, number>): KaijuState {
  let { players } = state;
  const hitBy = { ...state.hitBy };
  for (const [id, amount] of Object.entries(hits)) {
    if (amount <= 0) continue;
    const dealt = Math.min(amount, playerOf(players, id)!.life);
    players = patch(players, id, (p) => ({ life: p.life - dealt }));
    players = patch(players, attackerId, (p) => ({ damageDealt: p.damageDealt + dealt }));
    hitBy[id] = attackerId;
  }
  return { ...state, players, hitBy };
}

const hurtEach = (state: KaijuState, attackerId: string, targets: Players, amount: number) =>
  hurt(state, attackerId, Object.fromEntries(targets.map((t) => [t.playerId, kaijuDamage(t, amount)])));

function changesBetween(before: Players, after: Players): Record<string, KaijuChange> {
  const changes: Record<string, KaijuChange> = {};
  for (const now of after) {
    const was = playerOf(before, now.playerId)!;
    const change: KaijuChange = {};
    for (const key of ['life', 'fame', 'energy'] as const) {
      if (now[key] !== was[key]) change[key] = now[key] - was[key];
    }
    if (Object.keys(change).length > 0) changes[now.playerId] = change;
  }
  return changes;
}

type BeatDetails = Omit<KaijuBeat, 'no' | 'changes'>;

const withBeat = (before: KaijuState, after: KaijuState, details: BeatDetails): KaijuState => ({
  ...after,
  beat: { no: (before.beat?.no ?? 0) + 1, changes: changesBetween(before.players, after.players), ...details },
});

/** Shows what just happened for a moment, before the turn goes on. */
function play(
  before: KaijuState,
  after: KaijuState,
  details: BeatDetails,
  now: number,
  effects: StepEffects = {},
): GameStep<KaijuState> {
  // One line at a time: if something else is announced now, the warning comes with the next step.
  const close = !effects.voiceClip && !after.warned && after.players.some((p) => p.fame >= CLOSE_TO_WINNING && p.fame < KAIJU_RULES.fameToWin);
  return {
    state: {
      ...withBeat(before, after, details),
      phase: 'resolve',
      warned: after.warned || close,
      phaseDeadline: now + BEAT_MS[details.kind],
    },
    sfx: BEAT_SFX[details.kind],
    ...(close && { voiceClip: 'kaiju_close' }),
    ...effects,
  };
}

// ------------------------------------------------------------------ the turn

const clockFor = (state: KaijuState, id: string, ms: number) => (state.awayIds.includes(id) ? Math.min(ms, AWAY_MS) : ms);

/**
 * Going first is worth something, because the match ends the moment somebody has enough fame. It is
 * paid back in energy, in turn order; the numbers come from simulated matches.
 */
const START_ENERGY: Record<number, readonly number[]> = {
  3: [2, 5, 5],
  4: [3, 4, 5, 5],
  5: [3, 4, 5, 5, 6],
  6: [3, 4, 4, 5, 5, 6],
};
/** Without comebacks other seats need the help; with three it is whoever has to enter the city first. */
const START_ENERGY_OUT: typeof START_ENERGY = { ...START_ENERGY, 3: [5, 4, 3], 5: [3, 4, 4, 5, 5] };

function startMatch(state: KaijuState, now: number): GameStep<KaijuState> {
  const taken = new Set(state.players.map((p) => p.monster));
  const free = shuffle(KAIJU_MONSTERS.filter((m) => !taken.has(m)));
  const players = state.players.map((p) => (p.monster ? p : { ...p, monster: free.pop()! }));
  const first = randomInt(players.length);
  const energy = (state.options.afterKnockout === 'out' ? START_ENERGY_OUT : START_ENERGY)[players.length];
  const seated = {
    ...state,
    players: [...players.slice(first), ...players.slice(0, first)].map((p, i) => ({ ...p, energy: energy[i] })),
    round: 1,
  };
  return beginTurn(seated, seated.players[0].playerId, now);
}

function beginTurn(before: KaijuState, id: string, now: number, effects: StepEffects = {}): GameStep<KaijuState> {
  const returns = playerOf(before.players, id)!.status === 'down';
  const players = patch(before.players, id, (p) => {
    // An encore follows at once, so nothing was held in between.
    const holds = p.place !== null && !before.encore;
    const life = returns ? KAIJU_RULES.comebackLife : p.life;
    const fame = holds ? KAIJU_RULES.holdFame + (kaijuHas(p, 'landlord') ? KAIJU_CARDS.landlord.n : 0) : 0;
    return {
      status: 'up',
      life: Math.min(p.maxLife, life + (kaijuHas(p, 'night_nurse') ? KAIJU_CARDS.night_nurse.n : 0)),
      fame: p.fame + fame,
      energy: p.energy + (kaijuHas(p, 'eel_tail') ? KAIJU_CARDS.eel_tail.n : 0),
    };
  });
  const me = playerOf(players, id)!;
  const after: KaijuState = {
    ...before,
    players,
    turn: before.turn + 1,
    activeId: id,
    dice: [],
    kept: [],
    rollsMade: 0,
    rollsLeft: rollsOf(me),
    timedOut: false,
    queue: [],
    flight: null,
    corneredIds: [],
    hitBy: {},
    encore: false,
  };
  const played = play(before, after, { kind: 'turn', actorId: id, ...(returns && { returns }) }, now, effects);
  if (endingOf(played.state)) return played;
  return { ...played, state: { ...played.state, phase: 'ready', phaseDeadline: now + clockFor(after, id, READY_MS) } };
}

function roll(state: KaijuState, kept: number[], now: number): GameStep<KaijuState> {
  const me = playerOf(state.players, state.activeId)!;
  return {
    state: {
      ...state,
      phase: 'rolling',
      dice: Array.from({ length: diceOf(me) }, (_, i) => (kept.includes(i) ? state.dice[i] : rollDie())),
      kept,
      rollsMade: state.rollsMade + 1,
      rollsLeft: state.rollsLeft - 1,
      phaseDeadline: now + ROLL_MS,
    },
    sfx: 'diceRoll',
  };
}

function afterRoll(state: KaijuState, now: number): GameStep<KaijuState> {
  if (state.rollsLeft === 0) return { state: { ...state, phase: 'landed', phaseDeadline: now + LANDED_MS } };
  const ms = clockFor(state, state.activeId!, state.options.turnSeconds * 1_000);
  return { state: { ...state, phase: 'decide', phaseDeadline: now + ms } };
}

const resolveDice = (state: KaijuState, now: number) => nextStep({ ...state, queue: AFTER_ROLLING }, now);

/** Plays the next thing in the queue that has any effect; when there is nothing left, the turn is over. */
function nextStep(state: KaijuState, now: number): GameStep<KaijuState> {
  const ending = endingOf(state);
  if (ending) return finishMatch(state, ending);
  const [step, ...queue] = state.queue;
  if (!step) return endTurn(state, now);
  const rest = { ...state, queue };
  // A monster that fell in its own turn does nothing more, but its fall still has to be settled.
  if (step !== 'knockouts' && !isKaijuUp(playerOf(state.players, state.activeId)!)) return nextStep(rest, now);
  return STEPS[step](rest, now) ?? nextStep(rest, now);
}

const STEPS: Record<TurnStep, (state: KaijuState, now: number) => GameStep<KaijuState> | null> = {
  gain(state, now) {
    const id = state.activeId!;
    const { fame, energy, heal: healing, hits } = readKaijuDice(state.players, id, state.dice);
    if (fame + energy + healing === 0) {
      return Object.keys(hits).length > 0 ? null : play(state, state, { kind: 'nothing', actorId: id }, now);
    }
    const players = heal(addEnergy(addFame(state.players, id, fame), id, energy), id, healing);
    return play(state, { ...state, players }, { kind: 'gain', actorId: id }, now);
  },

  claws(state, now) {
    const id = state.activeId!;
    const { hits } = readKaijuDice(state.players, id, state.dice);
    if (Object.keys(hits).length === 0) return null;
    let after = hurt(state, id, hits);
    const struck = after.players.filter((p) => hits[p.playerId] > 0);
    const me = playerOf(state.players, id)!;
    if (kaijuHas(me, 'sticky_paws')) after = { ...after, players: takeEnergy(after.players, id, struck, KAIJU_CARDS.sticky_paws.n) };
    if (kaijuHas(me, 'fan_club') && struck.length > 0) {
      after = { ...after, players: addFame(after.players, id, KAIJU_CARDS.fan_club.n) };
    }
    for (const spiky of struck.filter((p) => p.life > 0 && kaijuHas(p, 'back_spikes'))) {
      after = hurtEach(after, spiky.playerId, [playerOf(after.players, id)!], KAIJU_CARDS.back_spikes.n);
    }
    after = { ...after, corneredIds: struck.filter((p) => p.place !== null).map((p) => p.playerId) };
    return play(state, after, { kind: 'claws', actorId: id }, now);
  },

  knockouts(state, now) {
    const fallen = state.players.filter((p) => isKaijuUp(p) && p.life <= 0);
    const saved = fallen.find((p) => kaijuHas(p, 'spare_egg'));
    if (saved) return useSpareEgg(state, saved, now);
    if (fallen.length === 0) return null;
    // One winner at a time: spikes can bring down the attacker in the same moment as its victim.
    const winnerId = state.hitBy[fallen[0].playerId];
    return knockOut(state, winnerId, fallen.filter((p) => state.hitBy[p.playerId] === winnerId), now);
  },

  flee(state, now) {
    const askedIds = state.corneredIds.filter((id) => {
      const p = playerOf(state.players, id)!;
      return isKaijuUp(p) && p.place !== null;
    });
    if (askedIds.length === 0) return null;
    const flight = { attackerId: state.activeId!, askedIds, answers: {} };
    const ms = Math.max(...askedIds.map((id) => clockFor(state, id, FLEE_MS)));
    return { state: { ...state, phase: 'flee', flight, phaseDeadline: now + ms } };
  },

  enter(state, now) {
    const id = state.activeId!;
    const place = kaijuFreePlace(state.players);
    if (!place || playerOf(state.players, id)!.place !== null) return null;
    const players = addFame(patch(state.players, id, () => ({ place })), id, KAIJU_RULES.enterFame);
    return play(state, { ...state, players }, { kind: 'enter', actorId: id, place }, now);
  },

  shop(state, now) {
    if (!canShop(state)) return null;
    return { state: { ...state, phase: 'shop', phaseDeadline: now + clockFor(state, state.activeId!, SHOP_MS) } };
  },
};

const CHEAPEST = Math.min(...Object.values(KAIJU_CARDS).map((c) => c.cost));

/** Nobody waits for a shop where nothing can be bought, not even after new cards. */
function canShop(state: KaijuState): boolean {
  const me = playerOf(state.players, state.activeId)!;
  return (
    state.offer.some((card) => kaijuCardObstacle(state.players, me, card) === null) ||
    me.energy >= KAIJU_RULES.sweepCost + CHEAPEST
  );
}

function useSpareEgg(state: KaijuState, owner: KaijuPlayer, now: number): GameStep<KaijuState> {
  const card = 'spare_egg';
  const players = patch(state.players, owner.playerId, (p) => ({
    life: KAIJU_CARDS[card].n,
    cards: p.cards.filter((c) => c !== card),
  }));
  const after = { ...state, players, discard: [...state.discard, card] satisfies KaijuCardId[], queue: ['knockouts' as const, ...state.queue] };
  return play(state, after, { kind: 'card', actorId: owner.playerId, card }, now, { sfx: 'cardFlip' });
}

function knockOut(state: KaijuState, winnerId: string, fallen: Players, now: number): GameStep<KaijuState> {
  const comesBack = state.options.afterKnockout === 'comeback';
  const isFirst = state.players.every((p) => p.knockouts === 0);
  let { players } = state;
  const outInTurn = { ...state.outInTurn };
  const discard = [...state.discard];
  for (const { playerId, cards } of fallen) {
    if (!comesBack) discard.push(...cards);
    players = patch(players, playerId, (p) => ({
      status: comesBack ? 'down' : 'out',
      life: 0,
      fame: comesBack ? Math.max(0, p.fame - KAIJU_RULES.fallFame) : p.fame,
      place: null,
      cards: comesBack ? p.cards : [],
    }));
    if (!comesBack) outInTurn[playerId] = state.turn;
    players = patch(players, winnerId, (p) => ({
      fame: p.fame + KAIJU_RULES.knockoutFame,
      knockouts: p.knockouts + 1,
    }));
  }
  // With too few left for a harbour, whoever sits in it is outside again.
  if (!kaijuHarbourOpen(players)) players = players.map((p) => (p.place === 'harbour' ? { ...p, place: null } : p));
  return play(
    state,
    { ...state, players, outInTurn, discard, queue: ['knockouts', ...state.queue] },
    { kind: 'knockout', actorId: winnerId, downIds: fallen.map((p) => p.playerId) },
    now,
    isFirst ? { voiceClip: 'kaiju_knockout' } : {},
  );
}

/** Who has not answered stays, unless the next hit could be the last. */
function settleFlight(state: KaijuState, now: number): GameStep<KaijuState> {
  const { attackerId, askedIds } = state.flight!;
  const lateIds = askedIds.filter((id) => !(id in state.flight!.answers));
  const answers = { ...state.flight!.answers };
  for (const id of lateIds) answers[id] = playerOf(state.players, id)!.life <= KAIJU_RULES.panicLife;
  const fledIds = askedIds.filter((id) => answers[id]);
  const stayedIds = askedIds.filter((id) => !answers[id]);
  let after: KaijuState = { ...state, flight: null };
  for (const id of fledIds) {
    after = { ...after, players: patch(after.players, id, () => ({ place: null })) };
    if (kaijuHas(playerOf(after.players, id)!, 'banana_peel')) {
      after = hurtEach(after, id, [playerOf(after.players, attackerId)!], KAIJU_CARDS.banana_peel.n);
    }
  }
  return play(state, after, { kind: 'flight', actorId: askedIds[0], fledIds, stayedIds, lateIds }, now);
}

function endTurn(state: KaijuState, now: number): GameStep<KaijuState> {
  const { players } = state;
  const at = players.findIndex((p) => p.playerId === state.activeId);
  if (state.encore && isKaijuUp(players[at])) return beginTurn(state, players[at].playerId, now);
  const later = players.slice(at + 1).find((p) => p.status !== 'out');
  if (later) return beginTurn(state, later.playerId, now);
  if (state.round >= KAIJU_RULES.lastRound) return finishMatch(state, 'dawn');
  const round = state.round + 1;
  const first = players.find((p) => p.status !== 'out')!;
  const effects = round === KAIJU_RULES.lastRound ? { voiceClip: 'kaiju_last_round' } : {};
  return beginTurn({ ...state, round }, first.playerId, now, effects);
}

// ------------------------------------------------------------------ cards

/** The three on offer, filled up from the deck; the discard pile comes back when that is empty. */
function deal(state: KaijuState, offer: Array<KaijuCardId | null>): KaijuState {
  let deck = [...state.deck];
  let discard = [...state.discard];
  const filled = offer.map((card) => {
    if (card) return card;
    if (deck.length === 0) [deck, discard] = [shuffle(discard), []];
    return deck.pop() ?? null;
  });
  return { ...state, deck, discard, offer: filled.filter((c) => c !== null), offerNo: state.offerNo + 1 };
}

function takeEnergy(players: Players, takerId: string, victims: Players, each: number): Players {
  return victims.reduce((all, victim) => {
    const taken = Math.min(each, victim.energy);
    return addEnergy(addEnergy(all, victim.playerId, -taken), takerId, taken);
  }, players);
}

const highest = (players: Players, value: (p: KaijuPlayer) => number): Players => {
  const top = Math.max(...players.map(value));
  return players.filter((p) => value(p) === top);
};

/** What a card does at the moment it is bought. The lasting effects sit where they apply. */
function useCard(state: KaijuState, id: string, card: KaijuCardId): KaijuState {
  const { n } = KAIJU_CARDS[card];
  const { players } = state;
  const rivals = kaijuRivals(players, id);
  /** Nobody can hurt a monster that already lies on the ground. */
  const standing = rivals.filter(isKaijuUp);
  switch (card) {
    case 'front_page':
    case 'movie':
    case 'statue':
      return { ...state, players: addFame(players, id, n) };
    case 'rampage':
      return { ...state, players: patch(addFame(players, id, n), id, (p) => ({ life: p.life - kaijuDamage(p, n) })) };
    case 'night_market':
    case 'hot_spring':
      return { ...state, players: heal(players, id, n) };
    case 'thunderstorm':
    case 'meteor':
      return hurtEach(state, id, standing, n);
    case 'tail_whip':
      return hurtEach(state, id, highest(standing, (p) => p.fame), n);
    case 'earthquake':
      return hurtEach(state, id, standing.filter((p) => p.place !== null), n);
    case 'power_line':
      return { ...state, players: takeEnergy(players, id, rivals, n) };
    case 'blackout':
      return { ...state, players: rivals.reduce((all, p) => addEnergy(all, p.playerId, -n), players) };
    case 'scandal':
      return { ...state, players: highest(rivals, (p) => p.fame).reduce((all, p) => addFame(all, p.playerId, -n), players) };
    case 'stolen_lunch': {
      const after = hurtEach(state, id, highest(standing, (p) => p.life), n);
      return { ...after, players: heal(after.players, id, n) };
    }
    case 'airdrop': {
      const cleared = players.map((p) => (p.place === 'city' ? { ...p, place: null } : p));
      const landed = patch(cleared, id, () => ({ place: 'city' }));
      return { ...state, players: addFame(landed, id, KAIJU_RULES.enterFame) };
    }
    case 'encore':
      return { ...state, encore: true };
    case 'big_belly':
      return { ...state, players: patch(players, id, (p) => ({ maxLife: p.maxLife + n, life: p.life + n })) };
    default:
      return state;
  }
}

function buy(state: KaijuState, id: string, card: KaijuCardId, now: number): GameStep<KaijuState> {
  const slot = state.offer.indexOf(card);
  const { lasts } = KAIJU_CARDS[card];
  const paid: KaijuState = {
    ...state,
    players: patch(state.players, id, (p) => ({
      energy: p.energy - kaijuPrice(p, card),
      cards: lasts ? [...p.cards, card] : p.cards,
    })),
    discard: lasts ? state.discard : [...state.discard, card],
    queue: AFTER_BUYING,
  };
  const after = deal(useCard(paid, id, card), state.offer.map((c, i) => (i === slot ? null : c)));
  return play(state, after, { kind: 'card', actorId: id, card }, now);
}

function sweep(state: KaijuState, id: string, now: number): GameStep<KaijuState> {
  const swept = deal(
    {
      ...state,
      players: addEnergy(state.players, id, -KAIJU_RULES.sweepCost),
      discard: [...state.discard, ...state.offer],
    },
    state.offer.map(() => null),
  );
  if (!canShop(swept)) return { ...endTurn(swept, now), sfx: 'cardSlide' };
  return { state: { ...swept, phaseDeadline: now + SHOP_MS }, sfx: 'cardSlide' };
}

// ------------------------------------------------------------------ the end

function endingOf(state: KaijuState): KaijuEnding | null {
  const standing = state.players.filter(isKaijuUp);
  if (standing.some((p) => p.life > 0 && p.fame >= KAIJU_RULES.fameToWin)) return 'fame';
  return standing.length === 1 && state.options.afterKnockout === 'out' ? 'last' : null;
}

/** 3, 2, 1 for a full table; fewer players share out fewer points. */
function pointsFor(place: number, players: number): number {
  const podium = players >= 5 ? [3, 2, 1] : players >= 3 ? [2, 1] : [1];
  return podium[place - 1] ?? 0;
}

function rank({ players, outInTurn }: KaijuState, ending: KaijuEnding): KaijuRanking[] {
  const score = (p: KaijuPlayer): number[] => [
    ending === 'last' && isKaijuUp(p) ? 1 : 0,
    outInTurn[p.playerId] ?? Number.MAX_SAFE_INTEGER,
    p.fame,
    p.life,
  ];
  const compare = (a: number[], b: number[]) => {
    const i = a.findIndex((value, k) => value !== b[k]);
    return i < 0 ? 0 : b[i] - a[i];
  };
  return players
    .map((p) => {
      const place = 1 + players.filter((q) => compare(score(q), score(p)) < 0).length;
      return { playerId: p.playerId, place, points: pointsFor(place, players.length) };
    })
    .sort((a, b) => a.place - b.place);
}

function finishMatch(state: KaijuState, ending: KaijuEnding): GameStep<KaijuState> {
  const rankings = rank(state, ending);
  return {
    state: { ...state, phase: 'game_over', activeId: null, queue: [], flight: null, ending, rankings, phaseDeadline: undefined },
    sfx: 'victoryFanfare',
    voiceClip: 'kaiju_winner',
    scoreDeltas: Object.fromEntries(rankings.filter((r) => r.points > 0).map((r) => [r.playerId, r.points])),
  };
}

// ------------------------------------------------------------------ the clock

/** Somebody who picks up the phone again gets the whole clock for the decision they are in. */
function markPresent(state: KaijuState, id: string, now: number): KaijuState {
  if (!state.awayIds.includes(id)) return state;
  const clocks: Partial<Record<KaijuPhase, number>> = {
    ready: READY_MS,
    decide: state.options.turnSeconds * 1_000,
    flee: FLEE_MS,
    shop: SHOP_MS,
  };
  return { ...state, awayIds: state.awayIds.filter((away) => away !== id), phaseDeadline: now + clocks[state.phase]! };
}

const markAway = (state: KaijuState): KaijuState => ({
  ...state,
  timedOut: true,
  awayIds: [...new Set([...state.awayIds, state.activeId!])],
});

function advance(state: KaijuState, now: number): GameStep<KaijuState> {
  switch (state.phase) {
    case 'choose':
      return startMatch(state, now);
    case 'ready':
      // Nothing is lost by a late first roll, so it does not count as being away.
      return roll(state, [], now);
    case 'rolling':
      return afterRoll(state, now);
    case 'decide':
      return resolveDice(markAway(state), now);
    case 'landed':
      return resolveDice(state, now);
    case 'resolve':
      return nextStep(state, now);
    case 'flee':
      return settleFlight(state, now);
    case 'shop':
      return endTurn(state, now);
    case 'game_over':
      return { state };
  }
}

// ------------------------------------------------------------------ actions

function choose(state: KaijuState, actorId: string, monster: unknown, now: number): GameStepResult<KaijuState> {
  if (state.phase !== 'choose') return { state };
  if (!KAIJU_MONSTERS.includes(monster as KaijuMonsterId)) return { state, error: REFUSED.noSuchMonster };
  const holder = state.players.find((p) => p.monster === monster);
  if (holder) return holder.playerId === actorId ? { state } : { state, error: REFUSED.taken };
  const players = patch(state.players, actorId, () => ({ monster: monster as KaijuMonsterId }));
  const chosen = { ...state, players };
  return players.every((p) => p.monster) ? startMatch(chosen, now) : { state: chosen };
}

/** The places of real dice, each once, or null for anything else. */
function readKeep(state: KaijuState, keep: unknown): number[] | null {
  if (!Array.isArray(keep) || keep.length > state.dice.length) return null;
  const valid = keep.every((i) => Number.isInteger(i) && i >= 0 && i < state.dice.length);
  return valid && new Set(keep).size === keep.length ? [...(keep as number[])].sort((a, b) => a - b) : null;
}

function handleDice(
  state: KaijuState,
  actorId: string,
  action: Extract<KaijuAction, { type: 'keep' | 'roll' | 'stop' }>,
  now: number,
): GameStepResult<KaijuState> {
  if (state.phase !== 'ready' && state.phase !== 'decide') return { state };
  if (action.turn !== state.turn || action.roll !== state.rollsMade) return { state };
  if (actorId !== state.activeId) return { state, error: REFUSED.notYourTurn };
  const present = { ...markPresent(state, actorId, now), timedOut: false };
  if (state.phase === 'ready') return action.type === 'roll' ? roll(present, [], now) : { state };
  if (action.type === 'stop') return resolveDice(present, now);
  const keep = readKeep(state, action.keep);
  if (!keep) return { state, error: REFUSED.noSuchDice };
  if (action.type === 'keep') return { state: { ...present, kept: keep } };
  if (keep.length === state.dice.length) return { state, error: REFUSED.allKept };
  return roll(present, keep, now);
}

function answerFlight(state: KaijuState, actorId: string, action: { turn: number; flee: boolean }, now: number): GameStepResult<KaijuState> {
  const { flight } = state;
  if (state.phase !== 'flee' || !flight || action.turn !== state.turn) return { state };
  if (!flight.askedIds.includes(actorId)) return { state, error: REFUSED.notAsked };
  if (typeof action.flee !== 'boolean') return { state, error: REFUSED.noSuchAnswer };
  if (actorId in flight.answers) return { state };
  const answers = { ...flight.answers, [actorId]: action.flee };
  const answered = { ...markPresent(state, actorId, now), flight: { ...flight, answers } };
  return flight.askedIds.every((id) => id in answers) ? settleFlight(answered, now) : { state: answered };
}

function handleShop(
  state: KaijuState,
  actorId: string,
  action: Extract<KaijuAction, { type: 'buy' | 'sweep' | 'done' }>,
  now: number,
): GameStepResult<KaijuState> {
  if (state.phase !== 'shop' || action.turn !== state.turn) return { state };
  if (actorId !== state.activeId) return { state, error: REFUSED.notYourTurn };
  const present = markPresent(state, actorId, now);
  if (action.type === 'done') return endTurn(present, now);
  if (action.offerNo !== state.offerNo) return { state };
  const me = playerOf(state.players, actorId)!;
  if (action.type === 'sweep') {
    return me.energy < KAIJU_RULES.sweepCost ? { state, error: REFUSED.noEnergy } : sweep(present, actorId, now);
  }
  if (!state.offer.includes(action.card)) return { state, error: REFUSED.noSuchCard };
  const obstacle = kaijuCardObstacle(state.players, me, action.card);
  if (obstacle) return { state, error: obstacle === 'energy' ? REFUSED.noEnergy : REFUSED.useless };
  return buy(present, actorId, action.card, now);
}

export const kaijuGame: GameDefinition<KaijuState, KaijuOptions, KaijuPublicState, KaijuPrivateState, KaijuAction> = {
  id: 'kaiju',
  minPlayers: 3,
  maxPlayers: 6,
  defaultOptions: { afterKnockout: 'comeback', turnSeconds: 25 },

  createInitialState(seats, rawOptions) {
    const table: KaijuState = {
      options: { ...this.defaultOptions, ...rawOptions },
      phase: 'choose',
      round: 0,
      turn: 0,
      players: seats.map((s) => ({
        playerId: s.id,
        monster: null,
        life: KAIJU_RULES.life,
        maxLife: KAIJU_RULES.life,
        fame: 0,
        energy: 0,
        place: null,
        status: 'up',
        cards: [],
        damageDealt: 0,
        knockouts: 0,
      })),
      activeId: null,
      dice: [],
      kept: [],
      rollsMade: 0,
      rollsLeft: 0,
      timedOut: false,
      queue: [],
      beat: null,
      flight: null,
      corneredIds: [],
      hitBy: {},
      deck: shuffle(Object.keys(KAIJU_CARDS) as KaijuCardId[]),
      discard: [],
      offer: [],
      offerNo: 0,
      encore: false,
      awayIds: [],
      outInTurn: {},
      warned: false,
      rankings: null,
      ending: null,
      phaseDeadline: Date.now() + CHOOSE_MS,
    };
    return { state: deal(table, Array<null>(KAIJU_RULES.offerSize).fill(null)), voiceClip: 'kaiju_start' };
  },

  applyAction(state, actorId, action) {
    const now = Date.now();
    if (!playerOf(state.players, actorId)) return { state };
    switch (action.type) {
      case 'choose':
        return choose(state, actorId, action.monster, now);
      case 'keep':
      case 'roll':
      case 'stop':
        return handleDice(state, actorId, action, now);
      case 'flee':
        return answerFlight(state, actorId, action, now);
      case 'buy':
      case 'sweep':
      case 'done':
        return handleShop(state, actorId, action, now);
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
    const inTheAir = (i: number) => state.phase === 'rolling' && !state.kept.includes(i);
    return {
      phase: state.phase,
      options: state.options,
      round: state.round,
      turn: state.turn,
      players: state.players,
      activeId: state.activeId,
      dice: state.dice.map((face, i) => (inTheAir(i) ? null : face)),
      kept: state.kept,
      rollsMade: state.rollsMade,
      rollsLeft: state.rollsLeft,
      timedOut: state.timedOut,
      beat: state.beat,
      flight: state.flight && {
        attackerId: state.flight.attackerId,
        askedIds: state.flight.askedIds,
        answeredIds: Object.keys(state.flight.answers),
      },
      encore: state.encore,
      offer: state.offer,
      offerNo: state.offerNo,
      rankings: state.rankings,
      ending: state.ending,
      phaseDeadline: state.phaseDeadline,
    };
  },

  projectPrivate: (_state, playerId) => ({ playerId }),

  computeBotAction: (state, botId, seats) => kaijuBotAction(state, botId, seats),

  botPaceMs(state) {
    switch (state.phase) {
      case 'choose':
        return [300, 900];
      case 'ready':
        return [1_100, 1_700];
      case 'flee':
        return [1_300, 2_300];
      default:
        return [1_700, 2_700];
    }
  },
};

