import React from 'react';
import {
  LASTCARD_COLORS,
  lastcardFace,
  type LastcardCard,
  type LastcardColor,
  type LastcardFace,
} from '../../../shared/types/lastcard.js';

/** The four inks of this deck. `deep` is the same ink printed twice. */
export const INKS: Record<LastcardColor, { field: string; deep: string }> = {
  red: { field: '#c9483f', deep: '#86261f' },
  yellow: { field: '#cf9527', deep: '#875a0c' },
  green: { field: '#2c7f6c', deep: '#134a3e' },
  blue: { field: '#3168b3', deep: '#173a6d' },
};
const PAPER = 'var(--color-paper)';
const INK = 'var(--color-ink)';

const SUN_RAYS = Array.from({ length: 8 }, (_, i) => i * 45);

/** Every colour has its own sign, drawn in a 100 x 100 box: sun, star, leaf and moon. */
const SymbolShape: React.FC<{ color: LastcardColor }> = ({ color }) => {
  switch (color) {
    case 'red':
      return (
        <>
          <circle cx="50" cy="50" r="22" />
          {SUN_RAYS.map((a) => (
            <path key={a} d="M41 22 50 2 59 22Z" transform={`rotate(${a} 50 50)`} />
          ))}
        </>
      );
    case 'yellow':
      return <path d="M50 3 63 36 98 38 71 60 80 95 50 76 20 95 29 60 2 38 37 36Z" />;
    case 'green':
      return (
        <path d="M50 2C88 22 90 62 54 86V98H46V86C10 62 12 22 50 2ZM47 26v14L32 28v8l15 13v12L30 48v8l17 15v7h6v-7l17-15v-8L53 61V49l15-13v-8L53 40V26Z" />
      );
    case 'blue':
      return <path d="M62 4A47 47 0 1 0 96 66 40 40 0 0 1 62 4Z" />;
  }
};

export const ColorSymbol: React.FC<{ color: LastcardColor; className?: string }> = ({ color, className = '' }) => (
  <svg viewBox="0 0 100 100" aria-hidden className={`shrink-0 fill-current ${className}`}>
    <SymbolShape color={color} />
  </svg>
);

const Letters: React.FC<{ text: string; size: number; shade: string }> = ({ text, size, shade }) => {
  const props = {
    x: 50,
    textAnchor: 'middle' as const,
    fontSize: size,
    fontWeight: 700,
    fontFamily: 'var(--font-display)',
    letterSpacing: text.length > 1 ? -size * 0.05 : 0,
  };
  const y = 50 + size * 0.35;
  return (
    <>
      <text {...props} x={50 + size * 0.045} y={y + size * 0.045} fill={shade}>
        {text}
      </text>
      <text {...props} y={y} fill={PAPER}>
        {text}
      </text>
    </>
  );
};

/** What is in the middle of a card, in a 100 x 100 box. */
const RankShape: React.FC<{ rank: LastcardFace['rank']; shade: string }> = ({ rank, shade }) => {
  const stroke = { fill: 'none', strokeWidth: 11, strokeLinejoin: 'round' as const };
  const inked = (shape: (color: string) => React.ReactNode) => (
    <>
      <g transform="translate(3 3)">{shape(shade)}</g>
      {shape(PAPER)}
    </>
  );
  switch (rank) {
    case 'skip':
      // An arrow that hops over somebody
      return inked((color) => (
        <g stroke={color} {...stroke}>
          <path d="M16 66C18 20 70 12 79 48" />
          <path d="M94 42 80 66 60 47Z" fill={color} strokeWidth="3" />
          <circle cx="47" cy="72" r="12" fill={color} stroke="none" />
        </g>
      ));
    case 'reverse':
      // An arrow that turns back
      return inked((color) => (
        <g stroke={color} {...stroke}>
          <path d="M72 88V44a21 21 0 0 0-42 0v16" />
          <path d="M10 58h40L30 86Z" fill={color} strokeWidth="3" />
        </g>
      ));
    case 'plus2':
      return <Letters text="+2" size={62} shade={shade} />;
    case 'plus4':
      return <Letters text="+4" size={62} shade={shade} />;
    case 'wild':
      return (
        <>
          {LASTCARD_COLORS.map((color, i) => (
            <g key={color} transform={`translate(${6 + (i % 2) * 48} ${6 + Math.floor(i / 2) * 48})`}>
              <rect width="41" height="41" rx="6" fill={INKS[color].field} />
              <g transform="translate(8 8) scale(0.25)" fill={PAPER}>
                <SymbolShape color={color} />
              </g>
            </g>
          ))}
        </>
      );
    default:
      return (
        <>
          <Letters text={String(rank)} size={82} shade={shade} />
          {(rank === 6 || rank === 9) && <rect x="34" y="84" width="32" height="6" fill={PAPER} />}
        </>
      );
  }
};

