import React from 'react';
import { Crosshair } from 'lucide-react';
import {
  ONENIGHT_MIDDLE,
  ONENIGHT_NOBODY,
  onenightVotedOut,
  type OnenightPlace,
  type OnenightRole,
} from '../../../shared/types/onenight.js';
import { useI18n } from '../../i18n/useI18n.js';
import { Face } from '../../ui/Face.js';
import { Points } from '../../ui/results.js';
import type { OnenightProps } from '../OnenightView.js';
import { CardChange, FlipCard, NameTag, RoleArt, RoleName, shownOuts } from './parts.js';
import { cardsAfter } from './replay.js';
import { middleNumber, stepText } from './storyText.js';
import { T, headlineOf, reasonText, winnerText } from './text.js';

/** The ballots, opened one after the other and sorted by who received them. */
export const PhoneVotes: React.FC<OnenightProps> = ({ pub, seats, reveal }) => {
  const { pick } = useI18n();
  const votes = pub.votes ?? {};
  const opened = pub.playerIds.slice(0, reveal.opened);
  const outs = reveal.counted ? onenightVotedOut(pub.playerIds, votes) : [];
  const targets = [...pub.playerIds, ONENIGHT_NOBODY].filter((id) => opened.some((voter) => votes[voter] === id));
  return (
    <section className="velvet-panel min-h-72 p-3">
      <p className="title-display mb-3 min-h-14 text-center text-2xl leading-tight text-balance text-ivory" aria-live="polite">
        {pick(headlineOf(pub, reveal, seats.nameOf))}
      </p>
      <ul className="space-y-1.5">
        {targets.map((id) => {
          const voters = opened.filter((voter) => votes[voter] === id);
          return (
            <li
              key={id}
              className={`flex min-h-12 items-center gap-2 rounded-xl border px-2 text-sm ${
                outs.includes(id) ? 'border-rose-400/80 bg-rose-950/60' : 'border-white/10 bg-white/5'
              }`}
            >
              {id === ONENIGHT_NOBODY ? (
                <span className="w-28 shrink-0 font-bold text-ivory">{pick(T.voteNobody)}</span>
              ) : (
                <NameTag seat={seats.seatOf(id)} className="w-28 shrink-0 font-bold text-ivory" />
              )}
              <span className="title-display w-6 text-center text-xl text-gold-soft tabular-nums">{voters.length}</span>
              <span className="flex min-w-0 flex-1 flex-wrap gap-1">
                {voters.map((voter) => (
                  <span key={voter} className="animate-card-deal">
                    <Face seat={seats.seatOf(voter)} className="h-7 w-7" />
                  </span>
                ))}
              </span>
              {outs.includes(id) && <span className="text-xs font-bold text-rose-200">{pick(T.out)}</span>}
            </li>
          );
        })}
      </ul>
    </section>
  );
};

export const PhoneCards: React.FC<OnenightProps> = ({ pub, seats, reveal }) => {
  const { pick } = useI18n();
  const outs = shownOuts(pub, reveal);
  return (
    <section className="velvet-panel p-4 text-center">
      <p className="title-display min-h-9 text-2xl text-ivory" aria-live="polite">
        {pick(headlineOf(pub, reveal, seats.nameOf))}
      </p>
      <div className="mt-4 flex flex-wrap justify-center gap-4">
        {outs.map(({ playerId, role, shotBy }, i) => (
          <div
            key={playerId}
            className={`flex flex-col items-center gap-2 transition-opacity duration-300 ${i < reveal.called ? '' : 'opacity-35'}`}
          >
            <FlipCard role={role} open={i < reveal.turned} className={outs.length > 1 ? 'w-28' : 'w-36'} />
            <NameTag seat={seats.seatOf(playerId)} className="max-w-36 text-sm font-bold text-ivory" />
            {shotBy && (
              <span className="flex max-w-36 items-center gap-1 text-xs text-rose-200">
                <Crosshair className="h-3.5 w-3.5 shrink-0" />
                {pick(T.shotBy(seats.nameOf(shotBy)))}
              </span>
            )}
          </div>
        ))}
      </div>
    </section>
  );
};

/** Who won and why, for the announcement and on top of the final page. */
const Verdict: React.FC<OnenightProps> = ({ pub, seats }) => {
  const { pick } = useI18n();
  if (!pub.result) return null;
  return (
    <>
      <h1 className="title-display text-center text-3xl text-balance text-gold-soft">{pick(winnerText(pub.result))}</h1>
      <p className="mt-1 text-center text-sm text-balance text-slate-200">
        {pick(reasonText(pub, seats.nameOf))}
      </p>
    </>
  );
};

