import React, { useEffect, useState } from 'react';
import type { LocalizedText } from '../../../shared/types/common.js';
import {
  MONOPOLY_TILES,
  isIn,
  minBidOf,
  ownedTiles,
  propertyAt,
  rentOf,
  type MonopolyPlayerPublic,
  type MonopolyPublicState,
} from '../../../shared/types/monopoly.js';
import { useI18n } from '../../i18n/useI18n.js';
import { ConfirmButton } from '../../ui/ConfirmButton.js';
import { MatchEndActions } from '../../ui/MatchEndActions.js';
import { PhonePlay } from '../../ui/PlayLayout.js';
import { Sheet } from '../../ui/Sheet.js';
import type { MonopolyProps } from '../MonopolyView.js';
import { Points } from '../../ui/results.js';
import { useSeats, type SeatOf } from '../../ui/useSeats.js';
import { BoardStrip } from './BoardStrip.js';
import { DeedCard } from './Deed.js';
import { DeedChip, Die, PLAYER_COLORS, Piece } from './look.js';
import { AnswerControls, BidControls, BuyControls, Guarded, RollControls, canBid, canDoExtra, type Act } from './PhoneControls.js';
import { BuildSheet, OfferSheet } from './PhoneSheets.js';
import { SellPicker, useSales } from './SellPicker.js';
import { T, cardText, eventText, newsText, yen, type NameOf } from './text.js';
import type { Stage } from './useStage.js';

type OpenSheet = { kind: 'build' | 'offer'; turn: number } | { kind: 'deed'; tile: number };

/** People have seen what else they may do by then. */
const HINT_ROUNDS = 3;

interface Dock {
  prompt: LocalizedText;
  /** A second, quieter line. */
  note?: LocalizedText | false;
  myTurn?: boolean;
  controls?: React.ReactNode;
}

