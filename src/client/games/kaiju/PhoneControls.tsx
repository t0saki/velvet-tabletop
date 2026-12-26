import React, { useState } from 'react';
import {
  KAIJU_MONSTERS,
  KAIJU_RULES,
  kaijuCardObstacle,
  kaijuPrice,
  type KaijuPlayer,
  type KaijuPublicState,
} from '../../../shared/types/kaiju.js';
import { soundEngine } from '../../audio/soundEngine.js';
import { useI18n } from '../../i18n/useI18n.js';
import { ConfirmButton } from '../../ui/ConfirmButton.js';
import type { SeatOf } from '../../ui/useSeats.js';
import type { GameViewProps } from '../viewProps.js';
import { CardLine, Price } from './Card.js';
import { cardName } from './cards.js';
import { AnyDie, FACE_NAMES } from './Dice.js';
import { Monster } from './Monster.js';
import { APPEAR_AFTER } from './motion.js';
import { MONSTER_NAMES, OBSTACLES, T } from './text.js';

type OnAction = GameViewProps<KaijuPublicState, unknown>['onAction'];

export const MonsterPicker: React.FC<{ pub: KaijuPublicState; me: string; seatOf: SeatOf; onAction: OnAction }> = ({
  pub,
  me,
  seatOf,
  onAction,
}) => {
  const { pick } = useI18n();
  return (
    <div className="grid grid-cols-3 gap-2">
      {KAIJU_MONSTERS.map((monster) => {
        const holder = pub.players.find((p) => p.monster === monster)?.playerId;
        const mine = holder === me;
        const taken = holder !== undefined && !mine;
        return (
          <button
            key={monster}
            type="button"
            disabled={taken}
            aria-pressed={mine}
            onClick={() => {
              soundEngine.haptic();
              void onAction({ type: 'choose', monster });
            }}
            className={`overflow-hidden rounded-2xl border-2 bg-panel text-center ${mine ? 'border-gold-bright' : 'border-white/15'}`}
          >
            <Monster id={monster} className={`mx-auto h-16 w-full ${taken ? 'opacity-30 grayscale' : ''}`} />
            <span className={`block truncate px-1 py-1 text-xs font-bold ${mine ? 'text-gold-soft' : taken ? 'text-slate-400' : 'text-ivory'}`}>
              {taken ? seatOf(holder)?.name : pick(MONSTER_NAMES[monster])}
            </span>
          </button>
        );
      })}
    </div>
  );
};

/**
 * Every die keeps its column: a tap drops it into the tray below or lifts it out again. The taps are
 * shown here at once and to the room as soon as the server has them. Mount it anew for every roll.
 */
export const DiceTray: React.FC<{ pub: KaijuPublicState; outcome: string; onAction: OnAction }> = ({ pub, outcome, onAction }) => {
  const { pick } = useI18n();
  const [kept, setKept] = useState(pub.kept);
  const { turn, rollsMade: roll, phase } = pub;
  const deciding = phase === 'decide';
  const loose = pub.dice.length - kept.length;

  const toggle = (i: number) => {
    const next = kept.includes(i) ? kept.filter((k) => k !== i) : [...kept, i];
    setKept(next);
    soundEngine.haptic();
    soundEngine.playSfx('chipClink');
    void onAction({ type: 'keep', turn, roll, keep: next });
  };

  return (
    <div className="space-y-2">
      <div className="relative">
        <TrayRow label={pick(T.loose)} className="border-dashed border-white/15" />
        <TrayRow label={pick(T.tray)} className="mt-1.5 border-gold/45 bg-gold/10" />
        <div className="absolute inset-y-0 right-0 left-9 grid" style={{ gridTemplateColumns: `repeat(${pub.dice.length}, minmax(0, 1fr))` }}>
          {pub.dice.map((face, i) => {
            const isKept = kept.includes(i);
            return (
              <button
                key={i}
                type="button"
                disabled={!deciding}
                aria-pressed={isKept}
                aria-label={face === null ? pick(T.rolling) : pick(T.keepDie(pick(FACE_NAMES[face]), isKept))}
                onClick={() => toggle(i)}
                className="flex items-start justify-center pt-1"
              >
                <span className={`flex h-10 items-center transition-transform duration-150 ${isKept ? 'translate-y-[3.375rem]' : ''}`}>
                  <AnyDie face={face} index={i} className={pub.dice.length > KAIJU_RULES.dice ? 'h-8.5 w-8.5' : 'h-10 w-10'} />
                </span>
              </button>
            );
          })}
        </div>
      </div>
      <p className="flex min-h-10 items-center justify-center text-center text-sm leading-tight text-slate-300">
        {phase !== 'rolling' && (
          <span className="text-balance" style={{ animation: APPEAR_AFTER(pub.dice.length) }}>
            {deciding && pick(T.ifStop)}
            <span className="font-bold text-ivory">{outcome}</span>
          </span>
        )}
      </p>
      <div className={`flex gap-3 ${deciding ? '' : 'invisible'}`}>
        {loose > 0 ? (
          <>
            <ConfirmButton
              onConfirm={() => void onAction({ type: 'stop', turn, roll })}
              prompt={pick(T.stopSure)}
              className="btn-ghost min-h-12 w-28 shrink-0 px-2 text-sm"
            >
              {pick(T.stop)}
            </ConfirmButton>
            <button
              type="button"
              onClick={() => void onAction({ type: 'roll', turn, roll, keep: kept })}
              className="btn-gold min-h-12 flex-1 px-2 text-base"
            >
              {pick(T.reroll(loose, pub.rollsLeft))}
            </button>
          </>
        ) : (
          <button type="button" onClick={() => void onAction({ type: 'stop', turn, roll })} className="btn-gold min-h-12 w-full text-base">
            {pick(T.stopAll)}
          </button>
        )}
      </div>
    </div>
  );
};

