import React from 'react';
import {
  KAIJU_CARDS,
  KAIJU_MONSTERS,
  kaijuCardObstacle,
  kaijuPrice,
  type KaijuCardId,
  type KaijuPublicState,
} from '../../../shared/types/kaiju.js';
import { useI18n } from '../../i18n/useI18n.js';
import { Face } from '../../ui/Face.js';
import { MatchEndActions } from '../../ui/MatchEndActions.js';
import { TvPlay } from '../../ui/PlayLayout.js';
import { useSeats, type SeatOf } from '../../ui/useSeats.js';
import type { KaijuProps } from '../KaijuView.js';
import { Price } from './Card.js';
import { cardEffect, cardIcon, cardName } from './cards.js';
import { Die } from './Dice.js';
import { Monster } from './Monster.js';
import { TvResults } from './Results.js';
import { DICE_HELP, MONSTER_NAMES, T, headlineOf, roundTitle } from './text.js';
import { TvArena } from './TvArena.js';

export const TvTable: React.FC<KaijuProps> = ({ room, pub, isHost, onEmit }) => {
  const { pick } = useI18n();
  const { seatOf, nameOf } = useSeats(room);
  const settling = ['rolling', 'landed', 'resolve'].includes(pub.phase);
  const title = {
    choose: pick(T.goal),
    game_over: pick(T.results),
    playing: pick(roundTitle(pub)),
  }[pub.phase === 'choose' || pub.phase === 'game_over' ? pub.phase : 'playing'];

  return (
    <TvPlay
      title={title}
      headline={pick(pub.phase === 'choose' ? T.chooseTv : headlineOf(pub, nameOf))}
      deadline={settling ? undefined : pub.phaseDeadline}
      paused={room.status === 'paused'}
    >
      {pub.phase === 'choose' && <Choosing pub={pub} seatOf={seatOf} />}
      {pub.phase === 'game_over' && (
        <div className="flex h-full flex-col gap-4">
          <TvResults pub={pub} seatOf={seatOf} />
          <MatchEndActions isHost={isHost} onEmit={onEmit} />
        </div>
      )}
      {pub.phase !== 'choose' && pub.phase !== 'game_over' && (
        <div className="flex h-full flex-col items-center justify-between">
          <TvArena pub={pub} seatOf={seatOf} nameOf={nameOf} />
          <TvShop pub={pub} />
        </div>
      )}
    </TvPlay>
  );
};

/** While everybody picks a monster on the phone, the TV explains the dice. */
const Choosing: React.FC<{ pub: KaijuPublicState; seatOf: SeatOf }> = ({ pub, seatOf }) => {
  const { pick } = useI18n();
  return (
    <div className="flex h-full flex-col justify-center gap-10">
      <ul className="grid grid-cols-6 gap-4">
        {KAIJU_MONSTERS.map((monster) => {
          const seat = seatOf(pub.players.find((p) => p.monster === monster)?.playerId);
          return (
            <li key={monster} className={`rounded-3xl border-2 p-2 text-center ${seat ? 'border-gold bg-gold/15' : 'border-white/15 bg-panel/80'}`}>
              <Monster id={monster} className="aspect-square w-full rounded-2xl" />
              <p className="title-display mt-2 truncate text-xl text-ivory">{pick(MONSTER_NAMES[monster])}</p>
              <p className="flex h-10 items-center justify-center gap-2 text-lg">
                {seat && (
                  <span className="animate-card-deal flex min-w-0 items-center gap-2">
                    <Face seat={seat} className="h-8 w-8" />
                    <span className="truncate font-bold text-gold-soft">{seat.name}</span>
                  </span>
                )}
              </p>
            </li>
          );
        })}
      </ul>
      <ul className="velvet-panel grid grid-cols-2 gap-x-10 gap-y-3 px-8 py-5">
        {DICE_HELP.map(({ faces, text }) => (
          <li key={text.en} className="flex items-center gap-4 text-xl leading-tight">
            <span className="flex w-32 shrink-0 justify-center gap-1">
              {faces.map((face, i) => (
                <Die key={i} face={face} className="h-10 w-10" />
              ))}
            </span>
            {pick(text)}
          </li>
        ))}
      </ul>
    </div>
  );
};

/** Gives up some of its height while the room is paused and a banner needs the space. */
const TvShop: React.FC<{ pub: KaijuPublicState }> = ({ pub }) => (
  <section className="grid h-33 min-h-0 w-304 grid-cols-3 gap-4">
    {pub.offer.map((card) => (
      <OfferedCard key={card} card={card} pub={pub} />
    ))}
  </section>
);

const OfferedCard: React.FC<{ card: KaijuCardId; pub: KaijuPublicState }> = ({ card, pub }) => {
  const { pick } = useI18n();
  const buyer = pub.players.find((p) => p.playerId === pub.activeId);
  const shopping = pub.phase === 'shop' && buyer !== undefined;
  const available = shopping && kaijuCardObstacle(pub.players, buyer, card) === null;
  const { lasts } = KAIJU_CARDS[card];
  const Icon = cardIcon(card);
  return (
    <article
      className={`velvet-panel animate-card-deal flex items-center gap-4 px-4 ${available ? '!border-gold-bright shadow-[0_0_1.6rem_rgb(212_175_55/0.35)]' : ''} ${
        shopping && !available ? 'opacity-50' : ''
      }`}
    >
      <span className="flex w-15 shrink-0 flex-col items-center gap-2">
        <Icon className="h-9 w-9 text-gold-soft" strokeWidth={1.6} />
        <Price value={buyer ? kaijuPrice(buyer, card) : KAIJU_CARDS[card].cost} short={shopping && !available} className="h-9 w-15 text-xl" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline justify-between gap-2">
          <span className="title-display truncate text-xl text-ivory">{pick(cardName(card))}</span>
          <span className={`shrink-0 text-base ${lasts ? 'font-bold text-gold' : 'text-slate-400'}`}>{pick(lasts ? T.lasts : T.once)}</span>
        </span>
        <span className="mt-1 block text-lg leading-tight text-slate-100">{pick(cardEffect(card))}</span>
      </span>
    </article>
  );
};
