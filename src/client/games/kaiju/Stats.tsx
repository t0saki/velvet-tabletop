import React from 'react';
import { Heart, Star, Zap } from 'lucide-react';
import { KAIJU_RULES, type KaijuChange, type KaijuPlayer } from '../../../shared/types/kaiju.js';
import { useI18n } from '../../i18n/useI18n.js';
import { FLOAT } from './motion.js';
import { T } from './text.js';

export const STAT_LOOK = {
  life: { icon: Heart, color: 'text-rose-300', name: T.life },
  fame: { icon: Star, color: 'text-gold-soft', name: T.fame },
  energy: { icon: Zap, color: 'text-teal-200', name: T.energy },
} as const;

export type StatKey = keyof typeof STAT_LOOK;

/** An icon with a number. The size follows the font size given from outside. */
export const Stat: React.FC<{ stat: StatKey; value: React.ReactNode; className?: string }> = ({ stat, value, className = '' }) => {
  const { pick } = useI18n();
  const { icon: Icon, color, name } = STAT_LOOK[stat];
  return (
    <span className={`inline-flex items-center gap-[0.2em] font-bold tabular-nums ${color} ${className}`} aria-label={`${pick(name)} ${String(value)}`}>
      <Icon className="h-[0.85em] w-[0.85em] shrink-0 fill-current" strokeWidth={1.5} aria-hidden />
      {value}
    </span>
  );
};

export const PlayerStats: React.FC<{ player: KaijuPlayer; className?: string }> = ({ player, className = '' }) => (
  <span className={`flex items-center gap-x-2.5 ${className}`}>
    <Stat stat="life" value={player.life} />
    <Stat stat="fame" value={player.fame} />
    <Stat stat="energy" value={player.energy} />
  </span>
);

/** What holding a place in the city until the next turn is worth. */
export const HoldHint: React.FC<{ className: string }> = ({ className }) => {
  const { pick } = useI18n();
  return (
    <span className={`flex items-baseline gap-[0.35em] whitespace-nowrap text-slate-200 ${className}`}>
      {pick(T.hold)}
      <Stat stat="fame" value={`+${KAIJU_RULES.holdFame}`} />
    </span>
  );
};

/** What a player just won or lost, rising from the middle of the given box. Give it the number of the beat as key. */
export const FloatingChange: React.FC<{ change: KaijuChange | undefined; className?: string }> = ({ change, className = '' }) => {
  const entries = Object.entries(change ?? {}) as Array<[StatKey, number]>;
  if (entries.length === 0) return null;
  return (
    <span className={`pointer-events-none flex justify-center ${className}`}>
      <span
        className="flex flex-col items-start rounded-[0.7em] bg-ink/85 px-[0.5em] leading-tight whitespace-nowrap shadow-lg ring-1 ring-white/15"
        style={{ animation: FLOAT }}
      >
        {entries.map(([stat, n]) => (
          <Stat key={stat} stat={stat} value={n > 0 ? `+${n}` : `−${-n}`} />
        ))}
      </span>
    </span>
  );
};
