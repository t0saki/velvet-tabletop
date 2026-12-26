import React from 'react';
import { RectangleVertical, Route, ScrollText, Shield } from 'lucide-react';
import type { LocalizedText } from '../../../shared/types/common.js';
import {
  ISLES_MAPS,
  exchangeRates,
  type IslesChanceCard,
  type IslesPlayerPublic,
  type IslesPrivateState,
  type IslesPublicState,
  type IslesRanking,
} from '../../../shared/types/isles.js';
import { useI18n } from '../../i18n/useI18n.js';
import { Points } from '../../ui/results.js';
import type { SeatOf } from '../../ui/useSeats.js';
import { BUILDABLES, BuildIcon, Price } from './BuildBar.js';
import { ResourceIcon, Settler } from './look.js';
import { landmarksShown, type FinaleStage } from './useFinale.js';
import { BUILD_HINTS, BUILD_NAMES, CHANCE_TEXT, T, eventText, scoreParts, type NameOf } from './text.js';

const Stat: React.FC<{ icon: typeof Route; label: LocalizedText; value: number; crowned?: boolean }> = ({
  icon: Icon,
  label,
  value,
  crowned,
}) => {
  const { pick } = useI18n();
  return (
    <span
      role="img"
      aria-label={`${value} ${pick(label)}`}
      className={`inline-flex items-center gap-[0.2em] tabular-nums ${
        crowned ? 'rounded-full bg-gold px-[0.45em] font-black text-ink' : ''
      }`}
    >
      <Icon className="h-[1.05em] w-[1.05em]" />
      {value}
    </span>
  );
};

const STATS: ReadonlyArray<{
  icon: typeof Route;
  label: LocalizedText;
  value: (p: IslesPlayerPublic) => number;
  crowned?: (pub: IslesPublicState) => string | null;
}> = [
  { icon: RectangleVertical, label: T.cards, value: (p) => p.cards },
  { icon: ScrollText, label: T.chanceCards, value: (p) => p.chance },
  { icon: Route, label: T.roads, value: (p) => p.roadLength, crowned: (pub) => pub.longestRoadId },
  { icon: Shield, label: T.guards, value: (p) => p.guards, crowned: (pub) => pub.mostGuardsId },
];

/** Cards in hand, chance cards, road and guards. Whoever holds a title has it in gold. `brief`: only the hand and titles. */
export const Stats: React.FC<{ pub: IslesPublicState; p: IslesPlayerPublic; brief?: boolean }> = ({ pub, p, brief }) =>
  STATS.map((stat) => ({ ...stat, isCrowned: stat.crowned?.(pub) === p.playerId }))
    .filter(({ label, isCrowned }) => !brief || isCrowned || label === T.cards)
    .map(({ icon, label, value, isCrowned }) => (
      <Stat key={label.en} icon={icon} label={label} value={value(p)} crowned={isCrowned} />
    ));

/** What the small signs in the rows above mean. */
export const Legend: React.FC<{ className: string }> = ({ className }) => {
  const { pick } = useI18n();
  return (
    <p className={`flex flex-wrap items-center justify-center text-slate-300 ${className}`}>
      {STATS.map(({ icon: Icon, label }) => (
        <span key={label.en} className="inline-flex items-center gap-[0.2em]">
          <Icon aria-hidden className="h-[1.05em] w-[1.05em]" />
          {pick(label)}
        </span>
      ))}
    </p>
  );
};

/** Hidden points that have just come to light. */
export const LandmarkBadge: React.FC<{ count: number }> = ({ count }) => {
  const { pick } = useI18n();
  return (
    <span className="animate-flip-in rounded-full bg-gold px-[0.6em] font-black text-ink">{pick(T.landmarks(count))}</span>
  );
};

export const PlayerRows: React.FC<{
  pub: IslesPublicState;
  priv: IslesPrivateState | null;
  finale: FinaleStage;
  seatOf: SeatOf;
}> = ({ pub, priv, finale, seatOf }) => {
  const { pick } = useI18n();
  return (
    <ul className="space-y-1.5">
      {pub.players.map((p) => {
        const mine = p.playerId === priv?.playerId;
        const shown = landmarksShown(p, finale);
        // Everybody knows their own.
        const extra = mine ? priv.total - p.points : shown;
        return (
          <li
            key={p.playerId}
            className={`flex min-h-13 items-center gap-3 rounded-2xl border bg-panel/90 px-3 py-1.5 ${
              p.playerId === pub.activeId ? 'border-gold-bright' : 'border-white/10'
            }`}
          >
            <Settler seat={seatOf(p.playerId)} color={p.color} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-bold">
                {seatOf(p.playerId)?.name}
                {mine && <span className="ml-1.5 text-xs text-emerald-300">{pick(T.you)}</span>}
                {p.away && <span className="ml-1.5 text-xs text-amber-200">{pick(T.away)}</span>}
              </p>
              <p className="flex items-center gap-3 text-xs text-slate-300">
                {shown > 0 ? <LandmarkBadge count={shown} /> : <Stats pub={pub} p={p} />}
              </p>
            </div>
            <div className="text-right leading-tight">
              <p className="title-display text-2xl tabular-nums text-gold-soft">{p.points + extra}</p>
              {mine && extra > 0 && shown === 0 && <p className="text-2xs text-slate-300">{pick(T.hiddenPoints(extra))}</p>}
            </div>
          </li>
        );
      })}
      <li>
        <Legend className="gap-x-3 pt-0.5 text-2xs" />
      </li>
    </ul>
  );
};

