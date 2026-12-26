import type { LocalizedText } from '../../../shared/types/common.js';
import { lastcardNextStarter, type LastcardPublicState } from '../../../shared/types/lastcard.js';
import { T } from './text.js';
import type { CountStage } from './useStage.js';

export interface CountNote {
  text: LocalizedText;
  good?: boolean;
}

/** Everybody in seat order, so that the rows do not say in advance who holds the worst hand. */
export function countRows({ seatOrder, result }: LastcardPublicState): string[] {
  const winner = result?.winnerId;
  return winner ? [winner, ...seatOrder.filter((id) => id !== winner)] : seatOrder;
}

/** What else is worth knowing about a player while the hands are counted. */
export function countNote(pub: LastcardPublicState, id: string, { done }: CountStage): CountNote | null {
  const { result, events, totals, deal, options, seatOrder } = pub;
  const last = events.at(-1);
  if (!done || !result) {
    return last?.type === 'play' && last.hit?.playerId === id ? { text: T.drewFirst(last.hit.count) } : null;
  }
  if (deal >= options.deals) return null;
  if (totals[id] === Math.min(...Object.values(totals))) return { text: T.leads, good: true };
  return id === lastcardNextStarter(result, seatOrder) ? { text: T.startsNext } : null;
}