const TrayRow: React.FC<{ label: string; className: string }> = ({ label, className }) => (
  <div className={`flex h-12 items-center rounded-xl border pl-1 ${className}`}>
    <span className="w-8 text-center text-2xs leading-tight font-bold text-slate-300">{label}</span>
  </div>
);

export const FleeButtons: React.FC<{ pub: KaijuPublicState; attacker: string; onAction: OnAction }> = ({ pub, attacker, onAction }) => {
  const { pick } = useI18n();
  const answer = (flee: boolean) => void onAction({ type: 'flee', turn: pub.turn, flee });
  const look = 'btn-ghost flex min-h-16 flex-col items-center justify-center px-2 py-1.5';
  return (
    <div className="grid grid-cols-2 gap-3">
      <ConfirmButton onConfirm={() => answer(false)} prompt={pick(T.staySure)} className={`${look} !border-gold/50`}>
        <span className="text-base text-gold-soft">{pick(T.stay)}</span>
        <span className="text-xs font-normal text-slate-200">{pick(T.stayGain)}</span>
      </ConfirmButton>
      <ConfirmButton onConfirm={() => answer(true)} prompt={pick(T.fleeSure)} className={look}>
        <span className="text-base">{pick(T.flee)}</span>
        <span className="max-w-full truncate text-xs font-normal text-slate-200">{pick(T.fleeGain(attacker))}</span>
      </ConfirmButton>
    </div>
  );
};

export const Shop: React.FC<{ pub: KaijuPublicState; me: KaijuPlayer; onAction: OnAction }> = ({ pub, me, onAction }) => {
  const { pick } = useI18n();
  const { turn, offerNo } = pub;
  return (
    <div className="space-y-2">
      {pub.offer.map((card) => {
        const obstacle = kaijuCardObstacle(pub.players, me, card);
        const cost = kaijuPrice(me, card);
        return (
          <ConfirmButton
            key={`${offerNo}-${card}`}
            disabled={obstacle !== null}
            onConfirm={() => void onAction({ type: 'buy', turn, offerNo, card })}
            prompt={pick(T.buySure(cardName(card), cost))}
            className={`flex min-h-14 w-full items-center gap-2.5 rounded-2xl border px-2.5 py-1.5 ${
              obstacle ? 'border-white/10 bg-white/3 opacity-55' : 'border-gold/50 bg-panel-raised'
            }`}
            armedClassName="btn-gold flex min-h-14 w-full items-center justify-center px-2.5 py-1.5 text-sm"
          >
            <Price value={cost} short={obstacle === 'energy'} className="h-9 w-11 text-base" />
            <CardLine card={card} note={obstacle ? pick(OBSTACLES[obstacle]) : undefined} />
          </ConfirmButton>
        );
      })}
      <div className="flex gap-3">
        <ConfirmButton
          key={offerNo}
          disabled={me.energy < KAIJU_RULES.sweepCost}
          onConfirm={() => void onAction({ type: 'sweep', turn, offerNo })}
          prompt={pick(T.sweepSure)}
          className="btn-ghost min-h-12 flex-1 px-2 text-sm"
        >
          {pick(T.sweep)}
        </ConfirmButton>
        <button type="button" onClick={() => void onAction({ type: 'done', turn })} className="btn-ghost min-h-12 flex-1 px-2 text-sm">
          {pick(T.done)}
        </button>
      </div>
    </div>
  );
};

