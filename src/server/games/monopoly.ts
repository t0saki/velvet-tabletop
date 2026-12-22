import type { LocalizedText } from '../../shared/types/common.js';
import type { PlayerSeat } from '../../shared/types.js';
import {
  MONOPOLY_BAIL,
  MONOPOLY_CARDS,
  MONOPOLY_JAIL,
  MONOPOLY_POT,
  MONOPOLY_PROPERTIES,
  MONOPOLY_SALARY,
  MONOPOLY_TAX,
  MONOPOLY_TILES,
  canBuildOn,
  isIn,
  minBidOf,
  monopolyRounds,
  netWorthOf,
  openingBid,
  ownedTiles,
  ownsGroup,
  propertyAt,
  rentOf,
  rollMs,
  salesValue,
  sellOutValue,
  suggestSales,
  type MonopolyAction,
  type MonopolyAuction,
  type MonopolyCardEffect,
  type MonopolyDebt,
  type MonopolyDeck,
  type MonopolyEvent,
  type MonopolyHolding,
  type MonopolyLogEntry,
  type MonopolyOptions,
  type MonopolyPhase,
  type MonopolyPlayer,
  type MonopolyPrivateState,
  type MonopolyProperty,
  type MonopolyPublicState,
  type MonopolyRanking,
  type MonopolySale,
} from '../../shared/types/monopoly.js';
import { monopolyBotAction } from '../data/monopolyBots.js';
import { pickOne, randomInt, shuffle } from '../lib/random.js';
import type { GameDefinition, GameStep, GameStepResult, StepEffects } from './engine.js';

/** Fewer players, more money each: the whole board costs the same. */
export const startingCash = (players: number) => (players <= 3 ? 6_000 : players <= 6 ? 5_000 : 4_000);
/** Whoever moves later finds fewer free properties. */
const LATER_START_BONUS = 150;

const LOG_SIZE = 16;
const POINTS = [3, 2, 1];

const CLOCK = {
  roll: 30_000,
  rollAfterExtra: 15_000,
  buy: 20_000,
  offer: 20_000,
  debt: 40_000,
  auction: 14_000,
  /** At least this much is left after every bid. */
  auctionAfterBid: 7_000,
} as const;
/** For people who let the clock run out before; see MonopolyPlayerPublic.away. */
const AWAY_MS = 6_000;
const SHOW_MS = { move: 2_600, bought: 1_800, auction: 2_800, bankrupt: 4_000 } as const;

export interface MonopolyState {
  options: MonopolyOptions;
  phase: MonopolyPhase;
  turn: number;
  round: number;
  maxRounds: number;
  players: MonopolyPlayer[];
  cursor: number;
  properties: Record<number, MonopolyHolding>;
  roll: MonopolyPublicState['roll'];
  card: MonopolyPublicState['card'];
  /** Doubles in a row in this turn. */
  doubles: number;
  extraUsed: boolean;
  auction: MonopolyAuction | null;
  auctionNo: number;
  /** This round's closing auction has been held. */
  roundAuctionDone: boolean;
  offer: MonopolyPublicState['offer'];
  debt: MonopolyDebt | null;
  pot: number;
  /** Cards still to come, by deck. Reshuffled when empty. */
  decks: Record<MonopolyDeck, number[]>;
  log: MonopolyLogEntry[];
  logSeq: number;
  /** Players whose clock ran out and who have not tapped since. */
  awayIds: string[];
  /** Highest offer turned down and how often, by `buyer:tile`; keeps AI players from nagging. */
  refusals: Record<string, { price: number; times: number }>;
  /** A line for the host voice that would give the throw away if it came before the piece has arrived. */
  voice: { clip: string; at: number } | null;
  rankings?: MonopolyRanking[];
  phaseDeadline?: number;
}

const say = (zh: string, en: string): LocalizedText => ({ zh, en });
const REFUSED = {
  unknown: say('这一步没看懂，再试一次', 'That did not work. Please try again.'),
  notPlaying: say('你已经出局了', 'You are out of the game'),
  notYou: say('还没轮到你', 'It is not your turn'),
  cash: say('现金不够', 'You do not have enough cash'),
  extraUsed: say('这个回合已经盖过楼或出过价了', 'You already built or made an offer this turn'),
  cannotBuild: say('这里现在不能盖楼', 'You cannot build here now'),
  cannotOffer: say('这处地产不能出价', 'You cannot make an offer for this property'),
  left: say('你已经退出这场拍卖', 'You left this auction'),
  leading: say('现在就是你最高', 'You already have the highest bid'),
  sales: say('这样还不够付，再选一些', 'That does not cover it yet. Pick more.'),
};
const outbid = (amount: number): LocalizedText =>
  say(`有人先出价了，现在至少要 ¥${amount}`, `Someone was faster. You now need at least ¥${amount}`);

