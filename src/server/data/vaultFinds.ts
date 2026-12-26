/** What lies behind the fifteen gem doors at a table of five. */
const GEM_PILES: readonly number[] = [2, 3, 4, 5, 6, 8, 9, 10, 12, 13, 14, 16, 18, 21, 24];

/**
 * Bigger tables find bigger piles, but only half as much bigger as the table is: otherwise the
 * last one left inside would win the match behind a single door.
 */
export const pilesFor = (players: number): number[] =>
  GEM_PILES.map((gems) => Math.round((gems * (players + 5)) / 10));
