import React from 'react';
import {
  JEWELS_COLORS,
  JEWELS_MAX_TOKENS,
  JEWELS_TOKENS,
  countTokens,
  type JewelsColor,
  type JewelsPlayerPublic,
  type JewelsPublicState,
  type JewelsToken,
} from '../../../shared/types/jewels.js';
import { soundEngine } from '../../audio/soundEngine.js';
import { useI18n } from '../../i18n/useI18n.js';
import { DiscountChip, Gem } from './look.js';
import { T, TOKEN_NAMES } from './text.js';
import { gemRefusal, type Planning } from './usePlan.js';

/** The piles on the table; a little lower on a very short phone. */
const PILE = 'h-13 [@media(max-height:600px)]:h-11.5';

const count = (tokens: readonly JewelsToken[], token: JewelsToken) => tokens.filter((t) => t === token).length;

/**
 * One column per colour: what lies on the table, how much my cards save, what I hold. The top row is
 * where gems are tapped to take them, the bottom row where they are given back.
 */
export const Ledger: React.FC<{
  pub: JewelsPublicState;
  me: JewelsPlayerPublic;
  planning: Planning;
  /** Gems the card in question still needs. */
  lacking: readonly JewelsColor[];
}> = ({ pub, me, planning, lacking }) => {
  const { pick } = useI18n();
  const { plan, gained, owed } = planning;
  const chosen = plan.kind === 'gems' ? plan.gems : [];
  const giveBack = plan.kind === 'none' ? [] : plan.giveBack;
  const returning = owed > 0 || giveBack.length > 0;
  const inHand = (token: JewelsToken) => me.tokens[token] + count(gained, token) - count(giveBack, token);
  const label = 'flex flex-col justify-center text-2xs leading-tight font-bold text-slate-400';

  return (
    <div className="grid grid-cols-[1.9rem_repeat(5,minmax(0,1fr))_minmax(0,0.8fr)] gap-x-1 gap-y-1.5 min-[360px]:gap-x-2">
      <span className={label}>{pick(T.bank)}</span>
      {JEWELS_COLORS.map((color) => {
        const picked = count(chosen, color);
        const needed = lacking.filter((c) => c === color).length;
        const blocked = picked === 0 && gemRefusal(pub, chosen, color) !== null;
        return (
          <button
            key={color}
            type="button"
            disabled={pub.bank[color] === 0}
            aria-pressed={picked > 0}
            aria-label={`${pick(TOKEN_NAMES[color])} ${pub.bank[color]}`}
            onClick={() => {
              soundEngine.playSfx('buttonTap');
              planning.tapGem(color);
            }}
            className={`relative flex items-start justify-center rounded-xl border-2 pt-0.5 disabled:opacity-25 ${PILE} ${
              picked > 0 ? 'border-gold-bright bg-gold/25' : `border-white/10 bg-white/5 ${blocked ? 'opacity-45' : ''}`
            }`}
          >
            <Gem token={color} count={pub.bank[color] - picked} silent className="h-8 w-8 [@media(max-height:600px)]:h-7 [@media(max-height:600px)]:w-7" />
            <span
              className={`absolute inset-x-0 bottom-0.5 text-center text-3xs leading-none font-bold tracking-tight whitespace-nowrap ${
                picked > 0 ? 'text-gold-soft' : 'text-slate-200'
              }`}
            >
              {picked > 0 ? `+${picked}` : needed > 0 && pick(T.needs(needed))}
            </span>
          </button>
        );
      })}
      <span className={`flex flex-col items-center pt-1 ${PILE}`} aria-label={`${pick(TOKEN_NAMES.gold)} ${pub.bank.gold}`}>
        <Gem token="gold" count={pub.bank.gold} silent className={`h-7 w-7 ${pub.bank.gold === 0 ? 'opacity-30' : ''}`} />
      </span>

      <span className={label}>{pick(T.discount)}</span>
      {JEWELS_COLORS.map((color) => (
        <span key={color} className="flex justify-center">
          <DiscountChip color={color} count={me.discounts[color]} className="h-5 w-8 text-xs" />
        </span>
      ))}
      <span />

      <span className={label}>
        {pick(T.mine)}
        <span className="text-3xs font-normal tabular-nums">
          {countTokens(me.tokens)}/{JEWELS_MAX_TOKENS}
        </span>
      </span>
      {JEWELS_TOKENS.map((token) => {
        const left = inHand(token);
        const gem = <Gem token={token} count={left} className={`h-6.5 w-6.5 ${left === 0 ? 'opacity-25' : ''}`} />;
        return returning ? (
          <button
            key={token}
            type="button"
            disabled={left === 0 || owed === 0}
            aria-label={pick(T.returnOne(pick(TOKEN_NAMES[token])))}
            onClick={() => {
              soundEngine.playSfx('buttonTap');
              planning.returnToken(token);
            }}
            className="flex h-11 items-center justify-center rounded-xl border-2 border-dashed border-gold/60 bg-white/5 disabled:border-white/10"
          >
            {gem}
          </button>
        ) : (
          <span key={token} className="flex h-6.5 items-center justify-center">
            {gem}
          </span>
        );
      })}
    </div>
  );
};
