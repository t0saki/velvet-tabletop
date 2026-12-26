import React from 'react';
import type { DerbyPublicState } from '../../../shared/types/derby.js';
import { useI18n } from '../../i18n/useI18n.js';
import { Face } from '../../ui/Face.js';
import { Points } from '../../ui/results.js';
import type { SeatOf } from '../../ui/useSeats.js';
import { OpenBets, answerOf } from './pieces.js';
import { Tortoise } from './Tortoise.js';
import { PILE_NAMES, T, signed } from './text.js';
import type { Stage } from './useStage.js';

/** How large the cards of a pile are, so that even the bets of eight players on one pile stay on the screen. */
const CARD_SIZES = [
  { upTo: 12, width: 7.6, card: 'h-38 py-3', face: 'h-13 w-13', animal: 'h-9', number: 'text-3xl', answer: 'h-40' },
  { upTo: 24, width: 5.6, card: 'h-26 py-2', face: 'h-9 w-9', animal: 'h-6', number: 'text-xl', answer: 'h-32' },
  { upTo: Infinity, width: 4.25, card: 'h-21 py-1', face: 'h-7 w-7', animal: 'h-5', number: 'text-lg', answer: 'h-28' },
] as const;
const CARD_GAP = 0.625;

/** Up to six in one row, then two rows of about the same length, then as many as fit. */
const columnsFor = (cards: number) => (cards <= 6 ? cards : cards <= 12 ? Math.ceil(cards / 2) : cards <= 24 ? 8 : 10);

/** The bets on the race, turned over one by one: first those on the last, then those on the winner. */
export const TvFinale: React.FC<{ pub: DerbyPublicState; stage: Stage; seatOf: SeatOf }> = ({ pub, stage, seatOf }) => {
  const { pick } = useI18n();
  const finale = pub.finale!;
  const { pile, opened } = stage.finale!;
  const cards = finale.map((bet, i) => ({ bet, i })).filter(({ bet }) => bet.pile === pile);
  const size = CARD_SIZES.find(({ upTo }) => cards.length <= upTo)!;
  const columns = columnsFor(cards.length);
  return (
    <section className="velvet-panel flex min-h-0 min-w-0 flex-col items-center gap-5 px-8 py-6">
      <div key={pile} className="animate-card-deal flex items-center gap-8">
        <Tortoise name={answerOf(pub, pile)} className={size.answer} />
        <span className="title-display text-6xl text-gold-soft">{pick(PILE_NAMES[pile])}</span>
      </div>
      <ol
        className="flex min-h-0 flex-1 flex-wrap content-center justify-center"
        style={{ gap: `${CARD_GAP}rem`, width: `${columns * (size.width + CARD_GAP)}rem` }}
      >
        {cards.map(({ bet, i }) => {
          const isOpen = i < opened;
          const isRight = isOpen && bet.gain > 0;
          const isLatest = i === opened - 1;
          return (
            <li
              key={i}
              style={{ width: `${size.width}rem` }}
              className={`flex flex-col items-center justify-between rounded-2xl border-2 ${size.card} ${isLatest ? 'ring-4 ring-gold/60' : ''} ${
                isRight ? 'border-gold-bright bg-gold/20' : isOpen ? 'border-white/10 bg-panel' : 'border-gold/40 bg-[#5a1626]'
              }`}
            >
              <Face seat={seatOf(bet.playerId)} className={size.face} />
              {isOpen ? (
                <>
                  <span className="animate-flip-in">
                    <Tortoise name={bet.tortoise} className={size.animal} />
                  </span>
                  <span className={`title-display leading-none tabular-nums ${size.number} ${isRight ? 'text-gold-bright' : 'text-slate-400'}`}>
                    {signed(bet.gain)}
                  </span>
                </>
              ) : (
                <span className={`title-display text-gold/70 ${size.number}`}>?</span>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
};

export const TvPlaces: React.FC<{ pub: DerbyPublicState; seatOf: SeatOf }> = ({ pub, seatOf }) => {
  const { pick } = useI18n();
  const winners = pub.rankings!.filter((r) => r.place === 1);
  const others = pub.rankings!.filter((r) => r.place > 1);
  const betsOf = (id: string) => (pub.finale ?? []).filter((bet) => bet.playerId === id);
  // Three or more seldom share the first place; then their faces go beside their names.
  const isRow = winners.length > 2;
  const faceSize = isRow ? 'h-16 w-16' : winners.length === 2 ? 'h-28 w-28' : 'h-48 w-48';
  return (
    <div className="grid min-h-0 flex-1 grid-cols-[21rem_minmax(0,1fr)] items-center gap-8">
      <div className="flex min-w-0 flex-col gap-5">
        {winners.map(({ playerId, coins, points }) => (
          <div key={playerId} className={`flex min-w-0 items-center ${isRow ? 'gap-4' : 'flex-col gap-2 text-center'}`}>
            <Face seat={seatOf(playerId)} className={faceSize} />
            <div className={`flex min-w-0 flex-col gap-1 ${isRow ? '' : 'w-full items-center'}`}>
              <p className={`title-display max-w-full truncate text-gold-soft ${isRow ? 'text-2xl' : 'text-4xl'}`}>
                {seatOf(playerId)?.name}
              </p>
              <p className="flex items-baseline gap-4">
                <span className={`title-display text-ivory ${isRow ? 'text-2xl' : 'text-3xl'}`}>{pick(T.coins(coins))}</span>
                <Points value={points} className="text-xl" />
              </p>
              {!isRow && <OpenBets bets={betsOf(playerId)} className="justify-center text-base" />}
            </div>
          </div>
        ))}
      </div>
      <ol className="flex min-h-0 flex-col justify-center gap-2.5">
        {others.map(({ playerId, place, coins, points }) => (
          <li key={playerId} className="velvet-panel flex h-15 items-center gap-4 !rounded-2xl px-5">
            <span className="title-display w-7 text-center text-2xl text-gold-soft">{place}</span>
            <Face seat={seatOf(playerId)} className="h-10 w-10" />
            <span className="w-42 shrink-0 truncate text-xl">{seatOf(playerId)?.name}</span>
            <div className="min-w-0 flex-1">
              <OpenBets bets={betsOf(playerId)} className="text-base" />
            </div>
            <Points value={points} className="text-lg whitespace-nowrap" />
            <span className="title-display w-24 text-right text-2xl whitespace-nowrap text-ivory tabular-nums">{pick(T.coins(coins))}</span>
          </li>
        ))}
      </ol>
    </div>
  );
};
