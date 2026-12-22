import React from 'react';
import { ArrowRight, Check, MessageCircleQuestion, Paintbrush, PenLine } from 'lucide-react';
import { AWARD_POINTS, isVoter, kindOfStep, type SketchBook, type SketchEntry } from '../../../shared/types/sketch.js';
import { useI18n } from '../../i18n/useI18n.js';
import { MatchEndActions } from '../../ui/MatchEndActions.js';
import { TvPlay } from '../../ui/PlayLayout.js';
import { Face } from '../../ui/Face.js';
import { pointsText } from '../../ui/results.js';
import { useSeats, type Seats } from '../../ui/useSeats.js';
import { Work, type SketchProps } from './shared.js';
import { T } from './text.js';

const KIND_ICONS = { prompt: PenLine, draw: Paintbrush, guess: MessageCircleQuestion };

type Named = SketchProps & Seats;

export const TvStage: React.FC<SketchProps> = (props) => {
  const named: Named = { ...props, ...useSeats(props.room) };
  switch (props.pub.phase) {
    case 'exhibition':
      return <TvShow {...named} />;
    case 'vote':
      return <TvVote {...named} />;
    case 'game_over':
      return props.pub.stageOwnerId ? <TvAlbum {...named} /> : <TvResults {...named} />;
    default:
      return <TvRound {...named} />;
  }
};

// ------------------------------------------------------------------ everybody at work

const TvRound: React.FC<Named> = ({ room, pub }) => {
  const { pick } = useI18n();
  const seats = room.seats.filter((s) => pub.playerIds.includes(s.id));
  return (
    <TvPlay
      title={`${pick(T.step(pub.step + 1, pub.totalSteps))} · ${pick(T.done(pub.doneIds.length, pub.playerIds.length))}`}
      headline={pick(T.tableDoes(pub))}
      deadline={pub.phaseDeadline}
      paused={room.status === 'paused'}
    >
      <div className="flex h-full flex-col gap-6">
        <ol className="flex items-center justify-center gap-3">
          {Array.from({ length: pub.totalSteps }, (_, i) => {
            const Icon = KIND_ICONS[kindOfStep(i)];
            const now = i === pub.step;
            return (
              <React.Fragment key={i}>
                {i > 0 && <span className={`h-px w-10 ${i <= pub.step ? 'bg-gold' : 'bg-white/20'}`} />}
                <li
                  className={`flex items-center gap-2 rounded-full border px-5 py-2 text-lg font-bold ${
                    now
                      ? 'border-gold-bright bg-gold text-ink'
                      : i < pub.step
                        ? 'border-gold/50 text-gold-soft'
                        : 'border-white/15 text-slate-400'
                  }`}
                >
                  <Icon className="h-5 w-5" />
                  {pick(T.kinds[kindOfStep(i)])}
                </li>
              </React.Fragment>
            );
          })}
        </ol>
        <ul
          className="grid min-h-0 flex-1 content-center justify-center gap-x-6 gap-y-8"
          style={{ gridTemplateColumns: `repeat(${seats.length > 5 ? Math.ceil(seats.length / 2) : seats.length}, 13rem)` }}
        >
          {seats.map((s) => {
            const done = pub.doneIds.includes(s.id);
            return (
              <li key={s.id} className="flex min-w-0 flex-col items-center gap-3">
                <span className={`relative rounded-full border-4 ${done ? 'border-gold-bright' : 'border-white/15'}`}>
                  <Face seat={s} className={`h-32 w-32 ${done ? '' : 'opacity-55'}`} />
                  {done && (
                    <span className="animate-card-deal absolute -right-1 -bottom-1 flex h-12 w-12 items-center justify-center rounded-full bg-gold text-ink shadow-xl">
                      <Check className="h-7 w-7" strokeWidth={3} />
                    </span>
                  )}
                </span>
                <span className={`w-full truncate text-center text-xl font-bold ${done ? 'text-gold-soft' : 'text-slate-200'}`}>
                  {s.name}
                </span>
              </li>
            );
          })}
        </ul>
      </div>
    </TvPlay>
  );
};

// ------------------------------------------------------------------ the exhibition

const sentenceSize = (text = '') => {
  const width = [...text].reduce((n, ch) => n + (/\p{Script=Han}/u.test(ch) ? 1 : 0.5), 0);
  return width > 24 ? 'text-5xl' : width > 12 ? 'text-6xl' : 'text-7xl';
};

