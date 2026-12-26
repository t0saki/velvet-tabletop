import React from 'react';
import { Check } from 'lucide-react';
import {
  KAIJU_RULES,
  kaijuHarbourOpen,
  type KaijuPlace,
  type KaijuPlayer,
  type KaijuPublicState,
} from '../../../shared/types/kaiju.js';
import { useI18n } from '../../i18n/useI18n.js';
import { Face } from '../../ui/Face.js';
import type { SeatOf } from '../../ui/useSeats.js';
import { CardSeal } from './Card.js';
import { cardEffect, cardIcon, cardName } from './cards.js';
import { AnyDie, ClawMarks, dieCounts, showsKept } from './Dice.js';
import { Monster } from './Monster.js';
import { APPEAR_AFTER, POUNCE, SHAKE, SLASH } from './motion.js';
import { Moon, Skyline } from './Scenery.js';
import { FloatingChange, HoldHint, Stat } from './Stats.js';
import { PLACE_NAMES, T, lateNote, outcomeText } from './text.js';

/**
 * The stage, in rem: numbers stay at the players' places on both sides, while the monsters walk into
 * the city in the middle and out again.
 */
const STAGE = { width: 76, height: 24.6 };
const SEAT = { width: 20, height: 7.95, gap: 0.37 };
const CENTRE = { left: 21, width: 34, height: 15.4 };
const HARBOUR_WIDTH = 15.4;
const PORTRAIT = 7;

interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

const rem = ({ left, top, width, height }: Box): React.CSSProperties => ({
  left: `${left}rem`,
  top: `${top}rem`,
  width: `${width}rem`,
  height: `${height}rem`,
});

/** Turn order runs clockwise: up the left side, then down the right one. */
function seatBox(index: number, players: number): Box & { side: 'left' | 'right' } {
  const onLeft = Math.ceil(players / 2);
  const side = index < onLeft ? 'left' : 'right';
  const inColumn = side === 'left' ? onLeft : players - onLeft;
  const row = side === 'left' ? onLeft - 1 - index : index - onLeft;
  const used = inColumn * SEAT.height + (inColumn - 1) * SEAT.gap;
  return {
    side,
    left: side === 'left' ? 0 : STAGE.width - SEAT.width,
    top: (STAGE.height - used) / 2 + row * (SEAT.height + SEAT.gap),
    width: SEAT.width,
    height: SEAT.height,
  };
}

function placeBox(place: KaijuPlace, harbourOpen: boolean): Box {
  const cityWidth = harbourOpen ? CENTRE.width - HARBOUR_WIDTH - 0.6 : CENTRE.width;
  return {
    left: place === 'city' ? CENTRE.left : CENTRE.left + cityWidth + 0.6,
    top: 0,
    width: place === 'city' ? cityWidth : HARBOUR_WIDTH,
    height: CENTRE.height,
  };
}

/** Where a monster stands right now: in front of the city, or beside its player's numbers. */
function figureBox(player: KaijuPlayer, index: number, players: number, harbourOpen: boolean): Box {
  if (player.place) {
    const at = placeBox(player.place, harbourOpen);
    const size = player.place === 'city' ? 11.4 : 10.2;
    return { left: at.left + (at.width - size) / 2, top: at.height - size - 1.3, width: size, height: size };
  }
  const seat = seatBox(index, players);
  const inset = (SEAT.height - PORTRAIT) / 2;
  const left = seat.side === 'left' ? seat.left + seat.width - PORTRAIT - inset : seat.left + inset;
  return { left, top: seat.top + inset, width: PORTRAIT, height: PORTRAIT };
}

interface ArenaProps {
  pub: KaijuPublicState;
  seatOf: SeatOf;
  nameOf: (id: string | null | undefined) => string;
}

export const TvArena: React.FC<ArenaProps> = ({ pub, seatOf, nameOf }) => {
  const harbourOpen = kaijuHarbourOpen(pub.players);
  const count = pub.players.length;
  return (
    <div className="relative shrink-0" style={{ width: `${STAGE.width}rem`, height: `${STAGE.height}rem` }}>
      <PlaceScene place="city" box={placeBox('city', harbourOpen)} pub={pub} />
      {harbourOpen && <PlaceScene place="harbour" box={placeBox('harbour', harbourOpen)} pub={pub} />}
      {pub.players.map((player, i) => (
        <Seat key={player.playerId} player={player} box={seatBox(i, count)} pub={pub} seatOf={seatOf} />
      ))}
      {pub.players.map((player, i) => (
        <Figure key={player.playerId} player={player} box={figureBox(player, i, count, harbourOpen)} pub={pub} seatOf={seatOf} />
      ))}
      <div
        className="absolute flex flex-col items-center justify-center gap-2"
        style={rem({ left: CENTRE.left, top: CENTRE.height + 0.4, width: CENTRE.width, height: STAGE.height - CENTRE.height - 0.4 })}
      >
        <CentreStage pub={pub} nameOf={nameOf} />
      </div>
    </div>
  );
};

