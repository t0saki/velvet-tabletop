import type { LocalizedText } from '../../shared/types/common.js';
import type { PlayerSeat } from '../../shared/types.js';
import {
  ISLES_COSTS,
  ISLES_GUARD_TITLE_FROM,
  ISLES_HAND_LIMIT,
  ISLES_OFFERS_PER_TURN,
  ISLES_PIECES,
  ISLES_RESOURCES,
  ISLES_ROAD_TITLE_FROM,
  cardCount,
  exchangeRates,
  finaleMs,
  holdsCards,
  isFreeSpot,
  mergeCards,
  noCards,
  rankFirstRoads,
  rankStarts,
  roadLengthOf,
  roadPaths,
  throwMs,
  townSpots,
  villageSpots,
  type IslesAction,
  type IslesBuildable,
  type IslesCards,
  type IslesChanceKind,
  type IslesEvent,
  type IslesGain,
  type IslesOffer,
  type IslesOptions,
  type IslesPhase,
  type IslesPrivateState,
  type IslesPublicState,
  type IslesRanking,
  type IslesResource,
  type IslesTerms,
  type IslesThrow,
} from '../../shared/types/isles.js';
import { islesBotAction, islesBotPace } from '../data/islesBots.js';
import { ISLES_SUPPLY, dealIsland, shuffledDeck } from '../data/islesIsland.js';
import {
  activeOf,
  buildsOn,
  canBuildAnything,
  landmarksOf,
  mapOf,
  mostPlentiful,
  offerKey,
  openPoints,
  playerOf,
  totalPoints,
  victimsAt,
  type IslesPlayer,
  type IslesState,
} from '../data/islesTable.js';
import { pickOne, randomInt } from '../lib/random.js';
import type { GameDefinition, GameStep, GameStepResult, StepEffects } from './engine.js';

const LOG_SIZE = 12;

const CLOCK = {
  opening: 6_000,
  trade: 20_000,
  /** At least this much of the turn is left after a trade or a pirate. */
  actAtLeast: 20_000,
  extra: 12_000,
  /** At least this much is left for everybody after somebody has built. */
  extraAfterBuilding: 7_000,
} as const;
const DECISION_MS = { settle_village: 60_000, settle_road: 25_000, roll: 20_000, discard: 25_000, pirate: 30_000 } as const;
/** For people who let the clock run out before; see IslesPlayerPublic.away. */
const AWAY_MS = 4_000;
/** From this many players on, the others may build after every turn, so nobody waits for long. */
const EXTRA_FROM = 5;

const say = (zh: string, en: string): LocalizedText => ({ zh, en });
const REFUSED = {
  unknown: say('这一步没看懂，再试一次', 'That did not work. Please try again.'),
  notPlaying: say('你不在这一局里', 'You are not in this match'),
  notYou: say('还没轮到你', 'It is not your turn'),
  tooClose: say('这里不行，村庄之间至少隔两段路', 'Not here. Villages must be at least two roads apart.'),
  noVillageHere: say('这里不能盖村庄', 'You cannot build a village here'),
  noRoadHere: say('这里不能修路', 'You cannot build a road here'),
  noTownHere: say('只有自己的村庄能升成城镇', 'Only your own village can become a town'),
  cards: say('你的资源不够', 'You do not have enough resources'),
  noChance: say('锦囊抽完了', 'There are no chance cards left'),
  bankEmpty: say('银行没有这种资源了', 'The bank has none of these left'),
  discardCount: say('张数不对', 'That is not the right number of cards'),
  pirateStays: say('海盗要换个地方', 'The pirate has to move somewhere else'),
  noVictim: say('不能偷这个人', 'You cannot steal from this player'),
  terms: say('两边都要有东西，而且不能是同一种', 'Both sides need something, and not the same kind'),
  offersUsed: say('这个回合已经问过很多次了', 'You have made enough offers this turn'),
  noAgreement: say('对方没有答应', 'They have not agreed'),
  cardPlayed: say('一个回合只能用一张锦囊', 'You can use only one chance card per turn'),
  noCard: say('你没有这张锦囊', 'You do not have this card'),
  freshCard: say('这张刚买，下个回合才能用', 'You just bought this one. It works from your next turn'),
  noRoadLeft: say('现在没有地方修路', 'There is nowhere to build a road now'),
  bankShort: say('银行没有这么多', 'The bank does not have that many'),
} satisfies Record<string, LocalizedText>;

/** One step in the making: a private copy of the state that may be changed freely. */
interface Play {
  s: IslesState;
  now: number;
  fx: StepEffects;
}

function advance(state: IslesState, change: (play: Play) => void): GameStep<IslesState> {
  const play: Play = { s: structuredClone(state), now: Date.now(), fx: {} };
  change(play);
  return { state: play.s, ...play.fx };
}

function tell({ s }: Play, event: IslesEvent): number {
  s.logSeq += 1;
  s.log = [...s.log, { ...event, seq: s.logSeq }].slice(-LOG_SIZE);
  return s.logSeq;
}

function sayOnce({ s, fx }: Play, clip: string): void {
  if (s.said.includes(clip)) return;
  s.said.push(clip);
  fx.voiceClip = clip;
}

