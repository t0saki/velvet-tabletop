import React from 'react';
import { Repeat, RotateCcw } from 'lucide-react';
import type { ClientEvent } from '../../shared/protocol.js';
import { useI18n } from '../i18n/useI18n.js';

/** "Play again" and "Change game", shown by every game when a match is over. */
export const MatchEndActions: React.FC<{
  isHost: boolean;
  onEmit: (event: ClientEvent, payload?: object) => unknown;
}> = ({ isHost, onEmit }) => {
  const { t } = useI18n();
  if (!isHost) return <p className="text-center text-base text-slate-300">{t('waitingHost')}</p>;
  return (
    <div className="flex flex-wrap justify-center gap-3">
      <button
        type="button"
        onClick={() => onEmit('room:startGame')}
        className="btn-gold inline-flex min-h-12 items-center gap-2 px-6 text-sm"
      >
        <RotateCcw className="h-4 w-4" />
        {t('playAgain')}
      </button>
      <button
        type="button"
        onClick={() => onEmit('room:returnToLobby')}
        className="btn-ghost inline-flex min-h-12 items-center gap-2 px-6 text-sm"
      >
        <Repeat className="h-4 w-4" />
        {t('switchGame')}
      </button>
    </div>
  );
};
