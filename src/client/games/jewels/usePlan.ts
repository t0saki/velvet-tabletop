import { useCallback, useEffect, useState } from 'react';
import {
  JEWELS_LEVELS,
  JEWELS_PAIR_FROM,
  countTokens,
  surplusTokens,
  type JewelsColor,
  type JewelsLevel,
  type JewelsPlayerPublic,
  type JewelsPublicState,
  type JewelsToken,
} from '../../../shared/types/jewels.js';

export interface GemPlan {
  kind: 'gems';
  gems: JewelsColor[];
  giveBack: JewelsToken[];
}

/** What this player has tapped together so far. Nothing of it is known to the table until it is sent. */
export type Plan =
  | { kind: 'none' }
  | GemPlan
  | { kind: 'card'; cardId: number; reserving: boolean; giveBack: JewelsToken[] }
  | { kind: 'deck'; level: JewelsLevel; giveBack: JewelsToken[] };

const NOTHING: Plan = { kind: 'none' };

/** Why another gem of this colour cannot be added, or null when it can. */
export function gemRefusal(pub: JewelsPublicState, gems: readonly JewelsColor[], color: JewelsColor): 'empty' | 'pair' | 'full' | null {
  if (pub.bank[color] === 0) return 'empty';
  const isPair = gems.length === 2 && gems[0] === gems[1];
  if (isPair || gems.length >= 3) return 'full';
  if (!gems.includes(color)) return null;
  if (gems.length > 1) return 'full';
  return pub.bank[color] >= JEWELS_PAIR_FROM ? null : 'pair';
}

const gainOf = (plan: Plan, bank: JewelsPublicState['bank']): JewelsToken[] => {
  if (plan.kind === 'gems') return plan.gems;
  const reserves = plan.kind === 'deck' || (plan.kind === 'card' && plan.reserving);
  return reserves && bank.gold > 0 ? ['gold'] : [];
};

export interface Planning {
  plan: Plan;
  gained: JewelsToken[];
  /** Tokens still to be chosen for giving back. */
  owed: number;
  tapGem: (color: JewelsColor) => void;
  tapCard: (cardId: number) => void;
  tapDeck: (level: JewelsLevel) => void;
  startReserving: () => void;
  returnToken: (token: JewelsToken) => void;
  clear: () => void;
}

/** Lets somebody prepare a move at any time; whatever the others make impossible drops out. */
export function usePlan(
  pub: JewelsPublicState,
  me: JewelsPlayerPublic | undefined,
  reserved: readonly number[],
): Planning {
  const [plan, setPlan] = useState<Plan>(NOTHING);
  const clear = useCallback(() => setPlan(NOTHING), []);

  const surplusOf = (some: Plan) =>
    me ? surplusTokens(countTokens(me.tokens), gainOf(some, pub.bank).length) : 0;
  const open = JEWELS_LEVELS.flatMap((level) => pub.shop[level]);
  const possible = (() => {
    if (plan.kind === 'gems') {
      const there = plan.gems.filter((gem) => pub.bank[gem] > 0);
      const pairGone = there.length === 2 && there[0] === there[1] && pub.bank[there[0]] < JEWELS_PAIR_FROM;
      const gems = pairGone ? there.slice(1) : there;
      if (gems.length === plan.gems.length) return plan;
      return gems.length > 0 ? { ...plan, gems, giveBack: [] } : NOTHING;
    }
    if (plan.kind === 'none') return plan;
    const there = plan.kind === 'deck' ? pub.deckLeft[plan.level] > 0 : open.includes(plan.cardId) || reserved.includes(plan.cardId);
    if (!there) return NOTHING;
    // The last gold has gone in the meantime, so there is nothing to give back for it.
    return plan.giveBack.length > surplusOf(plan) ? { ...plan, giveBack: [] } : plan;
  })();
  useEffect(() => {
    if (possible !== plan) setPlan(possible);
  }, [possible, plan]);

  const gained = gainOf(possible, pub.bank);
  const giveBack = possible.kind === 'none' ? [] : possible.giveBack;

  return {
    plan: possible,
    gained,
    owed: surplusOf(possible) - giveBack.length,
    tapGem: (color) => {
      const gems = possible.kind === 'gems' ? possible.gems : [];
      const next = gemRefusal(pub, gems, color) === null ? [...gems, color] : gems.filter((gem) => gem !== color);
      setPlan(next.length > 0 ? { kind: 'gems', gems: next, giveBack: [] } : NOTHING);
    },
    tapCard: (cardId) =>
      setPlan(possible.kind === 'card' && possible.cardId === cardId ? NOTHING : { kind: 'card', cardId, reserving: false, giveBack: [] }),
    tapDeck: (level) =>
      setPlan(possible.kind === 'deck' && possible.level === level ? NOTHING : { kind: 'deck', level, giveBack: [] }),
    startReserving: () => possible.kind === 'card' && setPlan({ ...possible, reserving: true }),
    returnToken: (token) =>
      possible.kind !== 'none' && setPlan({ ...possible, giveBack: [...possible.giveBack, token] }),
    clear,
  };
}
