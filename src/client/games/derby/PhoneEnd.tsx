import React from 'react';
import type { DerbyPublicState } from '../../../shared/types/derby.js';
import { useI18n } from '../../i18n/useI18n.js';
import { Face } from '../../ui/Face.js';
import { Points } from '../../ui/results.js';
import type { SeatOf } from '../../ui/useSeats.js';
import { OpenBets, Slips, answerOf } from './pieces.js';
import { Token, Tortoise } from './Tortoise.js';
import { PILE_NAMES, T, signed } from './text.js';
import type { Stage } from './useStage.js';

interface EndProps {
  pub: DerbyPublicState;
  stage: Stage;
  me: string | undefined;
  seatOf: SeatOf;
}

/** The end of a leg: everybody with slips is paid, one after the other. */
export const PhonePayouts: React.FC<EndProps> = ({ pub, stage, me, seatOf }) => {
  const { pick } = useI18n();
  const { order, payouts } = pub.legResult!;
  return (
    <section className="space-y-2">
      <div className="grid grid-cols-2 gap-2">
        {[T.first, T.second].map((label, i) => (
          <div key={label.en} className="flex items-center gap-2 rounded-2xl border border-gold/40 bg-panel/85 px-3 py-2">
            <Tortoise name={order[i]} className="h-7" />
            <span className="min-w-0">
              <span className="title-display block text-base leading-tight text-gold-soft">{pick(label)}</span>
              <span className="block text-2xs text-slate-300">{pick(i === 0 ? T.paysFace : T.paysOne)}</span>
            </span>
          </div>
        ))}
      </div>
      <p className="text-center text-xs text-slate-300">{pick(payouts.length > 0 ? T.othersCost : T.nobodyBet)}</p>
      <ol className="space-y-1.5">
        {payouts.map(({ playerId, slips, gain }, i) => {
          const isPaid = i < stage.beat;
          return (
            <li key={playerId} className="flex min-h-11 items-center gap-2 rounded-2xl border border-white/10 bg-panel/85 px-2.5 py-1">
              <Face seat={seatOf(playerId)} className="h-8 w-8" />
              <span className={`w-16 truncate text-xs ${playerId === me ? 'font-bold text-gold-soft' : 'text-slate-200'}`}>
                {playerId === me ? pick(T.you) : seatOf(playerId)?.name}
              </span>
              <span className="flex min-w-0 flex-1 flex-wrap gap-1">
                <Slips slips={slips} isPaid={isPaid} />
              </span>
              <span className={`title-display w-9 text-right text-xl tabular-nums ${gain > 0 ? 'text-gold-bright' : 'text-slate-300'}`}>
                {isPaid && signed(gain)}
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
};

/** The bets on the race, opened one by one. */
export const PhoneFinale: React.FC<EndProps> = ({ pub, stage, me, seatOf }) => {
  const { pick } = useI18n();
  const finale = pub.finale!;
  const { pile, opened } = stage.finale!;
  const isCrowded = finale.filter((bet) => bet.pile === pile).length > 10;
  const byCoins = [...pub.seatOrder].sort((a, b) => stage.coins[b] - stage.coins[a]);
  return (
    <>
      <section className="velvet-panel px-3 py-3">
        <div className="flex items-center justify-center gap-4">
          <Tortoise name={answerOf(pub, pile)} className="h-14" />
          <span className="title-display text-2xl text-gold-soft">{pick(PILE_NAMES[pile])}</span>
        </div>
        <ol className={`mt-3 grid ${isCrowded ? 'grid-cols-8 gap-1' : 'grid-cols-5 gap-1.5'}`}>
          {finale.map((bet, i) => {
            if (bet.pile !== pile) return null;
            const isOpen = i < opened;
            const isRight = isOpen && bet.gain > 0;
            return (
              <li
                key={i}
                className={`flex flex-col items-center justify-between rounded-xl border ${isCrowded ? 'h-18 py-1' : 'h-21 py-1.5'} ${
                  isRight ? 'border-gold-bright bg-gold/20' : isOpen ? 'border-white/10 bg-panel' : 'border-gold/40 bg-[#5a1626]'
                }`}
              >
                <Face seat={seatOf(bet.playerId)} className="h-7 w-7" />
                {isOpen ? (
                  <>
                    <Token name={bet.tortoise} className="h-5 w-5" />
                    <span className={`text-sm leading-none font-black tabular-nums ${isRight ? 'text-gold-bright' : 'text-slate-400'}`}>
                      {signed(bet.gain)}
                    </span>
                  </>
                ) : (
                  <span className="title-display text-xl text-gold/70">?</span>
                )}
              </li>
            );
          })}
        </ol>
      </section>
      <ol className="grid grid-cols-2 gap-1.5">
        {byCoins.map((id) => (
          <li key={id} className="flex min-h-10 min-w-0 items-center gap-2 rounded-xl border border-white/10 bg-panel/85 px-2.5">
            <Face seat={seatOf(id)} className="h-7 w-7" />
            <span className={`min-w-0 flex-1 truncate text-xs ${id === me ? 'font-bold text-gold-soft' : ''}`}>
              {id === me ? pick(T.you) : seatOf(id)?.name}
            </span>
            <span className="title-display text-xl text-gold-bright tabular-nums">{stage.coins[id]}</span>
          </li>
        ))}
      </ol>
    </>
  );
};

export const PhonePlaces: React.FC<Omit<EndProps, 'stage'>> = ({ pub, me, seatOf }) => {
  const { pick } = useI18n();
  return (
    <section className="velvet-panel px-3 py-4">
      <h2 className="title-display mb-3 text-center text-xl text-gold-soft">{pick(T.results)}</h2>
      <ol className="space-y-1.5">
        {pub.rankings!.map(({ playerId, place, coins, points }) => (
          <li
            key={playerId}
            className={`rounded-2xl border px-3 py-2 ${place === 1 ? 'border-gold bg-gold/15' : 'border-white/10 bg-white/5'}`}
          >
            <div className="flex items-center gap-2.5">
              <span className="title-display w-5 text-center text-lg text-gold-soft">{place}</span>
              <Face seat={seatOf(playerId)} className="h-9 w-9" />
              <span className={`min-w-0 flex-1 truncate text-sm ${playerId === me ? 'font-bold text-gold-soft' : ''}`}>
                {seatOf(playerId)?.name}
              </span>
              <span className="title-display text-xl text-ivory tabular-nums">{coins}</span>
              <span className="-ml-1.5 text-2xs text-slate-300">{pick(T.coinWord(coins))}</span>
            </div>
            <div className="mt-1.5 flex items-center gap-3 pl-7.5 text-xs empty:hidden">
              <Points value={points} className="shrink-0" />
              <OpenBets bets={(pub.finale ?? []).filter((bet) => bet.playerId === playerId)} className="min-w-0" />
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
};
