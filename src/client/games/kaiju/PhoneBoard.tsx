import React from 'react';
import {
  KAIJU_CARDS,
  KAIJU_RULES,
  kaijuHarbourOpen,
  kaijuPrice,
  type KaijuPlace,
  type KaijuPlayer,
  type KaijuPublicState,
} from '../../../shared/types/kaiju.js';
import { useI18n } from '../../i18n/useI18n.js';
import { Face } from '../../ui/Face.js';
import type { SeatOf } from '../../ui/useSeats.js';
import { CardLine, CardSeal, Price } from './Card.js';
import { AnyDie, Die, dieCounts, showsKept } from './Dice.js';
import { Monster } from './Monster.js';
import { Skyline } from './Scenery.js';
import { APPEAR_AFTER, SHAKE } from './motion.js';
import { FloatingChange, HoldHint, PlayerStats, Stat } from './Stats.js';
import { DICE_HELP, PLACE_NAMES, T } from './text.js';

interface BoardProps {
  pub: KaijuPublicState;
  me: string | undefined;
  seatOf: SeatOf;
  onOpen: (playerId: string) => void;
}

/** Who is where: the city on top, everybody else below it. */
export const Board: React.FC<BoardProps> = (props) => {
  const { pub } = props;
  const outside = pub.players.filter((p) => p.place === null);
  return (
    <>
      <section className={`grid gap-2 ${kaijuHarbourOpen(pub.players) ? 'grid-cols-2' : ''}`}>
        <Place place="city" {...props} />
        {kaijuHarbourOpen(pub.players) && <Place place="harbour" {...props} />}
      </section>
      <ul className="grid grid-cols-2 gap-2">
        {outside.map((p) => (
          <li key={p.playerId}>
            <PlayerCard player={p} {...props} />
          </li>
        ))}
      </ul>
    </>
  );
};

const Place: React.FC<BoardProps & { place: KaijuPlace }> = ({ place, ...props }) => {
  const { pick } = useI18n();
  const occupant = props.pub.players.find((p) => p.place === place);
  return (
    <div className="relative overflow-hidden rounded-2xl border border-gold/50 bg-panel p-1.5 pt-7">
      <Skyline place={place} className="absolute inset-x-0 top-0 h-16 w-full opacity-70" />
      <p className="absolute inset-x-2.5 top-1 flex items-baseline justify-between gap-1">
        <span className="title-display text-sm whitespace-nowrap text-gold-soft">{pick(PLACE_NAMES[place])}</span>
        <HoldHint className="text-2xs" />
      </p>
      <div className="relative">
        {occupant ? (
          <PlayerCard player={occupant} {...props} />
        ) : (
          <p className="flex h-19 items-center justify-center rounded-xl border border-dashed border-white/25 bg-ink/60 text-sm text-slate-300">
            {pick(T.empty)}
          </p>
        )}
      </div>
    </div>
  );
};

const PlayerCard: React.FC<BoardProps & { player: KaijuPlayer }> = ({ player, pub, me, seatOf, onOpen }) => {
  const { pick } = useI18n();
  const { playerId: id, status } = player;
  const change = pub.beat?.changes[id];
  const active = pub.activeId === id;
  const isHurt = (change?.life ?? 0) < 0;
  return (
    <button
      type="button"
      onClick={() => onOpen(id)}
      className={`relative block h-19 w-full rounded-xl border bg-panel/90 p-1.5 text-left ${active ? 'border-gold-bright' : 'border-white/10'} ${
        status === 'up' ? '' : 'opacity-60'
      }`}
    >
      <span className="flex items-center gap-1.5">
        <span key={isHurt ? pub.beat?.no : 'calm'} style={isHurt ? { animation: SHAKE } : undefined}>
          <Monster id={player.monster} className={`h-10 w-10 rounded-lg border-2 ${status === 'up' ? '' : 'grayscale'}`} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5">
            <Face seat={seatOf(id)} className="h-4.5 w-4.5 max-[359px]:hidden" />
            <span className={`truncate text-xs font-bold ${id === me ? 'text-gold-soft' : 'text-ivory'}`}>
              {id === me ? pick(T.you) : seatOf(id)?.name}
            </span>
          </span>
          <span className="mt-1 flex h-4.5 gap-1 overflow-hidden">
            {player.cards.map((card) => (
              <CardSeal key={card} card={card} className="h-4.5 w-4.5" />
            ))}
          </span>
        </span>
      </span>
      <span className="mt-0.5 flex items-center justify-between pr-1 pl-0.5 text-sm">
        {status === 'up' ? (
          <PlayerStats player={player} />
        ) : (
          <>
            <span className="text-xs font-bold text-rose-200">{pick(status === 'down' ? T.down : T.out)}</span>
            <Stat stat="fame" value={player.fame} />
          </>
        )}
      </span>
      <FloatingChange key={pub.beat?.no} change={change} className="absolute top-0.5 -left-0.5 text-sm" />
    </button>
  );
};