/** One step in the making: a private copy of the state that may be changed freely. */
interface Play {
  s: MonopolyState;
  now: number;
  fx: StepEffects;
  /** Time the screens need for the throw made in this step. */
  motionMs: number;
}

function advance(state: MonopolyState, change: (play: Play) => void): GameStep<MonopolyState> {
  const play: Play = { s: structuredClone(state), now: Date.now(), fx: {}, motionMs: 0 };
  change(play);
  return { state: play.s, ...play.fx };
}

const activeOf = (s: MonopolyState) => s.players[s.cursor];
const playerOf = (s: MonopolyState, id: string) => s.players.find((p) => p.playerId === id);

function tell({ s }: Play, event: MonopolyEvent): void {
  s.logSeq += 1;
  const entry = { ...event, seq: s.logSeq, round: s.round, rollSeq: s.roll?.seq ?? 0 };
  s.log = [...s.log, entry].slice(-LOG_SIZE);
}

function openPhase(play: Play, phase: MonopolyPhase, ms: number): void {
  const { s } = play;
  s.phase = phase;
  s.turn += 1;
  s.voice = null;
  s.phaseDeadline = play.now + play.motionMs + ms;
}
/** Says a line now, or once the piece has arrived. Call it after opening the phase it belongs to. */
function speak({ s, now, fx, motionMs }: Play, clip: string): void {
  if (motionMs > 0) s.voice = { clip, at: now + motionMs };
  else fx.voiceClip = clip;
}
const clockFor = (s: MonopolyState, id: string, ms: number) => (s.awayIds.includes(id) ? AWAY_MS : ms);

const show = (play: Play, ms: number) => openPhase(play, 'show', ms);

// ------------------------------------------------------------------ turns

function openRoll(play: Play, ms: number = CLOCK.roll): void {
  openPhase(play, 'roll', clockFor(play.s, activeOf(play.s).playerId, ms));
}

/** After everybody has seen what happened: roll again, close the round, or on to the next player. */
function endTurn(play: Play): void {
  const { s } = play;
  const active = activeOf(s);
  if (s.players.filter(isIn).length <= 1) return finish(play);
  if (s.doubles > 0 && isIn(active)) return openRoll(play);
  s.doubles = 0;

  const count = s.players.length;
  let next = s.cursor + 1;
  while (!isIn(s.players[next % count])) next += 1;
  if (next >= count) {
    if (s.round >= s.maxRounds) return finish(play);
    if (!s.roundAuctionDone) {
      s.roundAuctionDone = true;
      const free = MONOPOLY_PROPERTIES.filter((t) => !s.properties[t.index].ownerId);
      if (free.length > 0 && openAuction(play, pickOne(free), 'round')) return;
    }
    s.round += 1;
    s.roundAuctionDone = false;
  }
  s.cursor = next % count;
  s.extraUsed = false;
  openRoll(play);
}

function finish(play: Play): void {
  const { s } = play;
  const worth = (p: MonopolyPlayer) => netWorthOf(s.properties, p);
  const living = s.players.filter(isIn);
  const rankings = s.players
    .map((p): MonopolyRanking => {
      const netWorth = worth(p);
      const place = p.outPlace ?? 1 + living.filter((q) => worth(q) > netWorth).length;
      const scores = isIn(p) && place < s.players.length;
      return {
        playerId: p.playerId,
        place,
        points: scores ? (POINTS[place - 1] ?? 0) : 0,
        netWorth,
        properties: ownedTiles(s.properties, p.playerId).length,
        rentCollected: p.rentCollected,
        bankrupt: !isIn(p),
      };
    })
    .sort((a, b) => a.place - b.place);
  s.phase = 'game_over';
  s.turn += 1;
  s.phaseDeadline = undefined;
  s.voice = null;
  s.auction = null;
  s.rankings = rankings;
  speak(play, 'tycoon_winner');
  play.fx.sfx = 'victoryFanfare';
  play.fx.scoreDeltas = Object.fromEntries(
    rankings.filter((r) => r.points > 0).map((r) => [r.playerId, r.points]),
  );
}

