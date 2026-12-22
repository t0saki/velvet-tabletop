import React from 'react';
import { GD_ACE, gdBombSize, type GuandanPublicState } from '../../../shared/types/guandan.js';
import type { PlayerSeat } from '../../../shared/types.js';
import { useI18n } from '../../i18n/useI18n.js';
import { MatchEndActions } from '../../ui/MatchEndActions.js';
import { TvPlay } from '../../ui/PlayLayout.js';
import type { GuandanProps } from '../GuandanView.js';
import { Face } from '../../ui/Face.js';
import { useSeats } from '../../ui/useSeats.js';
import { CardBack, CardFan } from './cards.js';
import { TvResult } from './Result.js';
import { TEAM_LOOK, highestId, isEnded, teamOf } from './shared.js';
import { TvTribute } from './Tribute.js';
import { T, TEAM_NAMES, joinNames, levelText, placeText, readingText, resultHeadline } from './text.js';

type Side = 'bottom' | 'left' | 'top' | 'right';
/** Clockwise, as the turn goes round. */
const SIDES: readonly Side[] = ['bottom', 'left', 'top', 'right'];

export const TvTable: React.FC<GuandanProps> = ({ room, pub, isHost, resultReady, onEmit }) => {
  const { pick, lang } = useI18n();
  const { seatOf, nameOf } = useSeats(room);
  const names = (ids: string[]) => joinNames(ids.map(nameOf), lang);
  const current = nameOf(pub.currentPlayerId ?? '');
  const single = pub.matchLength === 'single';

  const headline = () => {
    if (isEnded(pub)) {
      if (!resultReady) return T.isOut(nameOf(pub.finishedIds.at(-1) ?? ''));
      return pub.winner !== null ? T.wins(pub.winner, single) : resultHeadline(pub.result!);
    }
    if (pub.phase === 'tribute') return T.giving(names(pub.pendingIds));
    if (pub.phase === 'return') return T.returning(names(pub.pendingIds));
    if (pub.topPlayerId) return T.turn(current);
    return (pub.tookOverLead ? T.takesOver : T.leads)(current);
  };

  const giftsShown = pub.phase === 'tribute' || pub.phase === 'return' || (pub.opening && pub.tribute !== null);
  return (
    <TvPlay
      title={[single ? T.oneDeal : T.deal(pub.deal), T.playing(pub.level)].map(pick).join(' · ')}
      headline={pick(headline())}
      deadline={pub.phaseDeadline}
      paused={room.status === 'paused'}
    >
      <div className="grid h-full grid-cols-[minmax(0,1fr)_15rem] gap-6">
        <div className="min-h-0 rounded-[2.5rem] border-4 border-gold/30 bg-[radial-gradient(ellipse_at_50%_40%,rgb(20_84_64/0.92),rgb(8_34_28/0.94))] px-5 py-3 shadow-2xl">
          {isEnded(pub) && resultReady ? (
            <TvResult pub={pub} seatOf={seatOf}>
              {pub.phase === 'game_over' && <MatchEndActions isHost={isHost} onEmit={onEmit} />}
            </TvResult>
          ) : (
            <div className="grid h-full grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] grid-rows-[auto_1fr_auto] items-center gap-x-4">
              {pub.seatOrder.map((id, i) => (
                <Seat key={id} id={id} side={SIDES[i]} pub={pub} seat={seatOf(id)} showSlot={!giftsShown} />
              ))}
              {giftsShown && (
                <div className="col-start-2 row-span-3 row-start-1 justify-self-center">
                  {pub.tribute!.refusedBy.length > 0 ? (
                    <p className="title-display max-w-xl text-center text-3xl text-ivory">
                      {pick(T.refused(names(pub.tribute!.refusedBy)))}
                    </p>
                  ) : (
                    <TvTribute pub={pub} seatOf={seatOf} />
                  )}
                </div>
              )}
            </div>
          )}
        </div>
        <Levels pub={pub} nameOf={nameOf} levels={isEnded(pub) && !resultReady ? pub.result!.before : pub.levels} />
      </div>
    </TvPlay>
  );
};

const SIDE_LAYOUT: Record<Side, { cell: string; flow: string; fan: number }> = {
  bottom: { cell: 'col-span-3 col-start-1 row-start-3', flow: 'flex-col-reverse', fan: 26 },
  left: { cell: 'col-start-1 row-span-3 row-start-1 justify-self-start', flow: 'flex-row', fan: 15.5 },
  top: { cell: 'col-span-3 col-start-1 row-start-1', flow: 'flex-col', fan: 26 },
  right: { cell: 'col-start-3 row-span-3 row-start-1 justify-self-end', flow: 'flex-row-reverse', fan: 15.5 },
};
const CARD_REM = 4.7;

