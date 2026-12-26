import React from 'react';
import {
  VAULT_DANGERS,
  cardsOfDanger,
  dangersMet,
  vaultRisk,
  type VaultMemories,
  type VaultPlace,
  type VaultPublicState,
} from '../../../shared/types/vault.js';
import { useI18n } from '../../i18n/useI18n.js';
import { Face } from '../../ui/Face.js';
import type { SeatOf } from '../../ui/useSeats.js';
import { DangerGlyph, GemIcon, RelicIcon } from './look.js';
import { DANGER, T, isWayOut, riskPercent } from './text.js';

/** Which dangers have been met, and what that means for the next door. */
export const Dangers: React.FC<{ pub: VaultPublicState }> = ({ pub }) => {
  const { pick } = useI18n();
  const met = dangersMet(pub.rooms);
  const percent = riskPercent(pub);
  return (
    <section>
      <ul className="grid grid-cols-5 gap-1.5">
        {VAULT_DANGERS.map((danger) => {
          const seen = met.includes(danger);
          const live = seen && cardsOfDanger(danger, pub.removed) > 1;
          return (
            <li
              key={danger}
              className={`flex flex-col items-center gap-0.5 rounded-xl border px-0.5 py-1.5 [@media(max-height:600px)]:gap-0 [@media(max-height:600px)]:py-1 ${
                live
                  ? 'border-rose-400/80 bg-rose-950/80 text-rose-100'
                  : seen
                    ? 'border-white/30 bg-panel/85 text-slate-200'
                    : 'border-white/10 bg-panel/85 text-slate-400'
              }`}
            >
              <DangerGlyph danger={danger} className="h-6 w-6 [@media(max-height:600px)]:h-5 [@media(max-height:600px)]:w-5" />
              <span className="w-full truncate text-center text-2xs leading-tight tracking-tight">{pick(DANGER[danger])}</span>
            </li>
          );
        })}
      </ul>
      {pub.showRisk && pub.phase !== 'collapse' && (
        <p className="mt-1.5 flex h-5 items-center justify-center gap-1.5 text-center text-xs text-slate-300 [@media(max-height:600px)]:mt-1">
          {isWayOut(pub) ? null : percent > 0 ? (
            <>
              <span className="title-display text-lg leading-none text-rose-200">{percent}%</span>
              {pick(T.riskCount(vaultRisk(pub)))}
            </>
          ) : (
            pick(T.safe)
          )}
        </p>
      )}
    </section>
  );
};

/** Everybody in order on a phone, with what is in the chests. */
export const PlaceList: React.FC<{
  pub: VaultPublicState;
  places: readonly VaultPlace[];
  me: string | undefined;
  seatOf: SeatOf;
  /** A word under each name. */
  note: (playerId: string) => React.ReactNode;
}> = ({ pub, places, me, seatOf, note }) => (
  <ol className="space-y-1.5">
    {places.map(({ playerId, place, total }) => (
      <li
        key={playerId}
        className={`flex min-h-12 items-center gap-2.5 rounded-2xl border px-3 max-[360px]:gap-1.5 max-[360px]:px-2 ${
          place === 1 && total > 0 ? 'border-gold bg-gold/15' : 'border-white/10 bg-white/5'
        }`}
      >
        <span className="title-display w-5 text-center text-lg text-gold-soft">{place}</span>
        <Face seat={seatOf(playerId)} className="h-9 w-9" />
        <div className="min-w-0 flex-1 text-sm leading-tight">
          <p className={`truncate ${playerId === me ? 'font-bold text-gold-soft' : ''}`}>{seatOf(playerId)?.name}</p>
          {note(playerId)}
        </div>
        <Total pub={pub} playerId={playerId} total={total} className="text-lg" />
      </li>
    ))}
  </ol>
);

/** What the expedition that has just ended did to somebody's gems. */
export const Gain: React.FC<{ pub: VaultPublicState; playerId: string; className: string }> = ({
  pub,
  playerId,
  className,
}) => {
  const { pick } = useI18n();
  const brought = pub.brought[playerId];
  const home = brought !== undefined;
  return (
    <span className={`block font-bold tabular-nums ${home ? 'text-gold-soft' : 'text-rose-300'} ${className}`}>
      {home ? `+${brought}` : pick(T.lost(pub.collapse?.losses[playerId] ?? 0))}
    </span>
  );
};

/** One relic, or how many. Takes its size from the text around it. */
export const Relics: React.FC<{ count: number }> = ({ count }) =>
  count > 0 && (
    <span className="flex items-center font-bold text-gold-soft tabular-nums">
      <RelicIcon className="h-[1.2em] w-[1.2em]" />
      {count > 1 && <span className="text-[0.75em]">×{count}</span>}
    </span>
  );

export const Total: React.FC<{ pub: VaultPublicState; playerId: string; total: number; className: string }> = ({
  pub,
  playerId,
  total,
  className,
}) => (
  <span className={`flex items-center gap-[0.3em] font-bold text-ivory tabular-nums ${className}`}>
    <Relics count={pub.chests[playerId].relics.length} />
    <GemIcon className="h-[1em] w-[1em]" />
    {total}
  </span>
);

const KINDS = ['bestHaul', 'buried', 'goodGuesses'] as const satisfies ReadonlyArray<keyof VaultMemories>;

/** Three small honours for the talk afterwards, sized by the text around them. Leaves out what nobody earned. */
export const Memories: React.FC<{ pub: VaultPublicState; seatOf: SeatOf; className: string }> = ({
  pub,
  seatOf,
  className,
}) => {
  const { pick } = useI18n();
  const honours = KINDS.flatMap((kind) => {
    const values = pub.memories?.[kind] ?? {};
    const best = Math.max(0, ...Object.values(values));
    const holder = pub.seatOrder.find((id) => values[id] === best);
    return best > 0 && holder ? [{ kind, best, holder }] : [];
  });
  return (
    <ul className={className}>
      {honours.map(({ kind, best, holder }) => (
        <li key={kind} className="velvet-panel flex items-center gap-3 rounded-2xl px-3 py-2">
          <Face seat={seatOf(holder)} className="h-[2.4em] w-[2.4em]" />
          <div className="min-w-0 flex-1">
            <p className="text-[0.85em] text-gold">{pick(T.memories[kind])}</p>
            <p className="truncate font-bold text-ivory">{seatOf(holder)?.name}</p>
          </div>
          <span className="text-slate-200">{pick(T.memory[kind](best))}</span>
        </li>
      ))}
    </ul>
  );
};
