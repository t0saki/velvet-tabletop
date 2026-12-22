import React from 'react';
import type { LocalizedText } from '../../../shared/types/common.js';
import type { PlayerSeat } from '../../../shared/types.js';
import type { TexasPlayerPublic, TexasPublicState } from '../../../shared/types/texas.js';
import { useI18n } from '../../i18n/useI18n.js';
import { MatchEndActions } from '../../ui/MatchEndActions.js';
import { TvPlay } from '../../ui/PlayLayout.js';
import type { TexasProps } from '../TexasView.js';
import { Face } from '../../ui/Face.js';
import { Points } from '../../ui/results.js';
import { useSeats, type SeatOf } from '../../ui/useSeats.js';
import { Board, Card, CardBack, DealerButton, markIn } from './Cards.js';
import { T, chips, isCompared, seatNote, signed, who } from './text.js';

/** Seats run clockwise: left end, along the top, right end, back along the bottom. */
const TOP_AND_BOTTOM: Record<number, readonly [top: number, bottom: number]> = {
  2: [0, 0],
  3: [1, 0],
  4: [1, 1],
  5: [2, 1],
  6: [2, 2],
  7: [3, 2],
  8: [3, 3],
  9: [4, 3],
  10: [4, 4],
};

function headlineFor(pub: TexasPublicState, nameOf: (id: string) => string): LocalizedText {
  switch (pub.phase) {
    case 'game_over': {
      const first = (pub.rankings ?? []).filter((r) => r.place === 1).map((r) => nameOf(r.playerId));
      return first.length === 1 ? T.champion(first[0]) : T.champions(first);
    }
    case 'showdown':
      return T.won(pub.results ?? [], nameOf);
    case 'rebuy':
      return T.waitRebuy(pub.waitingForIds.map(nameOf));
  }
  if (pub.handsUp) return pub.street === 'river' ? T.handsUp : T.runout;
  const active = pub.players.find((p) => p.playerId === pub.activePlayerId);
  if (!active) return T.hand(pub);
  return T.turnOf(nameOf(active.playerId), Math.min(active.chips, Math.max(0, pub.currentBet - active.bet)));
}

export const TvTable: React.FC<TexasProps> = ({ room, pub, isHost, onEmit }) => {
  const { pick } = useI18n();
  const { seatOf, nameOf } = useSeats(room);
  const over = pub.phase === 'game_over';
  const facts = over ? [T.standings] : [T.hand(pub), T.blinds(pub), T.nextBlinds(pub)];

  return (
    <TvPlay
      title={facts.filter((f) => f !== null).map(pick).join(' · ')}
      headline={pick(headlineFor(pub, nameOf))}
      // While hands are being compared there is nothing to hurry for.
      deadline={pub.handsUp || pub.phase === 'showdown' ? undefined : pub.phaseDeadline}
      paused={room.status === 'paused'}
    >
      {over ? (
        <div className="flex h-full flex-col gap-6">
          <Standings pub={pub} seatOf={seatOf} />
          <MatchEndActions isHost={isHost} onEmit={onEmit} />
        </div>
      ) : (
        <Oval pub={pub} seatOf={seatOf} nameOf={nameOf} />
      )}
    </TvPlay>
  );
};

const Oval: React.FC<{ pub: TexasPublicState; seatOf: SeatOf; nameOf: (id: string) => string }> = ({
  pub,
  seatOf,
  nameOf,
}) => {
  const [top, bottom] = TOP_AND_BOTTOM[pub.players.length] ?? [4, 4];
  const [left, ...others] = pub.players;
  const seat = (p: TexasPlayerPublic, flip = false) => (
    <Seat key={p.playerId} p={p} pub={pub} seat={seatOf(p.playerId)} flip={flip} />
  );
  const row = (players: TexasPlayerPublic[], flip: boolean) => (
    <div className={`flex min-h-32 px-[7%] ${flip ? 'items-end' : 'items-start'} justify-around`}>
      {players.map((p) => seat(p, flip))}
    </div>
  );
  return (
    <div className="relative flex h-full flex-col justify-between">
      <div
        aria-hidden
        className="absolute inset-x-[5%] inset-y-[7%] rounded-[50%/50%] border-[0.7rem] border-[#4a2c17] bg-[radial-gradient(ellipse_at_50%_38%,rgb(24_92_70),rgb(9_45_36)_72%)] shadow-[0_1.5rem_4rem_rgb(0_0_0/0.7),inset_0_0_3rem_rgb(0_0_0/0.6)] ring-1 ring-gold/50 outline-1 -outline-offset-[1.1rem] outline-gold/30"
      />
      <div className="relative">{row(others.slice(0, top), false)}</div>
      <div className="relative flex items-center justify-between">
        {seat(left)}
        <Centre pub={pub} nameOf={nameOf} />
        {seat(others[top])}
      </div>
      <div className="relative">{row(others.slice(top + 1, top + 1 + bottom).reverse(), true)}</div>
    </div>
  );
};

/** Three fit in a row beside the total. */
function potsInBrief({ pot, pots }: TexasPublicState): Array<{ name: LocalizedText; amount: number }> {
  if (pots.length <= 3) return pots.map(({ amount }, i) => ({ name: T.potName(i), amount }));
  const main = pots[0].amount;
  return [
    { name: T.potName(0), amount: main },
    { name: T.sidePots(pots.length - 1), amount: pot - main },
  ];
}

