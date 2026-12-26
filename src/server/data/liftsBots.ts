import { liftsCheapest, liftsFines, liftsTarget } from '../../shared/types/lifts.js';
import { shuffle } from '../lib/random.js';

/** What one seat may know: the public table and its own cards. */
export interface LiftsKnowledge {
  lifts: readonly number[][];
  hand: readonly number[];
  /** Every number that has been on the table in this deal. */
  seen: readonly number[];
  topCard: number;
  liftRoom: number;
  opponents: number;
}

interface Character {
  /** How many ways the deal might go it thinks through. Few of them make it erratic. */
  samples: number;
  /** How many turns it looks ahead, this one included. */
  ahead: number;
  /** Extra weight of what this turn costs. High for those who put off the trouble. */
  fear: number;
}

const CHARACTERS: readonly Character[] = [
  { samples: 30, ahead: 10, fear: 0 },
  { samples: 20, ahead: 3, fear: 0.5 },
  { samples: 8, ahead: 10, fear: 0 },
  { samples: 12, ahead: 1, fear: 0 },
  { samples: 10, ahead: 4, fear: 1 },
];

/** For a player whose time ran out: the card that is most likely harmless now. */
const HARMLESS: Character = { samples: 60, ahead: 1, fear: 0 };

function characterOf(seatId: string): Character {
  let hash = 0;
  for (const ch of seatId) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return CHARACTERS[hash % CHARACTERS.length];
}

const ascending = (a: number, b: number) => a - b;

/** Plays one turn into `lifts`, which it changes, and returns what the holder of `mine` pays. */
function playTurn(lifts: number[][], liftRoom: number, mine: number, others: readonly number[]): number {
  let cost = 0;
  for (const card of [...others, mine].sort(ascending)) {
    const target = liftsTarget(lifts, card);
    const lift = target ?? liftsCheapest(lifts);
    if (target !== null && lifts[lift].length < liftRoom) {
      lifts[lift].push(card);
      continue;
    }
    if (card === mine) cost = liftsFines(lifts[lift]);
    lifts[lift] = [card];
  }
  return cost;
}

/** What the player pays from now on when `first` is played, and everything after it is chance. */
function costOf(know: LiftsKnowledge, first: number, others: number[][], me: Character): number {
  const lifts = know.lifts.map((guests) => [...guests]);
  const later = shuffle(know.hand.filter((card) => card !== first));
  const turns = [first, ...later].slice(0, me.ahead);
  return turns.reduce((sum, mine, turn) => {
    const cost = playTurn(lifts, know.liftRoom, mine, others.map((hand) => hand[turn]));
    return sum + (turn === 0 ? cost * (1 + me.fear) : cost);
  }, 0);
}

/** Deals the unseen numbers to the others again and again, and takes the card that turns out best. */
function bestCard(know: LiftsKnowledge, me: Character): number {
  const { hand, seen, topCard, opponents } = know;
  const known = new Set([...seen, ...hand]);
  const hidden = Array.from({ length: topCard }, (_, i) => i + 1).filter((card) => !known.has(card));
  const costs = hand.map(() => 0);
  for (let i = 0; i < me.samples; i++) {
    const deck = shuffle(hidden);
    const others = Array.from({ length: opponents }, () => deck.splice(0, hand.length));
    hand.forEach((card, at) => (costs[at] += costOf(know, card, others, me)));
  }
  return hand[costs.indexOf(Math.min(...costs))];
}

export const chooseLiftsCard = (know: LiftsKnowledge, seatId: string) => bestCard(know, characterOf(seatId));

export const safestLiftsCard = (know: LiftsKnowledge) => bestCard(know, HARMLESS);