function openPhase({ s, now }: Play, phase: IslesPhase, ms: number): void {
  s.phase = phase;
  s.step += 1;
  s.phaseDeadline = now + ms;
}

type Decision = keyof typeof DECISION_MS;
/** A phase in which the table waits for the active player. */
const openDecision = (play: Play, phase: Decision) =>
  openPhase(play, phase, isAway(play.s, activeOf(play.s).playerId) ? AWAY_MS : DECISION_MS[phase]);

const isAway = (s: IslesState, id: string) => s.awayIds.includes(id);

// ------------------------------------------------------------------ the first villages

const settlerAt = (s: IslesState) => {
  const count = s.players.length;
  return s.settled < count ? s.settled : 2 * count - 1 - s.settled;
};

function openSettling(play: Play): void {
  const { s } = play;
  if (s.settled === s.players.length * 2) return startTurn(play, 0);
  s.cursor = settlerAt(s);
  openDecision(play, 'settle_village');
}

function settleVillage(play: Play, spot: number, timedOut = false): void {
  const { s } = play;
  const me = activeOf(s);
  me.villages.push(spot);
  s.newVillage = spot;
  if (me.villages.length === 2) {
    for (const hex of mapOf(s).spots[spot].hexes) {
      const kind = s.island.terrain[hex];
      if (kind !== 'desert') receive(s, me, { ...noCards(), [kind]: 1 });
    }
  }
  tell(play, { kind: 'settled', playerId: me.playerId, what: 'village', timedOut });
  play.fx.sfx = 'chipClink';
  openDecision(play, 'settle_road');
}

function settleRoad(play: Play, path: number, timedOut = false): void {
  const { s } = play;
  const me = activeOf(s);
  me.roads.push(path);
  s.newVillage = null;
  s.settled += 1;
  tell(play, { kind: 'settled', playerId: me.playerId, what: 'road', timedOut });
  play.fx.sfx = 'cardSlide';
  updateRoads(play);
  openSettling(play);
}

const bestStart = (s: IslesState) => rankStarts(mapOf(s), s.island, s.players, activeOf(s))[0];
const bestFirstRoad = (s: IslesState) => rankFirstRoads(mapOf(s), s.island, s.players, s.newVillage!)[0];

// ------------------------------------------------------------------ cards

/** From the bank. */
function receive(s: IslesState, p: IslesPlayer, cards: IslesCards): void {
  p.cards = mergeCards(p.cards, cards);
  s.bank = mergeCards(s.bank, cards, -1);
}

function payBank(s: IslesState, p: IslesPlayer, cards: IslesCards): void {
  p.cards = mergeCards(p.cards, cards, -1);
  s.bank = mergeCards(s.bank, cards);
}

/** What a throw brings. If the bank cannot serve everyone, a kind is left out, unless only one player wants it. */
function harvestOf(s: IslesState, sum: number): Pick<IslesThrow, 'gains' | 'short'> {
  const { terrain, numbers } = s.island;
  const wanted: IslesGain[] = [];
  for (const { id } of mapOf(s).hexes) {
    const resource = terrain[id];
    if (numbers[id] !== sum || id === s.pirate || resource === 'desert') continue;
    for (const p of s.players) {
      const count = buildsOn(s, p, id);
      if (count > 0) wanted.push({ playerId: p.playerId, hex: id, resource, count });
    }
  }
  const gains: IslesGain[] = [];
  const short: IslesResource[] = [];
  for (const r of ISLES_RESOURCES) {
    const claims = wanted.filter((g) => g.resource === r);
    const need = claims.reduce((n, g) => n + g.count, 0);
    if (need <= s.bank[r]) {
      gains.push(...claims);
      continue;
    }
    short.push(r);
    if (new Set(claims.map((g) => g.playerId)).size > 1) continue;
    let left = s.bank[r];
    for (const claim of claims) {
      const count = Math.min(left, claim.count);
      left -= count;
      if (count > 0) gains.push({ ...claim, count });
    }
  }
  return { gains, short };
}

// ------------------------------------------------------------------ turns

function startTurn(play: Play, cursor: number): void {
  const { s } = play;
  s.cursor = cursor;
  s.rolled = false;
  s.acted = false;
  s.cardPlayed = false;
  s.freeRoads = 0;
  s.offersLeft = ISLES_OFFERS_PER_TURN;
  s.actLeftMs = null;
  const me = activeOf(s);
  for (const card of me.chance) card.fresh = false;
  s.restingIds = s.restingIds.filter((id) => id !== me.playerId);
  // Points can also come between turns; they count now.
  if (!winNow(play)) openDecision(play, 'roll');
}

function throwDice(play: Play, timedOut = false): void {
  const { s } = play;
  const { playerId } = activeOf(s);
  const dice: [number, number] = [1 + randomInt(6), 1 + randomInt(6)];
  const sum = dice[0] + dice[1];
  s.rolled = true;
  s.throw = { seq: (s.throw?.seq ?? 0) + 1, playerId, dice, ...harvestOf(s, sum) };
  const { gains, short } = s.throw;
  tell(play, { kind: 'threw', playerId, sum, gains, short, timedOut });
  play.fx.sfx = 'diceRoll';
  openPhase(play, 'rolled', throwMs(s.throw));
}

