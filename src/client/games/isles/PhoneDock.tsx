import React from 'react';
import type { LocalizedText } from '../../../shared/types/common.js';
import {
  buildableNow,
  cardCount,
  noCards,
  rankStarts,
  roadPaths,
  type IslesBuildable,
  type IslesLogEntry,
  type IslesMove,
  type IslesPlayerPublic,
  type IslesPrivateState,
} from '../../../shared/types/isles.js';
import { useI18n } from '../../i18n/useI18n.js';
import { ConfirmButton } from '../../ui/ConfirmButton.js';
import { MatchEndActions } from '../../ui/MatchEndActions.js';
import { BuildBar } from './BuildBar.js';
import { CardPicker } from './Hand.js';
import { Settler } from './look.js';
import { neighboursOf, victimsOn, type Table } from './table.js';
import { T, TERRAIN_NAMES, cardsText, eventText, finaleText, gainsOf } from './text.js';
import { AnswerControls, PartnerControls } from './TradeControls.js';
import { landmarksShown } from './useFinale.js';

interface Dock {
  prompt: LocalizedText;
  /** A second, quieter line. */
  note?: LocalizedText | null;
  myTurn?: boolean;
  controls?: React.ReactNode;
  hidesHand?: boolean;
}

const FULL = 'min-h-13 w-full px-2 text-base';

/** The one thing this phone can do right now, or whom the table waits for. */
export function decide(table: Table): Dock {
  const { pub, priv, me, nameOf } = table;
  const active = nameOf(pub.activeId);
  const mine = me !== undefined && me.playerId === pub.activeId;
  const news = newsFor(table);

  switch (pub.phase) {
    case 'opening':
      return { prompt: T.opening, note: news };
    case 'settle_village':
      if (!mine) return { prompt: T.waitSettle(active), note: news };
      return {
        myTurn: true,
        prompt: T.pickVillage(me.villages.length + 1),
        note: table.chosen === null ? T.pickVillageHint(me.villages.length + 1) : surroundings(table, table.chosen),
        controls: <SettleControls table={table} />,
      };
    case 'settle_road':
      if (!mine) return { prompt: T.waitSettle(active), note: news };
      return {
        myTurn: true,
        prompt: T.pickRoad,
        note: T.pickRoadHint,
        controls: <PlaceButton table={table} label={T.roadHere} move={(path) => ({ type: 'road', path })} />,
      };
    case 'roll':
      if (!mine) return { prompt: T.waitRoll(active), note: news };
      return { myTurn: true, prompt: T.yourRoll, note: news, controls: <RollControls table={table} /> };
    case 'rolled': {
      const { stage } = table.dice;
      if (stage === 'tumble') return { prompt: T.rolling(active) };
      const [a, b] = pub.throw!.dice;
      return { prompt: a + b === 7 ? T.pirateComes : T.rolledBy(active, a + b), note: news };
    }
    case 'discard':
      if (!me || !(me.playerId in pub.discards)) return { prompt: T.waitDrop(Object.keys(pub.discards).map(nameOf)), note: news };
      return {
        myTurn: true,
        prompt: T.dropHalf(me.cards, pub.discards[me.playerId]),
        hidesHand: true,
        controls: <DropControls table={table} priv={priv!} count={pub.discards[me.playerId]} />,
      };
    case 'pirate':
      if (!mine) return { prompt: T.waitPirate(active), note: news };
      return {
        myTurn: true,
        prompt: T.movePirate,
        note: table.chosen === null ? T.movePirateHint : pirateEffect(table, me, table.chosen),
        controls: table.chosen !== null && <PirateControls table={table} me={me} hex={table.chosen} />,
      };
    case 'act':
      if (!mine) return { prompt: T.waitAct(active), note: news };
      return buildDock(table, me, priv!) ?? {
        myTurn: true,
        prompt: readyToBuild(table, me, priv!).length > 0 ? T.yourAct : T.yourActPoor,
        note: news,
        controls: <ActControls table={table} me={me} priv={priv!} />,
      };
    case 'trade': {
      const offer = pub.offer!;
      if (mine) {
        return {
          myTurn: true,
          prompt: Object.values(offer.replies).some((r) => r !== 'no') ? T.pickPartner : T.waitAnswers,
          hidesHand: true,
          controls: (
            <PartnerControls
              offer={offer}
              others={pub.players.filter((p) => p !== me)}
              hand={priv!.cards}
              seatOf={table.seatOf}
              onMove={table.act}
            />
          ),
        };
      }
      if (!me) return { prompt: T.tvOffer(active), note: T.offerTerms(cardsText(offer.give), cardsText(offer.want)) };
      const answered = me.playerId in offer.replies;
      return {
        myTurn: !answered,
        prompt: answered ? T.answered(active) : T.offerFrom(active),
        controls: (
          <AnswerControls
            offer={offer}
            hand={priv!.cards}
            myId={me.playerId}
            onMove={table.act}
            onCounter={() => table.setSheet({ kind: 'counter' })}
          />
        ),
      };
    }
    case 'extra':
      if (!me || !priv!.extraOpen) return { prompt: T.waitExtra, note: news };
      return buildDock(table, me, priv!) ?? {
        myTurn: true,
        prompt: T.yourExtra,
        note: news,
        controls: <ExtraControls table={table} me={me} priv={priv!} />,
      };
    case 'finale': {
      const owners = pub.players.filter((p) => landmarksShown(p, table.finale) > 0);
      return {
        prompt: finaleText(pub, table.finale, nameOf),
        note: owners.length > 0 ? T.landmarkOwners(owners.map((p) => `${nameOf(p.playerId)} +${p.landmarks}`)) : news,
      };
    }
    case 'game_over': {
      const place = pub.rankings!.find((r) => r.playerId === me?.playerId)?.place;
      const winners = pub.rankings!.filter((r) => r.place === 1).map((r) => nameOf(r.playerId));
      return {
        prompt: resultText(place, winners),
        controls: <MatchEndActions isHost={table.isHost} onEmit={table.onEmit} />,
      };
    }
  }
}

