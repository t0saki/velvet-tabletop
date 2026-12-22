import React from 'react';
import { ArrowRight } from 'lucide-react';
import type { LocalizedText } from '../../../shared/types/common.js';
import type { PlayerSeat } from '../../../shared/types.js';
import {
  MONOPOLY_TILES,
  minBidOf,
  ownedTiles,
  type MonopolyPlayerPublic,
  type MonopolyPublicState,
} from '../../../shared/types/monopoly.js';
import { useI18n } from '../../i18n/useI18n.js';
import { MatchEndActions } from '../../ui/MatchEndActions.js';
import { TvPlay } from '../../ui/PlayLayout.js';
import type { MonopolyProps } from '../MonopolyView.js';
import { Points } from '../../ui/results.js';
import { useSeats, type SeatOf } from '../../ui/useSeats.js';
import { DeedCard } from './Deed.js';
import { DeedChip, Die, PLAYER_COLORS, Piece } from './look.js';
import { T, cardText, eventText, newsText, yen, type NameOf } from './text.js';
import { TvBoard } from './TvBoard.js';
import type { Stage } from './useStage.js';

/** The one line above the board. */
function headlineOf(pub: MonopolyPublicState, stage: Stage, nameOf: NameOf): LocalizedText {
  const active = pub.players.find((p) => p.playerId === pub.activePlayerId)!;
  const name = nameOf(active.playerId);
  if (stage.motion) {
    const [a, b] = pub.roll!.dice;
    return stage.motion === 'dice' ? T.rolling(name) : T.rolled(name, a + b);
  }
  switch (pub.phase) {
    case 'roll':
      return active.inJail ? T.jailTurn(name, active.jailTurns + 1) : pub.rollAgain ? T.again(name) : T.turnOf(name);
    case 'buy':
      return T.deciding(name, MONOPOLY_TILES[active.position].name);
    case 'auction':
      return T.auctionOf(MONOPOLY_TILES[pub.auction!.tile].name);
    case 'offer': {
      const { fromId, toId, tile, price } = pub.offer!;
      return T.offerFor(nameOf(fromId), nameOf(toId), MONOPOLY_TILES[tile].name, price);
    }
    case 'debt':
      return T.selling(name, pub.debt!.amount - active.cash);
    case 'show':
      return newsText(pub.log.at(-1)!, nameOf);
    case 'game_over':
      return T.wins(pub.rankings!.filter((r) => r.place === 1).map((r) => nameOf(r.playerId)));
  }
}

export const TvTable: React.FC<MonopolyProps> = ({ room, pub, isHost, onEmit, stage }) => {
  const { pick } = useI18n();
  const { seatOf, nameOf } = useSeats(room);
  const over = pub.phase === 'game_over';
  const title = over ? T.results : T.round(pub.round, pub.maxRounds);
  const extras = over ? [] : [T.pot(stage.shown.pot), ...(pub.partyTurboRent ? [T.turbo] : [])];

  return (
    <TvPlay
      title={[title, ...extras].map(pick).join(' · ')}
      // One line at any length, so the board never jumps; the middle of the board has the full text.
      headline={<span className="block truncate">{pick(headlineOf(pub, stage, nameOf))}</span>}
      deadline={stage.motion || pub.phase === 'show' ? undefined : pub.phaseDeadline}
      paused={room.status === 'paused'}
    >
      {over ? (
        <div className="flex h-full flex-col gap-5">
          <Places pub={pub} seatOf={seatOf} />
          <MatchEndActions isHost={isHost} onEmit={onEmit} />
        </div>
      ) : (
        <div className="grid h-full grid-cols-[minmax(0,1fr)_19rem] grid-rows-[minmax(0,1fr)] gap-4">
          <TvBoard pub={stage.shown} stage={stage} lit={stage.motion ? null : tileInPlay(pub)} seatOf={seatOf}>
            <Centre pub={pub} stage={stage} seatOf={seatOf} nameOf={nameOf} />
          </TvBoard>
          <Side pub={stage.shown} seatOf={seatOf} nameOf={nameOf} />
        </div>
      )}
    </TvPlay>
  );
};