const TvShow: React.FC<Named> = ({ room, pub, nameOf }) => {
  const { pick } = useI18n();
  const show = pub.show!;
  const { frame, entries, position } = show;
  const entry = entries[frame];
  const lastEntry = entries[entries.length - 1];
  return (
    <TvPlay
      title={`${pick(T.albumOf(show.bookIndex + 1, show.bookCount))} · ${pick(T.album(nameOf(show.ownerId)))}`}
      headline={
        <span key={position} className="animate-card-deal inline-flex items-center gap-4">
          {entry && <Face seat={room.seats.find((s) => s.id === entry.authorId)} className="h-13 w-13" />}
          {pick(entry ? (T.standIn(entry, nameOf(entry.authorId)) ?? T.by(entry.kind, nameOf(entry.authorId))) : T.fromTo)}
        </span>
      }
      paused={room.status === 'paused'}
    >
      <div className={`grid h-full gap-6 ${entry ? 'grid-cols-[1fr_13rem]' : ''}`}>
        <div key={position} className="flex min-h-0 min-w-0 items-center justify-center">
          {entry?.image ? (
            <div className="animate-card-deal h-full" style={{ animationDelay: '700ms' }}>
              <Work entry={entry} alt="" className="h-full max-w-full shadow-2xl" />
            </div>
          ) : entry ? (
            <div
              className="animate-card-deal velvet-panel flex h-full w-full items-center justify-center p-12 text-center"
              style={{ animationDelay: '700ms' }}
            >
              <Work entry={entry} alt="" textClass={`${sentenceSize(entry.text)} leading-tight`} />
            </div>
          ) : (
            <div className="grid h-full w-full grid-rows-[1fr_auto] gap-5">
              <div className="grid min-h-0 grid-cols-[1fr_auto_1fr] items-stretch gap-5">
                <Ending label={pick(T.first)} entry={entries[0]} />
                <ArrowRight className="h-14 w-14 self-center text-gold" />
                <Ending label={pick(T.last)} entry={lastEntry} delay={1_400} />
              </div>
              <div className="flex justify-center gap-5">
                {entries.map((e, i) => e.image && <Work key={i} entry={e} alt="" className="h-56" />)}
              </div>
            </div>
          )}
        </div>
        {entry && <Filmstrip entries={entries} count={show.frameCount - 1} current={frame} />}
      </div>
    </TvPlay>
  );
};

const Ending: React.FC<{ label: string; entry: SketchEntry; delay?: number }> = ({ label, entry, delay = 0 }) => (
  <div
    className="animate-card-deal velvet-panel flex min-w-0 flex-col items-center justify-center gap-5 p-8 text-center"
    style={{ animationDelay: `${delay}ms` }}
  >
    <p className="text-2xl font-bold text-gold">{label}</p>
    <Work entry={entry} alt="" textClass={`${[...(entry.text ?? '')].length > 30 ? 'text-4xl' : 'text-5xl'} leading-tight`} />
  </div>
);

/** How the album got here, for those who looked away. */
const Filmstrip: React.FC<{ entries: SketchEntry[]; count: number; current: number }> = ({ entries, count, current }) => (
  <ol className="flex min-h-0 flex-col gap-2">
    {Array.from({ length: count }, (_, i) => {
      // The page being revealed right now is still a surprise.
      const entry = i < current ? entries[i] : undefined;
      const Icon = KIND_ICONS[kindOfStep(i)];
      return (
        <li
          key={i}
          className={`flex min-h-0 flex-1 items-center justify-center overflow-hidden rounded-xl border p-1.5 ${
            i === current ? 'border-gold-bright bg-gold/15 text-gold-soft' : 'border-white/10 bg-black/35 text-slate-500'
          }`}
        >
          {entry?.image ? (
            <img src={entry.image} alt="" className="h-full rounded-lg bg-white object-contain" />
          ) : entry ? (
            <span className="line-clamp-3 text-center text-base leading-tight text-ivory">{entry.text ?? '…'}</span>
          ) : (
            <Icon className="h-7 w-7" />
          )}
        </li>
      );
    })}
  </ol>
);

// ------------------------------------------------------------------ voting and the end