/** `place` is undefined for somebody who only watched. */
function resultText(place: number | undefined, winners: string[]): LocalizedText {
  if (place !== undefined && place > 1) return T.yourPlace(place);
  return place === 1 && winners.length === 1 ? T.youWin : T.wins(winners);
}

/** The latest news as it concerns this player. */
function newsFor({ pub, priv, nameOf, dice }: Table): LocalizedText | null {
  if (dice.stage === 'tumble') return null;
  const last: IslesLogEntry | undefined = pub.log.at(-1);
  if (!last) return null;
  if (priv && last.kind === 'threw' && last.sum !== 7) {
    const cards = gainsOf(last.gains, priv.playerId);
    const got = cardCount(cards) > 0 ? T.youGet(cardsText(cards)) : T.youGetNothing;
    return pub.phase === 'rolled' ? got : { zh: `${T.rolled(last.sum).zh}${got.zh}`, en: `${T.rolled(last.sum).en} ${got.en}` };
  }
  if (priv?.theft && last.kind === 'pirate' && last.seq === priv.theft.event) {
    return (last.victimId === priv.playerId ? T.youLost : T.youStole)(priv.theft.resource);
  }
  return eventText(last, nameOf);
}

/** Such as "forest 8". */
function landText({ pub }: Table, hex: number): LocalizedText {
  const name = TERRAIN_NAMES[pub.island.terrain[hex]];
  const n = pub.island.numbers[hex];
  return n > 0 ? { zh: `${name.zh} ${n}`, en: `${name.en} ${n}` } : name;
}

/** What a corner would pay. */
function surroundings(table: Table, spot: number): LocalizedText {
  const lands = table.map.spots[spot].hexes.map((hex) => landText(table, hex));
  return { zh: lands.map((l) => l.zh).join(' · '), en: lands.map((l) => l.en).join(' · ') };
}

/** Whom the pirate would hurt on this hexagon. Easily overlooked: it can be the player who sends it. */
function pirateEffect(table: Table, me: IslesPlayerPublic, hex: number): LocalizedText {
  const hit = neighboursOf(table.pub, table.map, hex).map((p) =>
    p === me ? T.yourself : { zh: table.nameOf(p.playerId), en: table.nameOf(p.playerId) },
  );
  return T.pirateHere(landText(table, hex), hit);
}