const Centre: React.FC<{ pub: TexasPublicState; nameOf: (id: string) => string }> = ({ pub, nameOf }) => {
  const { pick } = useI18n();
  const { results } = pub;
  return (
    <div className="flex min-w-0 flex-1 flex-col items-center gap-2.5 px-3 text-center">
      <div className="flex h-10 items-center gap-6 whitespace-nowrap">
        {results ? null : (
          <span className="flex items-baseline gap-2.5">
            <span className="text-xl text-gold-soft">{pick(T.pot)}</span>
            <span className="title-display text-4xl leading-none text-ivory tabular-nums">{chips(pub.pot)}</span>
          </span>
        )}
        {!results &&
          potsInBrief(pub).map(({ name, amount }) => (
            <span key={name.en} className="text-base text-slate-200">
              {pick(name)} <b>{chips(amount)}</b>
            </span>
          ))}
      </div>
      <Board
        cards={pub.communityCards}
        best={results?.[0]?.bestFive}
        className="flex gap-3"
        cardClass="w-24 text-2xl"
      />
      <div className="flex min-h-14 flex-col items-center justify-center">
        {results?.length === 1 && (
          <p className="animate-card-deal title-display text-3xl leading-tight text-gold-bright">
            {pick(results[0].handName ?? T.allFolded)}
          </p>
        )}
        {results && results.length > 1 && (
          <ul className={`animate-card-deal ${results.length > 3 ? 'text-base leading-tight' : 'space-y-0.5 text-lg leading-snug'}`}>
            {results.slice(0, 5).map((pot, i) => (
              <li key={i}>
                <span className="text-slate-300">
                  {pick(T.potName(i))} {chips(pot.amount)}
                </span>{' '}
                <b className="text-gold-bright">{pick(who(pot.winnerIds.map(nameOf)))}</b>
                {pot.handName && <span className="text-ivory"> · {pick(pot.handName)}</span>}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};

const Seat: React.FC<{
  p: TexasPlayerPublic;
  pub: TexasPublicState;
  seat: PlayerSeat | undefined;
  /** On the near side of the table the note goes above, towards the middle. */
  flip: boolean;
}> = ({ p, pub, seat, flip }) => {
  const { pick } = useI18n();
  const active = p.playerId === pub.activePlayerId;
  const won = pub.results?.some((r) => r.winnerIds.includes(p.playerId)) ?? false;
  const note = seatNote(p, pub);
  const look = won
    ? 'border-gold-bright bg-[#3a2f12] shadow-[0_0_2rem_rgb(212_175_55/0.5)]'
    : active
      ? 'border-gold-bright bg-ink shadow-[0_0_2rem_rgb(212_175_55/0.5)]'
      : 'border-white/15 bg-ink/90';
  const compared = isCompared(p, pub);
  const noteLook =
    p.allIn && !compared
      ? 'bg-rose-800 text-white'
      : p.acted || compared
        ? 'bg-black/70 text-ivory'
        : 'bg-black/50 text-slate-300';
  return (
    <div
      className={`flex w-60 flex-col items-center gap-1 ${flip ? 'flex-col-reverse' : ''} ${
        p.folded || !p.dealtIn ? 'opacity-45' : ''
      }`}
    >
      <div className={`flex w-full items-center gap-2 rounded-2xl border-2 px-2 py-1.5 ${look}`}>
        <span className="relative">
          <Face seat={seat} className="h-13 w-13" />
          {p.playerId === pub.dealerId && (
            <DealerButton className="absolute -bottom-1 -left-1 h-6.5 w-6.5 text-sm" />
          )}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-base leading-tight font-bold text-ivory">{seat?.name}</span>
          <span className="block text-xl leading-tight font-bold text-gold-soft tabular-nums">{chips(p.chips)}</span>
        </span>
        {p.dealtIn && !p.folded && (
          <span className="flex">
            {p.cards
              ? p.cards.map((card, i) => (
                  <Card
                    key={`${card.rank}${card.suit}`}
                    card={card}
                    mark={won ? markIn(p.bestFive, card) : undefined}
                    delayMs={i * 120}
                    className={`w-9.5 ${i ? '-ml-2' : ''}`}
                  />
                ))
              : [0, 1].map((i) => <CardBack key={i} className={`w-8 ${i ? '-ml-4 rotate-6' : '-rotate-6'}`} />)}
          </span>
        )}
      </div>
      <div className="flex min-h-7 max-w-full items-center gap-1.5">
        {note && (
          <span className={`rounded-xl px-2.5 py-0.5 text-center text-base leading-tight ${noteLook}`}>{pick(note)}</span>
        )}
        {p.winChance !== undefined && (
          <span className="title-display text-2xl leading-none text-gold-bright">{p.winChance}%</span>
        )}
      </div>
    </div>
  );
};

const Standings: React.FC<{ pub: TexasPublicState; seatOf: SeatOf }> = ({ pub, seatOf }) => {
  const { pick } = useI18n();
  const rankings = pub.rankings ?? [];
  return (
    <ol
      className="grid min-h-0 flex-1 auto-cols-fr grid-flow-col content-center gap-x-8 gap-y-4"
      style={{ gridTemplateRows: `repeat(${Math.min(5, rankings.length)}, auto)` }}
    >
      {rankings.map((r) => (
        <li
          key={r.playerId}
          className={`velvet-panel flex h-22 items-center gap-5 px-6 ${r.place === 1 ? '!border-gold-bright !bg-[#2b2410]' : ''}`}
        >
          <span className="title-display w-8 text-center text-3xl text-gold-soft">{r.place}</span>
          <Face seat={seatOf(r.playerId)} className="h-14 w-14" />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-xl font-bold text-ivory">{seatOf(r.playerId)?.name}</span>
            <span className="block text-base leading-tight text-slate-300">{pick(T.story(r))}</span>
          </span>
          <span className="text-right">
            <span className="title-display block text-3xl leading-tight text-ivory tabular-nums">{signed(r.net)}</span>
            <Points value={r.points} className="text-base" />
          </span>
        </li>
      ))}
    </ol>
  );
};
