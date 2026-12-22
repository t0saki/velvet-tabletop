import React, { useEffect, useState } from 'react';
import { countMatches, type DieFace, type LiarsdicePublicState } from '../../../shared/types/liarsdice.js';
import { soundEngine } from '../../audio/soundEngine.js';
import { PrivacyPeekCard } from '../../components/PrivacyPeekCard.js';
import { useI18n } from '../../i18n/useI18n.js';
import { MatchEndActions } from '../../ui/MatchEndActions.js';
import { PhonePlay } from '../../ui/PlayLayout.js';
import type { LiarsdiceProps } from '../LiarsdiceView.js';
import { Face } from '../../ui/Face.js';
import { Points } from '../../ui/results.js';
import { useSeats, type SeatOf } from '../../ui/useSeats.js';
import { BidPicker } from './BidPicker.js';
import { DiceCup, DiceRow, Die, SHAKE_MS, TimeoutMark } from './Dice.js';
import { T, averageText, stakesText, wildText } from './text.js';

export const PhoneTable: React.FC<LiarsdiceProps> = ({
  room,
  pub,
  priv,
  isHost,
  onAction,
  onEmit,
  reveal: stage,
}) => {
  const { pick } = useI18n();
  const me = priv?.playerId;
  const { seatOf, nameOf } = useSeats(room);

  const playing = me !== undefined && pub.diceLeft[me] > 0;
  const myTurn = pub.phase === 'bidding' && pub.currentPlayerId === me;
  const mustShake = pub.phase === 'shake' && playing && !pub.shakenIds.includes(me);
  const living = pub.seatOrder.filter((id) => pub.diceLeft[id] > 0);

  const [shaking, setShaking] = useState(false);
  useEffect(() => {
    if (!shaking) return;
    const timer = setTimeout(() => setShaking(false), SHAKE_MS);
    return () => clearTimeout(timer);
  }, [shaking]);
  const shake = () => {
    if (!mustShake || shaking) return;
    setShaking(true);
    soundEngine.playSfx('diceRoll');
    soundEngine.haptic(60);
    void onAction({ type: 'shake' });
  };

  let prompt: string;
  let controls: React.ReactNode;
  switch (pub.phase) {
    case 'shake':
      if (mustShake) {
        prompt = pick(T.shakeNow);
        controls = (
          <button type="button" onClick={shake} className="btn-gold min-h-13 w-full text-lg">
            {pick(T.shake)}
          </button>
        );
      } else {
        const progress = playing ? T.waitShake : T.tableShakes;
        prompt = pick(progress(pub.shakenIds.length, living.length));
      }
      break;
    case 'bidding':
      if (myTurn) {
        prompt = pick(pub.bids.length ? T.yourTurn : T.yourFirst);
        controls = <BidPicker key={pub.turn} pub={pub} onAction={onAction} />;
      } else {
        const waiting = me && !playing ? T.outWaitFor : T.waitFor;
        prompt = pick(waiting(nameOf(pub.currentPlayerId ?? '')));
      }
      break;
    case 'reveal':
      prompt = pick(T.counting);
      break;
    case 'verdict':
      prompt = verdictLine(pub, me, nameOf, pick);
      break;
    case 'game_over': {
      const mine = pub.rankings?.find((r) => r.playerId === me);
      const winner = pub.rankings?.[0]?.playerId ?? '';
      prompt = pick(!mine ? T.winner(nameOf(winner)) : mine.place === 1 ? T.youWin : T.yourPlace(mine.place));
      controls = <MatchEndActions isHost={isHost} onEmit={onEmit} />;
    }
  }

  const showsAll = pub.reveal !== null;
  return (
    <PhonePlay
      prompt={prompt}
      myTurn={myTurn || mustShake}
      deadline={showsAll ? undefined : pub.phaseDeadline}
      paused={room.status === 'paused'}
      controls={controls}
    >
      {pub.phase === 'game_over' ? (
        <Places pub={pub} me={me} seatOf={seatOf} />
      ) : (
        <>
          {pub.phase !== 'shake' && <BidPanel pub={pub} counted={stage.counted} nameOf={nameOf} />}
          {playing && !showsAll && (
            <div className="min-h-46">
              {mustShake || shaking ? (
                <button
                  type="button"
                  onClick={shake}
                  className="velvet-panel flex min-h-46 w-full flex-col items-center justify-center gap-3"
                >
                  <DiceCup className="h-28" shaking={shaking} />
                  <span className="text-sm font-bold text-gold-soft">{pick(T.tapCup)}</span>
                </button>
              ) : (
                <PrivacyPeekCard title={pick(T.myDice)} subtitle={pick(T.youHave(pub.diceLeft[me]))}>
                  <MyDice pub={pub} dice={priv?.dice ?? []} />
                </PrivacyPeekCard>
              )}
            </div>
          )}
          {!showsAll && <Facts pub={pub} />}
          {!showsAll && pub.bids.length > 1 && <Ladder pub={pub} nameOf={nameOf} />}
          <Players pub={pub} me={me} seatOf={seatOf} lifted={stage.lifted} />
        </>
      )}
    </PhonePlay>
  );
};

