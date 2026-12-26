import React, { useState } from 'react';
import type { KaijuMonsterId } from '../../../shared/types/kaiju.js';
import { useI18n } from '../../i18n/useI18n.js';
import { MONSTER_NAMES } from './text.js';

/** The colour a monster is printed in: its frame, and its place on the stage. */
export const MONSTER_COLORS: Record<KaijuMonsterId, string> = {
  saurian: '#7fa05c',
  kong: '#b5693d',
  squid: '#9b6fb0',
  mecha: '#5f8fc9',
  bunny: '#e4d7bd',
  moth: '#cf4a3c',
};

/** Stands in for a portrait that cannot be loaded: a printed seal with the first character of the name, no two alike. */
const Seal: React.FC<{ name: string; color: string }> = ({ name, color }) => (
  <svg viewBox="0 0 100 100" role="img" aria-label={name} className="h-full w-full" style={{ backgroundColor: color }}>
    <rect x="11" y="11" width="78" height="78" rx="12" fill="none" stroke="var(--color-cover-ink)" strokeWidth="3" />
    <text x="50" y="69" textAnchor="middle" fontSize="54" fontWeight="700" fontFamily="var(--font-display)" fill="var(--color-cover-ink)">
      {name[0]}
    </text>
  </svg>
);

/** A square portrait. The size and the corners come from outside; a border takes the monster's colour. */
export const Monster: React.FC<{ id: KaijuMonsterId | null; className: string }> = ({ id, className }) => {
  const { pick } = useI18n();
  const [missing, setMissing] = useState(false);
  if (!id) return <span className={`block shrink-0 bg-panel-raised ${className}`} />;
  return (
    <span className={`block shrink-0 overflow-hidden bg-cover-ink ${className}`} style={{ borderColor: MONSTER_COLORS[id] }}>
      {missing ? (
        <Seal name={pick(MONSTER_NAMES[id])} color={MONSTER_COLORS[id]} />
      ) : (
        <img
          src={`/images/kaiju/${id}.webp`}
          alt={pick(MONSTER_NAMES[id])}
          onError={() => setMissing(true)}
          className="h-full w-full scale-105 object-cover object-[50%_15%]"
        />
      )}
    </span>
  );
};
