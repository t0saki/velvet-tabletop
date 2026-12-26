import React, { useState } from 'react';
import {
  DERBY_PILES,
  DERBY_TORTOISES,
  type DerbyPublicState,
  type DerbyTortoise,
} from '../../../shared/types/derby.js';
import { useI18n } from '../../i18n/useI18n.js';
import { Face } from '../../ui/Face.js';
import { MatchEndActions } from '../../ui/MatchEndActions.js';
import { PhonePlay } from '../../ui/PlayLayout.js';
import { useSeats, type SeatOf } from '../../ui/useSeats.js';
import type { DerbyProps } from '../DerbyView.js';
import { Controls, noPlan, spacesFor, type Plan } from './Controls.js';
import { PhoneFinale, PhonePayouts, PhonePlaces } from './PhoneEnd.js';
import { News, Slips, chapterOf, headlineOf } from './pieces.js';
import { Die, Token } from './Tortoise.js';
import { DrawnDie, Track, layTrack } from './Track.js';
import { PILE_NAMES, SIDE_NAMES, T, eventText, percent, signed, type NameOf } from './text.js';
import type { Stage } from './useStage.js';

const LAYOUT = layTrack({ width: 351, tortoise: 46, labelSize: 10, headroom: 4.6 });

export const PhoneTable: React.FC<DerbyProps> = ({ room, pub, priv, isHost, onAction, onEmit, stage }) => {
  const { pick } = useI18n();
  const { seatOf, nameOf } = useSeats(room);
  const me = priv?.playerId;
  const [plan, setPlan] = useState<Plan>(noPlan);

  const myTurn = pub.phase === 'turn' && pub.currentPlayerId === me;
  const canPlan = priv !== null && (pub.phase === 'turn' || pub.phase === 'moving');
  const isPlacing = canPlan && plan.tab === 'board';

  const prompt = () => {
    if (pub.phase === 'game_over') {
      const mine = pub.rankings!.find((r) => r.playerId === me);
      if (!mine) return headlineOf(pub, stage, nameOf);
      return mine.place === 1 ? T.youWin(mine.coins) : T.yourPlace(mine.place);
    }
    if (pub.phase === 'leg_end') {
      const paid = pub.legResult!.payouts.slice(0, stage.beat).find((p) => p.playerId === me);
      if (paid) return T.legGain(paid.gain);
    }
    if (myTurn) return pub.awayIds.includes(me!) ? T.away : T.yourTurn;
    if (pub.phase !== 'turn') return headlineOf(pub, stage, nameOf);
    const { seatOrder, currentPlayerId } = pub;
    const ahead = me ? (seatOrder.indexOf(me) - seatOrder.indexOf(currentPlayerId) + seatOrder.length) % seatOrder.length : 0;
    return ahead ? T.waitFor(nameOf(currentPlayerId), ahead) : T.watching(nameOf(currentPlayerId));
  };

  const controls = () => {
    if (pub.phase === 'game_over') return <MatchEndActions isHost={isHost} onEmit={onEmit} />;
    if (!priv || !canPlan) return undefined;
    return <Controls pub={pub} priv={priv} myTurn={myTurn} plan={plan} onPlan={setPlan} onAction={onAction} />;
  };

  return (
    <PhonePlay
      prompt={pick(prompt())}
      myTurn={myTurn}
      deadline={pub.phase === 'turn' ? pub.phaseDeadline : undefined}
      paused={room.status === 'paused'}
      controls={controls()}
    >
      {pub.phase === 'game_over' ? (
        <PhonePlaces pub={pub} me={me} seatOf={seatOf} />
      ) : pub.phase === 'finale' ? (
        <PhoneFinale pub={pub} stage={stage} me={me} seatOf={seatOf} />
      ) : (
        <>
          <Track
            layout={LAYOUT}
            pub={pub}
            stage={stage}
            seatOf={seatOf}
            choice={
              isPlacing
                ? {
                    legal: spacesFor(pub, priv.playerId),
                    space: plan.space,
                    side: plan.side,
                    onPick: (space) => setPlan({ ...plan, space }),
                  }
                : undefined
            }
          >
            <DrawnDie pub={pub} stage={stage} className="h-[11.5vw] max-h-11 w-[11.5vw] max-w-11" />
          </Track>
          {pub.legResult ? (
            <PhonePayouts pub={pub} stage={stage} me={me} seatOf={seatOf} />
          ) : (
            <>
              <Commentary pub={pub} stage={stage} nameOf={nameOf} />
              <ul className="grid grid-cols-5 gap-1.5">
                {DERBY_TORTOISES.map((name) => (
                  <TortoiseCard key={name} pub={pub} name={name} />
                ))}
              </ul>
              <Players pub={pub} stage={stage} me={me} seatOf={seatOf} />
              <Piles pub={pub} seatOf={seatOf} />
              <Lately pub={pub} nameOf={nameOf} />
            </>
          )}
        </>
      )}
    </PhonePlay>
  );
};

