import React, { useState } from 'react';
import {
  Anchor,
  Castle,
  Compass,
  Crown,
  Drama,
  Feather,
  Hammer,
  Landmark,
  Pickaxe,
  Piano,
  Scale,
  Search,
  Store,
  type LucideIcon,
} from 'lucide-react';
import {
  JEWELS_COLORS,
  JEWELS_GUESTS,
  JEWELS_TOKENS,
  type JewelsColor,
  type JewelsGuestId,
  type JewelsLevel,
  type JewelsPurse,
  type JewelsToken,
} from '../../../shared/types/jewels.js';
import { useI18n } from '../../i18n/useI18n.js';
import { GUEST_NAMES, TOKEN_NAMES } from './text.js';

interface Cut {
  fill: string;
  /** For numbers and facets on top of the fill. */
  mark: string;
  rim: string;
  outline: string;
  /** The flat top of the stone, a little lighter than the rest. */
  table: string;
  edges: string;
}

const INK = 'var(--color-ink)';
const IVORY = 'var(--color-ivory)';

/** Every colour has its own cut, so nobody has to tell red from green. */
const CUTS: Record<JewelsToken, Cut> = {
  ruby: {
    fill: '#c5323b',
    mark: IVORY,
    rim: INK,
    outline: 'M12 .8 23.2 12 12 23.2 .8 12Z',
    table: 'M12 6.8 17.2 12 12 17.2 6.8 12Z',
    edges: 'M12 .8V6.8M23.2 12H17.2M12 23.2V17.2M.8 12H6.8',
  },
  sapphire: {
    fill: '#2f68b3',
    mark: IVORY,
    rim: INK,
    outline: 'M12 .8C15.4 6 21 9.6 21 14.6A9 8.8 0 0 1 3 14.6C3 9.6 8.6 6 12 .8Z',
    table: 'M12 8C13.8 10.8 16.6 12.4 16.6 15A4.6 4.4 0 0 1 7.4 15C7.4 12.4 10.2 10.8 12 8Z',
    edges: 'M12 .8V8M21 14.8H16.6M12 23.4V19.4M3 14.8H7.4',
  },
  emerald: {
    fill: '#2f9166',
    mark: IVORY,
    rim: INK,
    outline: 'M7 1.2H17L21 5.2V18.8L17 22.8H7L3 18.8V5.2Z',
    table: 'M9.2 6H14.8L16.6 7.8V16.2L14.8 18H9.2L7.4 16.2V7.8Z',
    edges: 'M7 1.2 9.2 6M17 1.2 14.8 6M21 5.2 16.6 7.8M21 18.8 16.6 16.2M17 22.8 14.8 18M7 22.8 9.2 18M3 18.8 7.4 16.2M3 5.2 7.4 7.8',
  },
  pearl: {
    fill: '#f1e8d3',
    mark: INK,
    rim: INK,
    outline: 'M12 1.2A10.8 10.8 0 1 1 12 22.8 10.8 10.8 0 1 1 12 1.2Z',
    table: 'M8.6 5.6A3.4 3.4 0 1 1 8.6 12.4 3.4 3.4 0 1 1 8.6 5.6Z',
    edges: 'M19 13.6A7.4 7.4 0 0 1 12.8 19.4',
  },
  onyx: {
    fill: '#2b303c',
    mark: IVORY,
    rim: '#b9b4a6',
    outline: 'M6.6 2.2H17.4L23 12 17.4 21.8H6.6L1 12Z',
    table: 'M9.2 7H14.8L17.8 12 14.8 17H9.2L6.2 12Z',
    edges: 'M6.6 2.2 9.2 7M17.4 2.2 14.8 7M23 12H17.8M17.4 21.8 14.8 17M6.6 21.8 9.2 17M1 12H6.2',
  },
  gold: {
    fill: '#d9a52f',
    mark: INK,
    rim: INK,
    outline: 'M5.6 4.4H18.4L23.4 19.6H.6Z',
    table: 'M8.2 8H15.8L17.6 14H6.4Z',
    edges: 'M5.6 4.4 8.2 8M18.4 4.4 15.8 8M23.4 19.6 17.6 14M.6 19.6 6.4 14',
  },
};

export const colorOf = (token: JewelsToken): string => CUTS[token].fill;

/** A cut stone. With a number it is drawn plain, so the number can be read at any size. */
export const Gem: React.FC<{
  token: JewelsToken;
  count?: number;
  className?: string;
  /** Leave out the name where the text next to it says it already. */
  silent?: boolean;
}> = ({ token, count, className = 'h-6 w-6', silent }) => {
  const { pick } = useI18n();
  const cut = CUTS[token];
  const name = pick(TOKEN_NAMES[token]);
  return (
    <svg
      viewBox="0 0 24 24"
      className={`shrink-0 ${className}`}
      {...(silent ? { 'aria-hidden': true } : { role: 'img', 'aria-label': count === undefined ? name : `${name} ${count}` })}
    >
      <path d={cut.outline} fill={cut.fill} stroke={cut.rim} strokeWidth="1.4" strokeLinejoin="round" />
      {count === undefined ? (
        <>
          <path d={cut.table} fill="#fff" fillOpacity=".24" />
          <path d={`${cut.table}${cut.edges}`} fill="none" stroke={cut.mark} strokeOpacity=".55" strokeWidth=".9" />
        </>
      ) : (
        <text
          x="12"
          y={token === 'sapphire' ? 14.4 : 12.4}
          dy=".35em"
          textAnchor="middle"
          fontSize="13.5"
          fontWeight="800"
          fill={cut.mark}
        >
          {count}
        </text>
      )}
    </svg>
  );
};

