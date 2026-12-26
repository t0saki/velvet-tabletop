import React from 'react';
import { liftsFine } from '../../../shared/types/lifts.js';
import { GOLD, INK, RED, RED_LABEL, SKIN } from './look.js';

/** The more a guest costs, the warmer the coat and the finer the hat. */
const COATS: Record<number, { coat: string; ink: string }> = {
  1: { coat: '#ddd2ba', ink: INK },
  2: { coat: '#ecc970', ink: INK },
  3: { coat: GOLD, ink: INK },
  5: { coat: RED, ink: SKIN },
  7: { coat: '#741320', ink: '#f3d67c' },
};

const HatBrim: React.FC<{ color: string }> = ({ color }) => <ellipse cx="30" cy="20" rx="18" ry="3.2" fill={color} />;

const HATS: Record<number, React.ReactNode> = {
  2: (
    <>
      <path d="M18 19Q18 6 30 6t12 13Z" fill={INK} />
      <HatBrim color={INK} />
    </>
  ),
  3: (
    <>
      <path d="M19 19 21 6q9 5 18 0l2 13Z" fill={RED} />
      <HatBrim color={RED} />
    </>
  ),
  5: (
    <>
      <path d="M20 19 18 1h24l-2 18Z" fill={INK} />
      <path d="M20 14h20" stroke={GOLD} strokeWidth="3" />
      <HatBrim color={INK} />
    </>
  ),
  7: <path d="M17 21 14 5l9 7 7-10 7 10 9-7-3 16Z" fill={GOLD} />,
};

const PLAIN_HEADS: React.ReactNode[] = [
  // Flat cap, cloche, bun, beret, bald with a fringe
  <path key="cap" d="M15 23q1-13 17-13 12 1 12 10l7 4Z" fill={RED} />,
  <path key="cloche" d="M17 23q-1-14 13-14t13 14l4 5q-17-6-34 0Z" fill={GOLD} />,
  <g key="bun" fill={INK}>
    <circle cx="30" cy="8" r="5.5" />
    <path d="M17 31q-3-19 13-19t13 19q-2-10-13-10T17 31Z" />
  </g>,
  <path key="beret" d="M16 21Q10 9 30 9t16 9q-1 4-30 3Z" fill={INK} />,
  <path key="bald" d="M17 32q-4-5-1-11l4 1-1 7Zm26 0q4-5 1-11l-4 1 1 7Z" fill={INK} />,
];

const EXTRAS: React.ReactNode[] = [
  <path key="moustache" d="M30 34q-3-3-8 1 5 3 8 1 3 2 8-1-5-4-8-1Z" fill={INK} strokeWidth="0.5" />,
  <g key="glasses" fill="none" strokeWidth="1.6">
    <circle cx="24.5" cy="28" r="4.4" />
    <circle cx="35.5" cy="28" r="4.4" />
  </g>,
  <path key="scarf" d="M19 42q11 7 22 0l1 6q-12 7-24 0Z" fill={RED} />,
  null,
  <path key="bow" d="m30 45-7-4v9Zm0 0 7-4v9Z" fill={RED} />,
];

/** A hotel guest with the number on the coat. The same number is always the same person. */
export const Guest: React.FC<{
  card: number;
  /** Only down to the coat, for playing cards. */
  bust?: boolean;
  alarmed?: boolean;
  className?: string;
}> = ({ card, bust, alarmed, className }) => {
  const fine = liftsFine(card);
  const { coat, ink } = COATS[fine];
  const tens = Math.floor(card / 10);
  return (
    <svg
      viewBox={bust ? '-9 -1 72 93' : '1 -1 58 119'}
      aria-hidden
      className={className}
      stroke={INK}
      strokeWidth="2.2"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      {!bust && (
        <g fill={INK}>
          <path d="M18 88h10l-1 24H15q0-4 5-5Z" />
          <path d="M42 88H32l1 24h12q0-4-5-5Z" />
        </g>
      )}
      <path d="M4 93 8 58q1-14 15-15h14q14 1 15 15l4 35Z" fill={coat} />
      <path d="m22 43 8 9 8-9" fill={SKIN} />
      <ellipse cx="30" cy="29" rx="12.5" ry="13.5" fill={SKIN} />
      <g fill={INK} stroke="none">
        <circle cx="24.5" cy="28.5" r="1.8" />
        <circle cx="35.5" cy="28.5" r="1.8" />
      </g>
      <path d="M30 29q2.5 3 0 4" fill="none" strokeWidth="1.5" />
      {alarmed ? (
        <ellipse cx="30" cy="38" rx="2.6" ry="3" fill={INK} stroke="none" />
      ) : (
        <path d="M26.5 38h7" strokeWidth="1.6" />
      )}
      {EXTRAS[(card + tens * 2) % EXTRAS.length]}
      {HATS[fine] ?? PLAIN_HEADS[(card * 3 + tens) % PLAIN_HEADS.length]}
      <text
        x="30"
        y={card > 99 ? 80 : 82}
        textAnchor="middle"
        fill={ink}
        stroke="none"
        fontSize={card > 99 ? 23 : 29}
        className="title-display tabular-nums"
      >
        {card}
      </text>
    </svg>
  );
};

/** A number of fines on a ticket. Sized by the font size. */
export const Ticket: React.FC<{ fines: number; className?: string }> = ({ fines, className = '' }) => (
  <span
    className={`relative inline-flex h-[1.35em] min-w-[1.9em] items-center justify-center rounded-[0.2em] border-x-2 border-dotted border-cover-ink/60 px-[0.3em] leading-none font-black tabular-nums ${
      fines >= 5 ? RED_LABEL : fines >= 2 ? 'bg-gold text-cover-ink' : 'bg-[#ddd2ba] text-cover-ink'
    } ${className}`}
  >
    {fines}
  </span>
);

/** A playing card; it fills the width of its parent. */
export const GuestCard: React.FC<{
  card: number;
  selected?: boolean;
  /** Without the ticket, where the card is too small for it. */
  plain?: boolean;
}> = ({ card, selected, plain }) => (
  <span
    className={`relative block aspect-[72/93] w-full overflow-hidden rounded-[14%/11%] border-2 shadow-[0_0.2rem_0.6rem_rgb(0_0_0/0.45)] ${
      selected ? 'border-gold-bright bg-gold-soft ring-2 ring-gold-bright' : 'border-[#b9ae95] bg-paper'
    }`}
  >
    <Guest card={card} bust className="absolute inset-0 h-full w-full" />
    {!plain && <Ticket fines={liftsFine(card)} className="!absolute top-[4%] left-[4%] text-[0.7em]" />}
  </span>
);

export const CardBack: React.FC = () => (
  <span
    className="block aspect-[72/93] w-full rounded-[14%/11%] border-2 border-gold/60 bg-cover bg-center shadow-[0_0.2rem_0.6rem_rgb(0_0_0/0.45)]"
    style={{ backgroundImage: 'url(/images/card-back.webp)' }}
  />
);