const PlaceButton: React.FC<{ table: Table; label: LocalizedText; move: (id: number) => IslesMove }> = ({ table, label, move }) => {
  const { pick } = useI18n();
  const { chosen, act } = table;
  return (
    <button type="button" disabled={chosen === null} onClick={() => chosen !== null && act(move(chosen))} className={`btn-gold ${FULL}`}>
      {pick(label)}
    </button>
  );
};

const SettleControls: React.FC<{ table: Table }> = ({ table }) => {
  const { pick } = useI18n();
  const { pub, map, me } = table;
  const [best] = rankStarts(map, pub.island, pub.players, me);
  return (
    <div className="grid grid-cols-[2fr_3fr] gap-2">
      <button type="button" onClick={() => table.setDraft({ chosen: best })} className="btn-ghost min-h-13 px-2 text-sm">
        {pick(T.helpMe)}
      </button>
      <PlaceButton table={table} label={T.settleHere} move={(spot) => ({ type: 'village', spot })} />
    </div>
  );
};

const RollControls: React.FC<{ table: Table }> = ({ table: { priv, act, setSheet } }) => {
  const { pick } = useI18n();
  const usable = priv!.chance.some((c) => c.kind !== 'landmark');
  return (
    <div className="flex gap-2">
      {usable && (
        <button type="button" onClick={() => setSheet({ kind: 'chance' })} className="btn-ghost min-h-13 w-28 px-2 text-sm">
          {pick(T.chance)} {priv!.chance.length}
        </button>
      )}
      <button type="button" onClick={() => act({ type: 'roll' })} className="btn-gold min-h-13 flex-1 text-lg">
        {pick(T.roll)}
      </button>
    </div>
  );
};

const DropControls: React.FC<{ table: Table; priv: IslesPrivateState; count: number }> = ({ table, priv, count }) => {
  const { pick } = useI18n();
  const { drop } = table.draft;
  const left = count - cardCount(drop);
  return (
    <>
      <div className="pt-1.5">
        <CardPicker value={drop} limit={priv.cards} most={count} showLeft onChange={(next) => table.setDraft({ drop: next })} />
      </div>
      <button type="button" disabled={left > 0} onClick={() => table.act({ type: 'discard', cards: drop })} className={`btn-gold ${FULL}`}>
        {pick(left > 0 ? T.dropMore(left) : T.drop(count))}
      </button>
    </>
  );
};

const PirateControls: React.FC<{ table: Table; me: IslesPlayerPublic; hex: number }> = ({ table, me, hex }) => {
  const { pick } = useI18n();
  const victims = victimsOn(table.pub, table.map, hex, me);
  if (victims.length === 0) {
    return (
      <button type="button" onClick={() => table.act({ type: 'pirate', hex, victimId: null })} className={`btn-gold ${FULL}`}>
        {pick(T.stealNobody)}
      </button>
    );
  }
  return victims.map((p) => (
    <button
      key={p.playerId}
      type="button"
      onClick={() => table.act({ type: 'pirate', hex, victimId: p.playerId })}
      className="btn-gold flex min-h-12 w-full items-center justify-center gap-2.5 px-3 text-base"
    >
      <Settler seat={table.seatOf(p.playerId)} color={p.color} className="h-8 w-8" />
      <span className="min-w-0 truncate">{pick(T.stealFrom(table.nameOf(p.playerId)))}</span>
      <span className="shrink-0 text-sm font-normal">{pick(T.cardsHeld(p.cards))}</span>
    </button>
  ));
};

const readyToBuild = ({ pub, map }: Table, me: IslesPlayerPublic, priv: IslesPrivateState): IslesBuildable[] => {
  const affordable = buildableNow(map, pub.players, me, priv.cards, pub.deckLeft);
  const free = pub.freeRoads > 0 && !affordable.includes('road') && roadPaths(map, pub.players, me).length > 0;
  return free ? ['road', ...affordable] : affordable;
};