function afterThrow(play: Play): void {
  const { s } = play;
  const { dice, gains } = s.throw!;
  for (const { playerId, resource, count } of gains) {
    receive(s, playerOf(s, playerId)!, { ...noCards(), [resource]: count });
  }
  if (dice[0] + dice[1] !== 7) return openAct(play);
  play.fx.sfx = 'revealDrum';
  sayOnce(play, 'isles_pirate');
  s.discards = Object.fromEntries(
    s.players
      .filter((p) => cardCount(p.cards) > ISLES_HAND_LIMIT)
      .map((p) => [p.playerId, Math.floor(cardCount(p.cards) / 2)]),
  );
  const waiting = Object.keys(s.discards);
  if (waiting.length === 0) return openDecision(play, 'pirate');
  openPhase(play, 'discard', waiting.every((id) => isAway(s, id)) ? AWAY_MS : DECISION_MS.discard);
}

function discard(play: Play, p: IslesPlayer, cards: IslesCards, timedOut = false): void {
  const { s } = play;
  payBank(s, p, cards);
  delete s.discards[p.playerId];
  tell(play, { kind: 'discarded', playerId: p.playerId, count: cardCount(cards), timedOut });
  play.fx.sfx = 'cardSlide';
  if (Object.keys(s.discards).length === 0) openDecision(play, 'pirate');
}

const byGuard = (s: IslesState) => !s.rolled || s.actLeftMs !== null;

function movePirate(play: Play, hex: number, victimId: string | null, timedOut = false): void {
  const { s } = play;
  const me = activeOf(s);
  s.pirate = hex;
  const event = tell(play, { kind: 'pirate', playerId: me.playerId, hex, victimId, byGuard: byGuard(s), timedOut });
  if (victimId) {
    const victim = playerOf(s, victimId)!;
    const resource = pickOne(ISLES_RESOURCES.flatMap((r) => Array.from({ length: victim.cards[r] }, () => r)));
    victim.cards = { ...victim.cards, [resource]: victim.cards[resource] - 1 };
    me.cards = { ...me.cards, [resource]: me.cards[resource] + 1 };
    s.theft = { event, fromId: victimId, toId: me.playerId, resource };
  }
  play.fx.sfx = 'gavelBang';
  if (s.rolled) openAct(play);
  else openDecision(play, 'roll');
}

/** Opens the building part of a turn, or goes on with it after something stopped its clock. */
function openAct(play: Play): void {
  const { s } = play;
  let ms = s.options.turnSeconds * 1_000;
  if (s.actLeftMs === null) s.acted = false;
  else ms = Math.max(s.actLeftMs, CLOCK.actAtLeast);
  s.actLeftMs = null;
  openPhase(play, 'act', isAway(s, activeOf(s).playerId) ? AWAY_MS : ms);
}

/** Stops the clock of the turn for something that has its own. */
function holdTurn({ s, now }: Play): void {
  if (s.phase === 'act') s.actLeftMs = Math.max(0, (s.phaseDeadline ?? now) - now);
}

function endTurn(play: Play): void {
  const { s } = play;
  s.freeRoads = 0;
  if (s.players.length >= EXTRA_FROM) {
    const next = s.players[(s.cursor + 1) % s.players.length];
    s.extraIds = s.players
      .filter((p) => p !== activeOf(s) && p !== next)
      .filter((p) => !s.restingIds.includes(p.playerId) && !isAway(s, p.playerId))
      .filter((p) => canBuildAnything(s, p))
      .map((p) => p.playerId);
    if (s.extraIds.length > 0) return openPhase(play, 'extra', CLOCK.extra);
  }
  nextTurn(play);
}

function nextTurn(play: Play): void {
  const { s } = play;
  const next = (s.cursor + 1) % s.players.length;
  if (next === 0) {
    if (s.round >= s.maxRounds) return openFinale(play, null);
    s.round += 1;
  }
  startTurn(play, next);
}

function leaveExtra(play: Play, id: string): void {
  const { s } = play;
  s.extraIds = s.extraIds.filter((other) => other !== id);
  if (s.extraIds.length === 0) nextTurn(play);
}

// ------------------------------------------------------------------ building

/** Takes the price and says what happened; `place` puts the piece down. */
function build(play: Play, p: IslesPlayer, what: IslesBuildable, place: () => void): void {
  const { s, now } = play;
  if (what === 'road' && s.freeRoads > 0) s.freeRoads -= 1;
  else payBank(s, p, ISLES_COSTS[what]);
  place();
  tell(play, { kind: 'built', playerId: p.playerId, what });
  play.fx.sfx = what === 'chance' ? 'cardFlip' : 'chipClink';
  updateRoads(play);
  if (s.phase === 'extra') {
    s.phaseDeadline = Math.max(s.phaseDeadline ?? 0, now + CLOCK.extraAfterBuilding);
    if (!canBuildAnything(s, p)) leaveExtra(play, p.playerId);
    return;
  }
  if (!winNow(play)) warnTheTable(play, p);
}

