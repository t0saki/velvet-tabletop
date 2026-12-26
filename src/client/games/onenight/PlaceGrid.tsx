import React from 'react';
import {
  ONENIGHT_MIDDLE,
  onenightIsMiddle,
  type OnenightPlace,
  type OnenightTask,
} from '../../../shared/types/onenight.js';
import { useI18n } from '../../i18n/useI18n.js';
import type { Seats } from '../../ui/useSeats.js';
import { Press } from '../werewolf/TargetGrid.js';
import { PlaceMark } from './parts.js';
import { middleNumber } from './storyText.js';
import { T } from './text.js';

const mostOf = (task: OnenightTask, place: OnenightPlace) =>
  onenightIsMiddle(place) ? task.middle : task.players;

/** Tapping adds or removes a place; players and middle cards never mix, and the oldest makes room. */
export function togglePlace(task: OnenightTask, picked: OnenightPlace[], place: OnenightPlace): OnenightPlace[] {
  if (picked.includes(place)) return picked.filter((p) => p !== place);
  const alike = picked.filter((p) => onenightIsMiddle(p) === onenightIsMiddle(place));
  return [...alike, place].slice(-mostOf(task, place));
}

/**
 * The other players and the three cards in the middle. Whatever cannot be picked is dimmed but
 * stays where it is, so that at night the grid has the same shape for every role. A claim is no
 * secret, so `compact` leaves it out.
 */
export const PlaceGrid: React.FC<{
  playerIds: string[];
  task: OnenightTask;
  picked: OnenightPlace[];
  onToggle: (place: OnenightPlace) => void;
  seats: Seats;
  compact?: boolean;
}> = ({ playerIds, task, picked, onToggle, seats, compact = false }) => {
  const { pick } = useI18n();
  const count = playerIds.length;
  const columns = count <= 4 ? count : count <= 6 ? 3 : count <= 8 ? 4 : 5;
  const cell = (place: OnenightPlace, className: string, children: React.ReactNode) => (
    <Press
      key={place}
      onPress={() => onToggle(place)}
      disabled={mostOf(task, place) === 0}
      pressed={picked.includes(place)}
      className={`flex min-w-0 items-center justify-center rounded-xl border disabled:opacity-25 ${className} ${
        picked.includes(place) ? 'border-gold bg-gold/25 text-gold-soft' : 'border-white/12 bg-white/5 text-ivory'
      }`}
    >
      {children}
    </Press>
  );
  return (
    <div className="space-y-2">
      {(task.players > 0 || !compact) && (
        <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
          {playerIds.map((id) =>
            cell(
              id,
              'min-h-16 flex-col px-0.5 py-1 [@media(max-height:600px)]:min-h-12',
              <>
                <PlaceMark
                  place={id}
                  seatOf={seats.seatOf}
                  className="h-9 [@media(max-height:600px)]:h-7"
                />
                <span className="mt-0.5 w-full truncate text-center text-2xs font-semibold">{seats.nameOf(id)}</span>
              </>,
            ),
          )}
        </div>
      )}
      {(task.middle > 0 || !compact) && (
        <div className="grid grid-cols-3 gap-2">
          {ONENIGHT_MIDDLE.map((place) =>
            cell(
              place,
              'min-h-12 gap-2',
              <>
                <PlaceMark place={place} seatOf={seats.seatOf} className="h-9 text-base" />
                <span className="text-2xs font-semibold max-[340px]:hidden">
                  {pick(T.middle)} {middleNumber(place)}
                </span>
              </>,
            ),
          )}
        </div>
      )}
    </div>
  );
};
