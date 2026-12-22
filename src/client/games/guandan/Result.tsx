import React from 'react';
import { ArrowRight } from 'lucide-react';
import { gdSortHand, type GuandanPublicState } from '../../../shared/types/guandan.js';
import { useI18n } from '../../i18n/useI18n.js';
import { Face } from '../../ui/Face.js';
import { Points } from '../../ui/results.js';
import type { SeatOf } from '../../ui/useSeats.js';
import { CardFan } from './cards.js';
import { TEAM_LOOK, teamOf } from './shared.js';
import { T, TEAM_NAMES, aceFailureText, gainReason, levelText, placeText, resultHeadline } from './text.js';

/** The levels of both teams before and after the deal. */
const LevelChange: React.FC<{ pub: GuandanPublicState; large?: boolean }> = ({ pub, large }) => {
  const { pick } = useI18n();
  const { before, after } = pub.result!;
  return (
    <div className={`flex justify-center ${large ? 'gap-8' : 'gap-3'}`}>
      {([0, 1] as const).map((t) => (
        <p
          key={t}
          className={`flex items-center rounded-2xl border ${TEAM_LOOK[t].panel} ${large ? 'gap-4 px-7 py-2' : 'gap-2 px-4 py-1.5'}`}
        >
          <span className={`font-bold ${TEAM_LOOK[t].text} ${large ? 'text-xl' : 'text-sm'}`}>{pick(TEAM_NAMES[t])}</span>
          <span className={`title-display flex items-center text-ivory ${large ? 'gap-3 text-4xl' : 'gap-1.5 text-xl'}`}>
            {before[t] !== after[t] && (
              <>
                <span className="opacity-50">{levelText(before[t])}</span>
                <ArrowRight className={large ? 'h-6 w-6 text-gold' : 'h-4 w-4 text-gold'} />
              </>
            )}
            {levelText(after[t])}
          </span>
        </p>
      ))}
    </div>
  );
};

function notes(pub: GuandanPublicState, pick: ReturnType<typeof useI18n>['pick']): string[] {
  const failure = aceFailureText(pub.result!, pub.aceFailures);
  return [pick(gainReason(pub.result!)), ...(failure ? [pick(failure)] : [])];
}

export const PhoneResult: React.FC<{ pub: GuandanPublicState; seatOf: SeatOf; me: string | undefined }> = ({
  pub,
  seatOf,
  me,
}) => {
  const { pick } = useI18n();
  const { result } = pub;
  if (!result) return null;
  const single = pub.matchLength === 'single';
  const title = pub.winner !== null ? T.wins(pub.winner, single) : resultHeadline(result);
  return (
    <section className="velvet-panel animate-card-deal space-y-3 px-4 py-4">
      <div className="text-center">
        <h2 className={`title-display text-2xl ${TEAM_LOOK[result.team].text}`}>{pick(title)}</h2>
        {notes(pub, pick).map((line) => (
          <p key={line} className="mt-0.5 text-sm text-slate-300">{line}</p>
        ))}
      </div>
      {!single && <LevelChange pub={pub} />}
      <ol className="space-y-1.5">
        {result.places.map((id, i) => {
          const left = pub.leftHands?.[id] ?? [];
          return (
            <li key={id} className={`rounded-xl border px-3 py-1.5 ${TEAM_LOOK[teamOf(pub, id)].panel}`}>
              <div className="flex min-h-9 items-center gap-2.5">
                <span className={`w-14 text-sm font-bold ${i === 0 ? 'text-gold-soft' : 'text-slate-200'}`}>
                  {pick(placeText(i + 1, result.gain === 3))}
                </span>
                <Face seat={seatOf(id)} ring={TEAM_LOOK[teamOf(pub, id)].ring} className="h-8 w-8" />
                <span className={`min-w-0 flex-1 truncate text-sm ${id === me ? 'font-bold text-gold-soft' : ''}`}>
                  {seatOf(id)?.name}
                </span>
                {pub.points?.[id] ? (
                  <Points value={pub.points[id]} className="text-sm" />
                ) : (
                  left.length > 0 && <span className="text-xs text-slate-300">{pick(T.cards(left.length))}</span>
                )}
              </div>
              {left.length > 0 && (
                <CardFan
                  className="mt-1"
                  cards={gdSortHand(left, pub.level).map((card) => ({ card }))}
                  level={pub.level}
                  width={1.9}
                  maxWidth={18}
                />
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
};

export const TvResult: React.FC<{ pub: GuandanPublicState; seatOf: SeatOf; children?: React.ReactNode }> = ({
  pub,
  seatOf,
  children,
}) => {
  const { pick } = useI18n();
  const { result } = pub;
  if (!result) return null;
  const holding = result.places.filter((id) => pub.leftHands?.[id]?.length);
  return (
    <div className="animate-card-deal flex h-full min-h-0 flex-col items-center justify-evenly">
      <ol className="flex gap-6">
        {result.places.map((id, i) => (
          <li
            key={id}
            className={`flex w-48 flex-col items-center gap-1 rounded-3xl border-2 px-3 py-3 ${TEAM_LOOK[teamOf(pub, id)].panel} ${
              i === 0 ? '!border-gold-bright' : ''
            }`}
          >
            <span className={`title-display text-2xl ${i === 0 ? 'text-gold-soft' : 'text-ivory'}`}>
              {pick(placeText(i + 1, result.gain === 3))}
            </span>
            <Face seat={seatOf(id)} ring={TEAM_LOOK[teamOf(pub, id)].ring} className="h-20 w-20" />
            <span className="max-w-full truncate text-xl">{seatOf(id)?.name}</span>
            <Points value={pub.points?.[id]} className="text-lg" />
          </li>
        ))}
      </ol>
      <div className="text-center text-xl text-slate-200">
        {notes(pub, pick).map((line) => (
          <p key={line}>{line}</p>
        ))}
      </div>
      {pub.matchLength !== 'single' && <LevelChange pub={pub} large />}
      <div className="space-y-2">
        {holding.map((id) => (
          <div key={id} className="flex items-center gap-4">
            <span className="w-44 truncate text-right text-lg text-slate-300">{seatOf(id)?.name}</span>
            <CardFan
              cards={gdSortHand(pub.leftHands![id], pub.level).map((card) => ({ card }))}
              level={pub.level}
              width={holding.length > 1 ? 2.8 : 3.4}
              maxWidth={36}
            />
          </div>
        ))}
      </div>
      {children}
    </div>
  );
};
