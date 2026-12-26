import React from 'react';
import { ArrowRight, Check, Ellipsis, ShieldCheck } from 'lucide-react';
import { INTRIGUE_HAND, type IntrigueLossReason, type IntriguePlay, type IntriguePublicState, type IntrigueRole } from '../../../shared/types/intrigue.js';
import { useI18n } from '../../i18n/useI18n.js';
import { Face } from '../../ui/Face.js';
import type { Seats } from '../../ui/useSeats.js';
import { mustBanish, subline } from './lines.js';
import { CardBack, CoinCount, CoinShape, FlipCard, RoleCard, Verdict } from './parts.js';
import { T } from './text.js';

interface SceneProps {
  pub: IntriguePublicState;
  /** The same table without what is still turning over; see useTold. */
  told: IntriguePublicState;
  seats: Seats;
}

/** The middle of the table: one thing at a time, large enough for the sofa. */
export const TvScene: React.FC<SceneProps> = ({ pub, told, seats }) => {
  const { pick } = useI18n();
  const line = subline(told, seats.nameOf);
  return (
    <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 rounded-[2.5rem] border-2 border-gold/30 bg-[radial-gradient(ellipse_at_50%_35%,rgb(112_22_45/0.7),rgb(38_8_20/0.88))] px-6 py-4 shadow-2xl">
      <Scene pub={pub} told={told} seats={seats} />
      <p className="min-h-8 text-center text-xl font-bold text-gold-soft">{line && pick(line)}</p>
      {pub.window && <Checks ids={pub.window.askedIds} done={pub.window.passedIds} seats={seats} />}
      {pub.phase === 'peek' && <Checks ids={pub.seatOrder} done={pub.readyIds} seats={seats} />}
    </div>
  );
};

const Scene: React.FC<SceneProps> = ({ pub, told, seats }) => {
  const { pick } = useI18n();
  const { play } = pub;
  switch (pub.phase) {
    case 'peek':
      return (
        <div className="flex flex-col items-center gap-4">
          <div className="flex gap-4">
            <CardBack className="h-36 -rotate-6" />
            <CardBack className="h-36 rotate-6" />
          </div>
          <p className="title-display text-2xl text-ivory">{pick(T.starts(seats.nameOf(pub.currentPlayerId)))}</p>
        </div>
      );
    case 'turn': {
      const { coins } = pub.players[pub.currentPlayerId!];
      return (
        <div key={pub.turn} className="animate-card-deal flex flex-col items-center gap-3">
          <Face seat={seats.seatOf(pub.currentPlayerId)} className="h-40 w-40" ring="border-4 border-gold" />
          <CoinCount coins={coins} className={`title-display text-5xl ${mustBanish(pub, pub.currentPlayerId) ? '!text-rose-300' : ''}`} />
        </div>
      );
    }
    case 'claim':
    case 'last_word':
      return (
        <Row>
          <Person id={play!.actorId} seats={seats} />
          {play!.move === 'aid' ? <Gain coins={2} /> : <Claimed role={play!.move as IntrigueRole} proven={pub.phase === 'last_word'} />}
          {play!.targetId && <Person id={play!.targetId} seats={seats} danger />}
        </Row>
      );
    case 'block':
      return (
        <Row>
          <Person id={play!.block!.playerId} seats={seats} />
          <Claimed role={play!.block!.role} />
          <Person id={play!.actorId} seats={seats} small />
        </Row>
      );
    case 'challenge':
    case 'proof': {
      const { challengerId, accusedId, role, truthful } = play!.challenges.at(-1)!;
      return (
        <Row>
          <Person id={challengerId} seats={seats} danger={told.phase === 'proof' && truthful} />
          <FlipCard key={play!.challenges.length} open={truthful !== undefined} className="h-50">
            <RoleCard role={role} nameless muted={!truthful} className="h-full">
              {told.phase === 'proof' && <Verdict truthful={truthful ?? false} big />}
            </RoleCard>
          </FlipCard>
          <Person id={accusedId} seats={seats} danger={told.phase === 'proof' && !truthful} />
        </Row>
      );
    }
    case 'lose_card':
      return (
        <Row>
          {struckBy(play!, pub.losing!.reason, seats)}
          <Person id={pub.losing!.playerId} seats={seats} danger />
          <span className="flex -space-x-12">
            <CardBack className="h-32 -rotate-6" />
            <CardBack className="h-32 rotate-6" />
          </span>
        </Row>
      );
    case 'card_lost': {
      const { playerId, reason, role, out } = play!.losses.at(-1)!;
      return (
        <Row key={play!.losses.length}>
          {struckBy(play!, reason, seats)}
          <Person id={playerId} seats={seats} danger={!out} faded={out} />
          <span className="animate-flip-in">
            <RoleCard role={role} className="h-50 text-xl" />
          </span>
        </Row>
      );
    }
    case 'exchange':
      return (
        <Row>
          <Person id={play!.actorId} seats={seats} />
          <span className="flex -space-x-10">
            {Array.from({ length: pub.players[play!.actorId].cards + INTRIGUE_HAND }, (_, i) => (
              <CardBack key={i} className="animate-card-deal h-36" />
            ))}
          </span>
        </Row>
      );
    case 'outcome':
      return <Outcome play={play!} seats={seats} />;
    default:
      return null;
  }
};