/** This player's chance cards, to look up at any time. */
export const OwnChance: React.FC<{ chance: IslesChanceCard[] }> = ({ chance }) => {
  const { pick } = useI18n();
  return (
    <section className="velvet-panel px-4 py-3 text-sm">
      <h3 className="mb-1.5 font-bold text-gold">{pick(T.chanceTitle)}</h3>
      <ul className="space-y-1.5">
        {[...new Set(chance.map((c) => c.kind))].map((kind) => {
          const count = chance.filter((c) => c.kind === kind).length;
          return (
            <li key={kind} className="text-slate-300">
              <b className="mr-2 text-ivory">
                {pick(CHANCE_TEXT[kind].name)}
                {count > 1 && ` ×${count}`}
              </b>
              {pick(CHANCE_TEXT[kind].effect)}
            </li>
          );
        })}
      </ul>
    </section>
  );
};

/** What things cost and how the numbers and harbours work, for whoever forgot. */
export const Guide: React.FC<{ pub: IslesPublicState; me: IslesPlayerPublic | undefined }> = ({ pub, me }) => {
  const { pick } = useI18n();
  const rates = me && exchangeRates(ISLES_MAPS[pub.island.size], pub.island, me);
  return (
    <section className="velvet-panel space-y-3 px-4 py-3 text-sm text-slate-200">
      <h3 className="font-bold text-gold">{pick(T.costs)}</h3>
      <ul className="space-y-2">
        {BUILDABLES.map((what) => (
          <li key={what} className="flex items-center gap-2.5">
            <BuildIcon what={what} color={me?.color ?? 2} className="h-7 w-7 shrink-0 text-gold-soft" />
            <div className="min-w-0 flex-1">
              <p className="font-bold">{pick(BUILD_NAMES[what])}</p>
              <p className="text-xs text-slate-300">{pick(BUILD_HINTS[what])}</p>
            </div>
            <Price what={what} iconClass="h-5 w-5" />
          </li>
        ))}
      </ul>
      {rates && (
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
          {pick(T.withBank)}
          {(Object.keys(rates) as Array<keyof typeof rates>).map((r) => (
            <span key={r} className={`flex items-center gap-1 tabular-nums ${rates[r] < 4 ? 'font-bold text-gold-soft' : ''}`}>
              <ResourceIcon kind={r} className="h-4 w-4" />
              {rates[r]}:1
            </span>
          ))}
        </p>
      )}
      {[T.numberRule, T.harbourRule, T.titleRoad, T.titleGuards].map((rule) => (
        <p key={rule.en} className="text-xs text-slate-300">
          {pick(rule)}
        </p>
      ))}
    </section>
  );
};

export const History: React.FC<{ log: IslesPublicState['log']; nameOf: NameOf }> = ({ log, nameOf }) => {
  const { pick } = useI18n();
  return (
    <section className="velvet-panel px-4 py-3">
      <h3 className="mb-1.5 text-sm font-bold text-gold">{pick(T.history)}</h3>
      <ol className="space-y-1.5 text-sm text-slate-300">
        {[...log].reverse().map((e) => (
          <li key={e.seq}>{pick(eventText(e, nameOf))}</li>
        ))}
      </ol>
    </section>
  );
};

/** What the total is made of. A line never breaks between a number and what it counts. */
export const ScoreLine: React.FC<{ ranking: IslesRanking; className: string }> = ({ ranking, className }) => {
  const { pick } = useI18n();
  return (
    <p className={`flex flex-wrap gap-x-2.5 ${className}`}>
      {scoreParts(ranking).map((part) => (
        <span key={part.en} className="whitespace-nowrap">
          {pick(part)}
        </span>
      ))}
    </p>
  );
};

export const Places: React.FC<{ pub: IslesPublicState; myId: string | undefined; seatOf: SeatOf }> = ({ pub, myId, seatOf }) => {
  return (
    <ol className="space-y-2">
      {pub.rankings?.map((r) => (
        <li
          key={r.playerId}
          className={`velvet-panel flex items-center gap-3 px-3 py-2.5 ${r.place === 1 ? 'border-gold bg-gold/15' : ''}`}
        >
          <span className="title-display w-6 text-center text-xl text-gold-soft">{r.place}</span>
          <Settler seat={seatOf(r.playerId)} color={pub.players.find((p) => p.playerId === r.playerId)!.color} className="h-10 w-10" />
          <div className="min-w-0 flex-1">
            <p className={`truncate text-sm font-bold ${r.playerId === myId ? 'text-gold-soft' : ''}`}>{seatOf(r.playerId)?.name}</p>
            <ScoreLine ranking={r} className="text-xs text-slate-300" />
          </div>
          <div className="text-right">
            <p className="title-display text-2xl leading-tight tabular-nums">{r.total}</p>
            <Points value={r.points} className="text-xs" />
          </div>
        </li>
      ))}
    </ol>
  );
};
