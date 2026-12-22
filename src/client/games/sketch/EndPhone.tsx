import React, { useState } from 'react';
import { MonitorPlay } from 'lucide-react';
import { useI18n } from '../../i18n/useI18n.js';
import { MatchEndActions } from '../../ui/MatchEndActions.js';
import { PhonePlay } from '../../ui/PlayLayout.js';
import { Face } from '../../ui/Face.js';
import { Points } from '../../ui/results.js';
import { useSeats } from '../../ui/useSeats.js';
import { SaveAlbum } from './SaveAlbum.js';
import { Work, type SketchProps } from './shared.js';
import { T } from './text.js';

export const EndPhone: React.FC<SketchProps> = ({ room, pub, isHost, onAction, onEmit }) => {
  const { pick } = useI18n();
  const { seatOf, nameOf } = useSeats(room);
  const books = pub.books!;
  const results = pub.results!;
  /** Null until this guest has picked one, so that nothing changes it behind their back. */
  const [picked, setPicked] = useState<string | null>(null);
  const shownId = picked ?? results.bestAlbumOwnerIds[0] ?? books[0].ownerId;
  const book = books.find((b) => b.ownerId === shownId)!;
  const drawings = books.flatMap((b) => b.entries).filter((e) => results.bestDrawings.includes(e.image ?? ''));
  const voted = results.bestAlbumOwnerIds.length + drawings.length > 0;

  return (
    <PhonePlay prompt={pick(T.results)} controls={<MatchEndActions isHost={isHost} onEmit={onEmit} />}>
      {voted ? (
        <section className="velvet-panel space-y-4 p-4 text-center">
          <div>
            <h1 className="text-sm font-bold text-gold">{pick(T.bestDrawing)}</h1>
            {drawings.length === 0 && <p className="mt-1 text-sm text-slate-300">{pick(T.noneChosen)}</p>}
            <div className={`mt-2 grid gap-3 ${drawings.length > 1 ? 'grid-cols-2' : ''}`}>
              {drawings.map((e) => (
                <figure key={e.image}>
                  <Work entry={e} alt={nameOf(e.authorId)} className="w-full" />
                  <figcaption className="title-display mt-1 text-lg text-ivory">{nameOf(e.authorId)}</figcaption>
                </figure>
              ))}
            </div>
          </div>
          <div className="border-t border-gold/20 pt-3">
            <h2 className="text-sm font-bold text-gold">{pick(T.bestAlbum)}</h2>
            <p className="title-display text-lg text-ivory">
              {results.bestAlbumOwnerIds.map((id) => pick(T.album(nameOf(id)))).join(' · ') || pick(T.noneChosen)}
            </p>
          </div>
          <ul className="flex flex-wrap justify-center gap-2 border-t border-gold/20 pt-3">
            {Object.entries(results.points).map(([id, n]) => (
              <li key={id} className="flex items-center gap-2 rounded-full bg-gold/15 py-1 pr-3 pl-1 text-sm text-gold-soft">
                <Face seat={seatOf(id)} className="h-7 w-7" />
                {nameOf(id)} <Points value={n} className="" />
              </li>
            ))}
          </ul>
        </section>
      ) : (
        <p className="velvet-panel p-4 text-center text-sm text-slate-200">{pick(T.nobodyVoted)}</p>
      )}

      <h2 className="title-display pt-2 text-lg text-ivory">{pick(T.allAlbums)}</h2>
      <div className="flex flex-wrap gap-2">
        {books.map((b) => (
          <button
            key={b.ownerId}
            type="button"
            aria-pressed={b.ownerId === shownId}
            onClick={() => setPicked(b.ownerId)}
            className={`flex h-11 max-w-full items-center gap-2 rounded-full border pr-3 pl-1.5 text-sm ${
              b.ownerId === shownId ? 'border-gold-bright bg-gold/20 text-gold-soft' : 'border-white/15 bg-white/5 text-slate-200'
            }`}
          >
            <Face seat={seatOf(b.ownerId)} className="h-8 w-8" />
            <span className="truncate">{nameOf(b.ownerId)}</span>
          </button>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        <SaveAlbum book={book} nameOf={nameOf} />
        {isHost && room.hasTvConnected && (
          <button
            type="button"
            onClick={() => void onAction({ type: 'show_book', ownerId: pub.stageOwnerId === shownId ? null : shownId })}
            className="btn-ghost inline-flex min-h-11 items-center gap-2 px-4 text-sm"
          >
            <MonitorPlay className="h-4 w-4" />
            {pick(pub.stageOwnerId === shownId ? T.offTv : T.onTv)}
          </button>
        )}
      </div>
      <ol className="space-y-3">
        {book.entries.map((e, i) => (
          <li key={`${shownId}-${i}`} className="velvet-panel p-4 text-center">
            <p className="mb-2 text-xs text-slate-300">
              {pick(T.standIn(e, nameOf(e.authorId)) ?? T.by(e.kind, nameOf(e.authorId)))}
            </p>
            <Work entry={e} alt={nameOf(e.authorId)} className="w-full" />
          </li>
        ))}
      </ol>
    </PhonePlay>
  );
};