// ------------------------------------------------------------------ rolling and landing

function rollDice(play: Play): void {
  const { s } = play;
  const me = activeOf(s);
  const dice: [number, number] = [1 + randomInt(6), 1 + randomInt(6)];
  const isDouble = dice[0] === dice[1];
  s.card = null;
  s.roll = { seq: (s.roll?.seq ?? 0) + 1, playerId: me.playerId, dice, from: me.position, steps: 0 };
  play.fx.sfx = 'diceRoll';

  if (me.inJail) {
    if (!isDouble && me.jailTurns < 2) {
      me.jailTurns += 1;
      s.doubles = 0;
      play.motionMs = rollMs(s.roll);
      tell(play, { kind: 'jail_stays', playerId: me.playerId, attempt: me.jailTurns });
      return show(play, SHOW_MS.move);
    }
    me.inJail = false;
    me.jailTurns = 0;
    s.doubles = 0;
    tell(play, { kind: 'freed', playerId: me.playerId, how: isDouble ? 'doubles' : 'third' });
  } else {
    s.doubles = isDouble ? s.doubles + 1 : 0;
    if (s.doubles === 3) return goToJail(play, 'doubles');
  }

  s.roll.steps = dice[0] + dice[1];
  moveTo(play, (me.position + s.roll.steps) % MONOPOLY_TILES.length);
}

/** Always forwards: arriving at a lower number means Start was passed. */
function moveTo(play: Play, to: number): void {
  const me = activeOf(play.s);
  if (to <= me.position) {
    me.cash += MONOPOLY_SALARY;
    tell(play, { kind: 'salary', playerId: me.playerId });
  }
  me.position = to;
  land(play);
}

function land(play: Play): void {
  const { s } = play;
  const me = activeOf(s);
  const tile = MONOPOLY_TILES[me.position];
  play.motionMs = rollMs(s.roll!);
  switch (tile.kind) {
    case 'street':
    case 'station':
    case 'utility':
      return landOnProperty(play, tile);
    case 'tax':
      return charge(play, { amount: MONOPOLY_TAX, toId: null, reason: 'tax', tile: tile.index });
    case 'chance':
    case 'vault':
      return drawCard(play, tile.kind);
    case 'go_jail':
      return goToJail(play, 'tile');
    case 'park':
      me.cash += s.pot;
      tell(play, { kind: 'jackpot', playerId: me.playerId, amount: s.pot });
      s.pot = MONOPOLY_POT;
      break;
    default:
      tell(play, { kind: 'visit', playerId: me.playerId, tile: tile.index });
  }
  show(play, SHOW_MS.move);
}

function landOnProperty(play: Play, tile: MonopolyProperty): void {
  const { s } = play;
  const me = activeOf(s);
  const { ownerId } = s.properties[tile.index];
  if (!ownerId) {
    if (me.cash >= tile.price) return openPhase(play, 'buy', clockFor(s, me.playerId, CLOCK.buy));
    if (openAuction(play, tile, 'short')) return;
    tell(play, { kind: 'no_buyer', playerId: me.playerId, tile: tile.index });
    return show(play, SHOW_MS.move);
  }
  if (ownerId === me.playerId) {
    tell(play, { kind: 'own', playerId: me.playerId, tile: tile.index });
    return show(play, SHOW_MS.move);
  }
  const [a, b] = s.roll!.dice;
  const amount = rentOf(s.properties, tile, a + b, s.options.partyTurboRent);
  charge(play, { amount, toId: ownerId, reason: 'rent', tile: tile.index });
}

function goToJail(play: Play, reason: 'tile' | 'doubles' | 'card'): void {
  const { s } = play;
  const me = activeOf(s);
  me.position = MONOPOLY_JAIL;
  me.inJail = true;
  me.jailTurns = 0;
  s.doubles = 0;
  s.roll!.hop = MONOPOLY_JAIL;
  play.motionMs = rollMs(s.roll!);
  tell(play, { kind: 'jailed', playerId: me.playerId, reason });
  show(play, SHOW_MS.move);
}

