import { useMemo } from 'react';
import type { PlayerSeat, RoomPublicState } from '../../shared/types.js';

type Id = string | null | undefined;
export type SeatOf = (id: Id) => PlayerSeat | undefined;
export interface Seats {
  seatOf: SeatOf;
  nameOf: (id: Id) => string;
}

export function useSeats(room: RoomPublicState): Seats {
  return useMemo(() => {
    const byId = new Map(room.seats.map((s) => [s.id, s]));
    const seatOf: SeatOf = (id) => byId.get(id ?? '');
    return { seatOf, nameOf: (id) => seatOf(id)?.name ?? '' };
  }, [room.seats]);
}
