import React from 'react';
import type { GameCatalogEntry } from '../../shared/catalog.js';
import { useI18n } from '../i18n/useI18n.js';
import { Sheet } from '../ui/Sheet.js';

export const QuickRulesModal: React.FC<{
  game: GameCatalogEntry;
  open: boolean;
  onClose: () => void;
}> = ({ game, open, onClose }) => {
  const { lang, pick, t } = useI18n();
  return (
    <Sheet open={open} onClose={onClose} title={`${pick(game.title)} · ${t('quickRules')}`}>
      <ol className="space-y-3 pb-2">
        {game.quickRules[lang].map((line, i) => (
          <li key={i} className="flex gap-3 text-base leading-relaxed text-slate-200">
            <span className="title-display w-6 shrink-0 text-right text-xl text-gold">{i + 1}</span>
            <span>{line}</span>
          </li>
        ))}
      </ol>
    </Sheet>
  );
};