/**
 * A card that fills its parent. `ratio` is height by width, so that a crowded hand can use shorter
 * cards. A wild card on the pile takes the colour it stands for.
 */
export const Card: React.FC<{ card: LastcardCard; as?: LastcardColor; ratio?: number; className?: string }> = ({
  card,
  as,
  ratio = 1.46,
  className = '',
}) => {
  const { color, rank } = lastcardFace(card);
  const h = Math.round(ratio * 100);
  const ink = color ? INKS[color] : null;
  const chosen = !color && as ? INKS[as] : null;
  const middle = Math.min(82, h - 34);
  return (
    <svg viewBox={`0 0 100 ${h}`} aria-hidden className={`block h-full w-full ${className}`}>
      <rect width="100" height={h} rx="10" fill={PAPER} />
      <rect x="5" y="5" width="90" height={h - 10} rx="6.5" fill={ink?.field ?? chosen?.field ?? INK} />
      {color && (
        <g transform={`translate(4 ${h / 2 - 46}) scale(0.92)`} fill={ink!.deep} opacity="0.42">
          <SymbolShape color={color} />
        </g>
      )}
      {!color && (
        <rect x="9" y="9" width="82" height={h - 18} rx="4" fill={INK} stroke="var(--color-gold)" strokeWidth="1.2" />
      )}
      {rank === 'plus4' && (
        <g transform={`translate(14 ${h - 27})`}>
          {LASTCARD_COLORS.map((c, i) => (
            <rect key={c} x={i * 18.5} width="16.5" height="13" rx="2" fill={INKS[c].field} />
          ))}
        </g>
      )}
      <g transform={`translate(${50 - middle / 2} ${(h - middle) / 2 + (color ? 3 : -4)}) scale(${middle / 100})`}>
        <RankShape rank={rank} shade={ink?.deep ?? 'rgb(0 0 0 / 0.6)'} />
      </g>
      <g fill={PAPER}>
        {color && (
          <>
            <g transform="translate(9 9) scale(0.16)">
              <SymbolShape color={color} />
            </g>
            <g transform={`translate(78 ${h - 22}) scale(0.13)`}>
              <SymbolShape color={color} />
            </g>
          </>
        )}
        <g transform={`translate(7 ${color ? 25 : 13}) scale(0.2)`}>
          <RankShape rank={rank} shade="none" />
        </g>
      </g>
    </svg>
  );
};

export const CardBack: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg viewBox="0 0 100 146" aria-hidden className={`block h-full w-full ${className}`}>
    <rect width="100" height="146" rx="10" fill={PAPER} />
    <rect x="5" y="5" width="90" height="136" rx="6.5" fill="var(--color-panel-raised)" />
    <rect x="11" y="11" width="78" height="124" rx="4" fill="none" stroke="var(--color-gold)" strokeWidth="1.5" />
    <g fill="var(--color-gold)" opacity="0.8">
      {LASTCARD_COLORS.map((color, i) => (
        <g key={color} transform={`translate(${[39, 62, 39, 16][i]} ${[35, 62, 89, 62][i]}) scale(0.22)`}>
          <SymbolShape color={color} />
        </g>
      ))}
    </g>
  </svg>
);

/** Open cards side by side, overlapping as much as `maxWidth` asks for. Lengths in rem. */
export const CardFan: React.FC<{ cards: readonly LastcardCard[]; width: number; maxWidth: number }> = ({
  cards,
  width,
  maxWidth,
}) => {
  const step = Math.min(width * 1.08, (maxWidth - width) / Math.max(1, cards.length - 1));
  return (
    <span className="flex">
      {cards.map((card, i) => (
        <span
          key={card}
          className="block shrink-0 drop-shadow-[0_1px_2px_rgb(0_0_0/0.6)]"
          style={{ width: `${width}rem`, height: `${width * 1.46}rem`, marginLeft: i ? `${step - width}rem` : 0 }}
        >
          <Card card={card} />
        </span>
      ))}
    </span>
  );
};
