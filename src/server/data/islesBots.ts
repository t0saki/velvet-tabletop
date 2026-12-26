import type { PlayerSeat } from '../../shared/types.js';
import {
  ISLES_COSTS,
  ISLES_HAND_LIMIT,
  ISLES_OFFERS_PER_TURN,
  ISLES_RESOURCES,
  buildableNow,
  cardCount,
  holdsCards,
  mergeCards,
  missingCards,
  noCards,
  pipsOf,
  rankFirstRoads,
  rankStarts,
  roadPaths,
  spotValue,
  type IslesAction,
  type IslesCards,
  type IslesMove,
  type IslesResource,
  type IslesTerms,
} from '../../shared/types/isles.js';
import { randomInt } from '../lib/random.js';
import { ISLES_SUPPLY } from './islesIsland.js';
import { IslesOutlook, incomeAt, leadingPoints, type IslesCharacter, type IslesPlan } from './islesPlans.js';
import {
  activeOf,
  buildsOn,
  mapOf,
  offerKey,
  openPoints,
  playerOf,
  victimsAt,
  type IslesPlayer,
  type IslesState,
} from './islesTable.js';

/** AI players look at the table, at their own hand, and at nothing else. */

const CHARACTERS: readonly IslesCharacter[] = [
  { taste: { wood: 0.95, brick: 0.95, wool: 0.9, grain: 1.15, ore: 1.1 }, roads: 1, chance: 1.2, greed: 1.04 },
  { taste: { wood: 1.05, brick: 1.05, wool: 0.9, grain: 1.1, ore: 1.05 }, roads: 1.1, chance: 1.2, greed: 1.02 },
  { taste: { wood: 0.85, brick: 0.85, wool: 0.9, grain: 1.2, ore: 1.25 }, roads: 0.7, chance: 1.3, greed: 1.06 },
  { taste: { wood: 1, brick: 1, wool: 0.9, grain: 1.1, ore: 1.15 }, roads: 1, chance: 1.4, greed: 1.01 },
];

function characterOf(id: string): IslesCharacter {
  let hash = 7;
  for (const ch of id) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return CHARACTERS[hash % CHARACTERS.length];
}

const outlookOf = (s: IslesState, me: IslesPlayer) => new IslesOutlook(s, me, characterOf(me.playerId));
const single = (r: IslesResource, count = 1): IslesCards => ({ ...noCards(), [r]: count });

/** How many cards of a kind the others hold together: everything that is neither in the bank nor here. */
const heldByOthers = (s: IslesState, me: IslesPlayer, r: IslesResource) =>
  ISLES_SUPPLY[s.island.size].bankPerKind - s.bank[r] - me.cards[r];

export function islesBotAction(s: IslesState, botId: string, seats: PlayerSeat[]): IslesAction | null {
  const me = playerOf(s, botId);
  const move = me && chooseMove(s, me, seats);
  return move ? { ...move, step: s.step, move: me.moves } : null;
}

function chooseMove(s: IslesState, me: IslesPlayer, seats: PlayerSeat[]): IslesMove | null {
  const mine = activeOf(s) === me;
  switch (s.phase) {
    case 'settle_village':
      return mine ? { type: 'village', spot: chooseStart(s, me) } : null;
    case 'settle_road':
      return mine ? { type: 'road', path: rankFirstRoads(mapOf(s), s.island, s.players, s.newVillage!)[0] } : null;
    case 'roll': {
      if (!mine) return null;
      const blocked = buildsOn(s, me, s.pirate) > 0;
      return blocked && holds(s, me, 'guard') ? { type: 'play', card: 'guard' } : { type: 'roll' };
    }
    case 'discard':
      return me.playerId in s.discards ? { type: 'discard', cards: chooseDiscard(s, me) } : null;
    case 'pirate':
      return mine ? choosePirate(s, me) : null;
    case 'act':
      return mine ? act(s, me) : null;
    case 'trade':
      return mine ? closeTrade(s, me, seats) : answerOffer(s, me);
    case 'extra':
      return s.extraIds.includes(me.playerId) ? buildBetweenTurns(s, me) : null;
    default:
      return null;
  }
}

