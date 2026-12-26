import type { LocalizedText } from '../../../shared/types/common.js';
import type { LastcardPublicState } from '../../../shared/types/lastcard.js';
import { T } from './text.js';

/** Nobody remembers a single +2. */
const WORTH_TELLING = 4;

/** What people will still talk about after the match. */
export function highlights(
  { worstHit, catches }: LastcardPublicState,
  nameOf: (id: string) => string,
): Array<{ kind: 'hit' | 'catch'; text: LocalizedText }> {
  const told: Array<{ kind: 'hit' | 'catch'; text: LocalizedText }> = [];
  if (worstHit && worstHit.count >= WORTH_TELLING) {
    told.push({ kind: 'hit', text: T.worstHit(nameOf(worstHit.playerId), worstHit.count) });
  }
  const [best] = Object.entries(catches).sort((a, b) => b[1] - a[1]);
  if (best) told.push({ kind: 'catch', text: T.bestCatcher(nameOf(best[0]), best[1]) });
  return told;
}