function verdictLine(
  pub: LiarsdicePublicState,
  me: string | undefined,
  nameOf: (id: string) => string,
  pick: ReturnType<typeof useI18n>['pick'],
): string {
  if (!pub.verdict) return '';
  const { loserId, lost, eliminated } = pub.verdict;
  if (loserId === me) return pick(eliminated ? T.youGoOut : T.youLose(lost));
  return pick(eliminated ? T.goesOut(nameOf(loserId)) : T.loses(nameOf(loserId), lost));
}

const Facts: React.FC<{ pub: LiarsdicePublicState }> = ({ pub }) => {
  const { pick } = useI18n();
  return (
    <p className="flex flex-wrap justify-center gap-x-3 text-xs text-slate-300">
      <span className="font-bold text-gold">{pick(T.round(pub.round))}</span>
      <span>{pick(T.onTable(pub.totalDice))}</span>
      <span className={pub.round >= pub.suddenDeathFrom ? 'font-bold text-rose-300' : ''}>
        {pick(stakesText(pub))}
      </span>
    </p>
  );
};

const BidPanel: React.FC<{
  pub: LiarsdicePublicState;
  counted: number;
  nameOf: (id: string) => string;
}> = ({ pub, counted, nameOf }) => {
  const { pick } = useI18n();
  const last = pub.bids.at(-1);
  if (pub.reveal && last) {
    const { callerId, matches } = pub.reveal;
    const settled = pub.phase !== 'reveal';
    return (
      <section className="velvet-panel px-4 py-3 text-center">
        <p className="text-sm text-slate-200">
          {pick(T.called(nameOf(callerId), nameOf(last.playerId), last))}
          {pub.reveal.timedOut && <TimedOut />}
        </p>
        <p className="my-1 flex items-center justify-center gap-2.5">
          <span className="title-display text-4xl leading-none text-ivory tabular-nums">{counted}</span>
          <span className="text-xl text-slate-400">/ {last.count}</span>
          <Die face={last.face} className="h-9 w-9" />
        </p>
        <p className="min-h-6 text-base font-bold text-gold-soft">
          {settled && pick((matches >= last.count ? T.holds : T.tooHigh)(matches, last))}
        </p>
      </section>
    );
  }
  return (
    <section className="velvet-panel flex items-center justify-between gap-3 px-4 py-2.5">
      {last ? (
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm text-slate-200">
            {pick(T.bidBy(nameOf(last.playerId)))}
            {last.timedOut && <TimedOut />}
          </p>
          <p key={pub.turn} className="animate-card-deal mt-0.5 flex items-center gap-2">
            <span className="title-display text-4xl leading-none text-ivory">{last.count}</span>
            <span className="text-sm text-slate-300">{pick(T.unit)}</span>
            <Die face={last.face} className="h-9 w-9" />
          </p>
        </div>
      ) : (
        <div className="min-w-0 flex-1">
          <p className="text-base font-bold text-ivory">{pick(T.noBid)}</p>
          {pub.openingCount > 1 && (
            <p className="text-sm text-slate-300">{pick(T.opening(pub.openingCount))}</p>
          )}
        </div>
      )}
      <div className="max-w-1/2 shrink-0 space-y-1 text-right text-xs text-slate-300">
        <WildState pub={pub} />
        <p>{pick(averageText(pub))}</p>
      </div>
    </section>
  );
};

const TimedOut: React.FC = () => {
  const { pick } = useI18n();
  return <span className="ml-1.5 text-xs text-amber-200">{pick(T.timedOut)}</span>;
};

const WildState: React.FC<{ pub: LiarsdicePublicState }> = ({ pub }) => {
  const { pick } = useI18n();
  return (
    <p className={`font-bold ${pub.onesWild ? 'text-gold-soft' : 'text-slate-200'}`}>
      {pick(wildText(pub))}
    </p>
  );
};

const MyDice: React.FC<{ pub: LiarsdicePublicState; dice: DieFace[] }> = ({ pub, dice }) => {
  const { pick } = useI18n();
  const last = pub.bids.at(-1);
  return (
    <div className="space-y-2.5 text-center">
      <DiceRow dice={dice} dieClass="h-11 w-11" className="gap-2" />
      {last && (
        <p className="text-sm text-slate-200">
          {pick(
            T.myMatches(
              { count: countMatches(dice, last.face, pub.onesWild), face: last.face },
              pub.onesWild,
            ),
          )}
        </p>
      )}
    </div>
  );
};