const Seat: React.FC<{
  id: string;
  side: Side;
  pub: GuandanPublicState;
  seat: PlayerSeat | undefined;
  showSlot: boolean;
}> = ({ id, side, pub, seat, showSlot }) => {
  const { pick } = useI18n();
  const { cell, flow, fan } = SIDE_LAYOUT[side];
  const upright = side === 'left' || side === 'right';
  const team = teamOf(pub, id);
  const active = !isEnded(pub) && (pub.currentPlayerId === id || pub.pendingIds.includes(id));
  const place = pub.finishedIds.indexOf(id) + 1;
  const slot = showSlot ? pub.slots[id] : undefined;
  const isTop = highestId(pub) === id;
  const isBomb = slot !== undefined && 'reading' in slot && gdBombSize(slot.reading) > 0;
  return (
    <div className={`flex items-center justify-center gap-3 ${cell} ${flow}`}>
      <div
        className={`flex items-center gap-3 rounded-2xl border-2 px-3 py-1.5 ${TEAM_LOOK[team].panel} ${upright ? 'w-36 flex-col !gap-1.5 py-3' : 'min-w-72'} ${
          active ? '!border-gold-bright shadow-[0_0_2rem_rgb(212_175_55/0.55)]' : ''
        }`}
      >
        <Face seat={seat} ring={TEAM_LOOK[team].ring} className={upright ? 'h-18 w-18' : 'h-12 w-12'} />
        <span className={`max-w-full min-w-0 text-xl leading-tight font-bold text-ivory ${upright ? 'line-clamp-2 text-center break-words' : 'flex-1 truncate'}`}>
          {seat?.name}
        </span>
        {place > 0 ? (
          <span className="title-display flex h-13 items-center text-2xl text-gold-soft">{pick(placeText(place, false))}</span>
        ) : (
          <CardBack className="h-13 w-10">
            <span className="title-display flex h-full w-full items-center justify-center bg-black/55 text-2xl text-ivory tabular-nums">
              {pub.cardsLeft[id]}
            </span>
          </CardBack>
        )}
      </div>
      <div
        className={`flex flex-col items-center justify-center gap-1 ${upright ? 'w-62' : ''}`}
        style={{ height: `${CARD_REM * 1.42 + (upright ? 2.2 : 0)}rem` }}
      >
        {slot && 'reading' in slot && (
          <div key={slot.cards[0].card} className={`${isBomb ? 'animate-dice-tumble' : 'animate-card-deal'} relative flex flex-col items-center gap-1`}>
            <div className={`rounded-lg transition-opacity ${isTop ? 'shadow-[0_0_2rem_rgb(231_200_91/0.6)]' : 'opacity-45'}`}>
              <CardFan cards={slot.cards} level={pub.level} width={CARD_REM} maxWidth={fan} />
            </div>
            <p
              className={`leading-tight whitespace-nowrap ${isBomb && isTop ? 'title-display text-2xl' : 'text-lg font-bold'} ${upright ? '' : 'absolute top-1/2 left-full ml-4 -translate-y-1/2'} ${isTop ? 'text-gold-soft' : 'text-slate-300'}`}
            >
              {pick(readingText(slot.reading, pub.level))}
              {slot.timedOut && <span className="ml-2 text-amber-200">{pick(T.timedOut)}</span>}
            </p>
          </div>
        )}
        {slot && 'pass' in slot && (
          <p className="title-display text-2xl text-slate-200">
            {pick(T.passed)}
            {slot.timedOut && <span className="ml-2 text-lg text-amber-200">{pick(T.timedOut)}</span>}
          </p>
        )}
      </div>
    </div>
  );
};

/** The wild card of this deal, and how far both teams have climbed. A single deal has no levels to climb: who plays with whom. */
const Levels: React.FC<{
  pub: GuandanPublicState;
  nameOf: (id: string) => string;
  levels: [number, number];
}> = ({ pub, nameOf, levels }) => {
  const { pick } = useI18n();
  const steps = Array.from({ length: GD_ACE - pub.startLevel + 1 }, (_, i) => GD_ACE - i);
  const wildCard = pub.level - 2 + 13;
  return (
    <aside className="velvet-panel flex min-h-0 flex-col items-center gap-4 px-4 py-4">
      <div className="flex items-center gap-4">
        <CardFan cards={[{ card: wildCard }]} level={pub.level} width={4} maxWidth={4} />
        <div>
          <p className="title-display text-3xl text-ivory">{pick(T.playing(pub.level))}</p>
          <p className="text-base text-slate-300">
            <span className="text-red-300">♥{levelText(pub.level)}</span> {pick(T.wild)}
          </p>
        </div>
      </div>
      {pub.matchLength === 'single' ? (
        <div className="flex w-full flex-1 flex-col justify-evenly text-center text-xl">
          {([0, 1] as const).map((t) => (
            <div key={t} className={`rounded-2xl border-2 px-3 py-4 ${TEAM_LOOK[t].panel}`}>
              <p className={`title-display mb-2 text-2xl ${TEAM_LOOK[t].text}`}>{pick(TEAM_NAMES[t])}</p>
              {pub.seatOrder.filter((id) => teamOf(pub, id) === t).map((id) => (
                <p key={id} className="truncate text-ivory">{nameOf(id)}</p>
              ))}
            </div>
          ))}
        </div>
      ) : (
        <>
          <div className="grid w-full grid-cols-2 gap-3 text-center text-lg font-bold">
            {([0, 1] as const).map((t) => (
              <span key={t} className={TEAM_LOOK[t].text}>{pick(TEAM_NAMES[t])}</span>
            ))}
          </div>
          <ol className="flex min-h-0 w-full flex-1 flex-col justify-around">
            {steps.map((step) => (
              <li key={step} className="grid grid-cols-2 gap-3">
                {([0, 1] as const).map((t) => (
                  <span
                    key={t}
                    className={`flex items-center justify-center rounded-lg text-xl leading-tight font-bold ${
                      levels[t] === step
                        ? `${TEAM_LOOK[t].fill} py-0.5 ring-2 ring-gold-bright`
                        : levels[t] > step
                          ? TEAM_LOOK[t].text
                          : 'text-slate-400'
                    }`}
                  >
                    {levelText(step)}
                  </span>
                ))}
              </li>
            ))}
          </ol>
          {pub.aceFailures.some((n) => n > 0) && (
            <div className="w-full text-center text-base">
              {([0, 1] as const).map(
                (t) =>
                  pub.aceFailures[t] > 0 && (
                    <p key={t} className={TEAM_LOOK[t].text}>
                      {pick(TEAM_NAMES[t])} {pick(T.aceFailures(pub.aceFailures[t]))}
                    </p>
                  ),
              )}
            </div>
          )}
        </>
      )}
    </aside>
  );
};
