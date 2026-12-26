import React from 'react';
import { getGameCatalogEntry } from '../../../shared/catalog.js';
import type { DialEnds, DialPublicState } from '../../../shared/types/dial.js';
import { useI18n } from '../../i18n/useI18n.js';
import { TvPlay } from '../../ui/PlayLayout.js';
import { useSeats, type Seats } from '../../ui/useSeats.js';
import { Face } from '../../ui/Face.js';
import { Dial, type DialNeedleView } from './Dial.js';
import { Ends, Hint, PlayerList, lineSize, liveNeedles, revealedNeedles, type DialViewProps } from './parts.js';
import { T, VERDICT, resultText } from './text.js';
import { TvEnd } from './TvEnd.js';
import type { RevealStage } from './useReveal.js';

/** Nothing moves on the dial while people think, so the hint may take the middle. */
const WIDE_HUB = 62;
const HUB = 42;
const FACE_SIZE = 11.5;

export const TvTable: React.FC<DialViewProps & { stage: RevealStage }> = ({ room, pub, isHost, onEmit, stage }) => {
  const { pick } = useI18n();
  const seats = useSeats(room);
  const { nameOf } = seats;
  const { phase } = pub;
  const title = pick(getGameCatalogEntry('dial').title);

  const headline = () => {
    const hinter = nameOf(pub.hinterId);
    switch (phase) {
      case 'hint':
        return (pub.picked === null ? T.waitPick : T.waitHint)(hinter);
      case 'guess':
        return pub.mode === 'solo' ? T.tvGuess : T.tvGuessTogether;
      case 'reveal':
        return stage.lid === 1 ? T.pointing : T.opening;
      case 'result':
        return resultText(pub.history.at(-1)!, nameOf);
      case 'game_over':
        return endHeadline(pub, nameOf);
    }
  };

  return (
    <TvPlay
      title={phase === 'game_over' ? title : [title, pick(T.mode(pub.mode)), pick(T.round(pub.round, pub.rounds))].join(' · ')}
      headline={pick(headline())}
      deadline={phase === 'reveal' ? undefined : pub.phaseDeadline}
      paused={room.status === 'paused'}
    >
      {phase === 'game_over' ? (
        <TvEnd room={room} pub={pub} isHost={isHost} onEmit={onEmit} />
      ) : (
        <div className="grid h-full grid-cols-[1fr_19rem] gap-6">
          <Stage pub={pub} seats={seats} stage={stage} />
          <aside className="velvet-panel flex min-h-0 flex-col px-5 py-3">
            <h3 className="flex items-baseline justify-between pb-1 text-base font-bold text-gold">
              {pick(pub.mode === 'solo' ? T.scores : T.teamScore)}
              {pub.mode === 'together' && <span className="title-display text-4xl text-gold-soft">{pub.teamScore}</span>}
            </h3>
            <PlayerList pub={pub} seatOf={seats.seatOf} large />
          </aside>
        </div>
      )}
    </TvPlay>
  );
};

function endHeadline({ verdict, rankings = [] }: DialPublicState, nameOf: Seats['nameOf']) {
  if (verdict) return VERDICT[verdict.level];
  const winners = rankings.filter((r) => r.place === 1 && r.score > 0);
  return winners.length > 0 ? T.winner(winners.map((r) => nameOf(r.playerId))) : T.nobodyWon;
}

const Stage: React.FC<{ pub: DialPublicState; seats: Seats; stage: RevealStage }> = ({ pub, seats, stage }) => {
  const { pick } = useI18n();
  const { seatOf, nameOf } = seats;
  const hinter = nameOf(pub.hinterId);
  const isOver = pub.phase === 'reveal' || pub.phase === 'result';
  const round = isOver ? pub.history.at(-1)! : undefined;
  const scale = round?.scale ?? (pub.picked === null ? undefined : pub.offered[pub.picked]);

  if (!scale) return <TwoScales offered={pub.offered} />;

  if (pub.phase === 'hint') {
    return (
      <BigDial scale={scale} lid={1} hub={WIDE_HUB}>
        <Face seat={seatOf(pub.hinterId)} className="mb-3 h-20 w-20" />
        <p className="text-xl leading-snug text-balance text-slate-200">{pick(T.explain)}</p>
      </BigDial>
    );
  }

  const isShared = pub.mode === 'together';
  const hub = isShared ? HUB : WIDE_HUB - (WIDE_HUB - HUB) * stage.cleared;
  return (
    <BigDial
      scale={scale}
      mark={round?.mark}
      lid={stage.lid}
      hub={hub}
      needles={round ? revealedNeedles(round, stage, seatOf) : liveNeedles(pub.liveNeedles, seatOf)}
      glides={!round}
    >
      <p className="mb-1 flex max-w-full items-center gap-2 text-base text-slate-300">
        <Face seat={seatOf(pub.hinterId)} className="h-8 w-8" />
        <span className="truncate">{pick((round?.skipped ? T.hinter : T.hintBy)(hinter))}</span>
      </p>
      <Hint hint={round?.skipped ? { text: pick(T.skipped) } : (pub.hint ?? {})} max="19cqw" />
    </BigDial>
  );
};

/** As large as the screen allows, with the opposites in large type below its ends. */
const BigDial: React.FC<{
  scale: DialEnds;
  hub: number;
  lid: number;
  mark?: number;
  needles?: DialNeedleView[];
  glides?: boolean;
  children: React.ReactNode;
}> = ({ scale, children, ...dial }) => (
  <div className="flex min-h-0 min-w-0 flex-col items-center">
    <div className="flex min-h-0 flex-1 justify-center">
      <Dial {...dial} faceSize={FACE_SIZE} className="h-full">
        {children}
      </Dial>
    </div>
    <LargeEnds scale={scale} max="2.5rem" className="h-15 pt-2" />
  </div>
);

/** Both opposites in one size, as large as the longer one allows. */
const LargeEnds: React.FC<{ scale: DialEnds; max: string; className?: string }> = ({ scale, max, className = '' }) => {
  const { pick } = useI18n();
  return (
    <div className={`@container w-full ${className}`}>
      <Ends
        scale={scale}
        className="title-display whitespace-nowrap"
        style={{ fontSize: lineSize([pick(scale.left), pick(scale.right)], max, 45) }}
      />
    </div>
  );
};

const TwoScales: React.FC<{ offered: DialEnds[] }> = ({ offered }) => {
  const { pick } = useI18n();
  return (
    <div className="flex h-full flex-col justify-center gap-8">
      {offered.map((scale, i) => (
        <div key={i} className="velvet-panel animate-card-deal px-10 py-8">
          <LargeEnds scale={scale} max="3rem" />
          <div className="mx-1 mt-5 h-3 border-r-2 border-gold bg-[repeating-linear-gradient(90deg,var(--color-gold)_0_2px,transparent_2px_5%)]" />
        </div>
      ))}
      <p className="text-center text-2xl text-balance text-slate-200">{pick(T.explain)}</p>
    </div>
  );
};
