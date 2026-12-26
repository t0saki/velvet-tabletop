import React from 'react';
import { Check, Footprints, House } from 'lucide-react';
import type { LocalizedText } from '../../../shared/types/common.js';
import {
  VAULT_DOORS,
  cardsOfDanger,
  chestTotal,
  doorsLeft,
  gemsOnFloor,
  relicsOnFloor,
  vaultPlaces,
  type VaultPublicState,
  type VaultRoom,
} from '../../../shared/types/vault.js';
import { useI18n } from '../../i18n/useI18n.js';
import { Face } from '../../ui/Face.js';
import { MatchEndActions } from '../../ui/MatchEndActions.js';
import { PhonePlay } from '../../ui/PlayLayout.js';
import { Points } from '../../ui/results.js';
import { useSeats, type SeatOf } from '../../ui/useSeats.js';
import type { VaultProps } from '../VaultView.js';
import { FindPicture, GemIcon, RelicIcon, VaultDoor } from './look.js';
import { GuessTurners, OnOrHome } from './PhoneControls.js';
import { Dangers, Gain, Memories, PlaceList, Relics } from './shared.js';
import { T, findDetail, findText, isWayOut, turnDetail, turnText, winnerText } from './text.js';

export const PhoneTable: React.FC<VaultProps> = ({ room, pub, priv, turned, isHost, onAction, onEmit }) => {
  const { pick } = useI18n();
  const { seatOf, nameOf } = useSeats(room);
  const me = priv?.playerId;
  const inside = me !== undefined && pub.insideIds.includes(me);
  const choosing = pub.phase === 'choose';
  const over = pub.phase === 'game_over';

  const prompt = (): LocalizedText => {
    switch (pub.phase) {
      case 'enter':
        return T.seeFirst;
      case 'door':
        return T.door(pub.rooms.length + 1);
      case 'choose':
        if (inside && priv?.choice) return T.changeable(pub.chosenIds.length, pub.insideIds.length);
        if (inside && pub.insideIds.length === 1) return T.aloneInside;
        if (inside) return doorsLeft(pub.rooms) === 1 ? T.onOrHomeAtLast : T.onOrHome;
        if (priv && priv.guess !== null) return T.changeable(pub.chosenIds.length, pub.insideIds.length);
        return me ? T.guess : T.tableChooses(pub.chosenIds.length, pub.insideIds.length);
      case 'turn': {
        const { homeIds, timedOutIds, goodGuessIds } = pub.turn!;
        if (!turned || !priv) return turnText(pub, turned, nameOf);
        const brought = pub.brought[priv.playerId];
        if (timedOutIds.includes(priv.playerId)) return T.timeUp(brought);
        if (homeIds.includes(priv.playerId)) return T.youAreHome(brought);
        if (goodGuessIds.includes(priv.playerId)) return T.guessedRight(priv.goodGuesses + 1);
        if (priv.guess !== null) return T.guessedWrong;
        return inside && homeIds.length > 0 ? T.youGoOn : turnText(pub, turned, nameOf);
      }
      case 'collapse':
        if (!me) return T.again(pub.collapse!.danger);
        return inside ? T.youLose(pub.collapse!.losses[me]) : T.youWereSafe;
      case 'camp':
        return T.nextUp(pub);
      case 'game_over': {
        const mine = pub.rankings!.find((r) => r.playerId === me);
        if (!mine) return winnerText(pub, nameOf);
        return mine.place === 1 ? T.youWin : T.yourPlace(mine.place);
      }
    }
  };

  let controls: React.ReactNode;
  if (over) controls = <MatchEndActions isHost={isHost} onEmit={onEmit} />;
  else if (priv && inside && pub.phase !== 'collapse' && !isWayOut(pub)) controls = <OnOrHome pub={pub} priv={priv} act={onAction} />;
  else if (priv && choosing) controls = <GuessTurners pub={pub} priv={priv} act={onAction} />;

  const body = () => {
    if (over) {
      return (
        <>
          <section className="velvet-panel px-4 py-4 max-[360px]:px-2">
            <h2 className="title-display mb-3 text-center text-xl text-gold-soft">{pick(T.results)}</h2>
            <PlaceList
              pub={pub}
              places={pub.rankings!}
              me={me}
              seatOf={seatOf}
              note={(id) => <Points value={pub.rankings!.find((r) => r.playerId === id)?.points} className="text-xs" />}
            />
          </section>
          <Memories pub={pub} seatOf={seatOf} className="grid gap-2 text-sm" />
        </>
      );
    }
    const scene = <Scene pub={pub} turned={turned} me={me} nameOf={nameOf} />;
    if (pub.phase === 'camp') {
      return (
        <>
          {scene}
          <PlaceList
            pub={pub}
            places={vaultPlaces(pub)}
            me={me}
            seatOf={seatOf}
            note={(id) => <Gain pub={pub} playerId={id} className="text-xs" />}
          />
        </>
      );
    }
    return (
      <div className="space-y-3 [@media(max-height:600px)]:space-y-2">
        <p className="text-center text-xs leading-4 font-bold text-gold">{pick(T.progress(pub))}</p>
        {scene}
        {me && <MyGems pub={pub} me={me} />}
        <Dangers pub={pub} />
        <Players pub={pub} turned={turned} me={me} seatOf={seatOf} />
        <Trail pub={pub} />
      </div>
    );
  };

  return (
    <PhonePlay
      prompt={pick(prompt())}
      myTurn={choosing && inside && !priv?.choice}
      deadline={choosing ? pub.phaseDeadline : undefined}
      paused={room.status === 'paused'}
      controls={controls}
    >
      {body()}
    </PhonePlay>
  );
};

