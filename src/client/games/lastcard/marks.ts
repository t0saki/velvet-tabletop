import type { LocalizedText } from '../../../shared/types/common.js';
import { lastcardFace, type LastcardEvent } from '../../../shared/types/lastcard.js';
import { T } from './text.js';

/** What an event does to one seat, shown right on that seat. */
export interface SeatMark {
  id: number;
  text: LocalizedText;
  bad?: boolean;
}

const plus = (n: number): LocalizedText => ({ zh: `+${n} 张`, en: `+${n}` });

function markOf(e: LastcardEvent, playerId: string): Omit<SeatMark, 'id'> | null {
  switch (e.type) {
    case 'play':
      if (e.hit?.playerId === playerId) return { text: plus(e.hit.count), bad: true };
      if (e.skippedId === playerId) return { text: T.missesTurn, bad: true };
      if (e.swappedWith && (e.playerId === playerId || e.swappedWith === playerId)) return { text: T.handsSwap };
      return e.jumpedIn && e.playerId === playerId ? { text: T.jumped } : null;
    case 'draw':
      return e.playerId === playerId && e.count > 0 ? { text: plus(e.count), bad: e.forced } : null;
    case 'pass':
      return e.playerId === playerId ? { text: T.pass } : null;
    case 'call':
      return e.playerId === playerId ? { text: T.call } : null;
    case 'catch':
      return e.victimId === playerId ? { text: plus(e.count), bad: true } : null;
    default:
      return null;
  }
}

/** The newest thing that happened to this seat. */
export function seatMark(fresh: LastcardEvent[], playerId: string): SeatMark | null {
  for (const e of [...fresh].reverse()) {
    const mark = markOf(e, playerId);
    if (mark) return { id: e.id, ...mark };
  }
  return null;
}

/** What the whole room should see: written across the table on the TV. */
export interface TableStamp extends SeatMark {
  detail?: LocalizedText;
}

const stamped = (text: LocalizedText, extra: Partial<TableStamp> = {}) => ({ text, ...extra });

export function tableStamp(fresh: LastcardEvent[], nameOf: (id: string) => string): TableStamp | null {
  const same = (name: string): LocalizedText => ({ zh: name, en: name });
  for (const e of [...fresh].reverse()) {
    const stamp =
      e.type === 'call'
        ? stamped(T.call, { detail: same(nameOf(e.playerId)) })
        : e.type === 'catch'
          ? stamped(T.caughtStamp, { bad: true, detail: same(`${nameOf(e.playerId)} → ${nameOf(e.victimId)}`) })
          : e.type === 'closed'
            ? stamped(T.closedStamp, { bad: true, detail: T.closedRule })
            : null;
    if (stamp) return { id: e.id, ...stamp };
  }
  const last = fresh.at(-1);
  if (last?.type !== 'play') return null;
  if (last.passedHands) return { id: last.id, text: T.handsPass };
  return lastcardFace(last.card).rank === 'reverse' && !last.skippedId ? { id: last.id, text: T.turnsRound } : null;
}
