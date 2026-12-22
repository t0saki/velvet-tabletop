import React from 'react';
import {
  MONOPOLY_TILES,
  groupTiles,
  isProperty,
  ownsGroup,
  stationRent,
  streetRent,
  utilityRentPerPip,
  type MonopolyProperty,
  type MonopolyPublicState,
  type MonopolyStreet,
} from '../../../shared/types/monopoly.js';
import { useI18n } from '../../i18n/useI18n.js';
import { Floors, TileIcon, tileColor } from './look.js';
import { GROUP_NAMES, SPECIAL_TEXT, T, yen, type NameOf } from './text.js';

/** Why this property matters to somebody: it completes their set, or another player holds the other half. */
export function setHint(pub: MonopolyPublicState, tile: MonopolyProperty, playerId: string | undefined, nameOf: NameOf) {
  if (tile.kind !== 'street') return null;
  const [other] = groupTiles(tile.group).filter((t) => t.index !== tile.index);
  const { ownerId } = pub.properties[other.index];
  if (!ownerId) return null;
  return ownerId === playerId ? T.completes : T.blocks(nameOf(ownerId));
}

const Row: React.FC<{ label: string; values: string[]; now?: boolean }> = ({ label, values, now = false }) => (
  <div className={`flex items-baseline justify-between gap-3 rounded px-2 ${now ? 'bg-gold/20 text-gold-soft' : ''}`}>
    <span>{label}</span>
    <span className="flex tabular-nums">
      {values.map((v, i) => (
        <span key={i} className={`min-w-[4.4em] text-right whitespace-nowrap font-bold ${i > 0 ? 'text-gold-soft' : ''}`}>
          {v}
        </span>
      ))}
    </span>
  </div>
);

/** Every rent of one property, with the one that counts now marked. Sizes follow the font around it. */
const RentTable: React.FC<{ pub: MonopolyPublicState; tile: MonopolyProperty }> = ({ pub, tile }) => {
  const { pick } = useI18n();
  const { ownerId, floors } = pub.properties[tile.index];
  const turbo = pub.partyTurboRent;
  if (tile.kind === 'street') {
    return (
      <>
        <Row label={pick(T.rent)} values={[pick(T.oneOf), pick(T.wholeSet)]} />
        {T.rentBy.map((label, n) => (
          <Row
            key={n}
            label={pick(label)}
            values={[false, true].map((whole) => yen(streetRent(tile, n, whole, turbo)))}
            now={ownerId !== null && floors === n}
          />
        ))}
      </>
    );
  }
  const owned = MONOPOLY_TILES.filter((t) => t.kind === tile.kind && ownerId && pub.properties[t.index].ownerId === ownerId);
  const counts = tile.kind === 'station' ? [1, 2, 3] : [1, 2];
  return counts.map((n) => (
    <Row
      key={n}
      label={pick((tile.kind === 'station' ? T.stations : T.utilities)(n))}
      values={[tile.kind === 'station' ? yen(stationRent(tile, n, turbo)) : pick(T.rentPips(utilityRentPerPip(n, turbo)))]}
      now={owned.length === n}
    />
  ));
};

const pairOf = (tile: MonopolyStreet, floors: number, turbo: boolean): [number, number] => [
  streetRent(tile, floors, false, turbo),
  streetRent(tile, floors, true, turbo),
];

/** The printed card of a tile. `compact` leaves out the rent table. */
export const DeedCard: React.FC<{
  pub: MonopolyPublicState;
  index: number;
  nameOf: NameOf;
  /** The person holding this phone. */
  viewerId?: string;
  /** Who is about to get it, when that is not simply the viewer. */
  buyerId?: string;
  compact?: boolean;
}> = ({ pub, index, nameOf, viewerId, buyerId, compact = false }) => {
  const { pick } = useI18n();
  const tile = MONOPOLY_TILES[index];
  if (!isProperty(tile)) {
    return (
      <div className="rounded-xl border border-gold/40 bg-panel-raised px-4 py-4 text-center">
        <TileIcon tile={tile} className="mx-auto h-[2em] w-[2em] text-gold" />
        <p className="title-display mt-1 text-[1.35em] text-ivory">{pick(tile.name)}</p>
        <p className="text-slate-300">{pick(SPECIAL_TEXT[tile.kind])}</p>
      </div>
    );
  }
  const { ownerId, floors } = pub.properties[index];
  const found = setHint(pub, tile, buyerId ?? viewerId, nameOf);
  const hint = found === T.completes && buyerId && buyerId !== viewerId ? T.completesFor(nameOf(buyerId)) : found;
  const whole = tile.kind === 'street' && ownerId !== null && ownsGroup(pub.properties, ownerId, tile.group);
  return (
    <div className="overflow-hidden rounded-xl border border-gold/40 bg-panel-raised text-left">
      <div className="flex items-center justify-between gap-3 px-3 py-1.5 text-ink" style={{ background: tileColor(tile) }}>
        <span className="title-display text-[1.35em] leading-tight">{pick(tile.name)}</span>
        {tile.kind === 'street' ? <Floors count={floors} className="h-[1em]" /> : <TileIcon tile={tile} className="h-[1.3em] w-[1.3em]" />}
      </div>
      <div className="space-y-0.5 px-1.5 py-2 text-slate-200">
        <div className="flex justify-between px-2 pb-1">
          <span>{pick(ownerId ? (ownerId === viewerId ? T.yours : T.ownedBy(nameOf(ownerId))) : T.bankPrice)}</span>
          <span className="font-black tabular-nums text-ivory">{yen(tile.price)}</span>
        </div>
        {compact ? (
          tile.kind === 'street' && (
            <p className="px-2">{pick(T.rentPair(...pairOf(tile, floors, pub.partyTurboRent)))}</p>
          )
        ) : (
          <>
            <RentTable pub={pub} tile={tile} />
            {tile.kind === 'street' && (
              <p className="px-2 pt-1 text-[0.85em] text-slate-400">
                {pick(T.setRule(GROUP_NAMES[tile.group]))} · {pick(T.floorCosts(tile.floorCost))}
              </p>
            )}
          </>
        )}
        {hint && !whole && <p className="px-2 pt-0.5 font-bold text-gold-soft">{pick(hint)}</p>}
      </div>
    </div>
  );
};