export const PhoneTable: React.FC<MonopolyProps> = ({ room, pub, priv, isHost, onAction, onEmit, stage }) => {
  const { pick } = useI18n();
  const [sheet, setSheet] = useState<OpenSheet | null>(null);
  const [wasMyTurn, setWasMyTurn] = useState(false);
  const { seatOf, nameOf } = useSeats(room);
  const act: Act = (action) => void onAction({ ...action });

  const me = pub.players.find((p) => p.playerId === priv?.playerId);
  const active = pub.players.find((p) => p.playerId === pub.activePlayerId)!;
  const mine = me === active;
  const selling = useSales(pub, me);
  const over = pub.phase === 'game_over';

  // Any tap shows that somebody is holding this phone again, also one that only changes a choice.
  const isAway = Boolean(me?.away && isIn(me) && !over && room.status === 'playing');
  useEffect(() => {
    if (!isAway) return;
    const comeBack = () => void onAction({ type: 'back' });
    document.addEventListener('click', comeBack, { capture: true });
    return () => document.removeEventListener('click', comeBack, { capture: true });
  }, [isAway, onAction]);

  const decide = (): Dock => {
    const name = nameOf(active.playerId);
    if (stage.motion) {
      const [a, b] = pub.roll!.dice;
      return { prompt: stage.motion === 'dice' ? T.rolling(name) : T.rolled(name, a + b) };
    }
    if (me && !isIn(me) && !over) return { prompt: T.outWatch };
    switch (pub.phase) {
      case 'roll':
        if (!mine) return { prompt: T.waitRoll(name) };
        return {
          myTurn: true,
          prompt: me.inJail ? T.yourJail(me.jailTurns + 1) : pub.rollAgain ? T.yourAgain : T.yourRoll,
          note: pub.round <= HINT_ROUNDS && canDoExtra(pub, me) && T.yourExtra,
          controls: (
            <RollControls
              pub={pub}
              me={me}
              act={act}
              onBuild={() => setSheet({ kind: 'build', turn: pub.turn })}
              onOffer={() => setSheet({ kind: 'offer', turn: pub.turn })}
            />
          ),
        };
      case 'buy': {
        if (!mine) return { prompt: T.waitBuy(name) };
        const tile = propertyAt(me.position)!;
        return {
          myTurn: true,
          prompt: T.youBuy(tile.name),
          note: T.leftAfter(me.cash - tile.price),
          controls: <BuyControls pub={pub} tile={tile} act={act} />,
        };
      }
      case 'auction': {
        const { leaderId, outIds, highestBid } = pub.auction!;
        const need = minBidOf(pub.auction!);
        if (!me) return { prompt: leaderId ? T.highest(nameOf(leaderId)) : T.noBid };
        if (leaderId === me.playerId) return { prompt: T.youLead(highestBid) };
        if (canBid(pub, me)) {
          return { myTurn: true, prompt: T.bidNow(need), controls: <BidControls pub={pub} me={me} act={act} /> };
        }
        return { prompt: outIds.includes(me.playerId) && me.cash >= need ? T.youLeft : T.tooPoor(need) };
      }
      case 'offer': {
        const { fromId, toId, tile, price } = pub.offer!;
        if (toId !== me?.playerId) return { prompt: T.waitAnswer(nameOf(toId)) };
        return {
          myTurn: true,
          prompt: T.answerNow(nameOf(fromId), price, MONOPOLY_TILES[tile].name),
          controls: <AnswerControls pub={pub} act={act} />,
        };
      }
      case 'debt':
        if (!mine) return { prompt: T.selling(name, pub.debt!.amount - active.cash) };
        return {
          myTurn: true,
          prompt: selling.missing > 0 ? T.owe(selling.missing) : T.oweCovered,
          controls: (
            <ConfirmButton
              // Changing the choice takes back a first tap.
              key={selling.sum}
              disabled={selling.missing > 0}
              onConfirm={() => act({ type: 'sell', turn: pub.turn, sales: selling.sales })}
              prompt={pick(T.sellSure)}
              className="btn-gold min-h-13 w-full px-2 text-base"
              armedClassName="btn-gold min-h-13 w-full px-2 text-base ring-4 ring-gold/50"
            >
              {pick(T.sellAndPay(selling.sum))}
            </ConfirmButton>
          ),
        };
      case 'show':
        return { prompt: newsText(pub.log.at(-1)!, nameOf) };
      case 'game_over': {
        const result = pub.rankings?.find((r) => r.playerId === me?.playerId);
        const winners = pub.rankings!.filter((r) => r.place === 1).map((r) => nameOf(r.playerId));
        return {
          prompt: !result ? T.wins(winners) : result.place === 1 ? T.youWin : T.yourPlace(result.place),
          controls: <MatchEndActions isHost={isHost} onEmit={onEmit} />,
        };
      }
    }
  };

  const dock = decide();
  const myTurn = Boolean(dock.myTurn);
  if (myTurn !== wasMyTurn) {
    setWasMyTurn(myTurn);
    // Whatever was being looked at must not cover the decision.
    if (myTurn) setSheet(null);
  }
  const aboutProperty =
    !stage.motion && (pub.phase === 'buy' || pub.phase === 'auction' || pub.phase === 'offer' || (pub.phase === 'debt' && mine));
  const lapsed = isAway && !dock.controls;
  const prompt = lapsed ? T.awayPrompt : dock.prompt;
  const controls = lapsed ? (
    <button type="button" className="btn-gold min-h-13 w-full text-base">
      {pick(T.back)}
    </button>
  ) : (
    dock.controls
  );
  // Another decision starts: a sheet that belonged to the last one goes away with it.
  const openSheet = sheet && (sheet.kind === 'deed' || (sheet.turn === pub.turn && mine)) ? sheet : null;
  const close = () => setSheet(null);
  const openDeed = (tile: number) => setSheet({ kind: 'deed', tile });

  return (
    <PhonePlay
      prompt={
        <>
          {pick(prompt)}
          {!lapsed && dock.note && <span className="block text-xs font-normal text-slate-300">{pick(dock.note)}</span>}
        </>
      }
      myTurn={myTurn}
      deadline={stage.motion || pub.phase === 'show' ? undefined : pub.phaseDeadline}
      paused={room.status === 'paused'}
      controls={
        controls && (
          // An auction interrupts people who were doing something else, so it waits a little longer.
          <Guarded key={`${lapsed}-${pub.turn}`} ms={pub.auction ? 900 : 600}>
            {controls}
          </Guarded>
        )
      }
    >
      {over ? (
        <Places pub={pub} me={me} seatOf={seatOf} />
      ) : (
        <>
          {me && !isIn(me) && (
            <section className="velvet-panel border-rose-400/50 p-4 text-center">
              <p className="title-display text-xl text-rose-200">{pick(T.youAreOut(me.outPlace!))}</p>
              <p className="mt-1 text-sm text-slate-300">
                {pick(outReason(pub, me.playerId, nameOf) ?? T.outWatch)}
              </p>
            </section>
          )}
          <Wallet pub={stage.shown} me={stage.shown.players.find((p) => p.playerId === me?.playerId)} seatOf={seatOf} onOpen={openDeed} />
          {/* While a property is being decided on, it comes first and the board makes room. */}
          <div className={`flex gap-3 ${aboutProperty ? 'flex-col-reverse' : 'flex-col'}`}>
            <BoardStrip
              pub={stage.shown}
              stage={stage}
              followId={!me || !isIn(me) || stage.motion ? active.playerId : me.playerId}
              seatOf={seatOf}
              onOpen={openDeed}
            />
            {pub.phase === 'debt' && mine && !stage.motion ? (
              <SellPicker pub={pub} me={me} sales={selling.sales} nameOf={nameOf} onChange={selling.change} />
            ) : (
              <Situation pub={pub} stage={stage} me={me} seatOf={seatOf} nameOf={nameOf} />
            )}
          </div>
          <Everyone pub={stage.shown} me={me} seatOf={seatOf} />
          <History pub={stage.shown} nameOf={nameOf} />
        </>
      )}
      {openSheet?.kind === 'build' && (
        <BuildSheet
          pub={pub}
          me={me!}
          onClose={close}
          onBuild={(tile) => {
            close();
            act({ type: 'build', turn: openSheet.turn, tile });
          }}
        />
      )}
      {openSheet?.kind === 'offer' && (
        <OfferSheet
          pub={pub}
          me={me!}
          nameOf={nameOf}
          onClose={close}
          onOffer={(tile, price) => {
            close();
            act({ type: 'offer', turn: openSheet.turn, tile, price });
          }}
        />
      )}
      {openSheet?.kind === 'deed' && (
        <Sheet open onClose={close} title={pick(MONOPOLY_TILES[openSheet.tile].name)}>
          <div className="pb-3 text-sm">
            <DeedCard pub={pub} index={openSheet.tile} nameOf={nameOf} viewerId={me?.playerId} />
          </div>
        </Sheet>
      )}
    </PhonePlay>
  );
};