/** Building a road or cutting one in two can move the title; whoever has it keeps it in a tie. */
function updateRoads(play: Play): void {
  const { s } = play;
  for (const p of s.players) p.roadLength = roadLengthOf(mapOf(s), s.players, p);
  const best = Math.max(...s.players.map((p) => p.roadLength));
  const holder = s.players.find((p) => p.playerId === s.longestRoadId);
  if (best >= ISLES_ROAD_TITLE_FROM && holder?.roadLength === best) return;
  const top = s.players.filter((p) => p.roadLength === best);
  const next = best >= ISLES_ROAD_TITLE_FROM && top.length === 1 ? top[0] : null;
  if (next) tell(play, { kind: 'title', playerId: next.playerId, title: 'road', count: best });
  else if (holder) tell(play, { kind: 'title_lost', playerId: holder.playerId, title: 'road' });
  s.longestRoadId = next?.playerId ?? null;
}

function countGuard(play: Play): void {
  const { s } = play;
  const me = activeOf(s);
  me.guards += 1;
  const others = s.players.filter((p) => p !== me).map((p) => p.guards);
  if (s.mostGuardsId === me.playerId || me.guards < ISLES_GUARD_TITLE_FROM || me.guards <= Math.max(...others)) return;
  s.mostGuardsId = me.playerId;
  tell(play, { kind: 'title', playerId: me.playerId, title: 'guards', count: me.guards });
}

function warnTheTable(play: Play, p: IslesPlayer): void {
  if (openPoints(play.s, p) === play.s.target - 1) sayOnce(play, 'isles_close');
}

// ------------------------------------------------------------------ chance cards

function takeCard(s: IslesState, p: IslesPlayer, kind: IslesChanceKind): void {
  const at = p.chance.findIndex((c) => c.kind === kind && !c.fresh);
  p.chance.splice(at, 1);
  s.cardPlayed = true;
}

function playGuard(play: Play): void {
  const { s } = play;
  takeCard(s, activeOf(s), 'guard');
  countGuard(play);
  play.fx.sfx = 'swordClash';
  if (winNow(play)) return;
  warnTheTable(play, activeOf(s));
  holdTurn(play);
  openDecision(play, 'pirate');
}

function playRoads(play: Play): void {
  const { s } = play;
  const me = activeOf(s);
  takeCard(s, me, 'roads');
  s.freeRoads = Math.min(2, ISLES_PIECES.road - me.roads.length);
  tell(play, { kind: 'played_roads', playerId: me.playerId, count: s.freeRoads });
  play.fx.sfx = 'cardFlip';
}

function playHarvest(play: Play, cards: IslesCards): void {
  const { s } = play;
  const me = activeOf(s);
  takeCard(s, me, 'harvest');
  receive(s, me, cards);
  tell(play, { kind: 'played_harvest', playerId: me.playerId, cards });
  play.fx.sfx = 'cardFlip';
}

function playCorner(play: Play, resource: IslesResource): void {
  const { s } = play;
  const me = activeOf(s);
  takeCard(s, me, 'corner');
  let count = 0;
  for (const p of s.players) {
    if (p === me) continue;
    count += p.cards[resource];
    p.cards = { ...p.cards, [resource]: 0 };
  }
  me.cards = { ...me.cards, [resource]: me.cards[resource] + count };
  tell(play, { kind: 'played_corner', playerId: me.playerId, resource, count });
  play.fx.sfx = 'cashRegister';
}

// ------------------------------------------------------------------ trade

function openTrade(play: Play, terms: IslesTerms): void {
  const { s } = play;
  s.offersLeft -= 1;
  s.offer = { ...terms, replies: {} };
  holdTurn(play);
  openPhase(play, 'trade', CLOCK.trade);
  play.fx.sfx = 'cardSlide';
}

function closeDeal(play: Play, withId: string, { give, want }: IslesTerms): void {
  const { s } = play;
  const me = activeOf(s);
  const other = playerOf(s, withId)!;
  me.cards = mergeCards(mergeCards(me.cards, give, -1), want);
  other.cards = mergeCards(mergeCards(other.cards, want, -1), give);
  s.offer = null;
  tell(play, { kind: 'traded', playerId: me.playerId, withId, give, want });
  play.fx.sfx = 'cashRegister';
  openAct(play);
}

function dropOffer(play: Play): void {
  const { s } = play;
  const { playerId } = activeOf(s);
  s.refused[playerId] = offerKey(s.offer!);
  s.offer = null;
  tell(play, { kind: 'no_deal', playerId });
  openAct(play);
}

const agreedTerms = (offer: IslesOffer, id: string): IslesTerms | null => {
  const reply = offer.replies[id];
  if (reply === 'yes') return { give: offer.give, want: offer.want };
  return reply && reply !== 'no' ? reply : null;
};

// ------------------------------------------------------------------ the end

function winNow(play: Play): boolean {
  const { s } = play;
  if (totalPoints(s, activeOf(s)) < s.target) return false;
  openFinale(play, activeOf(s).playerId);
  return true;
}

/** The match is decided. Everyone sees the last piece on the island and the landmarks coming to light before the results. */
function openFinale(play: Play, winnerId: string | null): void {
  play.s.winnerId = winnerId;
  play.s.offer = null;
  play.fx.sfx = 'revealDrum';
  openPhase(play, 'finale', finaleMs(play.s.players.some((p) => landmarksOf(p) > 0)));
}

