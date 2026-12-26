import React from 'react';
import { Check, Clock, Footprints, House } from 'lucide-react';
import type { VaultPublicState } from '../../../shared/types/vault.js';
import { useI18n } from '../../i18n/useI18n.js';
import { Face } from '../../ui/Face.js';
import type { SeatOf } from '../../ui/useSeats.js';
import { GemIcon } from './look.js';
import { Relics } from './shared.js';
import { T, isWayOut } from './text.js';

/** Up to this many people, everybody is drawn larger. */
const FEW = 6;

/** The people in the room with what they carry. When the choices are up they part ways. */
export const Explorers: React.FC<{ pub: VaultPublicState; turned: boolean; seatOf: SeatOf }> = ({
  pub,
  turned,
  seatOf,
}) => {
  const home = (turned && pub.turn?.homeIds) || [];
  const row = [...home, ...pub.insideIds];
  // An empty place between those who leave and those who stay.
  const gap = home.length > 0 && pub.insideIds.length > 0 ? 1 : 0;
  const width = 100 / (row.length + gap);
  const large = pub.seatOrder.length <= FEW;
  return (
    <ul className={`relative shrink-0 ${large ? 'h-33' : 'h-29'}`}>
      {/* Always in the same order, so that everybody is seen to walk to their new place. */}
      {pub.seatOrder.flatMap((id) => {
        const place = row.indexOf(id);
        const goesHome = home.includes(id);
        return place < 0 ? [] : [
          <li
            key={id}
            className="absolute flex h-full max-w-40 -translate-x-1/2 flex-col items-center px-1 transition-[left,width] duration-700 ease-out"
            style={{ left: `${width * (place + (goesHome ? 0 : gap) + 0.5)}%`, width: `${width}%` }}
          >
            <Explorer pub={pub} id={id} goesHome={goesHome} turned={turned} large={large} seatOf={seatOf} />
          </li>,
        ];
      })}
    </ul>
  );
};

const Explorer: React.FC<{
  pub: VaultPublicState;
  id: string;
  goesHome: boolean;
  turned: boolean;
  large: boolean;
  seatOf: SeatOf;
}> = ({ pub, id, goesHome, turned, large, seatOf }) => {
  const { pick } = useI18n();
  const struck = pub.phase === 'collapse';
  const gems = goesHome ? pub.turn!.hauls[id] : pub.bags[id];
  const Way = goesHome ? House : Footprints;
  const badge = 'absolute -right-1.5 -bottom-1 flex h-7 w-7 items-center justify-center rounded-full ring-2 ring-ink';
  return (
    <>
      <span
        className={`flex items-center gap-1 rounded-full px-2.5 text-xl leading-7 font-bold tabular-nums ${
          struck ? 'bg-rose-950 text-rose-200' : 'bg-ink/80 text-ivory'
        }`}
      >
        <GemIcon className="h-5 w-5" />
        {struck && gems > 0 ? `−${gems}` : gems}
        {goesHome && <Relics count={pub.turn!.relics.length} />}
      </span>
      <span className="relative mt-1">
        {/* Whoever goes home turns round. */}
        <span className={`block transition-transform duration-500 ${goesHome ? '-scale-x-100' : ''}`}>
          <Face
            seat={seatOf(id)}
            className={`${large ? 'h-18 w-18' : 'h-14 w-14'} ${struck ? 'grayscale' : ''}`}
            ring={goesHome ? 'border-3 border-gold-bright' : 'border-2 border-gold/50'}
          />
        </span>
        {pub.phase === 'choose' && pub.chosenIds.includes(id) && (
          <span className={`${badge} bg-gold text-ink`}>
            <Check className="h-5 w-5" strokeWidth={3.5} />
          </span>
        )}
        {pub.phase === 'turn' && !turned && !isWayOut(pub) && (
          <span className="title-display absolute inset-0 flex items-center justify-center rounded-full bg-ink/65 text-4xl leading-none text-gold-soft">
            ?
          </span>
        )}
        {turned && (
          <span className={`${badge} ${goesHome ? 'bg-gold text-ink' : 'bg-panel-raised text-ivory'}`}>
            <Way className="h-4.5 w-4.5" />
          </span>
        )}
        {struck && <Scatter gems={gems} />}
      </span>
      <span className="mt-1 flex w-full items-center justify-center gap-1 text-base leading-tight text-ivory">
        {goesHome && pub.turn!.timedOutIds.includes(id) && (
          <Clock aria-label={pick(T.timedOut)} className="h-4 w-4 shrink-0 text-amber-200" />
        )}
        <span className="truncate">{seatOf(id)?.name}</span>
      </span>
    </>
  );
};

/** Where the dropped gems roll: [across rem, down rem, turn]. */
const ROLLS = [
  [-3.4, 1.6, -200],
  [-1.8, 3, -120],
  [0.6, 3.4, 90],
  [2, 2.6, 160],
  [3.6, 1.2, 240],
] as const;

const Scatter: React.FC<{ gems: number }> = ({ gems }) => (
  <span aria-hidden className="pointer-events-none absolute top-0 left-1/2">
    {ROLLS.slice(0, gems).map(([dx, dy, spin], i) => (
      <span
        key={dx}
        className="absolute"
        style={{
          ['--dx' as string]: `${dx}rem`,
          ['--dy' as string]: `${dy}rem`,
          ['--spin' as string]: `${spin}deg`,
          animation: `vault-scatter 1100ms cubic-bezier(0.2, 0.6, 0.5, 1) ${450 + i * 60}ms both`,
        }}
      >
        <GemIcon className="h-6 w-6" />
      </span>
    ))}
  </span>
);
