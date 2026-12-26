import React from 'react';
import { Footprints, House } from 'lucide-react';
import type { LocalizedText } from '../../../shared/types/common.js';
import { chestTotal, type VaultPublicState } from '../../../shared/types/vault.js';
import { useI18n } from '../../i18n/useI18n.js';
import { Face } from '../../ui/Face.js';
import { TvPlay } from '../../ui/PlayLayout.js';
import { useSeats, type SeatOf } from '../../ui/useSeats.js';
import type { VaultProps } from '../VaultView.js';
import { GemIcon } from './look.js';
import { Relics } from './shared.js';
import { T, leadText, turnText, winnerText } from './text.js';
import { TvCorridor } from './TvCorridor.js';
import { TvEnd, TvStandings } from './TvResults.js';

export const TvTable: React.FC<VaultProps> = ({ room, pub, turned, isHost, onEmit }) => {
  const { pick } = useI18n();
  const { seatOf, nameOf } = useSeats(room);

  const headline = (): LocalizedText => {
    switch (pub.phase) {
      case 'enter':
        return T.enter(pub);
      case 'door':
        return T.door(pub.rooms.length + 1);
      case 'choose':
        return pub.insideIds.length === 1
          ? T.lastOne(nameOf(pub.insideIds[0]))
          : T.tableChooses(pub.chosenIds.length, pub.insideIds.length);
      case 'turn':
        return turnText(pub, turned, nameOf);
      case 'collapse':
        return T.again(pub.collapse!.danger);
      case 'camp':
        return leadText(pub, nameOf);
      case 'game_over':
        return winnerText(pub, nameOf);
    }
  };

  const body = () => {
    if (pub.phase === 'game_over') return <TvEnd pub={pub} seatOf={seatOf} isHost={isHost} onEmit={onEmit} />;
    if (pub.phase === 'camp') return <TvStandings pub={pub} seatOf={seatOf} />;
    return (
      <div className="grid h-full grid-cols-[17rem_1fr] gap-5">
        <Camp pub={pub} seatOf={seatOf} />
        <TvCorridor pub={pub} turned={turned} seatOf={seatOf} />
      </div>
    );
  };

  return (
    <TvPlay
      title={pick(pub.phase === 'game_over' ? T.results : T.progress(pub))}
      headline={pick(headline())}
      deadline={pub.phase === 'choose' ? pub.phaseDeadline : undefined}
      paused={room.status === 'paused'}
    >
      {body()}
    </TvPlay>
  );
};

/** Everybody's chest. Those who are home light up, those inside are only expected back. */
const Camp: React.FC<{ pub: VaultPublicState; seatOf: SeatOf }> = ({ pub, seatOf }) => {
  const { pick } = useI18n();
  return (
    <section className="velvet-panel flex min-h-0 flex-col px-3 py-3">
      <h3 className="mb-1.5 px-1 text-base font-bold text-gold">{pick(T.chests)}</h3>
      <ul className="flex min-h-0 flex-1 flex-col gap-1">
        {pub.seatOrder.map((id) => {
          const inside = pub.insideIds.includes(id);
          const brought = pub.brought[id];
          return (
            <li
              key={id}
              className={`flex max-h-18 min-h-0 flex-1 items-center gap-2 rounded-xl px-2 transition-colors duration-700 ${
                inside ? 'text-slate-300' : 'bg-gold/15 text-ivory'
              }`}
            >
              {inside ? (
                <Footprints aria-label={pick(T.inside)} className="h-4.5 w-4.5 shrink-0 text-slate-400" />
              ) : (
                <House aria-label={pick(T.atHome)} className="h-4.5 w-4.5 shrink-0 text-gold-soft" />
              )}
              <Face seat={seatOf(id)} className={`${pub.seatOrder.length <= 7 ? 'h-11 w-11' : 'h-8 w-8'} ${inside ? 'opacity-50' : ''}`} />
              <div className="min-w-0 flex-1 text-base leading-tight">
                <p className="truncate">{seatOf(id)?.name}</p>
                <div className="flex items-center gap-2 leading-tight">
                  {brought !== undefined && (
                    <span className="animate-card-deal font-bold text-gold-soft tabular-nums">+{brought}</span>
                  )}
                  <Relics count={pub.chests[id].relics.length} />
                </div>
              </div>
              <span className="flex items-center gap-1">
                <span className="title-display text-2xl leading-none tabular-nums">{chestTotal(pub.chests[id])}</span>
                <GemIcon className="h-4 w-4" />
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
};