const TvVote: React.FC<Named> = ({ room, pub, nameOf }) => {
  const { pick } = useI18n();
  const books = pub.books!;
  const voters = room.seats.filter((s) => pub.playerIds.includes(s.id) && isVoter(s));
  return (
    <TvPlay
      title={`${pick(T.voteHow)} · ${pick(T.votesIn(voters.filter((s) => pub.doneIds.includes(s.id)).length, voters.length))}`}
      headline={pick(T.voteNow)}
      deadline={pub.phaseDeadline}
      paused={room.status === 'paused'}
    >
      <AlbumWall books={books} nameOf={nameOf} room={room} />
    </TvPlay>
  );
};

type Albums = { books: SketchBook[]; nameOf: (id: string) => string; room: SketchProps['room'] };

/** All albums at a glance, in one or two rows. */
const AlbumWall: React.FC<Albums> = ({ books, nameOf, room }) => {
  const columns = books.length > 4 ? Math.ceil(books.length / 2) : 2;
  return (
    <ul
      className="grid h-full gap-4"
      style={{
        gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
        gridTemplateRows: 'repeat(2, minmax(0, 1fr))',
      }}
    >
      {books.map((book) => (
        <AlbumTile key={book.ownerId} book={book} nameOf={nameOf} room={room} />
      ))}
    </ul>
  );
};

const AlbumTile: React.FC<Omit<Albums, 'books'> & { book: SketchBook }> = ({
  book,
  nameOf,
  room,
}) => {
  const { pick } = useI18n();
  const drawings = book.entries.filter((e) => e.image);
  return (
    <li className="velvet-panel flex min-h-0 flex-col justify-center gap-2.5 overflow-hidden px-4 py-3">
      <div className="flex shrink-0 items-center gap-2">
        <Face seat={room.seats.find((s) => s.id === book.ownerId)} className="h-9 w-9" />
        <span className="min-w-0 truncate text-lg font-bold text-gold-soft">{nameOf(book.ownerId)}</span>
      </div>
      <p className="line-clamp-2 shrink-0 text-base leading-snug text-ivory">{book.entries[0].text}</p>
      <div className="flex min-h-0 gap-2">
        {drawings.map((e) => (
          <img key={e.image} src={e.image} alt="" className="aspect-[4/3] min-h-0 min-w-0 max-w-44 flex-1 rounded-lg bg-white object-contain" />
        ))}
      </div>
      <p className="line-clamp-2 shrink-0 text-base leading-snug text-ivory">
        <ArrowRight className="mr-1.5 inline h-4 w-4 text-gold" />
        {book.entries[book.entries.length - 1].text ?? pick(T.noGuess)}
      </p>
    </li>
  );
};

/** More winners than this do not fit; their names are still listed. */
const DRAWINGS_ON_TV = 4;
const NAMES_IN_HEADLINE = 4;

