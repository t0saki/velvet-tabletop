import React, { useRef } from 'react';
import type { LocalizedText } from '../../../shared/types/common.js';
import type { IslesLogEntry, IslesPublicState } from '../../../shared/types/isles.js';
import type { DieFace } from '../../../shared/types/liarsdice.js';
import { useI18n } from '../../i18n/useI18n.js';
import { TvPlay } from '../../ui/PlayLayout.js';
import { useSeats } from '../../ui/useSeats.js';
import type { IslesProps } from '../IslesView.js';
import { Die } from '../liarsdice/Dice.js';
import { BUILDABLES, BuildIcon, Price } from './BuildBar.js';
import { FlyingGoods } from './FlyingGoods.js';
import { Island } from './Island.js';
import { SEA_CLASS } from './look.js';
import { isStaged, litHexes } from './table.js';
import { BUILD_NAMES, T, eventText, finaleText, type NameOf } from './text.js';
import { TvEnd } from './TvEnd.js';
import { TvOffer } from './TvOffer.js';
import { TvPlayers } from './TvPlayers.js';
import type { FinaleStage } from './useFinale.js';
import type { ThrowView } from './useThrow.js';

/** While people build and trade, the latest thing that happened is the headline. Throws have had theirs already. */
const headlineNews = ({ phase, log }: IslesPublicState): IslesLogEntry | null => {
  const last = log.at(-1);
  if (phase === 'act') return last && last.kind !== 'threw' ? last : null;
  return phase === 'extra' && last?.kind === 'built' ? last : null;
};

function headlineOf(pub: IslesPublicState, { stage }: ThrowView, finale: FinaleStage, nameOf: NameOf): LocalizedText {
  const name = nameOf(pub.activeId);
  const news = headlineNews(pub);
  if (news) return eventText(news, nameOf);
  const active = pub.players.find((p) => p.playerId === pub.activeId)!;
  switch (pub.phase) {
    case 'opening':
      return T.opening;
    case 'settle_village':
      return T.tvSettle(name, active.villages.length + 1);
    case 'settle_road':
      return T.tvSettleRoad(name);
    case 'roll':
      return T.turnOf(name);
    case 'rolled': {
      if (stage === 'tumble') return T.rolling(name);
      const [a, b] = pub.throw!.dice;
      return a + b === 7 ? T.pirateComes : T.rolledBy(name, a + b);
    }
    case 'discard':
      return T.tvDrop;
    case 'pirate':
      return T.tvPirate(name);
    case 'act':
      return T.waitAct(name);
    case 'trade':
      return T.tvOffer(name);
    case 'extra':
      return T.waitExtra;
    case 'finale':
      return finaleText(pub, finale, nameOf);
    case 'game_over':
      return T.wins(pub.rankings!.filter((r) => r.place === 1).map((r) => nameOf(r.playerId)));
  }
}

export const TvTable: React.FC<IslesProps> = ({ room, pub, isHost, onEmit, dice, finale }) => {
  const { pick } = useI18n();
  const { seatOf, nameOf } = useSeats(room);
  const stageArea = useRef<HTMLDivElement>(null);
  const settling = pub.phase === 'settle_village' || pub.phase === 'settle_road';
  const over = pub.phase === 'game_over';
  const paused = room.status === 'paused';
  const title = over ? [T.results] : [settling ? T.setUp : T.round(pub.round, pub.maxRounds), T.goal(pub.target)];

  return (
    <TvPlay
      title={title.map(pick).join(' · ')}
      // One line at any length, so that the island never jumps.
      headline={<span className="block truncate">{pick(headlineOf(pub, dice, finale, nameOf))}</span>}
      deadline={isStaged(pub.phase) ? undefined : pub.phaseDeadline}
      paused={paused}
    >
      {over ? (
        <TvEnd pub={pub} seatOf={seatOf} isHost={isHost} onEmit={onEmit} />
      ) : (
        <div ref={stageArea} className="relative grid h-full grid-cols-[15rem_minmax(0,1fr)_20rem] gap-5">
          <Side pub={pub} dice={dice} nameOf={nameOf} />
          <div className={`relative flex min-h-0 items-center justify-center overflow-hidden rounded-3xl border border-gold/30 ${SEA_CLASS}`}>
            <Island
              island={pub.island}
              players={pub.players}
              pirate={pub.pirate}
              lit={litHexes(pub, dice)}
              className="h-full w-full"
            />
            {pub.offer && (
              <TvOffer offer={pub.offer} asker={pub.players.find((p) => p.playerId === pub.activeId)!} seatOf={seatOf} />
            )}
          </div>
          <TvPlayers pub={pub} dice={dice} finale={finale} seatOf={seatOf} />
          {dice.stage === 'fly' && <FlyingGoods key={pub.throw!.seq} pub={pub} area={stageArea} paused={paused} />}
        </div>
      )}
    </TvPlay>
  );
};

/** The dice, what happened last, and the price list. */
const Side: React.FC<{ pub: IslesPublicState; dice: ThrowView; nameOf: NameOf }> = ({ pub, dice, nameOf }) => {
  const { pick } = useI18n();
  // Nothing before its time, and nothing twice.
  const log = dice.stage === 'tumble' || headlineNews(pub) ? pub.log.slice(0, -1) : pub.log;
  return (
    <div className="flex min-h-0 flex-col gap-4">
      <div className="flex h-24 items-center justify-center gap-4">
        {dice.dice?.map((face, i) => (
          <span key={i} className={dice.stage === 'tumble' ? 'animate-dice-tumble' : ''}>
            <Die face={face as DieFace} className={`h-20 w-20 ${pub.phase === 'roll' ? 'opacity-40' : ''}`} />
          </span>
        ))}
      </div>
      <ol className="min-h-0 flex-1 space-y-2.5 overflow-hidden [mask-image:linear-gradient(black_85%,transparent)] text-base leading-snug text-slate-300">
        {log
          .slice(-7)
          .reverse()
          .map((e) => (
            <li key={e.seq} className={`animate-card-deal ${e === pub.log.at(-1) ? 'font-bold text-ivory' : ''}`}>
              {pick(eventText(e, nameOf))}
            </li>
          ))}
      </ol>
      <ul className="velvet-panel shrink-0 space-y-1.5 px-4 py-3 text-base text-slate-200">
        {BUILDABLES.map((what) => (
          <li key={what} className="flex items-center gap-2">
            <BuildIcon what={what} color={2} className="h-7 w-7 shrink-0 text-gold-soft" />
            <span className="flex-1">{pick(BUILD_NAMES[what])}</span>
            <Price what={what} iconClass="h-5 w-5" />
          </li>
        ))}
      </ul>
    </div>
  );
};