const NOTHING: LocalizedText = { zh: '', en: '' };
const PICTURE = 'h-21 w-21 [@media(max-height:600px)]:h-13 [@media(max-height:600px)]:w-13';

/** The door in front of everybody, or what was behind the last one. */
const Scene: React.FC<{
  pub: VaultPublicState;
  turned: boolean;
  me: string | undefined;
  nameOf: (id: string) => string;
}> = ({ pub, turned, me, nameOf }) => {
  const { pick } = useI18n();
  const last = pub.rooms.at(-1);
  const atDoor = pub.phase === 'door' || !last;

  const lines = (): [LocalizedText, LocalizedText] => {
    if (pub.phase === 'collapse') return [T.again(pub.collapse!.danger), T.allLost];
    if (pub.phase === 'camp') {
      const { collapse, removed } = pub;
      return [
        T.camp(pub.expedition),
        collapse ? T.gone(collapse.danger, cardsOfDanger(collapse.danger, removed)) : T.allHome,
      ];
    }
    if (pub.phase === 'turn' && (turned || !isWayOut(pub))) {
      return [turnText(pub, turned, nameOf, me), turned ? turnDetail(pub.turn!, pub.rooms) : NOTHING];
    }
    if (atDoor) {
      return pub.phase === 'enter' ? [T.enter(pub), T.newRelic(pub)] : [T.door(pub.rooms.length + 1), NOTHING];
    }
    return [findText(last), findDetail(last, pub)];
  };
  const [title, detail] = lines();
  const struck = pub.phase === 'collapse';

  return (
    <section
      className={`velvet-panel flex items-center gap-3.5 p-2.5 [@media(max-height:600px)]:py-1.5 ${struck ? '!border-rose-400/70 !bg-rose-950/80' : ''}`}
      style={struck ? { animation: 'vault-quake 500ms ease-out both' } : undefined}
    >
      {atDoor ? (
        <VaultDoor opening={pub.phase === 'door'} className={`${PICTURE} shrink-0`} />
      ) : (
        <span key={pub.rooms.length} style={{ animation: 'vault-open 380ms ease-out both' }}>
          <FindPicture find={last.find} className={`${PICTURE} rounded-2xl`} />
        </span>
      )}
      <div className="min-w-0 flex-1" aria-live="polite">
        <p className="title-display text-xl leading-snug break-keep wrap-anywhere text-ivory [@media(max-height:600px)]:text-lg">{pick(title)}</p>
        <p className="mt-1 text-sm leading-snug break-keep text-slate-200 [@media(max-height:600px)]:mt-0.5 [@media(max-height:600px)]:text-xs">{pick(detail)}</p>
      </div>
    </section>
  );
};

const MyGems: React.FC<{ pub: VaultPublicState; me: string }> = ({ pub, me }) => {
  const { pick } = useI18n();
  const lost = pub.phase === 'collapse' && pub.insideIds.includes(me);
  const stat = (label: LocalizedText, value: string | number, extra?: React.ReactNode) => (
    <div className="velvet-panel flex-1 rounded-2xl px-2 py-1.5 text-center [@media(max-height:600px)]:py-1">
      <p className="text-xs text-slate-300">{pick(label)}</p>
      <p className="flex items-center justify-center gap-1.5">
        <GemIcon className="h-4.5 w-4.5" />
        <span className="title-display text-2xl leading-none text-ivory tabular-nums">{value}</span>
        {extra}
      </p>
    </div>
  );
  return (
    <section className="flex gap-2">
      {lost ? stat(T.lostNow, `−${pub.bags[me]}`) : stat(T.bag, pub.bags[me] ?? 0)}
      {stat(T.floor, gemsOnFloor(pub.rooms), <Relics count={relicsOnFloor(pub.rooms).length} />)}
      {stat(T.chest, chestTotal(pub.chests[me]))}
    </section>
  );
};