/** The dice of whoever is playing, for everybody who is not. */
export const TableDice: React.FC<{ pub: KaijuPublicState; text: string; warning: string | null }> = ({ pub, text, warning }) => {
  const settled = pub.phase === 'decide' || pub.phase === 'landed';
  return (
    <section className="velvet-panel px-3 py-3 text-center">
      <div className="flex items-center justify-center gap-1.5">
        {pub.dice.map((face, i) => (
          <span
            key={i}
            className={`rounded-[22%] transition ${showsKept(pub, i) ? 'ring-2 ring-gold-bright' : ''} ${
              pub.phase !== 'resolve' || dieCounts(face, pub.dice, pub.beat) ? '' : 'opacity-30'
            }`}
          >
            <AnyDie face={face} index={i} className={pub.dice.length > KAIJU_RULES.dice ? 'h-8 w-8' : 'h-9 w-9'} />
          </span>
        ))}
      </div>
      <div key={`${pub.turn}-${pub.rollsMade}-${settled}`} style={settled ? { animation: APPEAR_AFTER(pub.dice.length) } : undefined}>
        <p className="mt-2 text-sm leading-tight font-bold text-balance text-ivory">{text}</p>
        {warning && <p className="mt-1 text-sm leading-tight font-bold text-rose-300">{warning}</p>}
      </div>
    </section>
  );
};

export const Offer: React.FC<{ pub: KaijuPublicState; buyer: KaijuPlayer | undefined }> = ({ pub, buyer }) => {
  const { pick } = useI18n();
  return (
    <section className="velvet-panel space-y-2 px-3 py-3">
      <h3 className="text-xs font-bold text-gold">{pick(T.shopTitle)}</h3>
      {pub.offer.map((card) => {
        const cost = buyer ? kaijuPrice(buyer, card) : KAIJU_CARDS[card].cost;
        return (
          <div key={card} className="flex items-center gap-2.5">
            <Price value={cost} short={buyer !== undefined && buyer.energy < cost} className="h-8 w-10 text-sm" />
            <CardLine card={card} />
          </div>
        );
      })}
    </section>
  );
};

export const DiceHelp: React.FC<{ goal?: boolean }> = ({ goal = false }) => {
  const { pick } = useI18n();
  return (
    <section className="velvet-panel space-y-2 px-3 py-3">
      <h3 className="flex justify-between gap-2 text-xs font-bold text-gold">
        <span>{pick(T.howDice)}</span>
        {goal && <span>{pick(T.goal)}</span>}
      </h3>
      {DICE_HELP.map(({ faces, text }) => (
        <p key={text.en} className="flex items-center gap-2.5 text-xs leading-snug text-slate-200">
          <span className="flex w-17 shrink-0 justify-center gap-0.5">
            {faces.map((face, i) => (
              <Die key={i} face={face} className="h-5.5 w-5.5" />
            ))}
          </span>
          {pick(text)}
        </p>
      ))}
    </section>
  );
};

export const OwnedCards: React.FC<{ player: KaijuPlayer }> = ({ player }) => {
  const { pick } = useI18n();
  if (player.cards.length === 0) return <p className="py-4 text-center text-sm text-slate-300">{pick(T.noCards)}</p>;
  return (
    <ul className="space-y-3 pb-2">
      {player.cards.map((card) => (
        <li key={card} className="flex items-center gap-3">
          <CardSeal card={card} className="h-10 w-10" />
          <CardLine card={card} />
        </li>
      ))}
    </ul>
  );
};

