import React, { useEffect } from 'react';
import { Check, EyeOff, Lock } from 'lucide-react';
import type { OnewordAnswer, OnewordReviewClue } from '../../../shared/types/oneword.js';
import type { PlayerSeat, RoomPublicState } from '../../../shared/types.js';
import { soundEngine } from '../../audio/soundEngine.js';
import { useI18n } from '../../i18n/useI18n.js';
import { Face } from '../../ui/Face.js';
import { useSeats } from '../../ui/useSeats.js';
import { BothLanguages } from './parts.js';
import { T } from './text.js';

const Tile: React.FC<{
  clue: OnewordReviewClue;
  mine: boolean;
  seatOf: (id: string) => PlayerSeat | undefined;
  onToggle: () => void;
}> = ({ clue, mine, seatOf, onToggle }) => {
  const { pick } = useI18n();
  return (
    <button
      type="button"
      aria-pressed={mine}
      onClick={onToggle}
      className={`relative flex min-h-14 min-w-0 flex-col items-center justify-center rounded-xl border-2 px-2 py-1.5 ${
        mine ? 'border-gold bg-gold/25' : 'border-white/15 bg-white/5'
      }`}
    >
      <span
        className={`max-w-full text-lg leading-tight font-black break-words ${
          clue.cancelled ? 'text-rose-200/80 line-through' : 'text-ivory'
        }`}
      >
        {clue.text}
      </span>
      <span className="flex max-w-full items-center gap-1 text-2xs text-slate-300">
        <span className="truncate">{seatOf(clue.playerId)?.name}</span>
        {clue.cancelled && <span className="shrink-0 font-bold text-rose-200">{pick(T.cancelled)}</span>}
      </span>
      {clue.markedBy.length > 0 && (
        <span className="absolute -top-2 right-1 flex -space-x-1.5">
          {clue.markedBy.map((id) => (
            <Face key={id} seat={seatOf(id)} className="h-5 w-5" />
          ))}
        </span>
      )}
      {mine && <Check aria-hidden className="absolute top-1 left-1 h-4 w-4 text-gold-soft" />}
    </button>
  );
};

/** All clues, for the writers' eyes only: covered until tapped, and again when the phone is put away. */
export const ReviewBoard: React.FC<{
  room: RoomPublicState;
  myId: string;
  guesserName: string;
  word: OnewordAnswer;
  clues: OnewordReviewClue[];
  opened: boolean;
  onOpen: (open: boolean) => void;
  onMark: (clue: number, on: boolean) => void;
}> = ({ room, myId, guesserName, word, clues, opened, onOpen, onMark }) => {
  const { pick } = useI18n();
  const { seatOf } = useSeats(room);

  useEffect(() => {
    const onHide = () => document.visibilityState === 'hidden' && onOpen(false);
    document.addEventListener('visibilitychange', onHide);
    return () => document.removeEventListener('visibilitychange', onHide);
  }, [onOpen]);

  if (!opened) {
    return (
      <button
        type="button"
        onClick={() => {
          soundEngine.playSfx('cardFlip');
          onOpen(true);
        }}
        className="flex min-h-44 w-full flex-col items-center justify-center rounded-2xl border border-gold/50 bg-panel p-4 text-center shadow-xl"
      >
        <span className="mb-2 flex h-11 w-11 items-center justify-center rounded-full border border-gold bg-black/40 text-gold">
          <Lock className="h-5 w-5" />
        </span>
        <span className="text-base font-bold text-ivory">{pick(T.openClues)}</span>
        <span className="mt-1 text-xs text-slate-300">{pick(T.hideFrom(guesserName))}</span>
      </button>
    );
  }
  return (
    <section className="rounded-2xl border border-gold/50 bg-panel-raised p-3 shadow-xl">
      <div className="mb-3 flex items-center justify-between gap-2">
        <span className="flex min-w-0 items-baseline gap-2">
          <BothLanguages word={word} className="text-xl" subClassName="truncate text-xs" />
        </span>
        <button type="button" onClick={() => onOpen(false)} className="btn-ghost inline-flex min-h-9 shrink-0 items-center gap-1.5 px-3 text-xs">
          <EyeOff className="h-3.5 w-3.5" />
          {pick(T.cover)}
        </button>
      </div>
      <p className="mb-3 text-xs text-slate-300">{pick(T.allClues)}</p>
      <div className="grid grid-cols-2 gap-x-2 gap-y-2.5">
        {clues
          .map((clue, index) => ({ clue, index }))
          .sort((a, b) => Number(a.clue.cancelled) - Number(b.clue.cancelled))
          .map(({ clue, index }) => {
            const mine = clue.markedBy.includes(myId);
            return <Tile key={index} clue={clue} mine={mine} seatOf={seatOf} onToggle={() => onMark(index, !mine)} />;
          })}
      </div>
    </section>
  );
};