/** 3, 2, 1 for a full table; fewer players share out fewer points. */
const pointsFor = (place: number, players: number) => (players >= 5 ? [3, 2, 1] : [2, 1])[place - 1] ?? 0;

/** Without a winner the last round is over, and whoever has most points wins. */
function finish(play: Play): void {
  const { s } = play;
  // Somebody else may have as many points, but the winner was there first.
  const strength = (p: IslesPlayer) => (p.playerId === s.winnerId ? Infinity : totalPoints(s, p));
  const rankings = s.players
    .map((p): IslesRanking => {
      const place = 1 + s.players.filter((q) => strength(q) > strength(p)).length;
      return {
        playerId: p.playerId,
        place,
        points: pointsFor(place, s.players.length),
        total: totalPoints(s, p),
        villages: p.villages.length,
        towns: p.towns.length,
        road: s.longestRoadId === p.playerId,
        guards: s.mostGuardsId === p.playerId,
        landmarks: landmarksOf(p),
      };
    })
    .sort((a, b) => a.place - b.place);
  s.phase = 'game_over';
  s.step += 1;
  s.phaseDeadline = undefined;
  s.rankings = rankings;
  play.fx.sfx = 'victoryFanfare';
  play.fx.voiceClip = 'isles_winner';
  play.fx.scoreDeltas = Object.fromEntries(rankings.filter((r) => r.points > 0).map((r) => [r.playerId, r.points]));
}

// ------------------------------------------------------------------ actions

/** Far more cards of a kind than anybody ever holds or asks for. */
const MOST_OF_A_KIND = 24;

/** A clean copy of cards sent by a phone, or null. */
function readCards(value: unknown): IslesCards | null {
  if (typeof value !== 'object' || value === null) return null;
  const cards = noCards();
  for (const r of ISLES_RESOURCES) {
    const n = Object.hasOwn(value, r) ? (value as Record<string, unknown>)[r] : 0;
    if (!Number.isSafeInteger(n) || (n as number) < 0 || (n as number) > MOST_OF_A_KIND) return null;
    cards[r] = n as number;
  }
  return cards;
}
const isResource = (value: unknown): value is IslesResource => ISLES_RESOURCES.includes(value as IslesResource);
const isIdIn = (value: unknown, list: readonly { id: number }[]): value is number =>
  Number.isSafeInteger(value) && (value as number) >= 0 && (value as number) < list.length;

type Verdict = LocalizedText | null | ((play: Play) => void);

/** Decides about one tap: a refusal, null when it is merely late, or what it does. */
function judge(s: IslesState, actor: IslesPlayer, action: IslesAction): Verdict {
  const id = actor.playerId;
  if (action.type === 'back') return isAway(s, id) ? () => {} : null;
  if (!Number.isSafeInteger(action.step) || !Number.isSafeInteger(action.move)) return REFUSED.unknown;
  if (action.step !== s.step || action.move !== actor.moves) return null;

  if (action.type === 'discard') return judgeDiscard(s, actor, action.cards);
  if (action.type === 'reply' || action.type === 'counter') return judgeReply(s, actor, action);
  if (s.phase === 'extra') return judgeExtra(s, actor, action);
  if (actor !== activeOf(s)) return REFUSED.notYou;

  switch (s.phase) {
    case 'settle_village': {
      const { spot } = action as { spot?: unknown };
      if (action.type !== 'village' || !isIdIn(spot, mapOf(s).spots)) return REFUSED.unknown;
      return isFreeSpot(mapOf(s), s.players, spot) ? (play) => settleVillage(play, spot) : REFUSED.tooClose;
    }
    case 'settle_road': {
      if (action.type !== 'road') return REFUSED.unknown;
      const { path } = action;
      return rankFirstRoads(mapOf(s), s.island, s.players, s.newVillage!).includes(path)
        ? (play) => settleRoad(play, path)
        : REFUSED.noRoadHere;
    }
    case 'pirate':
      return action.type === 'pirate' ? judgePirate(s, action.hex, action.victimId) : REFUSED.unknown;
    case 'trade':
      if (action.type === 'withdraw') return dropOffer;
      return action.type === 'deal' ? judgeDeal(s, actor, action.withId) : REFUSED.unknown;
    case 'roll':
      if (action.type === 'roll') return (play) => throwDice(play);
      return action.type === 'play' ? judgeCard(s, actor, action) : REFUSED.unknown;
    case 'act':
      return judgeAct(s, actor, action);
    default:
      return null;
  }
}

function judgeAct(s: IslesState, actor: IslesPlayer, action: IslesAction): Verdict {
  switch (action.type) {
    case 'road':
    case 'village':
    case 'town':
    case 'chance':
      return judgeBuilding(s, actor, action, s.freeRoads > 0);
    case 'play':
      return judgeCard(s, actor, action);
    case 'bank': {
      const { give, get } = action;
      if (!isResource(give) || !isResource(get) || give === get) return REFUSED.unknown;
      const count = exchangeRates(mapOf(s), s.island, actor)[give];
      if (actor.cards[give] < count) return REFUSED.cards;
      if (s.bank[get] < 1) return REFUSED.bankEmpty;
      return (play) => {
        payBank(play.s, activeOf(play.s), { ...noCards(), [give]: count });
        receive(play.s, activeOf(play.s), { ...noCards(), [get]: 1 });
        tell(play, { kind: 'banked', playerId: actor.playerId, give, count, get });
        play.fx.sfx = 'chipClink';
      };
    }
    case 'offer': {
      const terms = readTerms(action);
      if ('zh' in terms) return terms;
      if (s.offersLeft < 1) return REFUSED.offersUsed;
      return holdsCards(actor.cards, terms.give) ? (play) => openTrade(play, terms) : REFUSED.cards;
    }
    case 'end':
      return endTurn;
    default:
      return REFUSED.unknown;
  }
}