const Players: React.FC<{ pub: VaultPublicState; turned: boolean; me: string | undefined; seatOf: SeatOf }> = ({
  pub,
  turned,
  me,
  seatOf,
}) => (
  <ul className={`grid gap-2 ${pub.seatOrder.length > 4 ? 'grid-cols-3' : 'grid-cols-2'}`}>
    {pub.seatOrder.map((id) => (
      <Player key={id} pub={pub} id={id} turned={turned} isMe={id === me} seat={seatOf(id)} />
    ))}
  </ul>
);

const Player: React.FC<{
  pub: VaultPublicState;
  id: string;
  turned: boolean;
  isMe: boolean;
  seat: ReturnType<SeatOf>;
}> = ({ pub, id, turned, isMe, seat }) => {
  const { pick } = useI18n();
  const inside = pub.insideIds.includes(id);
  const lost = pub.phase === 'collapse' && inside;
  const justHome = turned && pub.turn!.homeIds.includes(id);
  const look = lost
    ? 'border-rose-400/70 bg-rose-950/70'
    : justHome
      ? 'border-gold bg-gold/20'
      : inside
        ? 'border-gold/40 bg-panel/85'
        : 'border-white/10 bg-panel/60';
  const Place = inside ? Footprints : House;
  return (
    <li className={`relative flex min-h-13 min-w-0 items-center gap-1.5 rounded-2xl border px-1.5 py-1 max-[360px]:gap-1 max-[360px]:px-1 [@media(max-height:600px)]:min-h-10 [@media(max-height:600px)]:py-0.5 ${look}`}>
      {/* On the corner like a seal: the name keeps the whole line. */}
      {pub.chests[id].relics.length > 0 && <RelicIcon className="absolute -top-1.5 -right-1 h-4.5 w-4.5" />}
      <span className="relative">
        <Face seat={seat} className={`h-9 w-9 max-[360px]:h-7 max-[360px]:w-7 ${inside || justHome ? '' : 'opacity-60'}`} />
        {pub.chosenIds.includes(id) ? (
          <Check className={`${BADGE} bg-gold text-ink`} strokeWidth={4} />
        ) : (
          <Place
            aria-label={pick(inside ? T.inside : T.atHome)}
            className={`${BADGE} ${inside ? 'bg-panel-raised text-gold-soft' : 'bg-slate-300 text-ink'}`}
            strokeWidth={2.5}
          />
        )}
      </span>
      <div className="min-w-0 flex-1">
        <p className={`truncate text-xs ${isMe ? 'font-bold text-gold-soft' : 'text-slate-200'}`}>
          {isMe ? pick(T.you) : seat?.name}
        </p>
        <p className="flex items-center gap-[0.15em] text-sm font-bold max-[360px]:text-xs text-ivory tabular-nums">
          {chestTotal(pub.chests[id])}
          {inside && <span className={lost ? 'text-rose-300 line-through' : 'text-gold-soft'}>+{pub.bags[id]}</span>}
        </p>
      </div>
    </li>
  );
};

const BADGE = 'absolute -right-1 -bottom-1 h-4.5 w-4.5 rounded-full p-0.5';

/** Every door on the way through the vault, for tables without a TV. */
const Trail: React.FC<{ pub: VaultPublicState }> = ({ pub }) => {
  const { pick } = useI18n();
  return (
    <section className="velvet-panel px-2.5 py-3">
      <h3 className="mb-2 px-1 text-xs font-bold text-gold">{pick(T.trail)}</h3>
      <ol className="grid grid-cols-8 gap-1">
        {Array.from({ length: VAULT_DOORS }, (_, i) => (
          <Stage key={i} room={pub.rooms[i]} />
        ))}
      </ol>
    </section>
  );
};

const Stage: React.FC<{ room: VaultRoom | undefined }> = ({ room }) => {
  const { pick } = useI18n();
  if (!room) {
    return (
      <li aria-label={pick(T.closed)}>
        <VaultDoor className="mx-auto h-9 opacity-40" />
      </li>
    );
  }
  return (
    <li>
      <FindPicture
        find={room.find}
        className={`w-full rounded-lg border ${room.find.kind === 'danger' ? 'border-rose-400/70' : 'border-white/15'}`}
      />
      <span className="flex h-5 items-center justify-center gap-0.5 text-xs text-slate-200 tabular-nums">
        {room.floor > 0 && (
          <>
            <GemIcon className="h-3 w-3" />
            {room.floor}
          </>
        )}
        {room.relicTo && <House aria-label={pick(T.atHome)} className="h-3 w-3" />}
      </span>
    </li>
  );
};
