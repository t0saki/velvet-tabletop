import React from 'react';
import { ArrowLeftRight } from 'lucide-react';
import type { LocalizedText } from '../../../shared/types/common.js';
import type { DialPublicState } from '../../../shared/types/dial.js';
import type { PlayerSeat, RoomPublicState } from '../../../shared/types.js';
import { useI18n } from '../../i18n/useI18n.js';
import { Face } from '../../ui/Face.js';
import { useSeats } from '../../ui/useSeats.js';
import { Dial } from './Dial.js';
import { closestPair, type HintMoment } from './moments.js';
import { Ends, hintSize } from './parts.js';
import { T, roundWorth } from './text.js';

/** One round of the match as a small dial: the hint, where it was meant and where everybody pointed. */
export const MomentCard: React.FC<{ label: LocalizedText; moment: HintMoment; hinter: PlayerSeat | undefined; large?: boolean }> = ({
  label,
  moment: { round, points },
  hinter,
  large,
}) => {
  const { pick } = useI18n();
  const hint = round.hint ?? pick(T.aloudHint);
  return (
    <section className={`velvet-panel @container flex min-w-0 flex-col ${large ? 'px-5 py-4' : 'px-4 py-3'}`}>
      <div className={`flex items-center justify-between gap-2 ${large ? 'text-base' : 'text-xs'}`}>
        <h3 className={`font-bold text-gold ${large ? '' : 'text-sm'}`}>{pick(label)}</h3>
        <span className="flex min-w-0 items-center gap-1.5 text-slate-300">
          <Face seat={hinter} className={large ? 'h-8 w-8' : 'h-6 w-6'} />
          <span className="truncate">{hinter?.name}</span>
        </span>
      </div>
      <p
        className={`title-display flex items-center justify-center text-center leading-tight text-balance break-words text-gold-soft ${large ? 'h-20' : 'min-h-12'}`}
        style={{ fontSize: hintSize(hint, large ? '2.2rem' : '1.6rem') }}
      >
        {hint}
      </p>
      <Dial
        hub={30}
        mark={round.mark}
        needles={[
          ...round.needles.map(({ playerId, value }) => ({ id: playerId, value })),
          ...(round.tableNeedle ? [{ id: 'table', value: round.tableNeedle.value, look: 'table' } as const] : []),
        ]}
        className={large ? 'mx-auto w-full max-w-88' : 'mx-auto w-full max-w-72'}
      />
      <Ends scale={round.scale} className={`pt-1 font-bold ${large ? 'text-lg' : 'text-sm'}`} />
      <p className={`mt-1 text-center text-slate-300 ${large ? 'text-base' : 'text-xs'}`}>{pick(roundWorth(round, points))}</p>
    </section>
  );
};

/** Who understands whom. */
export const PairLine: React.FC<{ room: RoomPublicState; pub: DialPublicState; large?: boolean }> = ({ room, pub, large }) => {
  const { pick } = useI18n();
  const { seatOf, nameOf } = useSeats(room);
  const pair = closestPair(
    pub.history,
    room.seats.filter((seat) => !seat.isBot).map((seat) => seat.id),
  );
  if (!pair) return null;
  return (
    <section className={`velvet-panel ${large ? 'px-5 py-3 text-lg' : 'px-4 py-3 text-sm'}`}>
      <h3 className={`font-bold text-gold ${large ? 'text-base' : ''}`}>{pick(T.inTune)}</h3>
      <div className="mt-1.5 flex items-center justify-center gap-4">
        {pair.map((id, i) => (
          <React.Fragment key={id}>
            {i > 0 && <ArrowLeftRight className={`shrink-0 text-gold ${large ? 'h-6 w-6' : 'h-4 w-4'}`} aria-hidden />}
            <span className="flex min-w-0 items-center gap-2">
              <Face seat={seatOf(id)} className={large ? 'h-10 w-10' : 'h-8 w-8'} />
              <span className="truncate">{nameOf(id)}</span>
            </span>
          </React.Fragment>
        ))}
      </div>
    </section>
  );
};
