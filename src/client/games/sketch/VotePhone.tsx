import React, { useState } from 'react';
import { Heart, Star } from 'lucide-react';
import { canVoteForDrawing, isVoter, type SketchBallot } from '../../../shared/types/sketch.js';
import { soundEngine } from '../../audio/soundEngine.js';
import { useI18n } from '../../i18n/useI18n.js';
import { PhonePlay } from '../../ui/PlayLayout.js';
import { Face } from '../../ui/Face.js';
import { useSeats } from '../../ui/useSeats.js';
import { TapGuard } from '../../ui/TapGuard.js';
import { Progress, Work, useAtDeadline, type SketchProps } from './shared.js';
import { T } from './text.js';

const NOTHING: SketchBallot = { albumOwnerId: null, drawing: null };

export const VotePhone: React.FC<SketchProps> = ({ room, pub, priv, onAction }) => {
  const { pick } = useI18n();
  const { seatOf, nameOf } = useSeats(room);
  const [choice, setChoice] = useState<SketchBallot>(priv?.ballot ?? NOTHING);
  const [changing, setChanging] = useState(false);
  const paused = room.status === 'paused';
  const missing = room.seats.filter(
    (s) => pub.playerIds.includes(s.id) && isVoter(s) && !pub.doneIds.includes(s.id),
  ).length;
  const open = priv !== null && (changing || !priv.ballot);
  const { albumOwnerId, drawing } = choice;

  const cast = async () => {
    const reply = await onAction({ type: 'vote', ...choice });
    if (reply.ok) setChanging(false);
  };
  useAtDeadline(pub.phaseDeadline, paused, () => {
    if (open && (albumOwnerId || drawing)) void cast();
  });

  const toggle = (part: Partial<SketchBallot>) => {
    soundEngine.haptic();
    setChoice((c) => ({ ...c, ...part }));
  };

  const castLabel =
    albumOwnerId && drawing ? T.castVote : albumOwnerId ? T.castHalf.album : drawing ? T.castHalf.drawing : T.abstain;

  return (
    <PhonePlay
      prompt={pick(open ? T.voteHow : priv ? T.voted(missing) : T.waitingFor(missing))}
      myTurn={open && !priv?.ballot}
      deadline={pub.phaseDeadline}
      paused={paused}
      controls={
        priv && (
          <TapGuard screen={open ? 'choosing' : 'voted'}>
            {open ? (
              <button
                type="button"
                onClick={() => void cast()}
                className={`${albumOwnerId || drawing ? 'btn-gold' : 'btn-ghost'} h-12 w-full text-base`}
              >
                {pick(castLabel)}
              </button>
            ) : (
              <button type="button" onClick={() => setChanging(true)} className="btn-ghost h-12 w-full text-sm">
                {pick(T.voteAgain)}
              </button>
            )}
          </TapGuard>
        )
      }
    >
      {!open && <Progress seats={room.seats} playerIds={pub.playerIds} doneIds={pub.doneIds} onlyVoters />}
      {pub.books!.map((book) => {
        const own = book.ownerId === priv?.playerId;
        const chosen = albumOwnerId === book.ownerId;
        const last = book.entries[book.entries.length - 1];
        return (
          <section
            key={book.ownerId}
            className={`rounded-3xl border bg-panel/90 p-3 ${chosen ? 'border-gold-bright' : 'border-gold/25'}`}
          >
            <div className="flex items-center gap-2">
              <Face seat={seatOf(book.ownerId)} className="h-8 w-8" />
              <h2 className="min-w-0 flex-1 truncate text-sm font-bold text-ivory">{nameOf(book.ownerId)}</h2>
              {own ? (
                <span className="flex h-11 items-center px-2 text-sm text-slate-400">{pick(T.yourAlbum)}</span>
              ) : (
                <button
                  type="button"
                  disabled={!open}
                  aria-pressed={chosen}
                  aria-label={`${pick(T.bestAlbum)}: ${nameOf(book.ownerId)}`}
                  onClick={() => toggle({ albumOwnerId: chosen ? null : book.ownerId })}
                  className={`inline-flex h-11 items-center gap-1.5 rounded-xl border px-3 text-sm font-bold ${
                    chosen ? 'border-gold-bright bg-gold text-ink' : 'border-white/15 bg-white/5 text-slate-100'
                  }`}
                >
                  <Star className={`h-4 w-4 ${chosen ? 'fill-current' : ''}`} />
                  {pick(T.funniest)}
                </button>
              )}
            </div>
            <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
              <dt className="text-gold">{pick(T.first)}</dt>
              <dd className="break-words text-ivory">{book.entries[0].text}</dd>
              <dt className="text-gold">{pick(T.last)}</dt>
              <dd className="break-words text-ivory">{last.text ?? pick(T.noGuess)}</dd>
            </dl>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {book.entries.map((entry) => {
                if (!entry.image) return null;
                const allowed = priv !== null && canVoteForDrawing(entry, priv.playerId);
                const liked = drawing === entry.image;
                return (
                  <button
                    key={entry.image}
                    type="button"
                    disabled={!open || !allowed}
                    aria-pressed={liked}
                    aria-label={`${pick(T.bestDrawing)}: ${nameOf(entry.authorId)}`}
                    onClick={() => toggle({ drawing: liked ? null : entry.image! })}
                    className={`relative rounded-2xl border-2 p-0.5 text-left ${liked ? 'border-rose-400' : 'border-transparent'}`}
                  >
                    <Work entry={entry} alt={nameOf(entry.authorId)} className="w-full" />
                    <span className="mt-1 block truncate px-1 text-xs text-slate-300">
                      {entry.authorId === priv?.playerId && !entry.standIn
                        ? pick(T.yourDrawing)
                        : (entry.standIn && pick(T.standIn(entry, nameOf(entry.authorId))!)) || nameOf(entry.authorId)}
                    </span>
                    {allowed && (
                      <span
                        className={`absolute top-1.5 right-1.5 flex h-8 w-8 items-center justify-center rounded-full border ${
                          liked ? 'border-rose-300 bg-rose-500 text-white' : 'border-black/10 bg-white/85 text-slate-500'
                        }`}
                      >
                        <Heart className={`h-4 w-4 ${liked ? 'fill-current' : ''}`} />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </section>
        );
      })}
    </PhonePlay>
  );
};