/** Whoever sent the assassin or paid for the banishment stands next to the victim. */
const struckBy = ({ actorId }: IntriguePlay, reason: IntrigueLossReason, seats: Seats) =>
  (reason === 'assassin' || reason === 'banish') && (
    <>
      <Person id={actorId} seats={seats} small />
      <ArrowRight aria-hidden className="-mx-3 h-12 w-12 shrink-0 text-rose-300" />
    </>
  );

const Outcome: React.FC<{ play: IntriguePlay; seats: Seats }> = ({ play, seats }) => {
  const { actorId, targetId, coins, result, block } = play;
  if (result === 'blocked') {
    return (
      <Row>
        <Person id={actorId} seats={seats} small />
        <ShieldCheck aria-hidden className="animate-card-deal h-28 w-28 text-gold-bright" strokeWidth={1.4} />
        <Person id={block!.playerId} seats={seats} />
      </Row>
    );
  }
  return (
    <Row>
      {targetId && <Person id={targetId} seats={seats} small />}
      {coins ? (
        <span className="flex flex-col items-center gap-2">
          <Gain coins={coins} />
          {targetId && <ArrowRight aria-hidden className="h-12 w-12 text-gold" />}
        </span>
      ) : (
        <CardBack className="h-36" />
      )}
      <Person id={actorId} seats={seats} />
    </Row>
  );
};

const Row: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="flex items-center justify-center gap-5">{children}</div>
);

const Person: React.FC<{ id: string; seats: Seats; small?: boolean; danger?: boolean; faded?: boolean }> = ({
  id,
  seats,
  small,
  danger,
  faded,
}) => (
  <span className={`flex flex-col items-center gap-2 ${small ? 'w-30' : 'w-38'} ${faded ? 'opacity-50 grayscale' : ''}`}>
    <Face
      seat={seats.seatOf(id)}
      className={small ? 'h-22 w-22' : 'h-32 w-32'}
      ring={danger ? 'border-4 border-rose-400' : 'border-4 border-gold/70'}
    />
    <span className="w-full truncate text-center text-xl font-bold text-ivory">{seats.nameOf(id)}</span>
  </span>
);

/** Tagged as a mere claim until somebody has seen the card. */
const Claimed: React.FC<{ role: IntrigueRole; proven?: boolean }> = ({ role, proven }) => {
  const { pick } = useI18n();
  return (
    <span className="animate-card-deal relative">
      <RoleCard role={role} className="h-50 text-xl" />
      <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full border border-gold bg-ink px-4 py-0.5 text-lg font-bold whitespace-nowrap text-gold-soft">
        {pick(proven ? T.proven : T.claiming)}
      </span>
    </span>
  );
};

const Gain: React.FC<{ coins: number }> = ({ coins }) => (
  <span className="animate-card-deal flex items-center gap-3">
    <span className="flex -space-x-7">
      {Array.from({ length: coins }, (_, i) => (
        <CoinShape key={i} className="h-16 w-16" />
      ))}
    </span>
    <span className="title-display text-4xl text-gold-bright">+{coins}</span>
  </span>
);

/** Who is still thinking and who has let it go. */
const Checks: React.FC<{ ids: readonly string[]; done: readonly string[]; seats: Seats }> = ({ ids, done, seats }) => {
  const { pick } = useI18n();
  return (
    <ul className="flex justify-center gap-5">
      {ids.map((id) => {
        const passed = done.includes(id);
        const Mark = passed ? Check : Ellipsis;
        return (
          <li key={id} className={`relative transition-opacity ${passed ? 'opacity-60' : ''}`} aria-label={`${seats.nameOf(id)}: ${pick(passed ? T.passed : T.thinking)}`}>
            <Face seat={seats.seatOf(id)} className="h-14 w-14" />
            <span className={`absolute -right-1.5 -bottom-1.5 flex h-7 w-7 items-center justify-center rounded-full ${passed ? 'bg-gold text-ink' : 'bg-slate-600 text-white'}`}>
              <Mark aria-hidden className="h-5 w-5" strokeWidth={3} />
            </span>
          </li>
        );
      })}
    </ul>
  );
};