function outReason(pub: MonopolyPublicState, id: string, nameOf: NameOf): LocalizedText | null {
  const event = pub.log.find((e) => e.kind === 'bankrupt' && e.playerId === id);
  return event ? eventText(event, nameOf) : null;
}

const Wallet: React.FC<{
  pub: MonopolyPublicState;
  me: MonopolyPlayerPublic | undefined;
  seatOf: SeatOf;
  onOpen: (tile: number) => void;
}> = ({ pub, me, seatOf, onOpen }) => {
  const { pick } = useI18n();
  const rounds = (
    <p className="text-xs text-slate-300">
      {[T.round(pub.round, pub.maxRounds), T.pot(pub.pot), ...(pub.partyTurboRent ? [T.turbo] : [])].map(pick).join(' · ')}
    </p>
  );
  if (!me || !isIn(me)) return rounds;
  const tiles = ownedTiles(pub.properties, me.playerId);
  return (
    <section>
      <div className="flex items-center gap-3">
        <Piece seat={seatOf(me.playerId)} color={me.color} className="h-12 w-12" />
        <div className="min-w-0 flex-1">
          <p className="title-display text-2xl leading-tight tabular-nums text-gold-soft">{yen(me.cash)}</p>
          {rounds}
        </div>
        <div className="text-right text-xs text-slate-300">
          <p>{pick(T.totalOf(me.netWorth))}</p>
          {me.inJail && <p className="font-bold text-amber-200">{pick(T.inJail)}</p>}
          {me.pardons > 0 && <p className="font-bold text-gold-soft">{pick(T.pardons(me.pardons))}</p>}
        </div>
      </div>
      <div className="-mx-3 mt-2 flex min-h-11 items-center gap-2 overflow-x-auto px-3 text-xs [scrollbar-width:none]">
        {tiles.length === 0 && <span className="text-slate-400">{pick(T.nothingYet)}</span>}
        {tiles.map((t) => (
          <button
            key={t.index}
            type="button"
            onClick={() => onOpen(t.index)}
            className="flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg border border-white/15 bg-panel px-2 text-left"
          >
            <DeedChip tile={t} holding={pub.properties[t.index]} className="h-6 w-6 text-xs" />
            <span className="font-bold leading-tight">
              {pick(t.name)}
              <span className="block font-normal tabular-nums text-slate-300">
                {t.kind === 'utility' && '×'}
                {yen(rentOf(pub.properties, t, 1, pub.partyTurboRent))}
              </span>
            </span>
          </button>
        ))}
      </div>
    </section>
  );
};