// ------------------------------------------------------------------ places

function chooseStart(s: IslesState, me: IslesPlayer): number {
  const map = mapOf(s);
  const { taste } = characterOf(me.playerId);
  const liking = (spot: number) => {
    const income = incomeAt(s, spot);
    const personal = ISLES_RESOURCES.reduce((sum, r) => sum + income[r] * 36 * (taste[r] - 1), 0);
    return spotValue(map, s.island, spot, me) + personal + randomInt(100) / 120;
  };
  const [best] = rankStarts(map, s.island, s.players, me)
    .slice(0, 8)
    .map((spot) => ({ spot, value: liking(spot) }))
    .sort((a, b) => b.value - a.value);
  return best.spot;
}

/** Where it hurts the others most, above all whoever is ahead, and never at home. */
function choosePirate(s: IslesState, me: IslesPlayer): IslesMove {
  const lead = leadingPoints(s);
  const danger = (p: IslesPlayer) => 1 + Math.max(0, 1.5 - (lead - openPoints(s, p)) * 0.5);
  const harm = (hex: number) =>
    s.players.reduce((sum, p) => {
      const loss = buildsOn(s, p, hex) * pipsOf(s.island.numbers[hex]);
      return sum + (p === me ? -4 * loss : loss * danger(p));
    }, 0) + (victimsAt(s, hex).length > 0 ? 3 : 0);
  const [hex] = mapOf(s)
    .hexes.filter((h) => h.id !== s.pirate)
    .map((h) => ({ id: h.id, value: harm(h.id) + randomInt(100) / 100 }))
    .sort((a, b) => b.value - a.value);
  const loot = (id: string) => {
    const p = playerOf(s, id)!;
    return danger(p) * 3 + Math.min(cardCount(p.cards), 6) * 0.5;
  };
  const victims = victimsAt(s, hex.id).sort((a, b) => loot(b) - loot(a));
  return { type: 'pirate', hex: hex.id, victimId: victims[0] ?? null };
}

/** Lets go of whatever it misses least, card by card. */
function chooseDiscard(s: IslesState, me: IslesPlayer): IslesCards {
  const outlook = outlookOf(s, me);
  let hand = me.cards;
  let dropped = noCards();
  for (let i = 0; i < s.discards[me.playerId]; i++) {
    const [least] = ISLES_RESOURCES.filter((r) => hand[r] > 0)
      .map((r) => ({ r, worth: outlook.worth(mergeCards(hand, single(r), -1)) + hand[r] * 0.001 }))
      .sort((a, b) => b.worth - a.worth);
    hand = mergeCards(hand, single(least.r), -1);
    dropped = mergeCards(dropped, single(least.r));
  }
  return dropped;
}

// ------------------------------------------------------------------ the own turn

const holds = (s: IslesState, me: IslesPlayer, kind: string) =>
  !s.cardPlayed && me.chance.some((c) => c.kind === kind && !c.fresh);

const buying = ({ next, at }: IslesPlan): IslesMove => {
  if (next === 'chance') return { type: 'chance' };
  return next === 'road' ? { type: 'road', path: at } : { type: next, spot: at };
};

function act(s: IslesState, me: IslesPlayer): IslesMove {
  const outlook = outlookOf(s, me);
  if (s.freeRoads > 0) {
    const path = nextRoad(s, me, outlook);
    if (path !== null) return { type: 'road', path };
  }
  return playCard(s, me, outlook) ?? buy(s, me, outlook) ?? offerTrade(s, me, outlook) ?? { type: 'end' };
}

/** Towards the best plan that needs a road; without one, anywhere. */
function nextRoad(s: IslesState, me: IslesPlayer, outlook: IslesOutlook): number | null {
  const [plan] = outlook.plans.filter((p) => p.next === 'road').sort((a, b) => b.value - a.value);
  return plan?.at ?? roadPaths(mapOf(s), s.players, me)[0] ?? null;
}