const TvResults: React.FC<Named> = ({ room, pub, isHost, onEmit, nameOf }) => {
  const { pick } = useI18n();
  const books = pub.books!;
  const { bestAlbumOwnerIds, bestDrawings, albumVotes, drawingVotes, points } = pub.results!;
  const drawings = books.flatMap((b) => b.entries).filter((e) => bestDrawings.includes(e.image ?? ''));
  const artists = [...new Set(drawings.map((e) => nameOf(e.authorId)))].join(' · ');
  const albums = books.filter((b) => bestAlbumOwnerIds.includes(b.ownerId));
  if (!drawings.length && !albums.length) {
    return (
      <TvPlay title={pick(T.results)} headline={pick(T.nobodyVoted)}>
        <div className="flex h-full flex-col justify-between gap-6">
          <div className="min-h-0 flex-1">
            <AlbumWall books={books} nameOf={nameOf} room={room} />
          </div>
          <MatchEndActions isHost={isHost} onEmit={onEmit} />
        </div>
      </TvPlay>
    );
  }
  const winners = Object.entries(points);
  const award = (votes: number, worth: number) => `${pick(T.votes(votes))} · ${pick(pointsText(worth))}`;
  const without = !drawings.length ? T.bestDrawing : !albums.length ? T.bestAlbum : null;
  return (
    <TvPlay
      title={without ? `${pick(T.results)} · ${pick(without)}: ${pick(T.noneChosen)}` : pick(T.results)}
      headline={
        // Not before the winners themselves are on the screen.
        <span className="animate-card-deal inline-block" style={{ animationDelay: '2800ms' }}>
          {winners.length > NAMES_IN_HEADLINE
            ? pick(T.manyWinners)
            : winners.map(([id, n]) => `${nameOf(id)} ${pick(pointsText(n))}`).join('　')}
        </span>
      }
    >
      <div className="flex h-full flex-col gap-5">
        <div className="grid min-h-0 flex-1 auto-cols-fr grid-flow-col gap-6">
          {drawings.length > 0 && (
            <section className="velvet-panel animate-card-deal flex min-h-0 flex-col gap-4 p-6 text-center" style={{ animationDelay: '1600ms' }}>
              <h2 className="text-xl font-bold text-gold">
                {pick(T.bestDrawing)} · {award(drawingVotes[bestDrawings[0]], AWARD_POINTS.drawing)}
              </h2>
              <div className={`grid min-h-0 flex-1 place-items-center gap-4 ${drawings.length > 1 ? 'grid-cols-2' : 'grid-cols-1'} ${drawings.length > 2 ? 'grid-rows-2' : ''}`}>
                {drawings.slice(0, DRAWINGS_ON_TV).map((e) => (
                  <img key={e.image} src={e.image} alt="" className={`min-h-0 rounded-xl bg-white object-contain ${drawings.length > 1 ? 'aspect-[4/3] max-h-full w-full' : 'h-full max-w-full'}`} />
                ))}
              </div>
              <p className="title-display line-clamp-2 text-3xl text-ivory">{artists}</p>
            </section>
          )}
          {albums.length > 0 && (
            <section className="velvet-panel animate-card-deal flex min-h-0 flex-col gap-4 overflow-hidden p-6 text-center">
              <h2 className="text-xl font-bold text-gold">
                {pick(T.bestAlbum)} · {award(albumVotes[bestAlbumOwnerIds[0]], AWARD_POINTS.album)}
              </h2>
              {albums.length === 1 ? (
                <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-5">
                  <Work entry={albums[0].entries[0]} alt="" textClass="text-2xl leading-snug" />
                  <div className="flex w-full justify-center gap-4">
                    {albums[0].entries.map(
                      (e) => e.image && <Work key={e.image} entry={e} alt="" className="min-w-0 max-w-60 flex-1" />,
                    )}
                  </div>
                  <Work entry={albums[0].entries[albums[0].entries.length - 1]} alt="" textClass="text-2xl leading-snug" />
                </div>
              ) : (
                <ul className="flex min-h-0 flex-1 flex-col justify-center gap-4">
                  {albums.slice(0, 5).map((b) => (
                    <li key={b.ownerId} className="line-clamp-2 text-xl text-ivory">
                      {b.entries[0].text}
                    </li>
                  ))}
                </ul>
              )}
              <p className="title-display line-clamp-2 text-3xl text-ivory">
                {albums.map((b) => nameOf(b.ownerId)).join(' · ')}
              </p>
            </section>
          )}
        </div>
        <MatchEndActions isHost={isHost} onEmit={onEmit} />
      </div>
    </TvPlay>
  );
};

/** One whole album at once, when the host wants to talk about it again. */
const TvAlbum: React.FC<Named> = ({ pub, nameOf }) => {
  const { pick } = useI18n();
  const { ownerId, entries } = pub.books!.find((b) => b.ownerId === pub.stageOwnerId)!;
  const columns = Math.ceil(entries.length / 2);
  return (
    <TvPlay title={pick(T.allAlbums)} headline={pick(T.album(nameOf(ownerId)))}>
      <ol
        key={ownerId}
        className="grid h-full grid-rows-[repeat(2,minmax(0,1fr))] gap-4"
        style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
      >
        {entries.map((e, i) => (
          <li
            key={i}
            className="velvet-panel animate-card-deal flex min-h-0 flex-col items-center gap-2 p-4 text-center"
            style={{ animationDelay: `${i * 120}ms` }}
          >
            <p className="w-full truncate text-base text-slate-300">
              {i + 1}. {pick(T.standIn(e, nameOf(e.authorId)) ?? T.by(e.kind, nameOf(e.authorId)))}
            </p>
            <div className="flex min-h-0 w-full flex-1 items-center justify-center">
              {e.image ? (
                <img src={e.image} alt="" className="h-full max-w-full rounded-lg bg-white object-contain" />
              ) : (
                <Work entry={e} alt="" textClass="text-2xl leading-snug" />
              )}
            </div>
          </li>
        ))}
      </ol>
    </TvPlay>
  );
};
