import React from 'react';
import { Check } from 'lucide-react';
import {
  VAULT_MAX_GUESS,
  doorsLeft,
  gemsOnFloor,
  relicsOnFloor,
  type VaultChoice,
  type VaultPrivateState,
  type VaultPublicState,
} from '../../../shared/types/vault.js';
import { soundEngine } from '../../audio/soundEngine.js';
import { useI18n } from '../../i18n/useI18n.js';
import { T, riskPercent } from './text.js';

type Act = (action: Record<string, unknown>) => unknown;

/** Quiet on purpose: a neighbour must not see from the colour which one was taken. */
const optionLook = (chosen: boolean) =>
  `relative rounded-2xl border-2 bg-panel-raised text-ivory active:bg-white/10 disabled:opacity-45 ${
    chosen ? 'border-gold/80' : 'border-gold/30'
  }`;

const Chosen: React.FC = () => <Check className="absolute top-1.5 right-1.5 h-4 w-4 text-gold-soft" strokeWidth={3} />;

/** The one decision of the game. It stays in place between the doors, so that nothing jumps. */
export const OnOrHome: React.FC<{ pub: VaultPublicState; priv: VaultPrivateState; act: Act }> = ({ pub, priv, act }) => {
  const { pick } = useI18n();
  const open = pub.phase === 'choose';
  const bag = pub.bags[priv.playerId] ?? 0;
  const floor = gemsOnFloor(pub.rooms);
  const least = bag + Math.floor(floor / pub.insideIds.length);
  const most = relicsOnFloor(pub.rooms).reduce((sum, worth) => sum + worth, bag + floor);
  const certain = pub.insideIds.length === 1 || most === least;
  const percent = riskPercent(pub);
  const risk = percent > 0 ? T.mayLose(percent) : T.safe;

  const option = (choice: VaultChoice, lines: string[]) => (
    <button
      type="button"
      disabled={!open}
      aria-pressed={priv.choice === choice}
      onClick={() => {
        soundEngine.playSfx('buttonTap');
        void act({ type: 'choose', step: pub.step, choice });
      }}
      className={`flex min-h-22 flex-col items-center justify-center px-2 py-2 ${optionLook(priv.choice === choice)}`}
    >
      {priv.choice === choice && <Chosen />}
      <span className="title-display text-2xl leading-tight">{pick(T[choice])}</span>
      {lines.map((line) => (
        <span key={line} className="text-xs leading-snug text-slate-200">
          {line}
        </span>
      ))}
    </button>
  );

  return (
    <div className="grid grid-cols-2 gap-3">
      {option('home', certain ? [pick(T.keeps(most))] : [pick(T.keepsAtLeast(least)), pick(T.alone(most))])}
      {option('on', [pick(pub.showRisk ? risk : T.oneMore), pick(T.toTheWayOut(doorsLeft(pub.rooms)))])}
    </div>
  );
};

/** Something to do for those who are safe: read the others. */
export const GuessTurners: React.FC<{ pub: VaultPublicState; priv: VaultPrivateState; act: Act }> = ({ pub, priv, act }) => {
  const { pick } = useI18n();
  const inside = pub.insideIds.length;
  const counts = Array.from({ length: Math.min(VAULT_MAX_GUESS, inside) + 1 }, (_, n) => n);
  return (
    <div className="grid auto-cols-fr grid-flow-col gap-2">
      {counts.map((count) => (
        <button
          key={count}
          type="button"
          aria-pressed={priv.guess === count}
          onClick={() => {
            soundEngine.playSfx('buttonTap');
            void act({ type: 'guess', step: pub.step, count });
          }}
          className={`min-h-13 px-1 text-sm font-bold ${optionLook(priv.guess === count)}`}
        >
          {priv.guess === count && <Chosen />}
          {pick(T.guesses(count, inside))}
        </button>
      ))}
    </div>
  );
};
