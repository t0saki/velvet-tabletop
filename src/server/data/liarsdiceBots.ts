import {
  DIE_FACES,
  countMatches,
  minCountFor,
  smallestBid,
  type DiceBid,
  type DieFace,
  type LiarsdicePublicState,
} from '../../shared/types/liarsdice.js';
import { randomInt } from '../lib/random.js';

/** What one seat may know: the public table and its own dice. */
export interface DiceKnowledge {
  seatId: string;
  table: Pick<
    LiarsdicePublicState,
    'bids' | 'diceLeft' | 'totalDice' | 'openingCount' | 'onesWild'
  >;
  dice: readonly DieFace[];
}

interface Character {
  /** Likes to raise rather than to call. */
  nerve: number;
  /** How often it pretends to hold dice it does not have. */
  bluff: number;
  /** How far it believes what the others bid. */
  trust: number;
}

const CHARACTERS: readonly Character[] = [
  { nerve: -0.03, bluff: 0.12, trust: 0.3 },
  { nerve: 0, bluff: 0.3, trust: 0.15 },
  { nerve: -0.08, bluff: 0.08, trust: 0.15 },
  { nerve: -0.02, bluff: 0.2, trust: 0.35 },
  { nerve: -0.03, bluff: 0.25, trust: 0.1 },
];

function characterOf(seatId: string): Character {
  let hash = 0;
  for (const ch of seatId) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return CHARACTERS[hash % CHARACTERS.length];
}

/** Chance that at least `need` of these independent dice match. */
function chanceAtLeast(need: number, chances: readonly number[]): number {
  if (need <= 0) return 1;
  if (need > chances.length) return 0;
  let exactly = [1];
  for (const p of chances) {
    const next = new Array<number>(exactly.length + 1).fill(0);
    exactly.forEach((share, hits) => {
      next[hits] += share * (1 - p);
      next[hits + 1] += share * p;
    });
    exactly = next;
  }
  return exactly.slice(need).reduce((sum, share) => sum + share, 0);
}

const matchChance = (face: DieFace, onesWild: boolean) => (onesWild && face !== 1 ? 1 / 3 : 1 / 6);

/** How likely a bid is for somebody who has seen no dice at all. */
export function publicChance(bid: DiceBid, totalDice: number, onesWild: boolean): number {
  const p = matchChance(bid.face, onesWild);
  return chanceAtLeast(bid.count, new Array<number>(totalDice).fill(p));
}

/** How likely a bid is for this seat: its own dice are certain, the rest is an estimate. */
function chanceFor(know: DiceKnowledge, bid: DiceBid, trust: number): number {
  const { bids, diceLeft, onesWild } = know.table;
  const wild = onesWild && bid.face !== 1;
  const p = matchChance(bid.face, wild);
  const lastFace = new Map(bids.map((b) => [b.playerId, b.face]));
  const chances = Object.entries(diceLeft).flatMap(([id, dice]) => {
    if (id === know.seatId) return [];
    const claimsFace = lastFace.get(id) === bid.face;
    return new Array<number>(dice).fill(claimsFace ? p + (1 - p) * trust * 0.5 : p);
  });
  return chanceAtLeast(bid.count - countMatches(know.dice, bid.face, wild), chances);
}

/** The move an AI player makes: the best bid it can think of, or null to call. */
export function chooseDiceMove(know: DiceKnowledge): DiceBid | null {
  const { bids, totalDice, openingCount, onesWild } = know.table;
  const last = bids.at(-1);
  const me = characterOf(know.seatId);
  const wobble = () => (randomInt(1_000) / 1_000 - 0.5) * 0.12;

  const pretended =
    randomInt(1_000) < me.bluff * 1_000 ? DIE_FACES[randomInt(DIE_FACES.length)] : null;

  let best: { bid: DiceBid; value: number } | null = null;
  for (const face of DIE_FACES) {
    const min = minCountFor(face, last, openingCount);
    for (let count = min; count <= Math.min(totalDice, min + 3); count++) {
      const bid = { count, face };
      const believed = face === pretended ? { ...bid, count: Math.max(1, count - 2) } : bid;
      const holds = chanceFor(know, believed, me.trust);
      const called = Math.min(
        0.95,
        Math.max(0.05, 1 - 1.4 * publicChance(bid, totalDice, onesWild)),
      );
      // A true bid a little above the minimum keeps the round moving.
      const value = 1 - called * (1 - holds) + (count - min) * 0.01 + wobble();
      if (!best || value > best.value) best = { bid, value };
    }
  }

  if (!last) return best?.bid ?? smallestBid(undefined, know.table);
  const callWins = 1 - chanceFor(know, last, me.trust);
  return best && best.value + me.nerve > callWins ? best.bid : null;
}
