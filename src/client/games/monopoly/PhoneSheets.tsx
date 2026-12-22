import React, { useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import {
  MONOPOLY_MAX_FLOORS,
  canBuildOn,
  isIn,
  ownedTiles,
  ownsGroup,
  propertyAt,
  streetRent,
  worthOf,
  type MonopolyPlayerPublic,
  type MonopolyPublicState,
} from '../../../shared/types/monopoly.js';
import { useI18n } from '../../i18n/useI18n.js';
import { ConfirmButton } from '../../ui/ConfirmButton.js';
import { Sheet } from '../../ui/Sheet.js';
import { setHint } from './Deed.js';
import { DeedChip, Floors, PLAYER_COLORS } from './look.js';
import { Guarded } from './PhoneControls.js';
import { T, yen, type NameOf } from './text.js';

export const BuildSheet: React.FC<{
  pub: MonopolyPublicState;
  me: MonopolyPlayerPublic;
  onBuild: (tile: number) => void;
  onClose: () => void;
}> = ({ pub, me, onBuild, onClose }) => {
  const { pick } = useI18n();
  const streets = ownedTiles(pub.properties, me.playerId).filter((t) => t.kind === 'street');
  return (
    <Sheet open onClose={onClose} title={pick(T.buildTitle)}>
      <p className="mb-3 text-sm text-slate-300">{pick(T.buildHint)}</p>
      <ul className="space-y-2 pb-2">
        {streets.map((tile) => {
          const { floors } = pub.properties[tile.index];
          const whole = ownsGroup(pub.properties, me.playerId, tile.group);
          const rent = (n: number) => streetRent(tile, n, whole, pub.partyTurboRent);
          return (
            <li key={tile.index} className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/5 p-2.5">
              <DeedChip tile={tile} holding={pub.properties[tile.index]} className="h-8 w-8 text-sm" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold text-ivory">{pick(tile.name)}</p>
                <p className="text-xs text-slate-300">
                  {floors < MONOPOLY_MAX_FLOORS ? pick(T.buildRow(rent(floors), rent(floors + 1))) : pick(T.rentBy[floors])}
                </p>
              </div>
              {floors < MONOPOLY_MAX_FLOORS && (
                <ConfirmButton
                  disabled={!canBuildOn(pub.properties, me, tile)}
                  onConfirm={() => onBuild(tile.index)}
                  className="btn-ghost min-h-12 min-w-28 px-3 text-sm"
                  armedClassName="btn-gold min-h-12 min-w-28 px-3 text-sm"
                >
                  {pick(me.cash < tile.floorCost ? T.noFunds : T.buildFor(tile.floorCost))}
                </ConfirmButton>
              )}
            </li>
          );
        })}
      </ul>
    </Sheet>
  );
};

const roundTo100 = (n: number) => Math.round(n / 100) * 100;

export const OfferSheet: React.FC<{
  pub: MonopolyPublicState;
  me: MonopolyPlayerPublic;
  nameOf: NameOf;
  onOffer: (tile: number, price: number) => void;
  onClose: () => void;
}> = ({ pub, me, nameOf, onOffer, onClose }) => {
  const { pick } = useI18n();
  const [choice, setChoice] = useState<{ tile: number; price: number } | null>(null);
  const others = pub.players.filter((p) => isIn(p) && p.playerId !== me.playerId);
  const helps = (index: number) => setHint(pub, propertyAt(index)!, me.playerId, nameOf) === T.completes;
  const forSale = others
    .flatMap((p) => ownedTiles(pub.properties, p.playerId).map((tile) => ({ tile, owner: p })))
    .sort((a, b) => Number(helps(b.tile.index)) - Number(helps(a.tile.index)));

  const chosen = choice && forSale.find(({ tile }) => tile.index === choice.tile);
  const worth = chosen ? worthOf(pub.properties, chosen.tile) : 0;
  const most = Math.floor(me.cash / 100) * 100;
  const setPrice = (price: number) => choice && setChoice({ ...choice, price: Math.min(most, Math.max(100, roundTo100(price))) });

  return (
    <Sheet
      open
      onClose={onClose}
      title={pick(T.offerTitle)}
      footer={
        choice &&
        chosen && (
          // It comes up where the list was, possibly right under the finger.
          <Guarded key={choice.tile}>
            <div className="space-y-2.5">
              <p className="flex justify-between gap-3 text-sm">
                <span className="font-bold text-ivory">{pick(chosen.tile.name)}</span>
                <span className="text-slate-300">{pick(T.offerWorth(worth))}</span>
              </p>
              <div className="flex items-center gap-2">
                <button type="button" aria-label={pick(T.less)} onClick={() => setPrice(choice.price - 100)} className="btn-ghost flex h-12 w-14 items-center justify-center">
                  <Minus className="h-5 w-5" />
                </button>
                <output className="title-display flex-1 text-center text-2xl tabular-nums text-gold-soft">{yen(choice.price)}</output>
                <button type="button" aria-label={pick(T.more)} onClick={() => setPrice(choice.price + 100)} className="btn-ghost flex h-12 w-14 items-center justify-center">
                  <Plus className="h-5 w-5" />
                </button>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {[1.2, 1.5, 2].map((factor) => (
                  <button
                    key={factor}
                    type="button"
                    disabled={roundTo100(worth * factor) > most}
                    onClick={() => setPrice(worth * factor)}
                    className="btn-ghost min-h-11 text-sm tabular-nums"
                  >
                    {yen(roundTo100(worth * factor))}
                  </button>
                ))}
              </div>
              <button type="button" onClick={() => onOffer(choice.tile, choice.price)} className="btn-gold min-h-13 w-full truncate px-3 text-base">
                {pick(T.offerSend(nameOf(chosen.owner.playerId), choice.price))}
              </button>
            </div>
          </Guarded>
        )
      }
    >
      <p className="mb-3 text-sm text-slate-300">{pick(T.offerHint)}</p>
      <ul className="space-y-2 pb-2">
        {forSale.map(({ tile, owner }) => (
          <li key={tile.index}>
            <button
              type="button"
              aria-pressed={choice?.tile === tile.index}
              onClick={() => setChoice({ tile: tile.index, price: Math.min(most, roundTo100(worthOf(pub.properties, tile) * 1.2)) })}
              className={`flex min-h-14 w-full items-center gap-3 rounded-xl border p-2.5 text-left ${
                choice?.tile === tile.index ? 'border-gold bg-gold/15' : 'border-white/10 bg-white/5'
              }`}
            >
              <DeedChip tile={tile} holding={pub.properties[tile.index]} className="h-8 w-8 text-sm" />
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2 text-sm font-bold text-ivory">
                  <span className="truncate">{pick(tile.name)}</span>
                  <Floors count={pub.properties[tile.index].floors} />
                </span>
                {helps(tile.index) && <span className="block text-xs font-bold text-gold-soft">{pick(T.makesSet)}</span>}
              </span>
              <span className="flex max-w-28 items-center gap-1.5 text-xs text-slate-200">
                <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: PLAYER_COLORS[owner.color] }} />
                <span className="truncate">{nameOf(owner.playerId)}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </Sheet>
  );
};
