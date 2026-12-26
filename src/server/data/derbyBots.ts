import {
  DERBY_BOARD_SIDES,
  DERBY_PILES,
  DERBY_SECOND_PAYS,
  DERBY_SPACES,
  DERBY_WRONG_COSTS,
  canPlaceBoard,
  diceLeftIn,
  racePayFor,
  type DerbyBoard,
  type DerbyOdds,
  type DerbyPile,
  type DerbyPrivateState,
  type DerbyPublicState,
  type DerbyTortoise,
} from '../../shared/types/derby.js';
import { randomInt } from '../lib/random.js';
import { sampleLegIncome, sampleRace } from './derbyOdds.js';

/** What one seat may know: the open table, and its own bets on the race. */
export interface DerbyKnowledge {
  table: Pick<DerbyPublicState, 'track' | 'boards' | 'drawn' | 'slipsLeft' | 'slips' | 'piles' | 'leg'>;
  odds: DerbyOdds;
  mine: DerbyPrivateState;
}

export type DerbyChoice =
  | { type: 'draw' }
  | { type: 'slip'; tortoise: DerbyTortoise }
  | { type: 'board'; space: number; side: DerbyBoard['side'] }
  | { type: 'bet'; pile: DerbyPile; tortoise: DerbyTortoise };

/** Coins a move is worth to this character beyond what can be calculated. */
interface Character {
  draw: number;
  slip: number;
  board: number;
  bet: number;
}

/**
 * All four win about equally often. Whoever shuns the bets on the race falls behind, so nobody does:
 * the early ones pay most, and a wrong one costs little.
 */
const CHARACTERS: readonly Character[] = [
  // Goes by the numbers.
  { draw: 0, slip: 0, board: 0, bet: 0.55 },
  // Wants to be first with every bet on the race.
  { draw: 0, slip: 0, board: 0, bet: 0.75 },
  // Loves to interfere.
  { draw: 0, slip: 0, board: 0.35, bet: 0.5 },
  // Cannot pass by a slip.
  { draw: 0, slip: 0.2, board: 0, bet: 0.5 },
];

const RACE_SAMPLES = 300;
const LEG_SAMPLES = 200;
/** Boards are compared on the most promising spaces only. */
const BOARD_SPACES = 4;
/** How much an estimate may be off, so that two AI players with the same facts do not play alike. */
const MISJUDGEMENT = 0.35;
/** A bet on the race is paid best early but chosen better later, so the first legs ask for a better one. */
const PATIENCE = [0, 0.6, 0.3];

function characterOf(seatId: string): Character {
  let hash = 0;
  for (const ch of seatId) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return CHARACTERS[hash % CHARACTERS.length];
}

/** What a right bet pays on average when `before` others lie under it, each right with `chance`. */
function expectedRacePay(before: number, chance: number): number {
  let pay = 0;
  let share = (1 - chance) ** before;
  for (let right = 0; right <= before; right++) {
    pay += share * racePayFor(right);
    share *= ((before - right) / (right + 1)) * (chance / (1 - chance));
  }
  return pay;
}

function slipChoices({ table, odds }: DerbyKnowledge): Array<[DerbyChoice, number]> {
  return Object.entries(table.slipsLeft).flatMap(([name, values]) => {
    if (values.length === 0) return [];
    const tortoise = name as DerbyTortoise;
    const [lead, second] = [odds.lead[tortoise], odds.second[tortoise]];
    const worth = lead * values[0] + second * DERBY_SECOND_PAYS - (1 - lead - second) * DERBY_WRONG_COSTS;
    return [[{ type: 'slip', tortoise }, worth]];
  });
}

function boardChoices({ table, odds, mine }: DerbyKnowledge): Array<[DerbyChoice, number]> {
  const me = { playerId: mine.playerId, slips: table.slips[mine.playerId] ?? [] };
  const seed = randomInt(2 ** 31);
  const incomeWith = (board: DerbyBoard | undefined) => {
    const { [me.playerId]: _old, ...others } = table.boards;
    const boards = board ? { ...others, [me.playerId]: board } : others;
    const situation = { track: table.track, boards, diceLeft: diceLeftIn(table.drawn) };
    return sampleLegIncome(situation, me, { samples: LEG_SAMPLES, seed });
  };
  const now = incomeWith(table.boards[me.playerId]);
  return Array.from({ length: DERBY_SPACES }, (_, i) => i + 1)
    .filter((space) => canPlaceBoard(table, me.playerId, space) && odds.hit[space] > 0.2)
    .sort((a, b) => odds.hit[b] - odds.hit[a])
    .slice(0, BOARD_SPACES)
    .flatMap((space) =>
      DERBY_BOARD_SIDES.map((side): [DerbyChoice, number] => [
        { type: 'board', space, side },
        incomeWith({ space, side }) - now,
      ]),
    );
}

function betChoices({ table, mine }: DerbyKnowledge): Array<[DerbyChoice, number]> {
  if (mine.cards.length === 0) return [];
  const chances = sampleRace({ ...table, diceLeft: diceLeftIn(table.drawn) }, RACE_SAMPLES);
  return DERBY_PILES.flatMap((pile) => {
    const before = table.piles[pile].filter((id) => id !== mine.playerId).length;
    const myRight = mine.bets.filter((bet) => bet.pile === pile);
    return mine.cards.map((tortoise): [DerbyChoice, number] => {
      const chance = chances[pile][tortoise];
      // The others watch the same race: the likelier this is now, the likelier they saw it, too.
      const pay = expectedRacePay(before, 0.15 + 0.5 * chance);
      // A second bet on the same pile can only be right where the first one was wrong.
      const doubt = myRight.length * 0.3;
      const worth = chance * pay - (1 - chance) * DERBY_WRONG_COSTS;
      return [{ type: 'bet', pile, tortoise }, worth - doubt - (PATIENCE[table.leg] ?? 0)];
    });
  });
}

/** Weighs every kind of move in coins and takes the best, the way this character sees it. */
export function chooseDerbyMove(know: DerbyKnowledge): DerbyChoice {
  const character = characterOf(know.mine.playerId);
  const choices: Array<[DerbyChoice, number]> = [
    [{ type: 'draw' }, 1],
    ...slipChoices(know),
    ...boardChoices(know),
    ...betChoices(know),
  ];
  let best: DerbyChoice = { type: 'draw' };
  let bestWorth = -Infinity;
  for (const [choice, coins] of choices) {
    const worth = coins + character[choice.type] + (randomInt(1_000) / 1_000 - 0.5) * MISJUDGEMENT;
    if (worth > bestWorth) [best, bestWorth] = [choice, worth];
  }
  return best;
}