function judgeExtra(s: IslesState, actor: IslesPlayer, action: IslesAction): Verdict {
  const id = actor.playerId;
  if (!s.extraIds.includes(id)) return null;
  if (action.type === 'pass') {
    const { rest } = action;
    if (typeof rest !== 'boolean') return REFUSED.unknown;
    return (play) => {
      if (rest) play.s.restingIds.push(id);
      leaveExtra(play, id);
    };
  }
  return judgeBuilding(s, actor, action, false);
}

function judgeBuilding(s: IslesState, actor: IslesPlayer, action: IslesAction, freeRoad: boolean): Verdict {
  const map = mapOf(s);
  const mine = (play: Play) => playerOf(play.s, actor.playerId)!;
  switch (action.type) {
    case 'road': {
      const { path } = action;
      if (!isIdIn(path, map.paths)) return REFUSED.unknown;
      if (!roadPaths(map, s.players, actor).includes(path)) return REFUSED.noRoadHere;
      if (!freeRoad && !holdsCards(actor.cards, ISLES_COSTS.road)) return REFUSED.cards;
      return (play) => build(play, mine(play), 'road', () => mine(play).roads.push(path));
    }
    case 'village': {
      const { spot } = action;
      if (!isIdIn(spot, map.spots)) return REFUSED.unknown;
      if (!isFreeSpot(map, s.players, spot)) return REFUSED.tooClose;
      if (!villageSpots(map, s.players, actor).includes(spot)) return REFUSED.noVillageHere;
      if (!holdsCards(actor.cards, ISLES_COSTS.village)) return REFUSED.cards;
      return (play) => build(play, mine(play), 'village', () => mine(play).villages.push(spot));
    }
    case 'town': {
      const { spot } = action;
      if (!isIdIn(spot, map.spots)) return REFUSED.unknown;
      if (!townSpots(actor).includes(spot)) return REFUSED.noTownHere;
      if (!holdsCards(actor.cards, ISLES_COSTS.town)) return REFUSED.cards;
      return (play) =>
        build(play, mine(play), 'town', () => {
          mine(play).villages = mine(play).villages.filter((v) => v !== spot);
          mine(play).towns.push(spot);
        });
    }
    case 'chance':
      if (s.deck.length === 0) return REFUSED.noChance;
      if (!holdsCards(actor.cards, ISLES_COSTS.chance)) return REFUSED.cards;
      return (play) =>
        build(play, mine(play), 'chance', () => mine(play).chance.push({ kind: play.s.deck.pop()!, fresh: true }));
    default:
      return REFUSED.unknown;
  }
}

function judgeDiscard(s: IslesState, actor: IslesPlayer, value: unknown): Verdict {
  if (s.phase !== 'discard' || !(actor.playerId in s.discards)) return null;
  const cards = readCards(value);
  if (!cards) return REFUSED.unknown;
  if (!holdsCards(actor.cards, cards)) return REFUSED.cards;
  if (cardCount(cards) !== s.discards[actor.playerId]) return REFUSED.discardCount;
  return (play) => discard(play, playerOf(play.s, actor.playerId)!, cards);
}

function judgePirate(s: IslesState, hex: unknown, victimId: unknown): Verdict {
  if (!isIdIn(hex, mapOf(s).hexes)) return REFUSED.unknown;
  if (hex === s.pirate) return REFUSED.pirateStays;
  const victims = victimsAt(s, hex);
  if (victims.length === 0) return (play) => movePirate(play, hex, null);
  return victims.includes(victimId as string) ? (play) => movePirate(play, hex, victimId as string) : REFUSED.noVictim;
}

function readTerms(action: { give?: unknown; want?: unknown }): IslesTerms | LocalizedText {
  const give = readCards(action.give);
  const want = readCards(action.want);
  if (!give || !want) return REFUSED.unknown;
  if (cardCount(give) === 0 || cardCount(want) === 0) return REFUSED.terms;
  return ISLES_RESOURCES.some((r) => give[r] > 0 && want[r] > 0) ? REFUSED.terms : { give, want };
}

/** The terms of a counter-offer are seen from the player whose turn it is, like the offer itself. */
function judgeReply(s: IslesState, actor: IslesPlayer, action: Extract<IslesAction, { type: 'reply' | 'counter' }>): Verdict {
  const id = actor.playerId;
  if (s.phase !== 'trade' || actor === activeOf(s)) return null;
  const answer = (reply: IslesOffer['replies'][string]) => (play: Play) => {
    const { offer, players } = play.s;
    offer!.replies[id] = reply;
    const others = players.filter((p) => p.playerId !== activeOf(play.s).playerId && !isAway(play.s, p.playerId));
    if (others.every((p) => offer!.replies[p.playerId] === 'no')) dropOffer(play);
  };
  if (action.type === 'counter') {
    const terms = readTerms(action);
    if ('zh' in terms) return terms;
    return holdsCards(actor.cards, terms.want) ? answer(terms) : REFUSED.cards;
  }
  if (typeof action.yes !== 'boolean') return REFUSED.unknown;
  if (action.yes && !holdsCards(actor.cards, s.offer!.want)) return REFUSED.cards;
  return answer(action.yes ? 'yes' : 'no');
}

