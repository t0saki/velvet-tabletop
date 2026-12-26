import React from 'react';
import { Check, Ellipsis } from 'lucide-react';
import {
  INTRIGUE_ROLES,
  type IntriguePrivateState,
  type IntriguePublicState,
} from '../../../shared/types/intrigue.js';
import { PrivacyPeekCard } from '../../components/PrivacyPeekCard.js';
import { useI18n } from '../../i18n/useI18n.js';
import { Face } from '../../ui/Face.js';
import { MatchEndActions } from '../../ui/MatchEndActions.js';
import { PhonePlay } from '../../ui/PlayLayout.js';
import { useSeats, type Seats } from '../../ui/useSeats.js';
import type { IntrigueProps } from '../IntrigueView.js';
import { CardBack, ClaimMarks, CoinCount, CoinShape, FlipCard, FaceUp, RoleCard, RoleIcon, Verdict, roleInQuestion } from './parts.js';
import { dockFor } from './PhoneDock.js';
import { PhoneEnd } from './PhoneEnd.js';
import { AllHands, HandCards } from './PhoneHand.js';
import { banishText, clockToShow, headline, logLine, subline } from './lines.js';
import { MOVE_EFFECT, ROLE_BLOCKS, ROLE_NAME, T } from './text.js';
import { useTold } from './useTold.js';

export const PhoneTable: React.FC<IntrigueProps> = ({ room, pub, priv, isHost, onAction, onEmit }) => {
  const { pick } = useI18n();
  const seats = useSeats(room);
  const over = pub.phase === 'game_over';
  const told = useTold(pub);
  const { prompt, controls, mine } = dockFor({ pub: told, priv, seats, send: (action) => void onAction(action) });
  const choosing = ['turn', 'exchange'].includes(pub.phase) && pub.currentPlayerId === priv?.playerId;
  const isOut = priv !== null && pub.players[priv.playerId].place !== undefined;

  return (
    <PhonePlay
      prompt={pick(prompt)}
      myTurn={mine}
      deadline={isOut ? undefined : clockToShow(pub)}
      paused={room.status === 'paused'}
      controls={over ? <MatchEndActions isHost={isHost} onEmit={onEmit} /> : controls}
    >
      {over ? (
        <PhoneEnd pub={pub} me={priv?.playerId} seats={seats} />
      ) : (
        <>
          {choosing ? <LastTurn pub={pub} seats={seats} /> : <Stage pub={pub} told={told} seats={seats} />}
          {priv && !isOut && <MyCourt pub={pub} priv={priv} />}
          {priv?.court && (
            <PrivacyPeekCard title={pick(T.allCards)} subtitle={pick(T.allCardsHint)}>
              <AllHands pub={pub} court={priv.court} seats={seats} />
            </PrivacyPeekCard>
          )}
          <Players pub={pub} me={priv?.playerId} seats={seats} />
          <History pub={pub} seats={seats} />
          <RoleGuide pub={pub} />
        </>
      )}
    </PhonePlay>
  );
};

/** On one's own turn the menu and the cards need the room: only what happened before it. */
const LastTurn: React.FC<{ pub: IntriguePublicState; seats: Seats }> = ({ pub, seats }) => {
  const { pick } = useI18n();
  const last = pub.log.at(-1);
  return last ? <p className="truncate px-1.5 text-xs text-slate-300 [@media(max-height:600px)]:hidden">{pick(logLine(last, seats.nameOf))}</p> : null;
};

/**
 * What the TV shows large, for tables without one. On a low screen it shrinks, so that one's own
 * cards stay in reach above the dock when there is something to decide.
 */
