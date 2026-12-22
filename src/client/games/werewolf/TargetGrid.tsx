import React, { useRef } from 'react';
import { Face } from '../../ui/Face.js';
import { useTable } from './table.js';

/**
 * Browsers give no click to a second finger while the first one is still down, and at night one
 * thumb holds the card open. So these react to the finger being lifted; clicks remain for keyboards.
 */
export const Press: React.FC<{
  onPress: () => void;
  disabled?: boolean;
  pressed?: boolean;
  className?: string;
  children: React.ReactNode;
}> = ({ onPress, disabled, pressed, className = '', children }) => {
  const down = useRef(false);
  return (
    <button
      type="button"
      disabled={disabled}
      aria-pressed={pressed}
      onPointerDown={() => (down.current = true)}
      onPointerCancel={() => (down.current = false)}
      onPointerUp={(e) => {
        // Sliding off before letting go takes it back, as with any other button.
        const box = e.currentTarget.getBoundingClientRect();
        const inside =
          e.clientX >= box.left && e.clientX <= box.right && e.clientY >= box.top && e.clientY <= box.bottom;
        if (down.current && inside && !disabled) onPress();
        down.current = false;
      }}
      onClick={(e) => {
        if (e.detail === 0) onPress();
      }}
      className={className}
    >
      {children}
    </button>
  );
};

export interface Extra {
  id: string;
  label: string;
  icon: React.ReactNode;
}

/** Pick one player. Nothing is sent yet: the button below the grid does that. */
export const TargetGrid: React.FC<{
  ids: string[];
  selected: string | undefined;
  onSelect: (id: string) => void;
  blockedIds?: string[];
  noteOf?: (id: string) => string | undefined;
  extras?: Extra[];
}> = ({ ids, selected, onSelect, blockedIds = [], noteOf, extras = [] }) => {
  const { names, seatOf } = useTable();
  const count = ids.length;
  const columns =
    count <= 3 || count === 5 || count === 6 ? 'grid-cols-3' : count <= 8 ? 'grid-cols-4' : 'grid-cols-5';
  const look = (id: string) =>
    `rounded-xl border disabled:opacity-30 ${
      selected === id ? 'border-gold bg-gold/20 text-gold-soft' : 'border-white/10 bg-white/5 text-ivory'
    }`;
  const press = (id: string) => ({
    disabled: blockedIds.includes(id),
    pressed: selected === id,
    onPress: () => onSelect(id),
  });
  return (
    <div className="space-y-2">
      <div className={`grid gap-2 ${columns}`}>
        {ids.map((id) => {
          const note = noteOf?.(id);
          return (
            <Press
              key={id}
              {...press(id)}
              className={`flex min-h-17 min-w-0 [@media(max-height:600px)]:min-h-13 flex-col items-center justify-center px-0.5 py-1 ${look(id)}`}
            >
              <Face seat={seatOf(id)} className="h-9 w-9 [@media(max-height:600px)]:h-7 [@media(max-height:600px)]:w-7" />
              <span className="mt-0.5 w-full truncate text-center text-2xs font-semibold">
                <span className="mr-0.5 text-gold/80">
                  {(seatOf(id)?.seatIndex ?? 0) + 1}
                </span>
                {names([id])}
              </span>
              {note && <span className="w-full truncate text-center text-3xs text-slate-400">{note}</span>}
            </Press>
          );
        })}
      </div>
      <div className="flex gap-2">
        {extras.map(({ id, label, icon }) => (
          <Press
            key={id}
            {...press(id)}
            className={`flex min-h-11 flex-1 items-center justify-center gap-2 text-sm font-semibold ${look(id)}`}
          >
            {icon}
            {label}
          </Press>
        ))}
      </div>
    </div>
  );
};