const PlaceScene: React.FC<{ place: KaijuPlace; box: Box; pub: KaijuPublicState }> = ({ place, box, pub }) => {
  const { pick } = useI18n();
  const occupied = pub.players.some((p) => p.place === place);
  return (
    <section
      className={`absolute overflow-hidden rounded-3xl border-2 bg-[linear-gradient(#0c1424,#22304a)] ${occupied ? 'border-gold' : 'border-gold/35'}`}
      style={rem(box)}
    >
      {place === 'city' && (
        <Moon progress={(pub.round - 1) / KAIJU_RULES.lastRound} className="absolute top-11 right-2.5 h-10 w-10" />
      )}
      <Skyline place={place} className="absolute inset-x-0 bottom-0 h-[11rem] w-full" />
      <header className="absolute inset-x-4 top-2 flex items-baseline justify-between">
        <span className="title-display text-2xl text-gold-soft">{pick(PLACE_NAMES[place])}</span>
        <HoldHint className="text-base" />
      </header>
    </section>
  );
};

const Seat: React.FC<{ player: KaijuPlayer; box: Box & { side: 'left' | 'right' }; pub: KaijuPublicState; seatOf: SeatOf }> = ({
  player,
  box,
  pub,
  seatOf,
}) => {
  const { pick } = useI18n();
  const seat = seatOf(player.playerId);
  const active = pub.activeId === player.playerId;
  const look = active ? 'border-gold-bright bg-panel shadow-[0_0_1.8rem_rgb(212_175_55/0.4)]' : 'border-white/12 bg-panel/85';
  return (
    <section
      className={`absolute flex items-stretch rounded-3xl border-2 ${box.side === 'right' ? 'flex-row-reverse' : ''} ${look} ${player.status === 'out' ? 'opacity-45' : ''}`}
      style={rem(box)}
    >
      <div className="flex min-w-0 flex-1 flex-col justify-between px-3.5 py-2">
        <p className="flex items-center gap-2">
          <Face seat={seat} className="h-8 w-8" />
          <span className="min-w-0 truncate text-lg font-bold text-ivory">{seat?.name}</span>
        </p>
        {player.status === 'up' ? (
          <p className="title-display flex items-center gap-4 text-4xl leading-none">
            <Stat stat="life" value={player.life} />
            <Stat stat="fame" value={player.fame} />
          </p>
        ) : (
          <p className="flex items-center gap-3 leading-tight">
            <span className="title-display text-2xl text-rose-300">{pick(player.status === 'down' ? T.down : T.out)}</span>
            <Stat stat="fame" value={player.fame} className="title-display text-3xl" />
          </p>
        )}
        <p className="flex h-7 items-center gap-1.5">
          <Stat stat="energy" value={player.energy} className="mr-1 text-xl" />
          {player.cards.slice(0, SEALS).map((card) => (
            <CardSeal key={card} card={card} className="h-6 w-6" />
          ))}
          {player.cards.length > SEALS && <span className="text-base font-bold text-gold-soft">+{player.cards.length - SEALS}</span>}
        </p>
        <FameBar fame={player.fame} />
      </div>
      <div className="flex w-[7.5rem] shrink-0 items-center justify-center">
        {player.place && <span className="title-display text-xl text-gold/70">{pick(PLACE_NAMES[player.place])}</span>}
      </div>
    </section>
  );
};

const SEALS = 3;

/** How far it still is to the fame that wins the match. */
const FameBar: React.FC<{ fame: number }> = ({ fame }) => (
  <span className="block h-1.5 overflow-hidden rounded-full bg-white/12" aria-hidden>
    <span
      className="block h-full rounded-full bg-gold transition-[width] duration-700"
      style={{ width: `${Math.min(1, fame / KAIJU_RULES.fameToWin) * 100}%` }}
    />
  </span>
);