/** What somebody pays, takes or lacks: one stone with a number for each colour. */
export const GemCounts: React.FC<{ tokens: readonly JewelsToken[]; className?: string }> = ({ tokens, className }) => (
  <span className="inline-flex items-center gap-[0.2em] align-middle">
    {JEWELS_TOKENS.map((token) => {
      const count = tokens.filter((t) => t === token).length;
      return count > 0 && <Gem key={token} token={token} count={count} className={className} />;
    })}
  </span>
);

/** Cards of one colour: a little card, so nobody takes it for gems. */
export const DiscountChip: React.FC<{ color: JewelsColor; count: number; className?: string }> = ({
  color,
  count,
  className = 'h-5 w-6 text-xs',
}) => (
  <span
    className={`inline-flex shrink-0 items-center justify-center rounded-[0.25em] border font-extrabold tabular-nums ${className} ${count === 0 ? 'opacity-20' : ''}`}
    style={{ background: CUTS[color].fill, color: CUTS[color].mark, borderColor: color === 'onyx' ? CUTS.onyx.rim : 'transparent' }}
  >
    {count}
  </span>
);

const LEVEL_ICONS = { 1: Pickaxe, 2: Hammer, 3: Store };
export const LevelIcon: React.FC<{ level: JewelsLevel; className?: string }> = ({ level, className }) => {
  const Icon = LEVEL_ICONS[level];
  return <Icon className={className} strokeWidth={1.8} aria-hidden />;
};

const GUEST_EMBLEMS: Record<JewelsGuestId, LucideIcon> = {
  duchess: Castle,
  admiral: Anchor,
  actress: Drama,
  banker: Landmark,
  explorer: Compass,
  pianist: Piano,
  merchant: Scale,
  princess: Crown,
  collector: Search,
  envoy: Feather,
};

const GUEST_PICTURES: Record<JewelsGuestId, string> = {
  duchess: '/images/guests/duchess.webp',
  admiral: '/images/guests/admiral.webp',
  actress: '/images/guests/actress.webp',
  banker: '/images/guests/banker.webp',
  explorer: '/images/guests/explorer.webp',
  pianist: '/images/guests/pianist.webp',
  merchant: '/images/guests/merchant.webp',
  princess: '/images/guests/princess.webp',
  collector: '/images/roles/treasurer.webp',
  envoy: '/images/roles/envoy.webp',
};

/** The guest's picture over their emblem, which stays visible while there is no picture. */
export const GuestPicture: React.FC<{ guestId: JewelsGuestId; className: string; crop?: string }> = ({
  guestId,
  className,
  crop = 'object-cover',
}) => {
  const { pick } = useI18n();
  const [broken, setBroken] = useState(false);
  const Emblem = GUEST_EMBLEMS[guestId];
  return (
    <span
      role="img"
      aria-label={pick(GUEST_NAMES[guestId])}
      className={`relative flex shrink-0 items-center justify-center overflow-hidden border border-gold/70 bg-cover-ink ${className}`}
    >
      <Emblem className="h-3/5 w-3/5 text-gold-soft" strokeWidth={1.5} aria-hidden />
      {!broken && (
        <img
          src={GUEST_PICTURES[guestId]}
          alt=""
          onError={() => setBroken(true)}
          className={`absolute inset-0 h-full w-full ${crop}`}
        />
      )}
    </span>
  );
};

/** Only the face, for small sizes. */
export const GuestPortrait: React.FC<{ guestId: JewelsGuestId; className: string }> = ({ guestId, className }) => (
  <GuestPicture
    guestId={guestId}
    className={`rounded-full ${className}`}
    crop="origin-[50%_45%] scale-140 object-cover object-[50%_18%]"
  />
);

/** The cards a guest wants to see. `have` marks what this player already shows. */
export const GuestWish: React.FC<{
  guestId: JewelsGuestId;
  have?: Record<JewelsColor, number>;
  stacked?: boolean;
  className?: string;
}> = ({ guestId, have, stacked, className }) => (
  <span className={`flex items-center gap-[0.2em] ${stacked ? 'flex-col' : ''}`}>
    {JEWELS_COLORS.map((color) => {
      const wish = JEWELS_GUESTS[guestId][color];
      if (!wish) return null;
      const done = have !== undefined && have[color] >= wish;
      return (
        <span key={color} className={`flex ${done ? 'rounded-[0.35em] ring-2 ring-gold-bright' : ''}`}>
          <DiscountChip color={color} count={wish} className={className} />
        </span>
      );
    })}
  </span>
);

export const tokensIn = (purse: JewelsPurse): JewelsToken[] =>
  JEWELS_TOKENS.flatMap((token) => new Array<JewelsToken>(purse[token]).fill(token));
