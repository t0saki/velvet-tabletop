import React from 'react';
import { AVATARS } from '../../shared/catalog.js';
import { useI18n } from '../i18n/useI18n.js';
import type { Profile } from '../lib/session.js';

export const ProfilePicker: React.FC<{
  value: Profile;
  onChange: (next: Profile) => void;
  autoFocus?: boolean;
}> = ({ value, onChange, autoFocus }) => {
  const { t, pick } = useI18n();
  return (
    <div className="space-y-4">
      <label className="block">
        <span className="mb-1.5 block text-xs font-semibold text-slate-300">{t('yourName')}</span>
        <input
          type="text"
          maxLength={16}
          autoFocus={autoFocus}
          autoComplete="nickname"
          enterKeyHint="done"
          value={value.name}
          onChange={(e) => onChange({ ...value, name: e.target.value })}
          placeholder={t('namePlaceholder')}
          // 16px keeps iOS from zooming the page when the field is focused.
          className="w-full rounded-xl border border-white/15 bg-ink px-4 py-3 text-base text-white placeholder-slate-500 focus:border-gold focus:outline-none"
        />
      </label>
      <fieldset>
        <legend className="mb-1.5 text-xs font-semibold text-slate-300">{t('pickAvatar')}</legend>
        <div className="grid grid-cols-6 gap-2.5">
          {AVATARS.map((av) => {
            const active = value.avatarId === av.id;
            return (
              <button
                key={av.id}
                type="button"
                aria-label={pick(av.label)}
                aria-pressed={active}
                onClick={() => onChange({ ...value, avatarId: av.id })}
                className={`aspect-square overflow-hidden rounded-full transition ${
                  active ? 'ring-2 ring-gold ring-offset-2 ring-offset-panel' : 'opacity-75'
                }`}
              >
                <img src={av.image} alt="" loading="lazy" className="h-full w-full object-cover" />
              </button>
            );
          })}
        </div>
      </fieldset>
    </div>
  );
};
