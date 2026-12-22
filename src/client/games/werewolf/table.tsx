import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { Check, Star, X } from 'lucide-react';
import type { PlayerSeat, RoomPublicState } from '../../../shared/types.js';
import type {
  WerewolfPublicState,
  WerewolfRole,
  WerewolfVoteRecord,
} from '../../../shared/types/werewolf.js';
import { useI18n } from '../../i18n/useI18n.js';
import { remainingMs } from '../../lib/clock.js';
import { Face } from '../../ui/Face.js';
import { useSeats, type SeatOf } from '../../ui/useSeats.js';
import { CAUSE, ROLES, ROLE_ORDER, text } from './text.js';

/** The dawn and the vote result hold their breath until this much time is left. */
const REVEAL_WHEN_LEFT_MS: Partial<Record<WerewolfPublicState['phase'], number>> = {
  dawn: 6_800,
  vote_result: 6_000,
};

export interface Table {
  pub: WerewolfPublicState;
  seats: PlayerSeat[];
  seatOf: SeatOf;
  names: (ids: string[]) => string;
  /** The clock to show. Announcements move on by themselves and need none. */
  deadline: number | undefined;
  /** False while a result is still being held back. */
  revealed: boolean;
  isOut: (id: string) => boolean;
  isAi: (id: string) => boolean;
  sheriffId: string | null;
}

const TableContext = createContext<Table | null>(null);

export function useTable(): Table {
  const table = useContext(TableContext);
  if (!table) throw new Error('useTable must be used within TableProvider');
  return table;
}

/** Counts from the server's deadline, so a reload or a pause does not replay the suspense. */
function useRevealed(pub: WerewolfPublicState): boolean {
  const [, refresh] = useState(0);
  const mark = REVEAL_WHEN_LEFT_MS[pub.phase];
  const revealed =
    mark === undefined || pub.phaseDeadline === undefined || remainingMs(pub.phaseDeadline) <= mark;
  useEffect(() => {
    if (revealed) return;
    const timer = setInterval(() => refresh((n) => n + 1), 200);
    return () => clearInterval(timer);
  }, [revealed]);
  return revealed;
}

/** Who fell in the step that is being announced right now. */
function justOut(pub: WerewolfPublicState): string[] {
  const last = pub.log.at(-1);
  if (pub.phase === 'dawn' && last?.kind === 'night') return last.deaths;
  if (pub.phase === 'vote_result' && last?.kind === 'vote' && last.record.topic === 'exile') {
    return last.record.chosenId ? [last.record.chosenId] : [];
  }
  return [];
}

/** An election that is still being held back has not changed anything yet. */
function previousSheriff(pub: WerewolfPublicState): string | null {
  const last = pub.log.at(-1);
  return last?.kind === 'vote' && last.record.topic === 'sheriff' ? null : pub.sheriffId;
}

export const TableProvider: React.FC<{
  room: RoomPublicState;
  pub: WerewolfPublicState;
  children: React.ReactNode;
}> = ({ room, pub, children }) => {
  const { lang } = useI18n();
  const revealed = useRevealed(pub);
  const { seatOf, nameOf } = useSeats(room);
  const table = useMemo<Table>(() => {
    const hidden = revealed ? [] : justOut(pub);
    return {
      pub,
      seats: room.seats,
      seatOf,
      names: (ids) => ids.map(nameOf).join(lang === 'zh' ? '、' : ', '),
      deadline: pub.phase === 'dawn' || pub.phase.endsWith('_result') ? undefined : pub.phaseDeadline,
      revealed,
      isOut: (id) => !pub.aliveIds.includes(id) && !hidden.includes(id),
      isAi: (id) => Boolean(seatOf(id)?.isBot || seatOf(id)?.botTakeover),
      sheriffId: revealed || pub.phase !== 'vote_result' ? pub.sheriffId : previousSheriff(pub),
    };
  }, [room.seats, seatOf, nameOf, pub, revealed, lang]);
  return <TableContext.Provider value={table}>{children}</TableContext.Provider>;
};

/** Around the picture of whoever everybody is looking at. */
export const SPOTLIGHT = 'border-2 border-gold ring-4 ring-gold/30';
export const OUT = 'opacity-60 grayscale';

