import React from 'react';
import { INTRIGUE_ROLES, intrigueLiving, type IntriguePublicState } from '../../../shared/types/intrigue.js';
import { useI18n } from '../../i18n/useI18n.js';
import { Face } from '../../ui/Face.js';
import { TvPlay } from '../../ui/PlayLayout.js';
import { useSeats, type Seats } from '../../ui/useSeats.js';
import type { IntrigueProps } from '../IntrigueView.js';
import { clockToShow, headline, logLine } from './lines.js';
import { CardBack, ClaimMarks, CoinCount, FaceUp, RoleCard, RoleIcon, roleInQuestion } from './parts.js';
import { ROLE_BLOCKS, ROLE_BRIEF, ROLE_NAME, T } from './text.js';
import { TvEnd } from './TvEnd.js';
import { TvScene } from './TvScene.js';
import { useTold } from './useTold.js';

const LOG_LINES = 2;
/** Up to this many players there are two seats on a side, and room for larger cards. */
const ROOMY_UP_TO = 4;

/** Clockwise round the table: down the right side and up the left. */
function sides(seatOrder: readonly string[]): { left: string[]; right: string[] } {
  const [first, ...others] = seatOrder;
  const onRight = Math.ceil(seatOrder.length / 2);
  return { left: [first, ...others.slice(onRight).reverse()], right: others.slice(0, onRight) };
}

export const TvTable: React.FC<IntrigueProps> = ({ room, pub, isHost, onEmit }) => {
  const { pick } = useI18n();
  const seats = useSeats(room);
  const over = pub.phase === 'game_over';
  const told = useTold(pub);
  const { left, right } = sides(pub.seatOrder);
  const column = (ids: string[]) => (
    <div className="flex min-h-0 flex-col justify-around gap-3">
      {ids.map((id) => (
        <Seat key={id} id={id} pub={pub} seats={seats} />
      ))}
    </div>
  );

  return (
    <TvPlay
      title={over ? pick(T.results) : pick(T.stillIn(intrigueLiving(pub).length, pub.seatOrder.length))}
      headline={pick(headline(told, seats.nameOf))}
      deadline={clockToShow(pub)}
      paused={room.status === 'paused'}
    >
      {over ? (
        <TvEnd pub={pub} seats={seats} isHost={isHost} onEmit={onEmit} />
      ) : (
        <div className="grid h-full grid-cols-[19rem_minmax(0,1fr)_19rem] gap-6">
          {column(left)}
          <div className="flex min-h-0 flex-col gap-3">
            <TvScene pub={pub} told={told} seats={seats} />
            <Log pub={pub} seats={seats} />
            <RoleGuide pub={pub} />
          </div>
          {column(right)}
        </div>
      )}
    </TvPlay>
  );
};

const Seat: React.FC<{ id: string; pub: IntriguePublicState; seats: Seats }> = ({ id, pub, seats }) => {
  const { pick } = useI18n();
  const { coins, cards, open, claims, place, bet } = pub.players[id];
  const out = place !== undefined;
  const active = pub.currentPlayerId === id && pub.phase !== 'peek';
  const inDanger = pub.losing ? pub.losing.playerId === id : pub.window !== null && pub.play?.targetId === id;
  const look = active
    ? 'border-gold-bright bg-panel/90 shadow-[0_0_2rem_rgb(212_175_55/0.35)]'
    : inDanger
      ? 'border-rose-400/80 bg-panel/90'
      : 'border-white/12 bg-panel/80';
  const height = pub.seatOrder.length <= ROOMY_UP_TO ? 'h-40' : 'h-23';
  return (
    <section className={`rounded-3xl border-2 px-3 py-2 ${look}`}>
      <div className={`flex items-center gap-2.5 ${out ? 'opacity-55' : ''}`}>
        <Face seat={seats.seatOf(id)} className="h-11 w-11" />
        <span className="min-w-0 flex-1 truncate text-xl font-bold text-ivory">{seats.nameOf(id)}</span>
        {out ? (
          <span className="shrink-0 text-lg font-bold text-slate-300">{pick(T.out)}</span>
        ) : (
          <CoinCount coins={coins} className="title-display text-3xl" />
        )}
      </div>
      <div className="mt-2 flex items-stretch gap-2">
        <div className={`flex gap-2 text-base ${out ? 'opacity-45' : ''}`}>
          {open.map((role, i) => (
            <RoleCard key={`open-${i}`} role={role} className={height} muted />
          ))}
          {Array.from({ length: cards }, (_, i) => (
            <CardBack key={`down-${i}`} className={height} />
          ))}
        </div>
        {out ? (
          bet?.onId && (
            <span className="flex min-w-0 flex-1 flex-col items-center justify-center gap-1 text-center text-base text-gold-soft">
              <Face seat={seats.seatOf(bet.onId)} className="h-10 w-10" />
              <span className="w-full truncate">{pick(T.betOn(seats.nameOf(bet.onId)))}</span>
            </span>
          )
        ) : (
          claims.length > 0 && (
            <div className="min-w-0 flex-1 space-y-1">
              <p className="truncate text-base leading-tight text-slate-300">{pick(T.hasClaimed)}</p>
              <ClaimMarks claims={claims} className="flex-wrap gap-1" markClass="h-8 w-8" />
            </div>
          )
        )}
      </div>
    </section>
  );
};

/** The five roles, what they do, and how many of each may still be hidden. The one in question is lit up. */
const RoleGuide: React.FC<{ pub: IntriguePublicState }> = ({ pub }) => {
  const { pick } = useI18n();
  const asked = roleInQuestion(pub);
  return (
    <ul className="velvet-panel grid grid-cols-5 p-1">
      {INTRIGUE_ROLES.map((role) => (
        <li
          key={role}
          className={`min-w-0 rounded-2xl border px-1.5 py-1.5 text-base leading-snug text-slate-300 ${
            role === asked ? 'border-gold bg-gold/15' : 'border-transparent'
          }`}
        >
          <span className="mb-1 flex items-center gap-1.5">
            <RoleIcon role={role} className="h-5 w-5" />
            <FaceUp pub={pub} role={role} className="truncate" />
          </span>
          <b className="title-display block truncate text-ivory">{pick(ROLE_NAME[role])}</b>
          {[ROLE_BRIEF[role], ROLE_BLOCKS[role]].map((line) => line && <span key={line.en} className="block">{pick(line)}</span>)}
        </li>
      ))}
    </ul>
  );
};

const Log: React.FC<{ pub: IntriguePublicState; seats: Seats }> = ({ pub, seats }) => {
  const { pick } = useI18n();
  const lines = pub.log.slice(-LOG_LINES).reverse();
  return (
    <ol className="h-12 px-2 text-base leading-snug">
      {lines.map((play, i) => (
        <li key={play.turn} className={`truncate ${i === 0 ? 'text-slate-100' : 'text-slate-400'}`}>
          {pick(logLine(play, seats.nameOf))}
        </li>
      ))}
    </ol>
  );
};