function drawCard(play: Play, deck: MonopolyDeck): void {
  const { s } = play;
  const me = activeOf(s);
  if (s.decks[deck].length === 0) s.decks[deck] = shuffle([...MONOPOLY_CARDS[deck].keys()]);
  const card = { deck, index: s.decks[deck].pop()! };
  const effect: MonopolyCardEffect = MONOPOLY_CARDS[deck][card.index];
  s.card = card;
  const drawn = (more: { amount?: number; toId?: string } = {}) =>
    tell(play, { kind: 'card', playerId: me.playerId, card, ...more });

  switch (effect.kind) {
    case 'cash':
    case 'repairs': {
      const amount = effect.kind === 'cash' ? effect.amount : -effect.perFloor * floorsOf(s, me.playerId);
      drawn({ amount });
      if (amount < 0) return charge(play, { amount: -amount, toId: null, reason: 'card', tile: me.position });
      me.cash += amount;
      break;
    }
    case 'collect': {
      const others = s.players.filter((p) => isIn(p) && p !== me);
      drawn({ amount: others.reduce((sum, p) => sum + take(p, me, effect.amount), 0) });
      break;
    }
    case 'richest': {
      const others = s.players.filter((p) => isIn(p) && p !== me);
      const richest = others.reduce((a, b) =>
        netWorthOf(s.properties, b) > netWorthOf(s.properties, a) ? b : a,
      );
      drawn({ amount: take(richest, me, effect.amount), toId: richest.playerId });
      break;
    }
    case 'pardon':
      me.pardons += 1;
      drawn();
      break;
    case 'go':
      drawn();
      s.roll!.hop = effect.to;
      return moveTo(play, effect.to);
    case 'jail':
      drawn();
      return goToJail(play, 'card');
  }
  show(play, SHOW_MS.move + 800);
}

const floorsOf = (s: MonopolyState, id: string) =>
  ownedTiles(s.properties, id).reduce((sum, t) => sum + s.properties[t.index].floors, 0);

function take(from: MonopolyPlayer, to: MonopolyPlayer, amount: number): number {
  const paid = Math.min(from.cash, amount);
  from.cash -= paid;
  to.cash += paid;
  return paid;
}

// ------------------------------------------------------------------ debts

function charge(play: Play, debt: MonopolyDebt): void {
  const { s } = play;
  const me = activeOf(s);
  if (me.cash >= debt.amount) return pay(play, debt);
  if (me.cash + sellOutValue(s.properties, me.playerId) < debt.amount) return goBankrupt(play, debt);
  s.debt = debt;
  tell(play, { kind: 'short', playerId: me.playerId, debt });
  openPhase(play, 'debt', clockFor(s, me.playerId, CLOCK.debt));
}

function pay(play: Play, debt: MonopolyDebt): void {
  const { s } = play;
  const me = activeOf(s);
  const { amount, tile } = debt;
  me.cash -= amount;
  s.debt = null;
  if (debt.toId) {
    const owner = playerOf(s, debt.toId)!;
    owner.cash += amount;
    owner.rentCollected += amount;
    tell(play, { kind: 'rent', playerId: me.playerId, toId: debt.toId, tile, amount });
  } else {
    s.pot += amount;
    if (debt.reason === 'tax') tell(play, { kind: 'tax', playerId: me.playerId, tile, amount });
  }
  show(play, SHOW_MS.move);
}

function sellAndPay(play: Play, sales: MonopolySale[], timedOut: boolean): void {
  const { s } = play;
  const me = activeOf(s);
  for (const { tile, floors, land } of sales) {
    s.properties[tile].floors -= floors;
    if (land) s.properties[tile].ownerId = null;
  }
  const amount = salesValue(sales);
  me.cash += amount;
  tell(play, { kind: 'sold', playerId: me.playerId, sales, amount, timedOut });
  play.fx.sfx = 'chipClink';
  pay(play, s.debt!);
}

function goBankrupt(play: Play, debt: MonopolyDebt): void {
  const { s } = play;
  const me = activeOf(s);
  const tiles = ownedTiles(s.properties, me.playerId).map((t) => t.index);
  const paid = me.cash + sellOutValue(s.properties, me.playerId);
  for (const index of tiles) s.properties[index] = { ownerId: null, floors: 0 };
  const creditor = debt.toId && playerOf(s, debt.toId);
  if (creditor) {
    creditor.cash += paid;
    creditor.rentCollected += paid;
  } else {
    s.pot += paid;
  }
  me.cash = 0;
  me.outPlace = s.players.filter(isIn).length;
  s.doubles = 0;
  tell(play, { kind: 'bankrupt', playerId: me.playerId, debt, paid, tiles, place: me.outPlace });
  show(play, SHOW_MS.bankrupt);
  speak(play, 'bankrupt');
}

// ------------------------------------------------------------------ changing hands

