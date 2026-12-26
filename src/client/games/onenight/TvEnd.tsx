import React from 'react';
import { ONENIGHT_MIDDLE } from '../../../shared/types/onenight.js';
import { useI18n } from '../../i18n/useI18n.js';
import { Face } from '../../ui/Face.js';
import { Points } from '../../ui/results.js';
import type { OnenightProps } from '../OnenightView.js';
import { CardChange, RoleName, TileGrid, columnsFor } from './parts.js';
import { stepText } from './storyText.js';
import { T, reasonText } from './text.js';

/** Every card before and after the night, what its owner said about it, and what really happened. */
export const TvEnd: React.FC<OnenightProps> = ({ pub, seats }) => {
  const { pick } = useI18n();
  const { truth, result } = pub;
  if (!truth || !result) return null;
  const columns = columnsFor(pub.playerIds.length);
  const isRoomy = columns < 5;
  return (
    <div className="grid h-full min-h-0 grid-cols-[1fr_23rem] gap-5">
      <TileGrid items={pub.playerIds} columns={columns}>
        {(id, style) => {
          const [from, to] = [truth.dealt[id], truth.final[id]];
          const said = pub.claims[id]?.story?.role;
          return (
            <li
              key={id}
              style={style}
              className={`velvet-panel flex min-h-0 flex-col items-center justify-center gap-1.5 overflow-hidden p-2 text-center text-base leading-tight ${
                result.winnerIds.includes(id) ? 'border-gold! bg-gold/15!' : ''
              }`}
            >
              <p className={`flex max-w-full items-center ${isRoomy ? 'gap-2 text-lg' : 'gap-1.5'}`}>
                <Face seat={seats.seatOf(id)} className={isRoomy ? 'h-9 w-9' : 'h-7 w-7'} />
                <span className="truncate font-bold text-ivory">{seats.nameOf(id)}</span>
              </p>
              <CardChange from={from} to={to} className={isRoomy ? 'h-24' : 'h-18'} />
              <p className="font-bold">
                {from !== to && (
                  <>
                    <RoleName role={from} className="opacity-70" />
                    <span className="text-slate-400"> → </span>
                  </>
                )}
                <RoleName role={to} />
              </p>
              <p className="text-slate-300">{pick(said ? T.said(said) : T.saidNothing)}</p>
              <p className="flex gap-3">
                {pub.outs?.some((o) => o.playerId === id) && (
                  <span className="font-bold text-rose-300">{pick(T.out)}</span>
                )}
                <Points value={result.points[id]} className="" />
              </p>
            </li>
          );
        }}
      </TileGrid>
      <section className="velvet-panel flex min-h-0 flex-col gap-3 overflow-hidden p-4 text-base leading-tight">
        <p className="text-xl leading-snug font-bold text-balance text-gold-soft">{pick(reasonText(pub, seats.nameOf))}</p>
        <ol className="list-decimal space-y-2 border-t border-white/10 pt-3 pl-5 text-slate-200 marker:text-gold/70">
          {truth.night.map((step) => (
            <li key={step.role}>{pick(stepText(step, seats.nameOf))}</li>
          ))}
        </ol>
        {truth.hunchIds.length > 0 && (
          <p className="text-gold-soft">{pick(T.hunches(truth.hunchIds.map(seats.nameOf)))}</p>
        )}
        <p className="mt-auto flex flex-wrap gap-x-3 border-t border-white/10 pt-3 font-bold">
          <span className="font-normal text-slate-400">{pick(T.middle)}</span>
          {ONENIGHT_MIDDLE.map((place) => (
            <RoleName key={place} role={truth.final[place]} />
          ))}
        </p>
      </section>
    </div>
  );
};