const Stage: React.FC<{ pub: IntriguePublicState; told: IntriguePublicState; seats: Seats }> = ({ pub, told, seats }) => {
  const { pick } = useI18n();
  const last = pub.phase === 'turn' && pub.log.at(-1);
  const line = last ? logLine(last, seats.nameOf) : subline(told, seats.nameOf);
  const asked = pub.window ?? (pub.phase === 'peek' ? { askedIds: pub.seatOrder, passedIds: pub.readyIds } : null);
  return (
    <section className="velvet-panel px-3.5 py-3 [@media(max-height:600px)]:px-2.5 [@media(max-height:600px)]:py-2">
      <div className="flex min-h-18 items-center gap-3 [@media(max-height:600px)]:min-h-14 [@media(max-height:600px)]:gap-2">
        <Face seat={seats.seatOf(personInFocus(pub))} className="h-12 w-12 [@media(max-height:600px)]:h-9 [@media(max-height:600px)]:w-9" ring="border-2 border-gold" />
        <div className="min-w-0 flex-1" aria-live="polite">
          <p className="title-display text-lg leading-snug text-ivory [@media(max-height:600px)]:text-base [@media(max-height:600px)]:leading-tight">
            {pick(pub.phase === 'peek' ? T.starts(seats.nameOf(pub.currentPlayerId)) : headline(told, seats.nameOf))}
          </p>
          <p className="mt-0.5 text-xs leading-snug text-gold-soft">{line && pick(line)}</p>
        </div>
        <StageCard pub={pub} told={told} />
      </div>
      {asked && (
        <ul className={`mt-2 flex flex-wrap gap-2.5 ${pub.window ? '[@media(max-height:600px)]:hidden' : ''}`}>
          {asked.askedIds.map((id) => {
            const done = asked.passedIds.includes(id);
            const Mark = done ? Check : Ellipsis;
            return (
              <li key={id} className={`relative ${done ? 'opacity-55' : ''}`} aria-label={`${seats.nameOf(id)}: ${pick(done ? T.passed : T.thinking)}`}>
                <Face seat={seats.seatOf(id)} className="h-8 w-8" />
                <span className={`absolute -right-1 -bottom-1 flex h-4 w-4 items-center justify-center rounded-full ${done ? 'bg-gold text-ink' : 'bg-slate-600 text-white'}`}>
                  <Mark aria-hidden className="h-3 w-3" strokeWidth={3} />
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
};

/** Whose face belongs to the headline. */
function personInFocus(pub: IntriguePublicState): string | null {
  const { play } = pub;
  switch (pub.phase) {
    case 'last_word':
      return play!.targetId!;
    case 'block':
      return play!.block!.playerId;
    case 'challenge':
    case 'proof':
      return play!.challenges.at(-1)!.accusedId;
    case 'lose_card':
      return pub.losing!.playerId;
    case 'card_lost':
      return play!.losses.at(-1)!.playerId;
    case 'outcome':
      return play!.result === 'blocked' ? play!.block!.playerId : play!.actorId;
    default:
      return pub.currentPlayerId;
  }
}

/** The card everybody is talking about. The headline says its name, which would be tiny on it. */
const StageCard: React.FC<{ pub: IntriguePublicState; told: IntriguePublicState }> = ({ pub, told }) => {
  const { play } = pub;
  const size = 'h-18 [@media(max-height:600px)]:h-14';
  if (pub.phase === 'card_lost') {
    return (
      <span key={play!.losses.length} className="animate-flip-in">
        <RoleCard role={play!.losses.at(-1)!.role} nameless className={size} />
      </span>
    );
  }
  if (pub.phase === 'challenge' || pub.phase === 'proof') {
    const { role, truthful } = play!.challenges.at(-1)!;
    return (
      <FlipCard key={play!.challenges.length} open={truthful !== undefined} className={size}>
        <RoleCard role={role} nameless muted={!truthful} className="h-full">
          {told.phase === 'proof' && <Verdict truthful={truthful ?? false} />}
        </RoleCard>
      </FlipCard>
    );
  }
  if (pub.phase === 'lose_card') return <CardBack className={size} />;
  if (pub.phase === 'outcome' && play!.coins) {
    return (
      <span className="title-display flex items-center gap-1 text-2xl text-gold-bright">
        +{play!.coins}
        <CoinShape className="h-7 w-7" />
      </span>
    );
  }
  const role = roleInQuestion(pub);
  return role && <RoleCard key={role} role={role} nameless className={`animate-card-deal ${size}`} />;
};

const MyCourt: React.FC<{ pub: IntriguePublicState; priv: IntriguePrivateState }> = ({ pub, priv }) => {
  const { pick } = useI18n();
  const { coins } = pub.players[priv.playerId];
  const swapped = [...pub.log.slice(-(pub.seatOrder.length - 1)), pub.play].some((play) =>
    play?.challenges.some((c) => c.accusedId === priv.playerId && c.truthful),
  );
  return (
    <div>
      <div className={`mb-2 flex items-center justify-between gap-3 px-1.5 ${pub.window ? '[@media(max-height:600px)]:hidden' : ''}`}>
        <span className="flex items-center gap-2 text-sm text-slate-200">
          {pick(T.myCoins)}
          <CoinCount coins={coins} className="title-display text-3xl leading-none" />
        </span>
        <span className="text-right text-xs text-slate-300">{pick(banishText(coins))}</span>
      </div>
      <PrivacyPeekCard title={pick(T.myCards)} subtitle={pick(swapped ? T.cardSwapped : T.myCardsHint)}>
        <HandCards priv={priv} />
      </PrivacyPeekCard>
    </div>
  );
};

const Players: React.FC<{ pub: IntriguePublicState; me: string | undefined; seats: Seats }> = ({ pub, me, seats }) => {
  const { pick } = useI18n();
  return (
    <section>
      <ul className="grid grid-cols-2 gap-2">
        {pub.seatOrder.map((id) => {
          const { coins, cards, open, claims, place, bet } = pub.players[id];
          const out = place !== undefined;
          const active = pub.currentPlayerId === id && pub.phase !== 'peek';
          return (
            <li
              key={id}
              className={`rounded-2xl border bg-panel/85 px-2.5 py-2 ${active ? 'border-gold-bright' : 'border-white/10'}`}
            >
              <div className={`flex items-center gap-2 ${out ? 'opacity-55' : ''}`}>
                <Face seat={seats.seatOf(id)} className="h-8 w-8" />
                <span className={`min-w-0 flex-1 truncate text-xs ${id === me ? 'font-bold text-gold-soft' : 'text-slate-200'}`}>
                  {id === me ? pick(T.you) : seats.nameOf(id)}
                </span>
                {out ? <span className="text-xs text-slate-300">{pick(T.out)}</span> : <CoinCount coins={coins} className="text-base" />}
              </div>
              <div className="mt-1.5 flex min-h-7 items-center gap-1">
                {Array.from({ length: cards }, (_, i) => (
                  <CardBack key={i} className="h-7 !rounded" />
                ))}
                {open.map((role, i) => (
                  <span key={`open-${i}`} className="flex h-7 w-[1.3125rem] items-center justify-center rounded border border-white/20 bg-white/5 opacity-70">
                    <RoleIcon role={role} className="h-3.5 w-3.5" />
                  </span>
                ))}
                {bet?.onId ? (
                  <span className="ml-auto min-w-0 truncate text-2xs text-gold-soft">{pick(T.betOn(seats.nameOf(bet.onId)))}</span>
                ) : (
                  <ClaimMarks claims={claims} className="ml-auto min-w-0 flex-wrap justify-end gap-0.5" markClass="h-5 w-5" />
                )}
              </div>
            </li>
          );
        })}
      </ul>
      {pub.seatOrder.some((id) => pub.players[id].claims.length > 0) && (
        <p className="mt-1.5 px-1.5 text-2xs text-slate-400">{pick(T.marksHint)}</p>
      )}
    </section>
  );
};

const RoleGuide: React.FC<{ pub: IntriguePublicState }> = ({ pub }) => {
  const { pick } = useI18n();
  return (
    <section className="velvet-panel px-4 py-3">
      <h3 className="mb-1 text-xs font-bold text-gold">{pick(T.roles)}</h3>
      <ul className="divide-y divide-white/10 text-xs">
        {INTRIGUE_ROLES.map((role) => (
          <li key={role} className="flex items-center gap-3 py-2">
            <RoleIcon role={role} className="h-6 w-6" />
            <span className="min-w-0 flex-1 leading-snug text-slate-300">
              <b className="block text-sm text-ivory">{pick(ROLE_NAME[role])}</b>
              {[role === 'bodyguard' ? null : MOVE_EFFECT[role], ROLE_BLOCKS[role]]
                .filter((line) => line !== null)
                .map(pick)
                .join(' · ')}
            </span>
            <FaceUp pub={pub} role={role} />
          </li>
        ))}
      </ul>
    </section>
  );
};

const History: React.FC<{ pub: IntriguePublicState; seats: Seats }> = ({ pub, seats }) => {
  const { pick } = useI18n();
  if (pub.log.length === 0) return null;
  return (
    <section className="velvet-panel px-4 py-3">
      <h3 className="mb-1.5 text-xs font-bold text-gold">{pick(T.history)}</h3>
      <ol className="space-y-1 text-xs leading-snug text-slate-300">
        {[...pub.log].reverse().map((play) => (
          <li key={play.turn}>{pick(logLine(play, seats.nameOf))}</li>
        ))}
      </ol>
    </section>
  );
};
