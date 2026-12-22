import React from 'react';
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import type { SketchShow } from '../../../shared/types/sketch.js';
import type { LocalizedText } from '../../../shared/types/common.js';
import { useI18n } from '../../i18n/useI18n.js';
import { PhonePlay } from '../../ui/PlayLayout.js';
import { Face } from '../../ui/Face.js';
import { useSeats } from '../../ui/useSeats.js';
import { SaveAlbum } from './SaveAlbum.js';
import { Work, type SketchProps } from './shared.js';
import { T } from './text.js';

function nextLabel({ frame, frameCount, bookIndex, bookCount }: SketchShow): LocalizedText {
  if (frame + 2 < frameCount) return T.nextPage;
  if (frame + 1 < frameCount) return T.comparePage;
  return bookIndex + 1 < bookCount ? T.nextAlbum : T.toVote;
}

/** The album on stage, page by page. Without a TV this is the stage. */
export const ShowPhone: React.FC<SketchProps> = ({ room, pub, priv, isHost, onAction }) => {
  const { pick } = useI18n();
  const { seatOf, nameOf } = useSeats(room);
  const show = pub.show!;
  const { position, frame, entries } = show;
  const owner = seatOf(show.ownerId);
  const mine = priv?.playerId === show.ownerId;
  const leads = mine || (isHost && priv !== null);
  const alone = show.autoPlay || !owner?.connected || owner.botTakeover;
  const entry = entries[frame];

  const prompt = alone
    ? T.runsAlone
    : mine
      ? T.youLead
      : (leads ? T.hostLeads : T.leads)(nameOf(show.ownerId));

  return (
    <PhonePlay
      prompt={pick(prompt)}
      myTurn={mine}
      deadline={leads && !show.autoPlay ? pub.phaseDeadline : undefined}
      paused={room.status === 'paused'}
      controls={
        leads && (
          <div className="flex gap-2">
            <button
              type="button"
              aria-label={pick(T.previousPage)}
              disabled={position === 0 || (frame === 0 && !isHost)}
              onClick={() => void onAction({ type: 'exhibition_prev', position })}
              className="btn-ghost flex h-12 w-12 items-center justify-center"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            {isHost && (
              <button
                type="button"
                aria-pressed={show.autoPlay}
                onClick={() => void onAction({ type: 'exhibition_auto', on: !show.autoPlay })}
                className="btn-ghost inline-flex h-12 items-center gap-1.5 px-3 text-sm"
              >
                {show.autoPlay ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                {pick(T.autoPlay)}
              </button>
            )}
            <button
              type="button"
              onClick={() => void onAction({ type: 'exhibition_next', position })}
              className="btn-gold inline-flex h-12 flex-1 items-center justify-center gap-1 text-base"
            >
              {pick(nextLabel(show))}
              <ChevronRight className="h-5 w-5" />
            </button>
          </div>
        )
      }
    >
      <div className="flex items-center gap-2">
        <Face seat={owner} className="h-9 w-9" />
        <h1 className="title-display min-w-0 flex-1 truncate text-lg text-ivory">{pick(T.album(nameOf(show.ownerId)))}</h1>
        <span className="shrink-0 text-sm text-slate-300">{pick(T.albumOf(show.bookIndex + 1, show.bookCount))}</span>
      </div>

      <div className="flex gap-1.5" aria-hidden>
        {Array.from({ length: show.frameCount }, (_, i) => (
          <span key={i} className={`h-1 flex-1 rounded-full ${i <= frame ? 'bg-gold' : 'bg-white/15'}`} />
        ))}
      </div>

      <section key={position} className="velvet-panel flex min-h-80 flex-col items-center justify-center gap-4 p-4 text-center">
        {entry ? (
          <>
            <p className="animate-card-deal text-sm font-bold text-gold-soft">
              {pick(T.standIn(entry, nameOf(entry.authorId)) ?? T.by(entry.kind, nameOf(entry.authorId)))}
            </p>
            <div className="animate-card-deal w-full" style={{ animationDelay: '450ms' }}>
              <Work entry={entry} alt={pick(T.by('draw', nameOf(entry.authorId)))} className="w-full" textClass="text-2xl leading-snug" />
            </div>
          </>
        ) : (
          <>
            <div className="animate-card-deal space-y-1">
              <p className="text-sm font-bold text-gold">{pick(T.first)}</p>
              <Work entry={entries[0]} alt="" textClass="text-xl leading-snug" />
            </div>
            <div className="flex w-full justify-center gap-2">
              {entries.map((e, i) => e.image && <Work key={i} entry={e} alt="" className="min-w-0 flex-1 max-w-32" />)}
            </div>
            <div className="animate-card-deal space-y-1" style={{ animationDelay: '900ms' }}>
              <p className="text-sm font-bold text-gold">{pick(T.last)}</p>
              <Work entry={entries[entries.length - 1]} alt="" textClass="text-xl leading-snug" />
            </div>
          </>
        )}
      </section>
      {!entry && (
        <div className="flex justify-center">
          <SaveAlbum book={{ ownerId: show.ownerId, entries }} nameOf={nameOf} />
        </div>
      )}
    </PhonePlay>
  );
};