/** What the table is looking at, for people without a TV. */
const Situation: React.FC<{
  pub: MonopolyPublicState;
  stage: Stage;
  me: MonopolyPlayerPublic | undefined;
  seatOf: SeatOf;
  nameOf: NameOf;
}> = ({ pub, stage, me, seatOf, nameOf }) => {
  const { pick } = useI18n();
  const card = (
    <div className="animate-flip-in rounded-2xl border-2 border-gold bg-paper px-4 py-5 text-center text-ink">
      <p className="title-display text-lg leading-snug">{pub.card && pick(cardText(pub.card))}</p>
    </div>
  );
  const dice = stage.dice && (
    <div className="flex shrink-0 justify-center gap-2">
      {stage.dice.map((face, i) => (
        <Die key={i} face={face} className="h-11 w-11" />
      ))}
    </div>
  );
  if (stage.motion === 'card' && pub.card) return card;
  if (stage.motion) return <div className="flex min-h-24 items-center justify-center">{dice}</div>;

  if (pub.auction) {
    const { tile, leaderId, highestBid, minBid, outIds } = pub.auction;
    const leader = pub.players.find((p) => p.playerId === leaderId);
    const others = pub.players.filter((p) => p !== leader && !outIds.includes(p.playerId) && p.cash >= minBidOf(pub.auction!));
    return (
      <section className="space-y-2 text-sm">
        <div className="velvet-panel flex items-center gap-3 px-4 py-3">
          {leader && <Piece seat={seatOf(leader.playerId)} color={leader.color} className="h-11 w-11" />}
          <div className="min-w-0 flex-1">
            <p className="truncate text-slate-200">{leader ? nameOf(leader.playerId) : pick(T.openingBid)}</p>
            <p key={highestBid} className="animate-card-deal title-display text-3xl leading-tight tabular-nums text-gold-bright">
              {yen(leader ? highestBid : minBid)}
            </p>
          </div>
          <div className="flex max-w-24 flex-wrap justify-end gap-1">
            {others.map((p) => (
              <Piece key={p.playerId} seat={seatOf(p.playerId)} color={p.color} className="h-6 w-6" />
            ))}
          </div>
        </div>
        <DeedCard pub={pub} index={tile} nameOf={nameOf} viewerId={me?.playerId} compact />
      </section>
    );
  }
  const inPlay = pub.offer?.tile ?? (pub.phase === 'buy' ? pub.players.find((p) => p.playerId === pub.activePlayerId)!.position : null);
  if (inPlay !== null) {
    return (
      <div className="text-sm">
        <DeedCard pub={pub} index={inPlay} nameOf={nameOf} viewerId={me?.playerId} buyerId={pub.offer?.fromId} />
      </div>
    );
  }
  if (pub.card && pub.phase === 'show') return card;
  const recent = pub.log.slice(-2);
  return (
    <section className="velvet-panel flex items-center gap-4 px-4 py-3">
      {dice}
      <ol className="min-w-0 flex-1 space-y-1">
        {recent.map((e, i) => (
          <li key={e.seq} className={`text-sm leading-snug ${i === recent.length - 1 ? 'font-bold text-ivory' : 'text-slate-400'}`}>
            {pick(eventText(e, nameOf))}
          </li>
        ))}
      </ol>
    </section>
  );
};

