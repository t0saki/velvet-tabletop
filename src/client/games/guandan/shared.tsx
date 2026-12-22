import { useEffect, useState } from 'react';
import {
  gdTeamOfSeat,
  type GuandanPublicState,
  type GuandanReading,
  type GuandanTeam,
} from '../../../shared/types/guandan.js';

export const TEAM_LOOK: Record<GuandanTeam, { text: string; panel: string; ring: string; fill: string }> = {
  0: {
    text: 'text-rose-300',
    panel: 'border-rose-400/50 bg-rose-950/60',
    ring: 'border-2 border-rose-400',
    fill: 'bg-rose-800 text-ivory',
  },
  1: {
    text: 'text-sky-300',
    panel: 'border-sky-400/50 bg-sky-950/60',
    ring: 'border-2 border-sky-400',
    fill: 'bg-sky-800 text-ivory',
  },
};

export const teamOf = (pub: GuandanPublicState, id: string): GuandanTeam =>
  gdTeamOfSeat(pub.seatOrder.indexOf(id));

/** The four seats clockwise, starting with this one. */
export const seatsFrom = (pub: GuandanPublicState, id: string): string[] => {
  const at = pub.seatOrder.indexOf(id);
  return [...pub.seatOrder.slice(at), ...pub.seatOrder.slice(0, at)];
};

export const isEnded = (pub: GuandanPublicState) => pub.phase === 'deal_end' || pub.phase === 'game_over';

export function tableReading(pub: GuandanPublicState): GuandanReading | null {
  const slot = pub.topPlayerId ? pub.slots[pub.topPlayerId] : undefined;
  return slot && 'reading' in slot ? slot.reading : null;
}

/** Whose cards are the highest on the table; after the deal, the last ones played. */
export const highestId = (pub: GuandanPublicState): string | null =>
  pub.topPlayerId ?? (isEnded(pub) ? (pub.finishedIds.at(-1) ?? null) : null);

const LAST_PLAY_MS = 2_400;

/** False for a moment after a deal ends, so that everybody sees the last cards go down. */
export function useResultReady(pub: GuandanPublicState): boolean {
  const ended = isEnded(pub);
  const [ready, setReady] = useState(ended);
  useEffect(() => {
    if (!ended) return setReady(false);
    const timer = setTimeout(() => setReady(true), LAST_PLAY_MS);
    return () => clearTimeout(timer);
  }, [ended]);
  return ended && ready;
}