function judgeDeal(s: IslesState, actor: IslesPlayer, withId: unknown): Verdict {
  if (typeof withId !== 'string' || !Object.hasOwn(s.offer!.replies, withId)) return REFUSED.noAgreement;
  const terms = agreedTerms(s.offer!, withId);
  if (!terms) return REFUSED.noAgreement;
  return holdsCards(actor.cards, terms.give) ? (play) => closeDeal(play, withId, terms) : REFUSED.cards;
}

function judgeCard(s: IslesState, actor: IslesPlayer, action: Extract<IslesAction, { type: 'play' }>): Verdict {
  if (s.cardPlayed) return REFUSED.cardPlayed;
  const held = actor.chance.filter((c) => c.kind === action.card);
  if (held.length === 0) return REFUSED.noCard;
  if (held.every((c) => c.fresh)) return REFUSED.freshCard;
  switch (action.card) {
    case 'guard':
      return playGuard;
    case 'roads':
      return roadPaths(mapOf(s), s.players, actor).length > 0 ? playRoads : REFUSED.noRoadLeft;
    case 'harvest': {
      const cards = readCards(action.cards);
      if (!cards || cardCount(cards) !== 2) return REFUSED.unknown;
      return holdsCards(s.bank, cards) ? (play) => playHarvest(play, cards) : REFUSED.bankShort;
    }
    case 'corner': {
      const { resource } = action;
      return isResource(resource) ? (play) => playCorner(play, resource) : REFUSED.unknown;
    }
    default:
      return REFUSED.noCard;
  }
}

/** Somebody is holding the phone again: a decision that waits for them gets its time back. */
function comeBack({ s, now }: Play, id: string): void {
  s.awayIds = s.awayIds.filter((other) => other !== id);
  const theirs = s.phase === 'discard' ? id in s.discards : activeOf(s).playerId === id;
  const ms = s.phase === 'act' ? s.options.turnSeconds * 1_000 : (DECISION_MS[s.phase as Decision] ?? 0);
  if (theirs && ms > 0) s.phaseDeadline = Math.max(s.phaseDeadline ?? 0, now + ms);
}

// ------------------------------------------------------------------ the clock

const markAway = (s: IslesState, id: string) => {
  if (!isAway(s, id)) s.awayIds.push(id);
};

function timeOut(play: Play): void {
  const { s } = play;
  const { playerId } = activeOf(s);
  switch (s.phase) {
    case 'opening':
      return startTurn(play, 0);
    case 'settle_village':
      markAway(s, playerId);
      return settleVillage(play, bestStart(s), true);
    case 'settle_road':
      markAway(s, playerId);
      return settleRoad(play, bestFirstRoad(s), true);
    case 'roll':
      markAway(s, playerId);
      return throwDice(play, true);
    case 'rolled':
      return afterThrow(play);
    case 'discard':
      for (const id of Object.keys(s.discards)) {
        markAway(s, id);
        const p = playerOf(s, id)!;
        discard(play, p, mostPlentiful(p.cards, s.discards[id]), true);
      }
      return;
    case 'pirate':
      markAway(s, playerId);
      // Left where it is, so that the clock does not hurt anybody.
      return movePirate(play, s.pirate, null, true);
    case 'act':
      if (!s.acted) markAway(s, playerId);
      tell(play, { kind: 'time_up', playerId });
      return endTurn(play);
    case 'trade':
      return dropOffer(play);
    case 'extra':
      return nextTurn(play);
    case 'finale':
      return finish(play);
    case 'game_over':
  }
}

// ------------------------------------------------------------------ setting up

const targetFor = (players: number, option: number) => option || (players >= EXTRA_FROM ? 8 : 10);
/** Far beyond a normal match; it only ends one in which nobody gets anywhere. */
const roundsFor = (players: number) => (players >= EXTRA_FROM ? 24 : 40);

/** Someone who has not started a match for the longest time tonight, picked by lot among equals. */
function pickStarter(seats: PlayerSeat[], startedBefore: readonly string[]): number {
  const lastStart = (seat: PlayerSeat) => startedBefore.lastIndexOf(seat.id);
  const longestAgo = Math.min(...seats.map(lastStart));
  return seats.indexOf(pickOne(seats.filter((seat) => lastStart(seat) === longestAgo)));
}

/** Everybody gets the best places in the usual order, and the match starts with the first turn. */
function dealOpening(play: Play): void {
  const { s } = play;
  while (s.settled < s.players.length * 2) {
    s.cursor = settlerAt(s);
    settleVillage(play, bestStart(s));
    const me = activeOf(s);
    me.roads.push(bestFirstRoad(s));
    s.newVillage = null;
    s.settled += 1;
  }
  s.cursor = 0;
  s.log = [];
  tell(play, { kind: 'quick_start', playerId: activeOf(s).playerId });
  updateRoads(play);
  openPhase(play, 'opening', CLOCK.opening);
}

