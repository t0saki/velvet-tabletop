import React from 'react';
import { Lock } from 'lucide-react';
import type { LastcardCard, LastcardEvent, LastcardPublicState } from '../../../shared/types/lastcard.js';
import { useI18n } from '../../i18n/useI18n.js';
import type { Seats } from '../../ui/useSeats.js';
import { Card, CardBack, ColorSymbol, INKS } from './cards.js';
import { SIGN_MS } from './motion.js';
import { tableStamp, type TableStamp } from './marks.js';
import { COLOR_NAMES, T, wantedText } from './text.js';

/** The ring, in the units of its own drawing. */
const RING = { width: 780, height: 400, inset: 14 };
const RING_PATH = (() => {
  const { width, height, inset } = RING;
  const [rx, ry] = [width / 2 - inset, height / 2 - inset];
  return `M${inset} ${height / 2}a${rx} ${ry} 0 1 1 ${rx * 2} 0a${rx} ${ry} 0 1 1 ${-rx * 2} 0Z`;
})();
const CHEVRONS = 14;

/** Arrows that slowly run round the table in the direction of play. */
const DirectionRing: React.FC<{ direction: 1 | -1 }> = ({ direction }) => (
  <svg
    viewBox={`0 0 ${RING.width} ${RING.height}`}
    aria-hidden
    className="absolute top-1/2 left-1/2 w-[42rem] -translate-1/2 overflow-visible"
  >
    <path d={RING_PATH} fill="none" stroke="var(--color-gold)" strokeOpacity="0.35" strokeWidth="2" />
    <g key={direction} className="animate-card-deal">
      {Array.from({ length: CHEVRONS }, (_, i) => (
        <path
          key={i}
          d="M-9 -11 8 0 -9 11"
          fill="none"
          stroke="var(--color-gold-bright)"
          strokeWidth="5"
          style={
            {
              '--at': `${(i * 100) / CHEVRONS}%`,
              offsetPath: `path('${RING_PATH}')`,
              offsetDistance: 'var(--at)',
              offsetRotate: direction === 1 ? 'auto' : 'auto 180deg',
              animation: `lc-orbit 40s linear infinite ${direction === 1 ? 'normal' : 'reverse'}`,
            } as React.CSSProperties
          }
        />
      ))}
    </g>
  </svg>
);

/** Cards do not lie straight, and each keeps its own angle. */
const tilt = (card: LastcardCard) => `${((card * 37) % 17) - 8}deg`;

const Pile: React.FC<{ pub: LastcardPublicState }> = ({ pub }) => (
  <div className="relative h-[16rem] w-[11rem]">
    {pub.pile.map((card) => (
      <span key={card} className="absolute inset-0 brightness-70" style={{ transform: `rotate(${tilt(card)})` }}>
        <Card card={card} />
      </span>
    ))}
    <span
      key={pub.top}
      className="absolute inset-0 drop-shadow-[0_0.6rem_1rem_rgb(0_0_0/0.6)]"
      style={{ '--tilt': tilt(pub.top), animation: 'lc-land 0.38s ease-out both' } as React.CSSProperties}
    >
      <Card card={pub.top} as={pub.color} />
    </span>
  </div>
);

export const TvCentre: React.FC<{ pub: LastcardPublicState; seats: Seats; fresh: LastcardEvent[] }> = ({
  pub,
  seats,
  fresh,
}) => {
  const { pick } = useI18n();
  const { debt, color } = pub;
  const stamp = tableStamp(fresh, seats.nameOf);
  return (
    <>
      <DirectionRing direction={pub.direction} />
      <div className="absolute top-1/2 left-1/2 grid -translate-1/2 grid-cols-[11rem_11rem_11rem] items-center gap-6">
        <div className="flex flex-col items-center gap-2 justify-self-end">
          <span className="relative block h-[9.5rem] w-[6.5rem]">
            <CardBack className="absolute inset-0 translate-x-1.5 translate-y-1.5 brightness-60" />
            <CardBack className={`absolute inset-0 ${pub.closed ? 'brightness-50' : ''}`} />
            {pub.closed && <Lock className="animate-card-deal absolute inset-0 m-auto h-14 w-14 text-gold-soft" />}
          </span>
          <span className="text-base whitespace-nowrap text-slate-200">
            {pick(T.drawPile)} {pub.closed ? pick(T.closed) : pub.drawPile}
          </span>
        </div>
        <Pile pub={pub} />
        {debt ? (
          <div key={debt.amount} className="animate-card-deal text-center">
            <p className="title-display text-8xl leading-none text-rose-300">+{debt.amount}</p>
            <p className="mt-2 text-lg font-bold text-rose-100">{pick(wantedText(pub))}</p>
          </div>
        ) : (
          <div key={color} className="animate-card-deal flex flex-col items-center gap-2 text-center">
            <span className="rounded-full border-2 border-paper p-4 text-paper" style={{ backgroundColor: INKS[color].field }}>
              <ColorSymbol color={color} className="h-16 w-16" />
            </span>
            <span className="title-display text-4xl leading-none text-ivory">{pick(COLOR_NAMES[color])}</span>
            <span className="max-w-[9rem] text-lg leading-snug text-balance text-slate-100">{pick(wantedText(pub))}</span>
          </div>
        )}
      </div>
      {stamp && <Stamp key={stamp.id} stamp={stamp} />}
    </>
  );
};

/** Above the middle, so that the card to match can still be read. */
const Stamp: React.FC<{ stamp: TableStamp }> = ({ stamp: { text, bad, detail } }) => {
  const { pick } = useI18n();
  return (
    <div className="pointer-events-none absolute inset-x-0 top-[20%] z-10 flex justify-center">
      <div
        className={`rounded-3xl border-[0.35rem] bg-ink/92 px-8 py-2 text-center whitespace-nowrap ${
          bad ? 'border-rose-400 text-rose-200' : 'border-gold-bright text-gold-soft'
        }`}
        style={{ transform: 'rotate(-7deg)', animation: `lc-stamp ${SIGN_MS}ms ease-out backwards` }}
      >
        <p className="title-display text-5xl leading-tight">{pick(text)}</p>
        {detail && <p className="text-xl font-bold text-ivory">{pick(detail)}</p>}
      </div>
    </div>
  );
};