function giveTile(play: Play, tile: MonopolyProperty, player: MonopolyPlayer): void {
  const { s } = play;
  s.properties[tile.index].ownerId = player.playerId;
  if (tile.kind === 'street' && ownsGroup(s.properties, player.playerId, tile.group)) {
    tell(play, { kind: 'set', playerId: player.playerId, group: tile.group });
  }
}

/** False when nobody at the table could bid, so there is nothing to hold. */
function openAuction(play: Play, tile: MonopolyProperty, reason: MonopolyAuction['reason']): boolean {
  const { s } = play;
  const minBid = openingBid(tile);
  const outIds = s.players
    .filter((p) => !isIn(p) || s.awayIds.includes(p.playerId))
    .map((p) => p.playerId);
  if (s.players.every((p) => outIds.includes(p.playerId) || p.cash < minBid)) return false;
  s.auctionNo += 1;
  s.auction = {
    no: s.auctionNo,
    tile: tile.index,
    reason,
    minBid,
    highestBid: 0,
    leaderId: null,
    outIds,
    movedAt: play.now,
  };
  const playerId = reason === 'round' ? undefined : activeOf(s).playerId;
  tell(play, { kind: 'auction', tile: tile.index, reason, playerId });
  openPhase(play, 'auction', CLOCK.auction);
  speak(play, 'auction_open');
  play.fx.sfx ??= 'gavelBang';
  return true;
}

/** Ends the auction as soon as nobody is left who could and might bid. */
function settleIfDecided(play: Play): void {
  const { s } = play;
  const auction = s.auction!;
  const need = minBidOf(auction);
  const open = s.players.some(
    (p) => p.playerId !== auction.leaderId && !auction.outIds.includes(p.playerId) && p.cash >= need,
  );
  if (!open) settleAuction(play);
}

function settleAuction(play: Play): void {
  const { s } = play;
  const { tile: index, leaderId, highestBid } = s.auction!;
  const tile = propertyAt(index)!;
  s.auction = null;
  play.fx.sfx = 'gavelBang';
  if (leaderId) {
    const winner = playerOf(s, leaderId)!;
    winner.cash -= highestBid;
    tell(play, { kind: 'auction_won', playerId: leaderId, tile: index, amount: highestBid });
    giveTile(play, tile, winner);
  } else {
    tell(play, { kind: 'auction_unsold', tile: index });
  }
  show(play, SHOW_MS.auction);
}

function declineTile(play: Play, timedOut: boolean): void {
  const me = activeOf(play.s);
  const tile = propertyAt(me.position)!;
  tell(play, { kind: 'declined', playerId: me.playerId, tile: tile.index, timedOut });
  if (!openAuction(play, tile, 'declined')) show(play, SHOW_MS.bought);
}

function answerOffer(play: Play, accept: boolean, timedOut: boolean): void {
  const { s } = play;
  const { fromId, toId, tile: index, price } = s.offer!;
  const event = { playerId: fromId, toId, tile: index, amount: price };
  s.offer = null;
  if (accept) {
    const buyer = playerOf(s, fromId)!;
    buyer.cash -= price;
    playerOf(s, toId)!.cash += price;
    tell(play, { kind: 'offer_yes', ...event });
    giveTile(play, propertyAt(index)!, buyer);
    play.fx.sfx = 'cashRegister';
  } else {
    const key = `${fromId}:${index}`;
    s.refusals[key] = { price, times: (s.refusals[key]?.times ?? 0) + 1 };
    tell(play, { kind: 'offer_no', ...event, timedOut });
    play.fx.sfx = 'buttonTap';
  }
  openRoll(play, CLOCK.rollAfterExtra);
}

// ------------------------------------------------------------------ actions

/** Returns the sales in a clean form when this player can make them and they cover the debt. */
function checkSales(s: MonopolyState, value: unknown): MonopolySale[] | null {
  const me = activeOf(s);
  if (!Array.isArray(value) || value.length === 0 || value.length > MONOPOLY_PROPERTIES.length) return null;
  const sales: MonopolySale[] = [];
  for (const raw of value as Array<Partial<MonopolySale> | null>) {
    const tile = propertyAt(raw?.tile);
    const { floors, land } = raw ?? {};
    if (!tile || !Number.isSafeInteger(floors) || typeof land !== 'boolean') return null;
    const holding = s.properties[tile.index];
    const legal =
      holding.ownerId === me.playerId &&
      floors! >= 0 &&
      floors! <= holding.floors &&
      (land ? floors === holding.floors : floors! > 0) &&
      !sales.some((sale) => sale.tile === tile.index);
    if (!legal) return null;
    sales.push({ tile: tile.index, floors: floors!, land });
  }
  return sales;
}