function tileInPlay(pub: MonopolyPublicState): number | null {
  if (pub.auction) return pub.auction.tile;
  if (pub.offer) return pub.offer.tile;
  if (pub.phase === 'buy') return pub.players.find((p) => p.playerId === pub.activePlayerId)!.position;
  const last = pub.log.at(-1);
  return last && 'tile' in last && pub.phase === 'show' ? last.tile : null;
}

const Centre: React.FC<{ pub: MonopolyPublicState; stage: Stage; seatOf: SeatOf; nameOf: NameOf }> = ({
  pub,
  stage,
  seatOf,
  nameOf,
}) => {
  const { pick } = useI18n();
  const box = 'flex h-full flex-col items-center justify-center gap-4 px-6 text-center';
  const dice = (size: string) =>
    stage.dice && (
      <div className="flex gap-4">
        {stage.dice.map((face, i) => (
          <span key={i} className={stage.motion === 'dice' ? 'animate-dice-tumble' : ''}>
            <Die face={face} className={size} />
          </span>
        ))}
      </div>
    );

  if (stage.motion === 'card' && pub.card) return <div className={box}><CardFace pub={pub} /></div>;
  if (stage.motion) return <div className={box}>{dice('h-28 w-28')}</div>;

  const { auction, offer } = pub;
  const active = pub.players.find((p) => p.playerId === pub.activePlayerId)!;
  if (auction) {
    const leader = auction.leaderId && pub.players.find((p) => p.playerId === auction.leaderId);
    const need = minBidOf(auction);
    const others = pub.players.filter(
      (p) => p.playerId !== auction.leaderId && !auction.outIds.includes(p.playerId) && p.cash >= need,
    );
    return (
      <div className="grid h-full grid-cols-[17rem_1fr] items-center gap-6 px-6">
        <div className="text-[1rem]">
          <DeedCard pub={pub} index={auction.tile} nameOf={nameOf} />
        </div>
        <div className="flex min-w-0 flex-col items-center gap-2 text-center">
          <p className="text-xl text-slate-200">{pick(leader ? T.highestBid : T.openingBid)}</p>
          <p key={auction.highestBid} className="animate-card-deal title-display text-7xl leading-none tabular-nums text-gold-bright">
            {yen(leader ? auction.highestBid : auction.minBid)}
          </p>
          {leader ? (
            <p className="flex max-w-full items-center gap-3 text-2xl font-bold text-ivory">
              <Piece seat={seatOf(leader.playerId)} color={leader.color} className="h-12 w-12" />
              <span className="truncate">{nameOf(leader.playerId)}</span>
            </p>
          ) : (
            <p className="text-2xl text-slate-200">{pick(T.bidOnPhone)}</p>
          )}
          <div className="mt-3 flex min-h-12 flex-wrap items-center justify-center gap-2 text-base text-slate-300">
            {others.length > 0 && <span>{pick(T.stillIn)}</span>}
            {others.map((p) => (
              <Piece key={p.playerId} seat={seatOf(p.playerId)} color={p.color} className="h-9 w-9" />
            ))}
          </div>
        </div>
      </div>
    );
  }
  if (offer) {
    return (
      <div className="grid h-full grid-cols-[17rem_1fr] items-center gap-6 px-6">
        <div className="text-[1rem]">
          <DeedCard pub={pub} index={offer.tile} nameOf={nameOf} buyerId={offer.fromId} />
        </div>
        <div className="flex flex-col items-center gap-4">
          <p className="title-display text-7xl leading-none tabular-nums text-gold-bright">{yen(offer.price)}</p>
          <p className="flex items-center gap-4">
            {[offer.fromId, offer.toId].map((id, i) => (
              <React.Fragment key={id}>
                {i > 0 && <ArrowRight className="h-9 w-9 text-gold" />}
                <Piece seat={seatOf(id)} color={pub.players.find((p) => p.playerId === id)!.color} className="h-20 w-20" />
              </React.Fragment>
            ))}
          </p>
          <p className="text-center text-2xl text-slate-200">{pick(T.waitAnswer(nameOf(offer.toId)))}</p>
        </div>
      </div>
    );
  }
  if (pub.phase === 'buy') {
    return (
      <div className="grid h-full grid-cols-[1fr_17rem] items-center gap-6 px-6">
        <div className="flex flex-col items-center gap-4">
          {dice('h-20 w-20')}
          <Piece seat={seatOf(active.playerId)} color={active.color} className="h-24 w-24" />
        </div>
        <div className="text-[1rem]">
          <DeedCard pub={pub} index={active.position} nameOf={nameOf} buyerId={active.playerId} />
        </div>
      </div>
    );
  }
  return (
    <div className={`grid h-full items-center gap-6 px-6 ${stage.dice ? 'grid-cols-[11rem_1fr]' : 'justify-center'}`}>
      {stage.dice && <div className="flex justify-center">{dice('h-18 w-18')}</div>}
      {pub.card && pub.phase === 'show' ? (
        <CardFace pub={pub} />
      ) : (
        <ol className="space-y-3 text-left">
          {pub.log.slice(-4).map((e, i, all) => (
            <li
              key={e.seq}
              className={`animate-card-deal leading-snug ${i === all.length - 1 ? 'text-2xl font-bold text-ivory' : 'text-lg text-slate-300'}`}
            >
              {pick(eventText(e, nameOf))}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
};

const CardFace: React.FC<{ pub: MonopolyPublicState }> = ({ pub }) => {
  const { pick } = useI18n();
  const card = pub.card!;
  return (
    <div
      key={pub.roll?.seq}
      className="animate-flip-in mx-auto flex min-h-56 w-full max-w-md flex-col items-center justify-center gap-3 rounded-2xl border-2 border-gold bg-paper px-8 py-6 text-center text-ink"
    >
      <p className="text-lg font-bold">{pick(MONOPOLY_TILES.find((t) => t.kind === card.deck)!.name)}</p>
      <p className="title-display text-3xl leading-snug">{pick(cardText(card))}</p>
    </div>
  );
};

const ROOMY_UP_TO = 6;

const Side: React.FC<{ pub: MonopolyPublicState; seatOf: SeatOf; nameOf: NameOf }> = ({ pub, seatOf, nameOf }) => {
  const { pick } = useI18n();
  const roomy = pub.players.length <= ROOMY_UP_TO;
  return (
    <div className="velvet-panel flex min-h-0 flex-col overflow-hidden px-3 py-2">
      <ol className={`flex min-h-0 flex-col ${roomy ? 'gap-1.5' : 'flex-1 justify-between'}`}>
        {pub.players.map((p) => (
          <SideRow key={p.playerId} p={p} pub={pub} seat={seatOf(p.playerId)} roomy={roomy} />
        ))}
      </ol>
      {roomy && (
        <ol className="mt-3 min-h-0 flex-1 space-y-1.5 overflow-hidden border-t border-gold/25 px-2 pt-3 [mask-image:linear-gradient(black_80%,transparent)] text-base leading-snug text-slate-300">
          {pub.log
            .slice()
            .reverse()
            .map((e) => (
              <li key={e.seq}>{pick(eventText(e, nameOf))}</li>
            ))}
        </ol>
      )}
    </div>
  );
};

const SideRow: React.FC<{ p: MonopolyPlayerPublic; pub: MonopolyPublicState; seat: PlayerSeat | undefined; roomy: boolean }> = ({
  p,
  pub,
  seat,
  roomy,
}) => {
  const { pick } = useI18n();
  const active = p.playerId === pub.activePlayerId;
  const isOut = p.outPlace !== undefined;
  const status = isOut ? T.out(p.outPlace!) : p.inJail ? T.inJail : p.away ? T.away : null;
  return (
    <li
      className={`flex min-h-0 items-center gap-2 rounded-xl border-l-4 px-2 ${roomy ? 'py-2' : 'py-0.5'} ${
        active ? 'bg-gold/15 ring-1 ring-gold' : ''
      } ${isOut ? 'opacity-45' : ''}`}
      style={{ borderColor: PLAYER_COLORS[p.color] }}
    >
      <Piece seat={seat} color={p.color} className={roomy ? 'h-11 w-11' : 'h-9 w-9'} />
      <div className="min-w-0 flex-1">
        <p className="flex items-baseline justify-between gap-2">
          <span className="min-w-0 truncate text-base font-bold text-ivory">{seat?.name}</span>
          <span className="text-xl leading-tight font-black tabular-nums text-gold-soft">{isOut ? '' : yen(p.cash)}</span>
        </p>
        <p className="flex min-h-[1.1rem] items-center justify-between gap-2">
          <span className="flex min-w-0 flex-wrap gap-[0.15rem]">
            {ownedTiles(pub.properties, p.playerId).map((t) => (
              <DeedChip key={t.index} tile={t} holding={pub.properties[t.index]} className="h-[1rem] w-[1rem] text-[0.8rem]" />
            ))}
          </span>
          {status && <span className="shrink-0 text-[0.9rem] text-amber-200">{pick(status)}</span>}
        </p>
      </div>
    </li>
  );
};

const Places: React.FC<{ pub: MonopolyPublicState; seatOf: SeatOf }> = ({ pub, seatOf }) => {
  const { pick } = useI18n();
  const rankings = pub.rankings ?? [];
  const colorOf = (id: string) => pub.players.find((p) => p.playerId === id)!.color;
  const [winner, ...rest] = rankings;
  if (!winner) return null;
  return (
    <div className="grid min-h-0 flex-1 grid-cols-[18rem_1fr] items-center gap-6">
      <div className="flex flex-col items-center gap-3 text-center">
        <Piece seat={seatOf(winner.playerId)} color={colorOf(winner.playerId)} className="h-48 w-48" />
        <p className="title-display max-w-full truncate text-4xl text-gold-soft">{seatOf(winner.playerId)?.name}</p>
        <p className="title-display text-5xl tabular-nums text-ivory">{yen(winner.netWorth)}</p>
        <p className="text-lg text-slate-200">{pick(T.summary(winner.properties, winner.rentCollected))}</p>
        <Points value={winner.points} className="text-xl" />
      </div>
      <ol
        className="grid auto-cols-fr grid-flow-col content-center gap-x-5 gap-y-3"
        style={{ gridTemplateRows: `repeat(${Math.min(5, rest.length)}, auto)` }}
      >
        {rest.map((r) => (
          <li key={r.playerId} className="velvet-panel flex min-h-20 items-center gap-3 px-4">
            <span className="title-display w-8 text-center text-2xl text-gold-soft">{r.place}</span>
            <Piece seat={seatOf(r.playerId)} color={colorOf(r.playerId)} className="h-12 w-12" />
            <div className="min-w-0 flex-1">
              <p className="flex items-baseline justify-between gap-2">
                <span className="min-w-0 truncate text-xl font-bold">{seatOf(r.playerId)?.name}</span>
                <span className="text-xl font-black tabular-nums">{r.bankrupt ? pick(T.bankrupt) : yen(r.netWorth)}</span>
              </p>
              <p className="flex justify-between gap-2 text-base text-slate-300">
                <span className="truncate">{pick(T.summary(r.properties, r.rentCollected))}</span>
                <Points value={r.points} className="shrink-0" />
              </p>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
};