/** What just happened, under the track, always one line high. */
const Commentary: React.FC<{ pub: DerbyPublicState; stage: Stage; nameOf: NameOf }> = ({ pub, stage, nameOf }) => {
  const { pick } = useI18n();
  return (
    <p className="flex h-5 items-center justify-center text-xs text-slate-300">
      {pub.phase === 'turn' && pub.log.length > 0 ? (
        <News pub={pub} nameOf={nameOf} />
      ) : stage.onBoard ? (
        <b className="animate-card-deal truncate text-gold-bright">
          {pick(SIDE_NAMES[pub.move!.board!.side])}: {nameOf(pub.move!.board!.playerId)} {signed(1)}
        </b>
      ) : (
        <span className="truncate">{pub.phase === 'lineup' ? pick(T.nobodyOwns) : chapterOf(pub).map(pick).join(' · ')}</span>
      )}
    </p>
  );
};

const TortoiseCard: React.FC<{ pub: DerbyPublicState; name: DerbyTortoise }> = ({ pub, name }) => {
  const { pick } = useI18n();
  const left = pub.slipsLeft[name];
  return (
    <li className="flex min-w-0 flex-col items-center gap-1 rounded-xl border border-white/10 bg-panel/85 px-1 py-1.5">
      <span className="flex items-center gap-1">
        <Token name={name} className="h-5 w-5" />
        <Die name={name} roll={pub.drawn.find((d) => d.tortoise === name)?.roll} className="h-5 w-5" />
      </span>
      {pub.odds && (
        <span className="flex items-baseline gap-0.5 leading-none whitespace-nowrap">
          <span className="text-3xs text-slate-300 max-[359px]:hidden">{pick(T.leads)}</span>
          <b className="text-sm leading-none text-ivory tabular-nums">{percent(pub.odds.lead[name])}</b>
        </span>
      )}
      <span className="flex h-4 items-center gap-0.5">
        {left.map((value, i) => (
          <span
            key={left.length - i}
            className={`flex h-4 items-center justify-center rounded-[0.2rem] text-3xs font-black tabular-nums ${
              i === 0 ? 'w-4 bg-gold-bright text-ink' : 'w-2.5 bg-white/15 text-slate-200'
            }`}
          >
            {value}
          </span>
        ))}
        {left.length === 0 && <span className="text-3xs whitespace-nowrap text-slate-400">{pick(T.noSlips)}</span>}
      </span>
    </li>
  );
};

const Players: React.FC<{ pub: DerbyPublicState; stage: Stage; me: string | undefined; seatOf: SeatOf }> = ({
  pub,
  stage,
  me,
  seatOf,
}) => {
  const { pick } = useI18n();
  return (
    <ul className="grid grid-cols-2 gap-2">
      {pub.seatOrder.map((id) => (
        <li
          key={id}
          className={`flex min-h-13 min-w-0 items-center gap-2 rounded-2xl border bg-panel/85 px-2 py-1 ${
            pub.currentPlayerId === id && pub.phase !== 'lineup' ? 'border-gold-bright' : 'border-white/10'
          }`}
        >
          <Face seat={seatOf(id)} className="h-8 w-8" />
          <div className="min-w-0 flex-1">
            <p className={`truncate text-xs ${id === me ? 'font-bold text-gold-soft' : 'text-slate-200'}`}>
              {id === me ? pick(T.you) : seatOf(id)?.name}
            </p>
            <div className="mt-0.5 flex flex-wrap gap-0.5 empty:hidden">
              <Slips slips={pub.slips[id]} className="text-3xs" />
            </div>
          </div>
          <span className="title-display text-xl text-gold-bright tabular-nums">{stage.coins[id]}</span>
        </li>
      ))}
    </ul>
  );
};

const Piles: React.FC<{ pub: DerbyPublicState; seatOf: SeatOf }> = ({ pub, seatOf }) => {
  const { pick } = useI18n();
  return (
    <section className="velvet-panel !rounded-2xl px-3 py-2.5">
      <h3 className="text-xs font-bold text-gold">{pick(T.secretBets)}</h3>
      {DERBY_PILES.map((pile) => (
        <div key={pile} className="mt-1.5 flex min-h-6 items-center gap-2 text-xs">
          <span className="w-10 text-slate-200">{pick(PILE_NAMES[pile])}</span>
          {pub.piles[pile].length === 0 && <span className="text-slate-400">{pick(T.nobodyYet)}</span>}
          <span className="flex flex-wrap gap-1">
            {pub.piles[pile].map((id, i) => (
              <Face key={i} seat={seatOf(id)} className="h-6 w-6" />
            ))}
          </span>
        </div>
      ))}
    </section>
  );
};

const EVENTS_SHOWN = 6;

/** The last few moves, for tables without a TV. */
const Lately: React.FC<{ pub: DerbyPublicState; nameOf: NameOf }> = ({ pub, nameOf }) => {
  const { pick } = useI18n();
  if (pub.log.length === 0) return null;
  return (
    <section className="velvet-panel !rounded-2xl px-3 py-2.5 text-xs text-slate-300">
      <h3 className="font-bold text-gold">{pick(T.lately)}</h3>
      <ol className="mt-1 space-y-1">
        {pub.log
          .slice(-EVENTS_SHOWN)
          .reverse()
          .map((event) => (
            <li key={event.turn} className="truncate">
              <b className="text-ivory">{nameOf(event.playerId)}</b> {pick(eventText(event))}
            </li>
          ))}
      </ol>
    </section>
  );
};
