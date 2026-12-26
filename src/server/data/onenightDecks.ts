import type { OnenightRole, OnenightRoleSet } from '../../shared/types/onenight.js';

const CODES: Record<string, OnenightRole> = {
  W: 'werewolf',
  M: 'minion',
  S: 'seer',
  R: 'robber',
  X: 'troublemaker',
  D: 'drunk',
  I: 'insomniac',
  T: 'tanner',
  H: 'hunter',
  V: 'villager',
};

/**
 * Three cards more than players, in the order of ONENIGHT_ROLES. Standard is simple plus the
 * minion; wild has the drunk and the tanner instead. With both minion and tanner in one set the
 * village would hardly ever win.
 */
const DECKS: Record<OnenightRoleSet, Record<number, string>> = {
  simple: {
    3: 'WWSRXV',
    4: 'WWSRXVV',
    5: 'WWSRXIVV',
    6: 'WWSRXIVVV',
    7: 'WWSRXIHVVV',
    8: 'WWSRXIVVVVV',
    9: 'WWSRXIHVVVVV',
    10: 'WWSRXIVVVVVVV',
  },
  standard: {
    3: 'WWSRXI',
    4: 'WWMSRXV',
    5: 'WWMSRXIV',
    6: 'WWMSRXIHV',
    7: 'WWMSRXIHVV',
    8: 'WWMSRXIHVVV',
    9: 'WWMSRXIHVVVV',
    10: 'WWMSRXIHVVVVV',
  },
  wild: {
    3: 'WWSRXT',
    4: 'WWSRXDT',
    5: 'WWSRXDTV',
    6: 'WWSRXDITV',
    7: 'WWSRXDITHV',
    8: 'WWSRXDITHVV',
    9: 'WWSRXDITHVVV',
    10: 'WWSRXDITHVVVV',
  },
};

export function onenightDeck(set: OnenightRoleSet, players: number): OnenightRole[] {
  return [...DECKS[set][players]].map((code) => CODES[code]);
}