/** Everything bid in this round, for tables without a TV. */
const Ladder: React.FC<{ pub: LiarsdicePublicState; nameOf: (id: string) => string }> = ({
  pub,
  nameOf,
}) => {
  const { pick } = useI18n();
  return (
    <section className="velvet-panel px-4 py-3">
      <h3 className="mb-2 text-xs font-bold text-gold">{pick(T.ladder)}</h3>
      <ol className="grid grid-cols-2 gap-x-4 gap-y-1.5">
        {[...pub.bids].reverse().map((bid, i) => (
          <li
            key={pub.bids.length - i}
            className={`flex items-center gap-1.5 text-sm ${i === 0 ? 'font-bold text-ivory' : 'text-slate-300'}`}
          >
            <span className="min-w-0 flex-1 truncate">{nameOf(bid.playerId)}</span>
            {bid.timedOut && <TimeoutMark />}
            <span className="tabular-nums">{bid.count}</span>
            <span className="text-xs">×</span>
            <Die face={bid.face} className="h-5 w-5" />
          </li>
        ))}
      </ol>
    </section>
  );
};

const Players: React.FC<{
  pub: LiarsdicePublicState;
  me: string | undefined;
  seatOf: SeatOf;
  lifted: number;
}> = ({ pub, me, seatOf, lifted }) => {
  const { pick } = useI18n();
  const { reveal } = pub;
  const open = new Set(reveal?.order.slice(0, lifted));
  const ids = reveal ? reveal.order : pub.seatOrder;
  const large = reveal !== null && ids.length <= 4;
  return (
    <ul className={`grid gap-2 ${large ? '' : 'grid-cols-2'}`}>
      {ids.map((id) => {
        const left = pub.diceLeft[id];
        const active = !reveal && pub.currentPlayerId === id;
        const lost = pub.verdict?.loserId === id;
        const look = lost ? 'border-rose-400/70' : active ? 'border-gold-bright' : 'border-white/10';
        return (
          <li
            key={id}
            className={`flex ${reveal ? 'min-h-12' : 'min-h-14'} items-center gap-2 rounded-2xl border bg-panel/85 px-2.5 py-1 ${look} ${
              left > 0 || reveal ? '' : 'opacity-45'
            }`}
          >
            <Face seat={seatOf(id)} className="h-8 w-8" />
            <div className="min-w-0 flex-1">
              <p className={`truncate text-xs ${id === me ? 'font-bold text-gold-soft' : 'text-slate-200'}`}>
                {id === me ? pick(T.you) : seatOf(id)?.name}
              </p>
              {reveal ? (
                <div className={`flex items-center ${large ? 'h-9' : 'h-6'}`}>
                  {open.has(id) ? (
                    <span className="animate-card-deal">
                      <DiceRow
                        dice={reveal.dice[id]}
                        bid={reveal.bid}
                        onesWild={pub.onesWild}
                        dieClass={large ? 'h-7 w-7' : 'h-4.5 w-4.5'}
                        className={large ? 'gap-1.5' : 'gap-1'}
                      />
                    </span>
                  ) : (
                    <DiceCup className={large ? 'h-9' : 'h-6'} />
                  )}
                </div>
              ) : (
                <p className="text-sm font-bold text-ivory">{pick(left > 0 ? T.diceLeft(left) : T.out)}</p>
              )}
            </div>
            {!reveal && pub.phase === 'shake' && pub.shakenIds.includes(id) && <DiceCup className="h-7" />}
          </li>
        );
      })}
    </ul>
  );
};

const Places: React.FC<{ pub: LiarsdicePublicState; me: string | undefined; seatOf: SeatOf }> = ({
  pub,
  me,
  seatOf,
}) => {
  const { pick } = useI18n();
  return (
    <section className="velvet-panel px-4 py-4">
      <h2 className="title-display mb-3 text-center text-xl text-gold-soft">{pick(T.results)}</h2>
      <ol className="space-y-1.5">
        {pub.rankings?.map(({ playerId, place, points }) => (
          <li
            key={playerId}
            className={`flex min-h-12 items-center gap-3 rounded-2xl border px-3 ${
              place === 1 ? 'border-gold bg-gold/15' : 'border-white/10 bg-white/5'
            }`}
          >
            <span className="title-display w-6 text-center text-lg text-gold-soft">{place}</span>
            <Face seat={seatOf(playerId)} className="h-9 w-9" />
            <span className={`min-w-0 flex-1 truncate text-sm ${playerId === me ? 'font-bold text-gold-soft' : ''}`}>
              {seatOf(playerId)?.name}
            </span>
            <Points value={points} className="text-sm" />
          </li>
        ))}
      </ol>
    </section>
  );
};
