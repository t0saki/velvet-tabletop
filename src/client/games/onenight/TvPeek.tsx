import React from 'react';
import { Check } from 'lucide-react';
import { useI18n } from '../../i18n/useI18n.js';
import { Face } from '../../ui/Face.js';
import type { OnenightProps } from '../OnenightView.js';
import { RoleArt, RoleName, TileGrid } from './parts.js';
import { ROLES } from './roles.js';
import { deckCounts } from './text.js';

/** The whole set in the open while everybody looks at the own card: the talk will be about it. */
export const TvPeek: React.FC<OnenightProps> = ({ pub, seats }) => {
  const { pick } = useI18n();
  const cards = deckCounts(pub.deck);
  const isRoomy = cards.length <= 6;
  return (
    <div className="flex h-full min-h-0 flex-col gap-4">
      <div className="min-h-0 flex-1">
        <TileGrid items={cards} columns={cards.length === 7 || cards.length === 8 ? 4 : 3}>
          {({ role, count }, style) => (
            <li key={role} style={style} className="velvet-panel flex min-h-0 items-center gap-4 p-3">
              <span className="relative shrink-0">
                <RoleArt role={role} className={isRoomy ? 'h-46' : 'h-29'} />
                {count > 1 && (
                  <span className="title-display absolute -right-2 -bottom-1 rounded-lg border border-gold bg-ink px-2 text-2xl text-gold-soft">
                    ×{count}
                  </span>
                )}
              </span>
              <div className="min-w-0">
                <RoleName role={role} className={`title-display block leading-tight ${isRoomy ? 'text-3xl' : 'text-xl'}`} />
                <p className={`mt-1 leading-snug text-slate-200 ${isRoomy ? 'text-xl' : 'text-base'}`}>
                  {pick(ROLES[role].power)}
                </p>
              </div>
            </li>
          )}
        </TileGrid>
      </div>
      <ul className="flex justify-center gap-5">
        {pub.playerIds.map((id) => {
          const isReady = pub.readyIds.includes(id);
          return (
            <li key={id} className={`flex w-24 flex-col items-center gap-1 ${isReady ? '' : 'opacity-60'}`}>
              <span className="relative">
                <Face seat={seats.seatOf(id)} className="h-14 w-14" />
                {isReady && (
                  <span className="absolute -right-1 -bottom-1 flex h-6 w-6 items-center justify-center rounded-full bg-gold text-ink">
                    <Check className="h-4 w-4" strokeWidth={4} />
                  </span>
                )}
              </span>
              <span className="w-full truncate text-center text-base text-ivory">{seats.nameOf(id)}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
};