type Verdict = LocalizedText | null | ((play: Play) => void);

/** Decides about one tap: a refusal, null when it is merely late, or what it does. */
function judge(s: MonopolyState, actor: MonopolyPlayer, action: MonopolyAction): Verdict {
  const id = actor.playerId;
  if (action.type === 'back') return s.awayIds.includes(id) ? (play) => comeBack(play, id) : null;
  if (action.type === 'bid' || action.type === 'leave') return judgeAuction(s, actor, action);

  const { turn } = action;
  if (!Number.isSafeInteger(turn)) return REFUSED.unknown;
  if (turn !== s.turn) return null;
  if (action.type === 'answer') {
    if (s.phase !== 'offer') return null;
    if (s.offer!.toId !== id) return REFUSED.notYou;
    const { accept } = action;
    if (typeof accept !== 'boolean') return REFUSED.unknown;
    return (play) => answerOffer(play, accept, false);
  }
  if (actor !== activeOf(s)) return REFUSED.notYou;

  switch (action.type) {
    case 'roll':
      return s.phase === 'roll' ? rollDice : null;
    case 'bail': {
      if (s.phase !== 'roll' || !actor.inJail) return null;
      const { pay: how } = action;
      if (how !== 'cash' && how !== 'card') return REFUSED.unknown;
      if (how === 'card' ? actor.pardons < 1 : actor.cash < MONOPOLY_BAIL) return REFUSED.cash;
      return (play) => leaveJail(play, how);
    }
    case 'build': {
      if (s.phase !== 'roll') return null;
      const tile = propertyAt(action.tile);
      if (!tile) return REFUSED.unknown;
      if (s.extraUsed) return REFUSED.extraUsed;
      return canBuildOn(s.properties, actor, tile) ? (play) => build(play, tile) : REFUSED.cannotBuild;
    }
    case 'offer': {
      if (s.phase !== 'roll') return null;
      const { price } = action;
      const tile = propertyAt(action.tile);
      if (!tile || !Number.isSafeInteger(price) || price < 1) return REFUSED.unknown;
      if (s.extraUsed) return REFUSED.extraUsed;
      const { ownerId } = s.properties[tile.index];
      if (!ownerId || ownerId === id) return REFUSED.cannotOffer;
      if (price > actor.cash) return REFUSED.cash;
      return (play) => makeOffer(play, tile, ownerId, price);
    }
    case 'buy': {
      if (s.phase !== 'buy') return null;
      return (play) => buy(play, propertyAt(actor.position)!);
    }
    case 'decline':
      return s.phase === 'buy' ? (play) => declineTile(play, false) : null;
    case 'sell': {
      if (s.phase !== 'debt') return null;
      const sales = checkSales(s, action.sales);
      if (!sales) return REFUSED.unknown;
      if (actor.cash + salesValue(sales) < s.debt!.amount) return REFUSED.sales;
      return (play) => sellAndPay(play, sales, false);
    }
    default:
      return REFUSED.unknown;
  }
}

function judgeAuction(
  s: MonopolyState,
  actor: MonopolyPlayer,
  action: Extract<MonopolyAction, { type: 'bid' | 'leave' }>,
): Verdict {
  const { auction } = s;
  const id = actor.playerId;
  if (!Number.isSafeInteger(action.auction)) return REFUSED.unknown;
  if (!auction || action.auction !== auction.no) return null;
  if (action.type === 'leave') {
    if (auction.leaderId === id) return REFUSED.leading;
    if (auction.outIds.includes(id)) return s.awayIds.includes(id) ? () => {} : null;
    return (play) => {
      play.s.auction!.outIds.push(id);
      play.fx.sfx = 'buttonTap';
      settleIfDecided(play);
    };
  }
  const { amount } = action;
  if (!Number.isSafeInteger(amount)) return REFUSED.unknown;
  if (auction.leaderId === id) return REFUSED.leading;
  // Someone who was away is back with their first tap; someone who said no stays out.
  if (auction.outIds.includes(id) && !s.awayIds.includes(id)) return REFUSED.left;
  if (amount > actor.cash) return REFUSED.cash;
  if (amount < minBidOf(auction)) return outbid(minBidOf(auction));
  return (play) => bid(play, id, amount);
}

