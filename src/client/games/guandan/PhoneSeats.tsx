import React from 'react';
import type { GuandanPublicState, GuandanTeam } from '../../../shared/types/guandan.js';
import type { PlayerSeat } from '../../../shared/types.js';
import { useI18n } from '../../i18n/useI18n.js';
import { Face } from '../../ui/Face.js';
import type { SeatOf } from '../../ui/useSeats.js';
import { CardFan } from './cards.js';
import { TEAM_LOOK, highestId, seatsFrom, tableReading, teamOf } from './shared.js';
import { T, TEAM_NAMES, levelText, placeText, readingText } from './text.js';

/** Which deal, which level, and how far both teams have come. Shown until the result is, so without its changes. */
export const DealFacts: React.FC<{ pub: GuandanPublicState }> = ({ pub }) => {
  const { pick } = useI18n();
  const levels = pub.result?.before ?? pub.levels;
  const team = (t: GuandanTeam) => (
    <span key={t} className={`rounded-lg border px-1.5 py-0.5 font-bold ${TEAM_LOOK[t].panel} ${TEAM_LOOK[t].text}`}>
      {pick(TEAM_NAMES[t])} {levelText(levels[t])}
      {pub.aceFailures[t] > 0 && <span className="ml-1.5 font-normal">{pick(T.failures(pub.aceFailures[t]))}</span>}
    </span>
  );
  return (
    <p className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-xs text-slate-300 max-[340px]:text-2xs">
      <span>
        {pub.matchLength === 'single' ? pick(T.oneDeal) : pick(T.deal(pub.deal))}
        <span className="mx-1.5 font-bold text-gold">{pick(T.playing(pub.level))}</span>
        <span className="font-bold text-red-300">♥{levelText(pub.level)}</span> {pick(T.wild)}
      </span>
      {pub.matchLength !== 'single' && <span className="flex gap-1.5">{([0, 1] as const).map(team)}</span>}
    </p>
  );
};

/** The others in the order they play, from left to right, with what lies in front of them. */
export const SeatRow: React.FC<{ pub: GuandanPublicState; me: string | undefined; seatOf: SeatOf }> = ({
  pub,
  me,
  seatOf,
}) => {
  const { pick } = useI18n();
  const ids = me ? seatsFrom(pub, me).slice(1) : pub.seatOrder;
  const reading = tableReading(pub);
  const top = pub.topPlayerId;
  return (
    <section className="space-y-1.5">
      <ul className={`grid gap-1.5 pt-1 ${me ? 'grid-cols-3' : 'grid-cols-2'}`}>
        {ids.map((id, i) => (
          <Seat key={id} pub={pub} id={id} seat={seatOf(id)} isPartner={Boolean(me) && i === 1} />
        ))}
      </ul>
      <p className="truncate text-center text-xs text-slate-300 [@media(max-height:600px)]:hidden">
        {reading && top
          ? pick(T.toBeat(top === me ? pick(T.you) : (seatOf(top)?.name ?? ''), readingText(reading, pub.level)))
          : pick(T.freeLead)}
      </p>
    </section>
  );
};

const Seat: React.FC<{
  pub: GuandanPublicState;
  id: string;
  seat: PlayerSeat | undefined;
  isPartner: boolean;
}> = ({ pub, id, seat, isPartner }) => {
  const { pick } = useI18n();
  const team = teamOf(pub, id);
  const active = pub.currentPlayerId === id;
  const place = pub.finishedIds.indexOf(id) + 1;
  const slot = pub.slots[id];
  const isTop = highestId(pub) === id;
  const left = pub.cardsLeft[id];
  return (
    <li
      className={`relative min-w-0 rounded-xl border px-1.5 pt-2.5 pb-1.5 [@media(max-height:600px)]:pb-1 ${TEAM_LOOK[team].panel} ${
        active ? '!border-gold-bright shadow-[0_0_14px_rgb(212_175_55/0.5)]' : ''
      }`}
    >
      {isPartner && (
        <span className={`absolute -top-2.5 left-1/2 -translate-x-1/2 rounded-full px-2 text-3xs leading-4 font-bold ${TEAM_LOOK[team].fill}`}>
          {pick(T.partner)}
        </span>
      )}
      <div className="flex items-center gap-1">
        <Face seat={seat} ring={TEAM_LOOK[team].ring} className="h-7 w-7 [@media(max-height:600px)]:hidden" />
        <div className="min-w-0 flex-1 leading-tight [@media(max-height:600px)]:flex [@media(max-height:600px)]:justify-between [@media(max-height:600px)]:gap-1">
          <p className="truncate text-xs font-bold text-ivory">{seat?.name}</p>
          <p className={`shrink-0 truncate text-2xs ${left > 0 && left <= 10 ? 'font-bold text-amber-200' : 'text-slate-300'}`}>
            {place > 0 ? pick(placeText(place, false)) : pick(T.cards(left))}
          </p>
        </div>
      </div>
      <div className="mt-1 flex h-12 [@media(max-height:600px)]:mt-0.5 items-center justify-center">
        {slot && 'reading' in slot && (
          <span key={slot.cards[0].card} className={`animate-card-deal ${isTop ? '' : 'opacity-45'}`}>
            <CardFan cards={slot.cards} level={pub.level} width={2} maxWidth={5.1} />
          </span>
        )}
        {slot && 'pass' in slot && (
          <span className="text-sm text-slate-300">
            {pick(T.passed)}
            {slot.timedOut && <span className="block text-3xs text-amber-200">{pick(T.timedOut)}</span>}
          </span>
        )}
      </div>
    </li>
  );
};