function playCard(s: IslesState, me: IslesPlayer, outlook: IslesOutlook): IslesMove | null {
  const now = outlook.worth(me.cards);
  if (holds(s, me, 'harvest')) {
    const missing = missingCards(me.cards, outlook.best()?.cost ?? noCards());
    const wanted = ISLES_RESOURCES.flatMap((r) => Array.from({ length: Math.min(missing[r], s.bank[r]) }, () => r));
    if (wanted.length === 2) {
      return { type: 'play', card: 'harvest', cards: mergeCards(single(wanted[0]), single(wanted[1])) };
    }
  }
  if (holds(s, me, 'corner')) {
    const [best] = ISLES_RESOURCES.map((r) => ({ r, worth: outlook.worth(mergeCards(me.cards, single(r, heldByOthers(s, me, r)))) }))
      .sort((a, b) => b.worth - a.worth);
    if (best.worth > now * 1.4 && heldByOthers(s, me, best.r) >= 3) return { type: 'play', card: 'corner', resource: best.r };
  }
  if (holds(s, me, 'roads') && outlook.plans.some((p) => p.next === 'road')) return { type: 'play', card: 'roads' };
  return holds(s, me, 'guard') ? { type: 'play', card: 'guard' } : null;
}

function buy(s: IslesState, me: IslesPlayer, outlook: IslesOutlook): IslesMove | null {
  const plan = outlook.best();
  if (!plan) return null;
  if (holdsCards(me.cards, ISLES_COSTS[plan.next])) return buying(plan);
  const swap = outlook.exchangeFor(plan.cost, s.bank);
  if (swap && outlook.payable(plan)) return { type: 'bank', ...swap };
  const extra = affordableExtra(s, me, outlook);
  if (extra) return buying(extra);
  return swap && isRisky(me) ? { type: 'bank', ...swap } : null;
}

/** With a hand like this, a seven would cost half of it before the next turn. */
const isRisky = (me: IslesPlayer) => cardCount(me.cards) > ISLES_HAND_LIMIT;

/** Something small on the side, if it hardly delays the plan. */
function affordableExtra(s: IslesState, me: IslesPlayer, outlook: IslesOutlook): IslesPlan | null {
  const possible = buildableNow(mapOf(s), s.players, me, me.cards, s.deck.length);
  const waiting = outlook.worth(me.cards) * (isRisky(me) ? 0.6 : 1.1);
  const [best] = outlook.plans
    .filter((p) => possible.includes(p.next) && holdsCards(me.cards, p.cost))
    .map((plan) => ({ plan, gain: outlook.gainNow(plan) }))
    .sort((a, b) => b.gain - a.gain);
  return best && best.gain > waiting ? best.plan : null;
}

/** Between turns only what it can pay for as it is. */
function buildBetweenTurns(s: IslesState, me: IslesPlayer): IslesMove {
  const outlook = outlookOf(s, me);
  const plan = outlook.best();
  if (plan && holdsCards(me.cards, ISLES_COSTS[plan.next])) return buying(plan);
  const extra = affordableExtra(s, me, outlook);
  return extra ? buying(extra) : { type: 'pass', rest: false };
}

// ------------------------------------------------------------------ trade

/** A person may take this long to read an offer before an AI player closes it. */
const HEAR_PEOPLE_MS = 11_000;
const TRADE_MS = 20_000;

/** One offer per turn: a card it can spare for one it is missing. */
function offerTrade(s: IslesState, me: IslesPlayer, outlook: IslesOutlook): IslesMove | null {
  if (s.offersLeft < ISLES_OFFERS_PER_TURN) return null;
  const plan = outlook.best();
  if (!plan) return null;
  const missing = missingCards(me.cards, plan.cost);
  if (cardCount(missing) === 0 || cardCount(missing) > 2) return null;
  const spare = ISLES_RESOURCES.filter((r) => me.cards[r] > plan.cost[r]).sort(
    (a, b) => me.cards[b] - plan.cost[b] - (me.cards[a] - plan.cost[a]),
  );
  const want = ISLES_RESOURCES.find((r) => missing[r] > 0 && heldByOthers(s, me, r) > 0);
  if (!want || spare.length === 0) return null;
  const [give] = spare;
  const generous = me.cards[give] - plan.cost[give] >= 3 && cardCount(missing) === 1;
  const terms = { give: single(give, generous ? 2 : 1), want: single(want) };
  return s.refused[me.playerId] === offerKey(terms) ? null : { type: 'offer', ...terms };
}