const Buildings: React.FC<{ table: Table; me: IslesPlayerPublic; priv: IslesPrivateState }> = ({ table, me, priv }) => {
  const ready = readyToBuild(table, me, priv);
  return (
    <BuildBar
      color={me.color}
      hand={priv.cards}
      ready={ready}
      freeRoads={table.pub.freeRoads}
      onChoose={(what) => (ready.includes(what) ? table.setDraft({ placing: what, chosen: null }) : table.setSheet({ kind: 'info', what }))}
    />
  );
};

const ActControls: React.FC<{ table: Table; me: IslesPlayerPublic; priv: IslesPrivateState }> = ({ table, me, priv }) => {
  const { pick } = useI18n();
  const { act, setSheet, pub } = table;
  return (
    <>
      <div className="grid grid-cols-[1fr_1fr_1.3fr] gap-1.5">
        <button type="button" onClick={() => setSheet({ kind: 'trade', wanted: noCards() })} className="btn-ghost min-h-12 px-1 text-sm">
          {pick(T.trade)}
        </button>
        <button type="button" onClick={() => setSheet({ kind: 'chance' })} className="btn-ghost min-h-12 px-1 text-xs min-[360px]:text-sm">
          {pick(T.chance)} {priv.chance.length}
        </button>
        {pub.freeRoads > 0 ? (
          <ConfirmButton onConfirm={() => act({ type: 'end' })} prompt={pick(T.forfeitRoads)} className="btn-gold min-h-12 px-1 text-sm">
            {pick(T.endTurn)}
          </ConfirmButton>
        ) : (
          <button type="button" onClick={() => act({ type: 'end' })} className="btn-gold min-h-12 px-1 text-sm">
            {pick(T.endTurn)}
          </button>
        )}
      </div>
      {/* At the bottom, where the last button often was, a second tap costs nothing. */}
      <Buildings table={table} me={me} priv={priv} />
    </>
  );
};

const ExtraControls: React.FC<{ table: Table; me: IslesPlayerPublic; priv: IslesPrivateState }> = ({ table, me, priv }) => {
  const { pick } = useI18n();
  return (
    <>
      <Buildings table={table} me={me} priv={priv} />
      <div className="grid grid-cols-2 gap-1.5">
        <button type="button" onClick={() => table.act({ type: 'pass', rest: true })} className="btn-ghost min-h-12 px-1 text-sm">
          {pick(T.rest)}
        </button>
        <button type="button" onClick={() => table.act({ type: 'pass', rest: false })} className="btn-ghost min-h-12 px-1 text-sm">
          {pick(T.pass)}
        </button>
      </div>
    </>
  );
};

/** While a piece is being placed, the dock only asks where. */
function buildDock(table: Table, me: IslesPlayerPublic, priv: IslesPrivateState): Dock | null {
  const what = table.draft.placing;
  if (!what || !readyToBuild(table, me, priv).includes(what)) return null;
  const prompts = { road: T.chooseRoad, village: T.chooseVillage, town: T.chooseTown, chance: T.buyCard };
  const { chosen, pub } = table;
  let note: LocalizedText | null = null;
  if (what === 'road') note = pub.freeRoads > 0 ? T.yourFreeRoads(pub.freeRoads) : null;
  else if (what !== 'chance' && chosen !== null) note = surroundings(table, chosen);
  return {
    myTurn: true,
    prompt: prompts[what],
    note,
    controls: <PlaceControls table={table} what={what} />,
  };
}

const PlaceControls: React.FC<{ table: Table; what: IslesBuildable }> = ({ table, what }) => {
  const { pick } = useI18n();
  return (
    <div className="grid grid-cols-[2fr_3fr] gap-2">
      <button type="button" onClick={() => table.setDraft({ placing: null, chosen: null })} className="btn-ghost min-h-13 px-2 text-sm">
        {pick(T.cancel)}
      </button>
      {what === 'chance' ? (
        <button type="button" onClick={() => table.act({ type: 'chance' })} className={`btn-gold ${FULL}`}>
          {pick(T.buyIt)}
        </button>
      ) : (
        <PlaceButton
          table={table}
          label={T.buildHere[what]}
          move={(id) => (what === 'road' ? { type: 'road', path: id } : { type: what, spot: id })}
        />
      )}
    </div>
  );
};
