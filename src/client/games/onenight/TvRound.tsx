import React from 'react';
import { Eye } from 'lucide-react';
import {
  ONENIGHT_MIDDLE,
  ONENIGHT_NIGHT_ORDER,
  onenightIsMiddle,
  type OnenightPlace,
} from '../../../shared/types/onenight.js';
import { useI18n } from '../../i18n/useI18n.js';
import { Face } from '../../ui/Face.js';
import type { OnenightProps } from '../OnenightView.js';
import { FlipCard, RoleArt, RoleName } from './parts.js';
import { Sky } from './Sky.js';
import { cardPositions } from './replay.js';
import { ROLES } from './roles.js';
import { middleNumber } from './storyText.js';
import { T } from './text.js';

/** Where a card lies on the table: players in two rows, the middle between them. */
function layOut(playerIds: string[]): Record<OnenightPlace, { left: string; top: string }> {
  const upper = playerIds.slice(0, Math.ceil(playerIds.length / 2));
  // As if seen around a table, so the lower row runs backwards.
  const lower = playerIds.slice(upper.length).reverse();
  const row = (places: readonly OnenightPlace[], top: string, from: number, width: number) =>
    places.map((place, i) => [place, { left: `${from + ((i + 0.5) / places.length) * width}%`, top }]);
  return Object.fromEntries([
    ...row(upper, '14%', 0, 100),
    ...row(ONENIGHT_MIDDLE, '47.5%', 20, 60),
    ...row(lower, '79%', 0, 100),
  ]);
}

/**
 * The table with all its cards: face down at night, and in the replay face up and changing hands.
 * A card keeps its element while it moves, so that everybody can follow it.
 */
export const TvRound: React.FC<OnenightProps> = ({ pub, seats, reveal }) => {
  const { truth } = pub;
  const spots = layOut(pub.playerIds);
  const current = truth?.night[reveal.told - 1];
  const positions = truth && cardPositions(truth, reveal.told);
  return (
    <div className="grid h-full min-h-0 grid-cols-[1fr_20rem] gap-6">
      <div className="relative rounded-[3rem] border border-gold/25 bg-panel/60">
        <Sky isDay={pub.phase === 'dawn'} />
        {pub.playerIds.map((id) => {
          const isActing = current?.actorIds.includes(id);
          return (
            <span
              key={id}
              className="absolute flex w-40 -translate-x-1/2 translate-y-[3.9rem] items-center justify-center gap-2"
              style={spots[id]}
            >
              <Face seat={seats.seatOf(id)} className="h-9 w-9" ring={isActing ? 'ring-3 ring-gold' : undefined} />
              <span className={`truncate text-lg font-bold ${isActing ? 'text-gold-soft' : 'text-ivory'}`}>
                {seats.nameOf(id)}
              </span>
            </span>
          );
        })}
        {[...pub.playerIds, ...ONENIGHT_MIDDLE].map((card) => {
          const place = positions?.[card] ?? card;
          const isMoving = current?.swapped?.includes(place);
          const isSeen = current?.seen.some((s) => s.place === place);
          const isLit = isMoving || isSeen;
          return (
            <span
              key={card}
              className={`absolute -translate-x-1/2 -translate-y-1/2 transition-[left,top] duration-1000 ease-in-out ${
                isMoving ? 'z-20' : 'z-10'
              }`}
              style={spots[place]}
            >
              <span
                className={`relative block rounded-lg transition-opacity ${isLit ? 'ring-4 ring-gold' : ''} ${
                  current && !isLit ? 'opacity-65' : ''
                }`}
              >
                <TableCard card={card} truth={truth} />
                {isSeen && (
                  <span className="absolute -top-3 -right-3 flex h-9 w-9 items-center justify-center rounded-full bg-gold text-ink">
                    <Eye className="h-6 w-6" strokeWidth={2.5} />
                  </span>
                )}
              </span>
            </span>
          );
        })}
      </div>
      <NightOrder pub={pub} seats={seats} told={reveal.told} />
    </div>
  );
};

const TableCard: React.FC<{ card: OnenightPlace; truth: OnenightProps['pub']['truth'] }> = ({ card, truth }) => {
  const role = truth?.dealt[card];
  return (
    <>
      <FlipCard role={role} open={Boolean(role)} className="w-22" />
      {role ? (
        <RoleName
          role={role}
          className="absolute bottom-1 left-1/2 -translate-x-1/2 rounded bg-ink/90 px-1.5 text-base font-bold whitespace-nowrap"
        />
      ) : (
        onenightIsMiddle(card) && (
          <span className="title-display absolute inset-0 flex items-center justify-center text-4xl text-ivory [text-shadow:0_2px_8px_black]">
            {middleNumber(card)}
          </span>
        )
      )}
    </>
  );
};

/** Who wakes up after whom. In the replay it fills with names as the steps are told. */
const NightOrder: React.FC<Pick<OnenightProps, 'pub' | 'seats'> & { told: number }> = ({ pub, seats, told }) => {
  const { pick } = useI18n();
  const night = pub.truth?.night;
  const roles = ONENIGHT_NIGHT_ORDER.filter((role) => pub.deck.includes(role));
  return (
    <section className="velvet-panel flex min-h-0 flex-col p-4">
      <h2 className="title-display mb-2 text-2xl text-gold-soft">{pick(T.nightOrder)}</h2>
      <ol className="flex min-h-0 flex-1 flex-col justify-between gap-1">
        {roles.map((role) => {
          const index = night?.findIndex((step) => step.role === role) ?? -1;
          const isCurrent = index >= 0 && index === told - 1;
          let note = pick(ROLES[role].power);
          if (night && index < 0) note = pick(T.inMiddle);
          else if (night) note = index < told ? night[index].actorIds.map(seats.nameOf).join(pick(T.and)) : '';
          return (
            <li
              key={role}
              className={`flex min-h-0 items-center gap-3 rounded-xl border px-2 py-1 ${
                isCurrent ? 'border-gold bg-gold/20' : 'border-transparent'
              } ${night && index < 0 ? 'opacity-50' : ''}`}
            >
              <RoleArt role={role} className="h-13" />
              <div className="min-w-0">
                <RoleName role={role} className="block text-lg leading-tight font-bold" />
                <p className={`text-base leading-tight ${night ? 'truncate text-ivory' : 'text-slate-300'}`}>{note}</p>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
};