function bid(play: Play, id: string, amount: number): void {
  const { s, now } = play;
  const auction = s.auction!;
  auction.highestBid = amount;
  auction.leaderId = id;
  auction.outIds = auction.outIds.filter((other) => other !== id);
  auction.movedAt = now;
  s.phaseDeadline = Math.max(s.phaseDeadline ?? 0, now + CLOCK.auctionAfterBid);
  play.fx.sfx = 'chipClink';
  settleIfDecided(play);
}

function buy(play: Play, tile: MonopolyProperty): void {
  const me = activeOf(play.s);
  me.cash -= tile.price;
  tell(play, { kind: 'bought', playerId: me.playerId, tile: tile.index, amount: tile.price });
  giveTile(play, tile, me);
  play.fx.sfx = 'cashRegister';
  show(play, SHOW_MS.bought);
}

function build(play: Play, tile: MonopolyProperty): void {
  const { s } = play;
  const me = activeOf(s);
  const holding = s.properties[tile.index];
  const amount = tile.kind === 'street' ? tile.floorCost : 0;
  me.cash -= amount;
  holding.floors += 1;
  s.extraUsed = true;
  tell(play, { kind: 'built', playerId: me.playerId, tile: tile.index, floors: holding.floors, amount });
  play.fx.sfx = 'cashRegister';
  openRoll(play, CLOCK.rollAfterExtra);
}

function makeOffer(play: Play, tile: MonopolyProperty, toId: string, price: number): void {
  const { s } = play;
  const fromId = activeOf(s).playerId;
  s.extraUsed = true;
  s.offer = { fromId, toId, tile: tile.index, price };
  tell(play, { kind: 'offer', playerId: fromId, toId, tile: tile.index, amount: price });
  play.fx.sfx = 'revealDrum';
  openPhase(play, 'offer', clockFor(s, toId, CLOCK.offer));
}

function leaveJail(play: Play, how: 'cash' | 'card'): void {
  const { s } = play;
  const me = activeOf(s);
  if (how === 'card') {
    me.pardons -= 1;
  } else {
    me.cash -= MONOPOLY_BAIL;
    s.pot += MONOPOLY_BAIL;
  }
  me.inJail = false;
  me.jailTurns = 0;
  tell(play, { kind: 'freed', playerId: me.playerId, how });
  play.fx.sfx = 'chipClink';
  openRoll(play, CLOCK.rollAfterExtra);
}

const isOwnMove = (phase: MonopolyPhase) => phase === 'roll' || phase === 'buy' || phase === 'debt';

function comeBack({ s, now }: Play, id: string): void {
  if (s.auction) s.auction.outIds = s.auction.outIds.filter((other) => other !== id);
  const deciderId = isOwnMove(s.phase) ? activeOf(s).playerId : s.offer?.toId;
  if (deciderId === id) s.phaseDeadline = Math.max(s.phaseDeadline ?? 0, now + CLOCK.rollAfterExtra);
}

function timeOut(play: Play): void {
  const { s } = play;
  const { playerId: id } = activeOf(s);
  if (isOwnMove(s.phase) && !s.awayIds.includes(id)) s.awayIds.push(id);
  switch (s.phase) {
    case 'roll':
      return rollDice(play);
    case 'buy':
      return declineTile(play, true);
    case 'auction':
      return settleAuction(play);
    case 'offer':
      return answerOffer(play, false, true);
    case 'debt': {
      const { playerId, cash } = activeOf(s);
      return sellAndPay(play, suggestSales(s.properties, playerId, s.debt!.amount - cash), true);
    }
    case 'show':
      return endTurn(play);
    case 'game_over':
  }
}

/** Someone who has not started a match for the longest time tonight, picked by lot among equals. */
function pickStarter(seats: PlayerSeat[], startedBefore: readonly string[]): number {
  const lastStart = (seat: PlayerSeat) => startedBefore.lastIndexOf(seat.id);
  const longestAgo = Math.min(...seats.map(lastStart));
  return seats.indexOf(pickOne(seats.filter((seat) => lastStart(seat) === longestAgo)));
}

export const monopolyGame: GameDefinition<
  MonopolyState,
  MonopolyOptions,
  MonopolyPublicState,
  MonopolyPrivateState,
  MonopolyAction