/** One player in a grid or a row; the same facts on phones and on the TV. */
export const SeatTile: React.FC<{
  seat: PlayerSeat;
  meId?: string;
  faceClass?: string;
  nameClass?: string;
  noteClass?: string;
}> = ({ seat, meId, faceClass = 'h-11 w-11', nameClass = 'text-2xs', noteClass = 'text-3xs' }) => {
  const { pub, isOut, sheriffId } = useTable();
  const { pick } = useI18n();
  const out = isOut(seat.id);
  const death = out ? pub.deaths.find((d) => d.playerId === seat.id) : undefined;
  const acting = [pub.speech?.speakerId, pub.hunterId, pub.badgeFromId].includes(seat.id);
  const done =
    (pub.phase === 'role_peek' && pub.readyIds.includes(seat.id)) ||
    (pub.phase === 'sheriff_signup' && pub.answeredIds.includes(seat.id)) ||
    (pub.phase === 'vote' && pub.vote?.votedIds.includes(seat.id));
  return (
    <div className="flex min-w-0 flex-col items-center gap-1 text-center">
      <div className="relative">
        <Face seat={seat} ring={acting ? SPOTLIGHT : undefined} className={`${faceClass} ${out ? OUT : ''}`} />
        {sheriffId === seat.id && (
          <span className="absolute -top-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-gold text-ink">
            <Star className="h-3 w-3 fill-current" />
          </span>
        )}
        {done && (
          <span className="absolute -right-1 -bottom-1 flex h-5 w-5 items-center justify-center rounded-full bg-emerald-600 text-white">
            <Check className="h-3 w-3" strokeWidth={3} />
          </span>
        )}
        {out && (
          <X className="absolute inset-0 m-auto h-3/5 w-3/5 text-rose-500/80" strokeWidth={2.5} />
        )}
      </div>
      <div
        className={`w-full truncate font-semibold ${nameClass} ${
          out ? 'text-slate-500' : seat.id === meId ? 'text-gold-soft' : 'text-ivory'
        }`}
      >
        <span className="mr-0.5 text-gold/80 tabular-nums">{seat.seatIndex + 1}</span>
        {seat.name}
      </div>
      <div className={`min-h-[1lh] max-w-full truncate leading-snug text-slate-400 ${noteClass}`}>
        {death && pick(CAUSE[death.cause])}
      </div>
    </div>
  );
};

export const RolePool: React.FC<{ large?: boolean }> = ({ large }) => {
  const { pub } = useTable();
  const { pick } = useI18n();
  const present = ROLE_ORDER.filter((role) => pub.rolePool[role] > 0);
  return (
    <div className={`flex flex-wrap justify-center ${large ? 'gap-6' : 'gap-x-3 gap-y-2'}`}>
      {present.map((role) => (
        <div key={role} className="flex flex-col items-center gap-1">
          <RoleArt role={role} className={large ? 'h-52' : 'h-16'} />
          <span className={`font-bold ${large ? 'text-lg' : 'text-2xs'} text-ivory`}>
            {pick(ROLES[role].name)}
            {pub.rolePool[role] > 1 && <span className="text-gold-soft"> ×{pub.rolePool[role]}</span>}
          </span>
        </div>
      ))}
    </div>
  );
};

export const RoleArt: React.FC<{ role: WerewolfRole; className?: string }> = ({ role, className = '' }) => (
  <img
    src={ROLES[role].image}
    alt=""
    className={`aspect-[3/4] rounded-lg object-cover ${className}`}
  />
);

/** What makes this table size different from the usual rules. */
export function useSetupNotes(): string[] {
  const { pub } = useTable();
  const { pick } = useI18n();
  const notes = [];
  if (pub.calmFirstNight) {
    notes.push(pick(text('第一晚没有人会出局。', 'Nobody can die on the first night.')));
  }
  if (pub.witchHasNoAntidote) {
    notes.push(pick(text('女巫只有毒药，没有解药。', 'The witch only has poison, no antidote.')));
  }
  return notes;
}

/** Votes grouped by who received them, most first; players in seat order. */
export function useTally(record: WerewolfVoteRecord) {
  const ids = useTable().seats.map((s) => s.id);
  const votersOf = (target: string) => ids.filter((id) => record.ballots[id] === target);
  const rows = ids.filter((id) => votersOf(id).length > 0).map((targetId) => {
    const voters = votersOf(targetId);
    const extra = record.sheriffId && voters.includes(record.sheriffId) ? 0.5 : 0;
    return { targetId, voters, votes: voters.length + extra };
  });
  return {
    rows: rows.sort((a, b) => b.votes - a.votes),
    abstained: votersOf('abstain'),
    missing: record.missing,
  };
}