const Everyone: React.FC<{ pub: MonopolyPublicState; me: MonopolyPlayerPublic | undefined; seatOf: SeatOf }> = ({ pub, me, seatOf }) => {
  const { pick } = useI18n();
  return (
    <section className="velvet-panel px-3 py-3">
      <h3 className="mb-1 text-sm font-bold text-gold">{pick(T.players)}</h3>
      <ul className="divide-y divide-white/5">
        {pub.players.map((p) => {
          const status = !isIn(p) ? T.out(p.outPlace!) : p.inJail ? T.inJail : p.away ? T.away : null;
          return (
            <li key={p.playerId} className={`flex items-center gap-2.5 py-2 ${isIn(p) ? '' : 'opacity-50'}`}>
              <Piece seat={seatOf(p.playerId)} color={p.color} className={`h-9 w-9 ${p.playerId === pub.activePlayerId ? 'ring-2 ring-gold' : ''}`} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold">
                  {seatOf(p.playerId)?.name}
                  {p.playerId === me?.playerId && <span className="ml-1 text-xs text-emerald-300">{pick(T.you)}</span>}
                  {status && <span className="ml-1.5 text-xs text-amber-200">{pick(status)}</span>}
                </p>
                <p className="flex flex-wrap gap-0.5">
                  {ownedTiles(pub.properties, p.playerId).map((t) => (
                    <DeedChip key={t.index} tile={t} holding={pub.properties[t.index]} className="h-4 w-4 text-3xs" />
                  ))}
                </p>
              </div>
              {isIn(p) && (
                <div className="text-right tabular-nums">
                  <p className="text-sm font-black text-gold-soft">{yen(p.cash)}</p>
                  <p className="text-2xs text-slate-400">{pick(T.totalOf(p.netWorth))}</p>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
};

const History: React.FC<{ pub: MonopolyPublicState; nameOf: NameOf }> = ({ pub, nameOf }) => {
  const { pick } = useI18n();
  return (
    <section className="velvet-panel px-4 py-3">
      <h3 className="mb-1.5 text-sm font-bold text-gold">{pick(T.history)}</h3>
      <ol className="space-y-1.5 text-sm text-slate-300">
        {pub.log
          .slice()
          .reverse()
          .map((e) => (
            <li key={e.seq}>{pick(eventText(e, nameOf))}</li>
          ))}
      </ol>
    </section>
  );
};

const Places: React.FC<{ pub: MonopolyPublicState; me: MonopolyPlayerPublic | undefined; seatOf: SeatOf }> = ({ pub, me, seatOf }) => {
  const { pick } = useI18n();
  return (
    <ol className="space-y-2">
      {pub.rankings?.map((r) => {
        const player = pub.players.find((p) => p.playerId === r.playerId)!;
        return (
          <li
            key={r.playerId}
            className={`velvet-panel flex items-center gap-3 border-l-4 px-3 py-2.5 ${r.playerId === me?.playerId ? 'bg-gold/15' : ''}`}
            style={{ borderLeftColor: PLAYER_COLORS[player.color] }}
          >
            <span className="title-display w-6 text-center text-xl text-gold-soft">{r.place}</span>
            <Piece seat={seatOf(r.playerId)} color={player.color} className="h-10 w-10" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-bold">{seatOf(r.playerId)?.name}</p>
              <p className="text-xs text-slate-300">{pick(T.summary(r.properties, r.rentCollected))}</p>
            </div>
            <div className="text-right">
              <p className="text-sm font-black tabular-nums">{r.bankrupt ? pick(T.bankrupt) : yen(r.netWorth)}</p>
              <Points value={r.points} className="text-xs" />
            </div>
          </li>
        );
      })}
    </ol>
  );
};
