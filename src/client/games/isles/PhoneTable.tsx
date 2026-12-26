import React, { useEffect, useState } from 'react';
import { ISLES_COSTS, ISLES_MAPS, holdsCards, type IslesCards } from '../../../shared/types/isles.js';
import type { DieFace } from '../../../shared/types/liarsdice.js';
import { useI18n } from '../../i18n/useI18n.js';
import { PhonePlay } from '../../ui/PlayLayout.js';
import { useSeats } from '../../ui/useSeats.js';
import type { IslesProps } from '../IslesView.js';
import { Die } from '../liarsdice/Dice.js';
import { BoardPad } from './BoardPad.js';
import { BuildInfo } from './BuildBar.js';
import { ChanceSheet } from './ChanceSheet.js';
import { Guarded, Hand } from './Hand.js';
import { Guide, History, OwnChance, Places, PlayerRows } from './Players.js';
import { decide } from './PhoneDock.js';
import { CounterSheet, TradeSheet } from './TradeSheet.js';
import { choicesFor, isStaged, litHexes, noDraft, type Draft, type OpenSheet, type Table } from './table.js';
import { T, gainsOf } from './text.js';

export const PhoneTable: React.FC<IslesProps> = ({ room, pub, priv, isHost, onAction, onEmit, dice, finale }) => {
  const { pick } = useI18n();
  const { seatOf, nameOf } = useSeats(room);
  const me = pub.players.find((p) => p.playerId === priv?.playerId);
  const over = pub.phase === 'game_over';

  // Whatever was being chosen belongs to one decision and goes away with it.
  const stamp = `${pub.step}.${priv?.moves}`;
  const [held, setHeld] = useState<{ stamp: string; draft: Draft; sheet: OpenSheet | null } | null>(null);
  // Free roads are placed right away, unless the player wants to do something else first.
  const paving = pub.phase === 'act' && pub.freeRoads > 0 && me?.playerId === pub.activeId;
  const { draft, sheet } = held?.stamp === stamp ? held : { draft: noDraft(paving ? 'road' : null), sheet: null };
  const setDraft = (change: Partial<Draft>) => setHeld({ stamp, draft: { ...draft, ...change }, sheet: null });
  const setSheet = (next: OpenSheet | null) => setHeld({ stamp, draft, sheet: next });

  const map = ISLES_MAPS[pub.island.size];
  const { choices, chosen, ghost } = choicesFor(pub, me, draft);
  const table: Table = {
    room,
    pub,
    priv,
    me,
    dice,
    finale,
    map,
    seatOf,
    nameOf,
    isHost,
    onEmit,
    act: (move) => priv && void onAction({ ...move, step: pub.step, move: priv.moves }),
    draft,
    chosen,
    setDraft,
    setSheet,
  };

  // Any tap shows that somebody is holding this phone again, also one that only changes a choice.
  const isAway = Boolean(me?.away && !over && room.status === 'playing');
  useEffect(() => {
    if (!isAway) return;
    const comeBack = () => void onAction({ type: 'back' });
    document.addEventListener('click', comeBack, { capture: true });
    return () => document.removeEventListener('click', comeBack, { capture: true });
  }, [isAway, onAction]);

  // The island is what every decision is about.
  const choosing = choices !== undefined;
  useEffect(() => {
    if (choosing) window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [choosing]);

  const dock = decide(table);
  const lapsed = isAway && !dock.controls;
  const coming = dice.stage === 'fly' && priv ? gainsOf(pub.throw!.gains, priv.playerId) : null;

  return (
    <PhonePlay
      prompt={
        <>
          {pick(lapsed ? T.awayPrompt : dock.prompt)}
          {!lapsed && dock.note && <span className="block text-xs font-normal text-slate-300">{pick(dock.note)}</span>}
        </>
      }
      myTurn={dock.myTurn}
      deadline={isStaged(pub.phase) ? undefined : pub.phaseDeadline}
      paused={room.status === 'paused'}
      controls={
        <>
          {priv && !over && !dock.hidesHand && <Hand cards={priv.cards} coming={coming} />}
          {(lapsed || dock.controls) && (
            <div className={over ? '' : 'mt-2'}>
              <Guarded key={`${stamp}${draft.placing}`}>
                {lapsed ? (
                  <button type="button" className="btn-gold min-h-13 w-full text-base">
                    {pick(T.back)}
                  </button>
                ) : (
                  dock.controls
                )}
              </Guarded>
            </div>
          )}
        </>
      }
    >
      {over && <Places pub={pub} myId={me?.playerId} seatOf={seatOf} />}
      <div className="-mx-2">
        <BoardPad
          island={pub.island}
          players={pub.players}
          pirate={pub.pirate}
          lit={litHexes(pub, dice)}
          choices={choices}
          ghost={ghost}
          color={me?.color}
          onPick={(id) => setDraft({ chosen: id })}
        >
          {!over && dice.dice && (
            <span className={`absolute top-2 left-2 flex gap-1 ${pub.phase === 'roll' ? 'opacity-45' : ''}`}>
              {dice.dice.map((face, i) => (
                <Die key={i} face={face as DieFace} className="h-8 w-8" />
              ))}
            </span>
          )}
          <span className="absolute bottom-2 left-2.5 max-w-18 text-2xs leading-snug font-bold text-slate-200">
            {pub.phase !== 'settle_village' && pub.phase !== 'settle_road' && (
              <span className="block">{pick(T.round(pub.round, pub.maxRounds))}</span>
            )}
            <span className="block">{pick(T.goal(pub.target))}</span>
          </span>
        </BoardPad>
      </div>
      {!over && <PlayerRows pub={pub} priv={priv} finale={finale} seatOf={seatOf} />}
      {!over && priv && priv.chance.length > 0 && <OwnChance chance={priv.chance} />}
      <History log={dice.stage === 'tumble' ? pub.log.slice(0, -1) : pub.log} nameOf={nameOf} />
      {!over && <Guide pub={pub} me={me} />}
      {sheet && me && priv && <Sheets table={table} sheet={sheet} hand={priv.cards} />}
    </PhonePlay>
  );
};

const Sheets: React.FC<{ table: Table; sheet: OpenSheet; hand: IslesCards }> = ({ table, sheet, hand }) => {
  const { pub, me, priv, act, setSheet } = table;
  const close = () => setSheet(null);
  const mine = me!.playerId === pub.activeId;
  switch (sheet.kind) {
    case 'trade':
      return (
        <TradeSheet pub={pub} me={me!} hand={hand} wanted={sheet.wanted} onClose={close} onMove={act} />
      );
    case 'counter':
      return pub.offer && <CounterSheet offer={pub.offer} hand={hand} onClose={close} onMove={act} />;
    case 'chance':
      return (
        <ChanceSheet
          pub={pub}
          chance={priv!.chance}
          myTurn={mine && (pub.phase === 'roll' || pub.phase === 'act')}
          onClose={close}
          onMove={act}
        />
      );
    case 'info': {
      const canTrade = mine && pub.phase === 'act' && !holdsCards(hand, ISLES_COSTS[sheet.what]);
      return (
        <BuildInfo
          what={sheet.what}
          color={me!.color}
          hand={hand}
          onClose={close}
          onTrade={canTrade ? (missing) => setSheet({ kind: 'trade', wanted: missing }) : undefined}
        />
      );
    }
  }
};