> = {
  id: 'monopoly',
  minPlayers: 2,
  maxPlayers: 10,
  defaultOptions: { length: 'standard', partyTurboRent: false },

  createInitialState(seats, options, context) {
    const first = pickStarter(seats, context?.usedContent ?? []);
    const cash = startingCash(seats.length);
    const players = seats.map((_, i): MonopolyPlayer => {
      const color = (first + i) % seats.length;
      return {
        playerId: seats[color].id,
        color,
        position: 0,
        cash: cash + i * LATER_START_BONUS,
        inJail: false,
        jailTurns: 0,
        pardons: 0,
        rentCollected: 0,
      };
    });
    const merged = { ...this.defaultOptions, ...options };
    const state: MonopolyState = {
      options: merged,
      phase: 'roll',
      turn: 0,
      round: 1,
      maxRounds: monopolyRounds(merged.length, seats.length),
      players,
      cursor: 0,
      properties: Object.fromEntries(
        MONOPOLY_PROPERTIES.map((t) => [t.index, { ownerId: null, floors: 0 }]),
      ),
      roll: null,
      card: null,
      doubles: 0,
      extraUsed: false,
      auction: null,
      auctionNo: 0,
      roundAuctionDone: false,
      offer: null,
      debt: null,
      pot: MONOPOLY_POT,
      decks: { chance: [], vault: [] },
      log: [],
      logSeq: 0,
      awayIds: [],
      refusals: {},
      voice: null,
    };
    const starterId = players[0].playerId;
    const step = advance(state, (play) => {
      tell(play, { kind: 'opening', playerId: starterId });
      openRoll(play);
    });
    return { ...step, voiceClip: 'tycoon_open', usedContent: [starterId] };
  },

  applyAction(state, actorId, action): GameStepResult<MonopolyState> {
    if (state.phase === 'game_over') return { state };
    const actor = playerOf(state, actorId);
    if (!actor || !isIn(actor)) return { state, error: REFUSED.notPlaying };
    const verdict = judge(state, actor, action);
    if (verdict === null) return { state };
    if (typeof verdict !== 'function') return { state, error: verdict };
    return advance(state, (play) => {
      verdict(play);
      play.s.awayIds = play.s.awayIds.filter((id) => id !== actorId);
    });
  },

  onTick(state, now) {
    const { voice, phaseDeadline } = state;
    if (phaseDeadline && now >= phaseDeadline) return advance(state, timeOut);
    return voice && now >= voice.at
      ? { state: { ...state, voice: null }, voiceClip: voice.clip }
      : null;
  },

  shiftDeadlines(state, deltaMs) {
    const { phaseDeadline, voice, auction } = state;
    return {
      ...state,
      phaseDeadline: phaseDeadline && phaseDeadline + deltaMs,
      voice: voice && { ...voice, at: voice.at + deltaMs },
      auction: auction && { ...auction, movedAt: auction.movedAt + deltaMs },
    };
  },

  forceSkipCurrent(state) {
    return state.phase === 'game_over' ? { state } : advance(state, timeOut);
  },

  projectPublic(s): MonopolyPublicState {
    return {
      phase: s.phase,
      turn: s.turn,
      round: s.round,
      maxRounds: s.maxRounds,
      activePlayerId: activeOf(s).playerId,
      players: s.players.map((p) => ({
        ...p,
        netWorth: netWorthOf(s.properties, p),
        away: s.awayIds.includes(p.playerId),
      })),
      properties: s.properties,
      roll: s.roll,
      card: s.card,
      rollAgain: s.doubles > 0 && s.phase !== 'game_over',
      extraUsed: s.extraUsed,
      auction: s.auction,
      offer: s.offer,
      debt: s.debt,
      pot: s.pot,
      log: s.log,
      partyTurboRent: s.options.partyTurboRent,
      rankings: s.rankings,
      phaseDeadline: s.phaseDeadline,
    };
  },

  projectPrivate: (_, playerId) => ({ playerId }),

  computeBotAction: monopolyBotAction,

  botPaceMs({ phase, roll, auction }) {
    const motion = roll ? rollMs(roll) : 0;
    switch (phase) {
      case 'buy':
        return [motion + 1_200, motion + 2_200];
      case 'debt':
        return [motion + 3_000, motion + 4_500];
      case 'auction':
        return auction?.reason === 'short' && !auction.leaderId
          ? [motion + 1_800, motion + 4_200]
          : [1_800, 4_200];
      case 'offer':
        return [3_000, 5_000];
      default:
        return [1_300, 2_300];
    }
  },
};