/** Whether these terms help `me`. `give` and `take` are seen from this player. */
function likes(s: IslesState, me: IslesPlayer, partner: IslesPlayer, give: IslesCards, take: IslesCards): boolean {
  if (!holdsCards(me.cards, give)) return false;
  const points = openPoints(s, partner);
  if (points >= s.target - 2) return false;
  const ahead = points > openPoints(s, me) && points === leadingPoints(s) ? 0.12 : 0;
  const outlook = outlookOf(s, me);
  const after = outlook.worth(mergeCards(mergeCards(me.cards, give, -1), take));
  return after > outlook.worth(me.cards) * (characterOf(me.playerId).greed + ahead);
}

function answerOffer(s: IslesState, me: IslesPlayer): IslesMove | null {
  const offer = s.offer!;
  if (me.playerId in offer.replies) return null;
  const partner = activeOf(s);
  if (likes(s, me, partner, offer.want, offer.give)) return { type: 'reply', yes: true };
  const counter = counterOffer(s, me, partner, offer);
  return counter ? { type: 'counter', ...counter } : { type: 'reply', yes: false };
}

/** Would part with what is asked for, but against something it needs. */
function counterOffer(s: IslesState, me: IslesPlayer, partner: IslesPlayer, { want }: IslesTerms): IslesTerms | null {
  if (!holdsCards(me.cards, want) || cardCount(want) > 2) return null;
  const plan = outlookOf(s, me).best();
  if (!plan) return null;
  const missing = missingCards(me.cards, plan.cost);
  const needed = ISLES_RESOURCES.find((r) => missing[r] > 0 && want[r] === 0);
  if (!needed || cardCount(partner.cards) < 2) return null;
  const give = single(needed);
  return likes(s, me, partner, want, give) ? { give, want } : null;
}

function closeTrade(s: IslesState, me: IslesPlayer, seats: PlayerSeat[]): IslesMove | null {
  const offer = s.offer!;
  const others = s.players.filter((p) => p !== me);
  const isPerson = (id: string) => seats.some((seat) => seat.id === id && !seat.isBot && !seat.botTakeover);
  const openPeople = others.some(
    (p) => isPerson(p.playerId) && !s.awayIds.includes(p.playerId) && !(p.playerId in offer.replies),
  );
  const openBots = others.some((p) => !isPerson(p.playerId) && !(p.playerId in offer.replies));
  const waited = TRADE_MS - ((s.phaseDeadline ?? 0) - Date.now());
  if (openBots || (openPeople && waited < HEAR_PEOPLE_MS)) return null;

  const deals = others.flatMap((p) => {
    const reply = offer.replies[p.playerId];
    if (!reply || reply === 'no') return [];
    const terms = reply === 'yes' ? offer : reply;
    return likes(s, me, p, terms.give, terms.want) ? [{ id: p.playerId, points: openPoints(s, p) }] : [];
  });
  const [best] = deals.sort((a, b) => a.points - b.points);
  return best ? { type: 'deal', withId: best.id } : { type: 'withdraw' };
}

// ------------------------------------------------------------------ pace

export function islesBotPace(s: IslesState): readonly [number, number] {
  switch (s.phase) {
    case 'settle_village':
      return [1_800, 3_000];
    case 'settle_road':
      return [900, 1_500];
    case 'roll':
      return [900, 1_600];
    case 'discard':
      return [2_000, 4_000];
    case 'pirate':
      return [2_000, 3_200];
    case 'trade':
      return [1_800, 4_500];
    case 'extra':
      return [900, 2_200];
    default:
      return [1_300, 2_200];
  }
}