const Figure: React.FC<{ player: KaijuPlayer; box: Box; pub: KaijuPublicState; seatOf: SeatOf }> = ({ player, box, pub, seatOf }) => {
  const { playerId: id, place, status } = player;
  const { beat } = pub;
  const change = beat?.changes[id];
  const isHurt = (change?.life ?? 0) < 0;
  const clawing = beat?.kind === 'claws';
  const attacks = clawing && beat.actorId === id;
  const animation = isHurt ? SHAKE : attacks ? POUNCE : undefined;
  const asked = pub.flight?.askedIds.includes(id);
  const answered = pub.flight?.answeredIds.includes(id);
  return (
    <div className="absolute z-10 transition-all duration-700 ease-in-out" style={rem(box)}>
      <div key={animation ? `move-${beat?.no}` : 'calm'} className="relative h-full w-full" style={{ animation }}>
        <Monster
          id={player.monster}
          className={`h-full w-full rounded-3xl border-4 shadow-2xl transition duration-500 ${status === 'up' ? '' : 'translate-y-2 -rotate-12 opacity-60 grayscale'}`}
        />
        {clawing && isHurt && !attacks && <ClawMarks className="absolute inset-[6%] h-[88%] w-[88%]" style={{ animation: SLASH, rotate: '18deg' }} />}
      </div>
      {asked && (
        <span className="title-display absolute top-4 -right-6 flex h-13 w-13 items-center justify-center rounded-full border-2 border-rose-300 bg-rose-900 text-3xl text-ivory shadow-lg">
          {answered ? <Check className="h-8 w-8" strokeWidth={3} /> : '?'}
        </span>
      )}
      {place && (
        <p className="absolute inset-x-0 -bottom-5 flex justify-center">
          <span className="flex max-w-[15rem] items-center gap-2 rounded-full border border-gold/60 bg-ink px-3 py-1">
            <Face seat={seatOf(id)} className="h-7 w-7" />
            <span className="truncate text-lg font-bold text-gold-soft">{seatOf(id)?.name}</span>
          </span>
        </p>
      )}
      <FloatingChange key={`change-${beat?.no}`} change={change} className="title-display absolute -inset-x-20 top-1 z-20 text-3xl" />
    </div>
  );
};

/** Longer lines than this would need a second row in the large size. */
const LONG_LINE = { zh: 24, en: 44 };

/** Below the city: the dice of this turn and what they would do, or the card that was just bought. */
const CentreStage: React.FC<{ pub: KaijuPublicState; nameOf: ArenaProps['nameOf'] }> = ({ pub, nameOf }) => {
  const { pick, lang } = useI18n();
  const bought = pub.phase === 'resolve' ? pub.beat?.card : undefined;
  if (bought) {
    const Icon = cardIcon(bought);
    return (
      <div className="animate-flip-in velvet-panel flex h-full w-full items-center gap-6 px-8">
        <Icon className="h-20 w-20 shrink-0 text-gold-soft" strokeWidth={1.3} />
        <div className="min-w-0">
          <p className="title-display text-4xl text-gold-soft">{pick(cardName(bought))}</p>
          <p className="mt-1 text-2xl leading-tight text-ivory">{pick(cardEffect(bought))}</p>
        </div>
      </div>
    );
  }
  const dice = pub.dice.length > 0 ? pub.dice : null;
  const settled = pub.phase === 'decide' || pub.phase === 'landed';
  const line = pick(stageLine(pub, nameOf));
  return (
    <>
      <div className="flex items-center justify-center gap-2.5">
        {dice
          ? dice.map((face, i) => {
              const counts = pub.phase !== 'resolve' || dieCounts(face, dice, pub.beat);
              return (
                <span
                  key={i}
                  className={`rounded-[22%] transition duration-200 ${showsKept(pub, i) ? '-translate-y-1.5 ring-4 ring-gold-bright' : ''} ${counts ? '' : 'opacity-25'}`}
                >
                  <AnyDie face={face} index={i} className={dice.length > 6 ? 'h-17 w-17' : 'h-19 w-19'} />
                </span>
              );
            })
          : Array.from({ length: KAIJU_RULES.dice }, (_, i) => (
              <span key={i} className="h-19 w-19 rounded-[22%] border-2 border-dashed border-white/20" />
            ))}
      </div>
      <p
        key={`${pub.turn}-${pub.rollsMade}-${settled}`}
        className={`title-display flex min-h-9 items-center text-center leading-tight text-gold-soft ${line.length > LONG_LINE[lang] ? 'text-xl' : 'text-2xl'}`}
        style={settled ? { animation: APPEAR_AFTER(pub.dice.length) } : undefined}
      >
        {line}
      </p>
    </>
  );
};

function stageLine(pub: KaijuPublicState, nameOf: ArenaProps['nameOf']) {
  if (pub.phase === 'decide' || pub.phase === 'landed') return outcomeText(pub, nameOf);
  if (pub.phase === 'flee') return T.fleeStakes(nameOf(pub.flight!.attackerId));
  if (pub.phase === 'shop') return T.hasEnergy(pub.players.find((p) => p.playerId === pub.activeId)?.energy ?? 0);
  return lateNote(pub);
}