export const islesGame: GameDefinition<IslesState, IslesOptions, IslesPublicState, IslesPrivateState, IslesAction> = {
  id: 'isles',
  minPlayers: 3,
  maxPlayers: 6,
  defaultOptions: { opening: 'pick', target: 0, turnSeconds: 90 },

  createInitialState(seats, rawOptions, context) {
    const options = { ...this.defaultOptions, ...rawOptions };
    const first = pickStarter(seats, context?.usedContent ?? []);
    const size = seats.length >= EXTRA_FROM ? 'large' : 'small';
    const island = dealIsland(size);
    const { bankPerKind } = ISLES_SUPPLY[size];
    const bank = noCards();
    for (const r of ISLES_RESOURCES) bank[r] = bankPerKind;
    const table: IslesState = {
      options,
      phase: 'settle_village',
      step: 0,
      round: 1,
      maxRounds: roundsFor(seats.length),
      target: targetFor(seats.length, options.target),
      island,
      pirate: island.terrain.indexOf('desert'),
      players: seats.map((_, i): IslesPlayer => {
        const color = (first + i) % seats.length;
        return {
          playerId: seats[color].id,
          color,
          moves: 0,
          roads: [],
          villages: [],
          towns: [],
          cards: noCards(),
          chance: [],
          guards: 0,
          roadLength: 0,
        };
      }),
      cursor: 0,
      settled: 0,
      newVillage: null,
      throw: null,
      rolled: false,
      acted: false,
      cardPlayed: false,
      freeRoads: 0,
      offersLeft: 0,
      actLeftMs: null,
      offer: null,
      discards: {},
      extraIds: [],
      restingIds: [],
      awayIds: [],
      bank,
      deck: shuffledDeck(size),
      longestRoadId: null,
      mostGuardsId: null,
      theft: null,
      refused: {},
      winnerId: null,
      said: [],
      log: [],
      logSeq: 0,
      rankings: null,
    };
    const step = advance(table, options.opening === 'quick' ? dealOpening : openSettling);
    return { ...step, sfx: 'cardSlide', voiceClip: 'isles_start', usedContent: [table.players[0].playerId] };
  },

  applyAction(state, actorId, action): GameStepResult<IslesState> {
    if (state.phase === 'game_over') return { state };
    const actor = playerOf(state, actorId);
    if (!actor) return { state, error: REFUSED.notPlaying };
    const verdict = judge(state, actor, action);
    if (verdict === null) return { state };
    if (typeof verdict !== 'function') return { state, error: verdict };
    return advance(state, (play) => {
      const { s } = play;
      const me = playerOf(s, actorId)!;
      // The touch that brings somebody back is often a tap on a button too, and that one still has to count.
      if (action.type !== 'back') me.moves += 1;
      if (activeOf(s) === me) s.acted = true;
      if (isAway(s, actorId)) comeBack(play, actorId);
      verdict(play);
    });
  },

  onTick(state, now) {
    return state.phaseDeadline && now >= state.phaseDeadline ? advance(state, timeOut) : null;
  },

  forceSkipCurrent(state) {
    return state.phase === 'game_over' ? { state } : advance(state, timeOut);
  },

  projectPublic(s): IslesPublicState {
    const decided = s.phase === 'finale' || s.phase === 'game_over';
    return {
      phase: s.phase,
      phaseDeadline: s.phaseDeadline,
      step: s.step,
      round: s.round,
      maxRounds: s.maxRounds,
      target: s.target,
      island: s.island,
      pirate: s.pirate,
      players: s.players.map((p) => ({
        playerId: p.playerId,
        color: p.color,
        roads: p.roads,
        villages: p.villages,
        towns: p.towns,
        cards: cardCount(p.cards),
        chance: p.chance.length,
        points: openPoints(s, p),
        landmarks: decided ? landmarksOf(p) : null,
        guards: p.guards,
        roadLength: p.roadLength,
        away: isAway(s, p.playerId),
      })),
      activeId: activeOf(s).playerId,
      winnerId: s.winnerId,
      newVillage: s.newVillage,
      throw: s.throw,
      freeRoads: s.freeRoads,
      cardPlayed: s.cardPlayed,
      offersLeft: s.offersLeft,
      offer: s.offer,
      discards: s.discards,
      bank: s.bank,
      deckLeft: s.deck.length,
      longestRoadId: s.longestRoadId,
      mostGuardsId: s.mostGuardsId,
      log: s.log,
      rankings: s.rankings,
    };
  },

  projectPrivate(s, playerId): IslesPrivateState {
    const me = playerOf(s, playerId)!;
    const { theft } = s;
    return {
      playerId,
      moves: me.moves,
      cards: me.cards,
      chance: me.chance,
      total: totalPoints(s, me),
      theft:
        theft && (theft.fromId === playerId || theft.toId === playerId)
          ? { event: theft.event, resource: theft.resource }
          : null,
      extraOpen: s.phase === 'extra' && s.extraIds.includes(playerId),
    };
  },

  computeBotAction: islesBotAction,
  botPaceMs: islesBotPace,
};
