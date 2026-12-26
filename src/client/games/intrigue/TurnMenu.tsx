import React, { useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import type { LocalizedText } from '../../../shared/types/common.js';
import {
  INTRIGUE_MOVES,
  intrigueObstacle,
  intrigueTargets,
  isIntrigueRole,
  type IntrigueMove,
  type IntriguePublicState,
} from '../../../shared/types/intrigue.js';
import { soundEngine } from '../../audio/soundEngine.js';
import { useI18n } from '../../i18n/useI18n.js';
import { FacePicker } from './FacePicker.js';
import { RoleIcon } from './parts.js';
import type { DockProps } from './PhoneDock.js';
import { mustBanish } from './lines.js';
import { MOVE_DETAIL, MOVE_EFFECT, MOVE_NAME, T } from './text.js';

const OPEN_TO_ALL: readonly IntrigueMove[] = ['wages', 'aid', 'banish'];
const CLAIMS: readonly IntrigueMove[] = ['treasurer', 'assassin', 'thief', 'envoy'];

/**
 * Pick a move, for some of them a person, then confirm. The gold button stays in one place and
 * is off until everything is chosen, so a double tap never plays a move.
 */
export const TurnMenu: React.FC<DockProps> = ({ pub, priv, seats, send }) => {
  const { pick } = useI18n();
  const me = priv.playerId;
  const forced = mustBanish(pub, me);
  const [move, setMove] = useState<IntrigueMove | null>(forced ? 'banish' : null);
  const [targetId, setTargetId] = useState<string | null>(null);
  const targeted = move !== null && INTRIGUE_MOVES[move].targeted;
  const ready = move !== null && (!targeted || targetId !== null);

  const choose = (next: IntrigueMove | null) => {
    soundEngine.haptic();
    setMove(next);
    setTargetId(null);
  };
  const tile = (name: IntrigueMove) => (
    <MoveTile key={name} move={name} on={name === move} pub={pub} me={me} onPick={() => choose(name)} />
  );

  return (
    <div>
      {targeted ? (
        <>
          <div className="mb-2 flex items-center gap-2.5">
            {!forced && (
              <button type="button" aria-label={pick(T.back)} onClick={() => choose(null)} className="btn-ghost flex h-11 w-11 shrink-0 items-center justify-center">
                <ArrowLeft aria-hidden className="h-5 w-5" />
              </button>
            )}
            <p className="text-xs leading-snug text-slate-200">
              <b className="text-sm text-gold-soft">{pick(MOVE_NAME[move])}</b> {pick(MOVE_DETAIL[move])}
            </p>
          </div>
          <FacePicker ids={intrigueTargets(pub, me, move)} picked={targetId} pub={pub} seats={seats} onPick={setTargetId} />
        </>
      ) : (
        <>
          <div className="grid grid-cols-3 gap-2">{OPEN_TO_ALL.map(tile)}</div>
          <div className="mt-2 grid grid-cols-2 gap-2">{CLAIMS.map(tile)}</div>
          <p className="mt-2 min-h-8 text-xs leading-snug text-slate-300">{pick(move ? MOVE_DETAIL[move] : T.claimHint)}</p>
        </>
      )}
      <button
        type="button"
        disabled={!ready}
        onClick={() => move && send({ type: 'move', step: pub.step, move, ...(targetId && { targetId }) })}
        className="btn-gold mt-2 min-h-12 w-full truncate px-3 text-base"
      >
        {pick(ready ? T.doMove(move, seats.nameOf(targetId)) : targeted ? T.pickTarget : T.pickMove)}
      </button>
    </div>
  );
};

const MoveTile: React.FC<{ move: IntrigueMove; on: boolean; pub: IntriguePublicState; me: string; onPick: () => void }> = ({
  move,
  on,
  pub,
  me,
  onPick,
}) => {
  const { pick } = useI18n();
  const obstacle = intrigueObstacle(pub, me, move);
  const why: LocalizedText | null =
    obstacle === 'too_poor' ? T.costs(INTRIGUE_MOVES[move].cost) : obstacle === 'no_target' ? T.nobodyHasCoins : obstacle && T.onlyBanish;
  // Everybody has seen that this card is not there, so the tile may say it.
  const caught = !why && pub.players[me].claims.some((c) => c.role === move && c.exposed);
  return (
    <button
      type="button"
      aria-pressed={on}
      disabled={obstacle !== null}
      onClick={onPick}
      className={`btn-ghost flex min-h-13 min-w-0 items-center gap-2 px-2 py-1 text-left leading-tight ${on ? '!border-gold !bg-gold/25' : ''}`}
    >
      {isIntrigueRole(move) && <RoleIcon role={move} className="h-5 w-5" />}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm">
          {isIntrigueRole(move) && <span className="text-2xs font-normal text-slate-400">{pick(T.claimPrefix)}</span>}
          {pick(MOVE_NAME[move])}
        </span>
        <span className={`block text-2xs leading-tight font-normal ${caught ? 'text-rose-300' : 'text-slate-300'}`}>
          {pick(caught ? T.caughtBefore : (why ?? MOVE_EFFECT[move]))}
        </span>
      </span>
    </button>
  );
};