export const PhoneWinner: React.FC<OnenightProps> = (props) => {
  const { pub, seats } = props;
  return (
    <section className="velvet-panel animate-card-deal px-4 py-8">
      <Verdict {...props} />
      <ul className="mt-6 flex flex-wrap justify-center gap-x-2 gap-y-4">
        {pub.result?.winnerIds.map((id) => (
          <li key={id} className="flex w-24 flex-col items-center gap-1 text-center">
            <Face seat={seats.seatOf(id)} className="h-14 w-14" />
            <span className="w-full truncate text-xs font-bold text-ivory">{seats.nameOf(id)}</span>
            <Points value={pub.result?.points[id]} className="text-xs" />
          </li>
        ))}
      </ul>
      {pub.result && pub.result.wolfIds.length > 0 && (
        <ul className="mt-6 flex flex-wrap justify-center gap-2">
          {pub.result.wolfIds.map((id) => (
            <li key={id} className="flex items-center gap-2 rounded-xl border border-rose-400/50 bg-rose-950/50 py-1.5 pr-3 pl-1.5">
              <RoleArt role="werewolf" className="h-12" />
              <span className="text-sm">
                <span className="block font-bold text-ivory">{seats.nameOf(id)}</span>
                <RoleName role="werewolf" />
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};

/** The night again: the cards change hands in the grid while the list below tells why. */
export const PhoneReplay: React.FC<OnenightProps> = ({ pub, seats, reveal }) => {
  const { pick } = useI18n();
  const { truth } = pub;
  if (!truth) return null;
  const cards = cardsAfter(truth, reveal.told);
  const current = truth.night[reveal.told - 1];
  const touched = current ? [...current.actorIds, ...current.seen.map((s) => s.place), ...(current.swapped ?? [])] : [];
  const columns = pub.playerIds.length <= 6 ? 3 : pub.playerIds.length <= 8 ? 4 : 5;
  const cell = (place: OnenightPlace, label: React.ReactNode) => (
    <li
      key={place}
      className={`flex min-w-0 flex-col items-center gap-1 rounded-xl border py-1.5 ${
        touched.includes(place) ? 'border-gold bg-gold/15' : 'border-transparent'
      }`}
    >
      <PlacedCard role={cards[place]} />
      {label}
    </li>
  );
  return (
    <section className="velvet-panel p-3">
      <p className="mb-2 flex min-h-13 items-center justify-center text-center text-base leading-snug font-bold text-balance text-ivory" aria-live="polite">
        {pick(headlineOf(pub, reveal, seats.nameOf))}
      </p>
      <ul className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
        {pub.playerIds.map((id) =>
          cell(
            id,
            columns < 5 ? (
              <NameTag seat={seats.seatOf(id)} className="max-w-full text-2xs text-ivory" />
            ) : (
              <span className="w-full truncate text-center text-2xs text-ivory">{seats.nameOf(id)}</span>
            ),
          ),
        )}
      </ul>
      <ul className="mt-1.5 grid grid-cols-3 gap-1.5 border-t border-white/10 pt-1.5">
        {ONENIGHT_MIDDLE.map((place) =>
          cell(
            place,
            <span className="text-2xs text-slate-300">
              {pick(T.middle)} {middleNumber(place)}
            </span>,
          ),
        )}
      </ul>
    </section>
  );
};

/** Turns up anew whenever another card comes to lie here. */
const PlacedCard: React.FC<{ role: OnenightRole }> = ({ role }) => (
  <span key={role} className="animate-flip-in flex flex-col items-center">
    <RoleArt role={role} className="w-11" />
    <RoleName role={role} className="mt-0.5 text-3xs font-bold tracking-tight" />
  </span>
);

export const PhoneEnd: React.FC<OnenightProps> = (props) => {
  const { pub, priv, seats } = props;
  const { pick } = useI18n();
  const { truth, result } = pub;
  if (!truth || !result) return null;
  const outs = pub.outs?.map((o) => o.playerId) ?? [];
  return (
    <>
      <section className="velvet-panel p-3">
        <Verdict {...props} />
        <ul className="mt-3 space-y-1.5">
          {pub.playerIds.map((id) => {
            const [from, to] = [truth.dealt[id], truth.final[id]];
            const said = pub.claims[id]?.story?.role;
            return (
              <li
                key={id}
                className={`flex items-center gap-2.5 rounded-xl border p-1.5 pr-2.5 ${
                  id === priv?.playerId ? 'border-gold/70' : 'border-transparent'
                } ${result.winnerIds.includes(id) ? 'bg-gold/15' : 'bg-white/5'}`}
              >
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-1.5">
                    <NameTag seat={seats.seatOf(id)} className="text-sm font-bold text-ivory" />
                    {outs.includes(id) && <span className="shrink-0 text-xs font-bold text-rose-300">{pick(T.out)}</span>}
                    <Points value={result.points[id]} className="ml-auto text-xs" />
                  </p>
                  <p className="mt-1 text-xs font-bold">
                    {from !== to && (
                      <>
                        <RoleName role={from} className="opacity-70" />
                        <span className="text-slate-400"> → </span>
                      </>
                    )}
                    <RoleName role={to} />
                  </p>
                  <p className="text-xs text-slate-400">{pick(said ? T.said(said) : T.saidNothing)}</p>
                </div>
                <CardChange from={from} to={to} className="h-14" />
              </li>
            );
          })}
        </ul>
        <div className="mt-3 flex items-center justify-between gap-2 border-t border-white/10 pt-2 text-xs">
          <span className="text-slate-400">{pick(T.middle)}</span>
          {ONENIGHT_MIDDLE.map((place) => (
            <RoleName key={place} role={truth.final[place]} className="font-bold" />
          ))}
        </div>
      </section>
      <section className="velvet-panel p-3">
        <h2 className="mb-1.5 text-sm font-bold text-gold-soft">{pick(T.replay)}</h2>
        <ol className="list-inside list-decimal space-y-1 text-sm text-slate-200 marker:text-gold/70">
          {truth.night.map((step) => (
            <li key={step.role}>{pick(stepText(step, seats.nameOf))}</li>
          ))}
        </ol>
        {truth.hunchIds.length > 0 && (
          <p className="mt-2 text-sm text-gold-soft">{pick(T.hunches(truth.hunchIds.map(seats.nameOf)))}</p>
        )}
      </section>
    </>
  );
};
