import React, { useState } from 'react';
import { Bot, Crown, FastForward, Home, Pause, Play, RotateCcw, Trophy, UserMinus } from 'lucide-react';
import type { ClientEvent } from '../../shared/protocol.js';
import type { RoomPublicState } from '../../shared/types.js';
import { useI18n } from '../i18n/useI18n.js';
import { ConfirmButton } from '../ui/ConfirmButton.js';
import { Sheet } from '../ui/Sheet.js';

const row =
  'flex min-h-12 w-full items-center gap-3 rounded-xl border border-white/12 bg-white/5 px-4 text-left text-sm font-semibold text-slate-100';

const removeButton =
  'flex h-11 min-w-11 items-center justify-center rounded-lg bg-rose-500/20 px-2 text-xs text-rose-200';

export const HostControls: React.FC<{
  room: RoomPublicState;
  matchOver: boolean;
  myPlayerId: string | null;
  onSend: (event: ClientEvent, payload?: object) => unknown;
}> = ({ room, matchOver, myPlayerId, onSend }) => {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const inMatch = room.status !== 'lobby';
  const paused = room.status === 'paused';
  const run = (event: ClientEvent) => () => {
    onSend(event);
    setOpen(false);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={t('hostControls')}
        className="inline-flex h-11 min-w-11 shrink-0 items-center justify-center gap-1.5 rounded-full border border-gold/50 bg-gold/15 px-3 text-xs font-bold text-gold-soft"
      >
        <Crown className="h-4 w-4" />
        <span className="hidden sm:inline">{t('hostControls')}</span>
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title={t('hostControls')}>
        <div className="space-y-5 pb-2">
          {inMatch && (
            <section className="space-y-2">
              <button type="button" onClick={run(paused ? 'room:resume' : 'room:pause')} className={row}>
                {paused ? <Play className="h-4 w-4 text-emerald-300" /> : <Pause className="h-4 w-4 text-amber-300" />}
                {paused ? t('resumeGame') : t('pauseGame')}
              </button>
              {!matchOver && (
                <button type="button" onClick={run('room:forceSkip')} className={row}>
                  <FastForward className="h-4 w-4 text-sky-300" />
                  {t('forceSkip')}
                </button>
              )}
              <ConfirmButton onConfirm={run('room:startGame')} prompt={t('restartConfirm')} className={row}>
                <RotateCcw className="h-4 w-4 text-slate-300" />
                {t('restartGame')}
              </ConfirmButton>
              <ConfirmButton onConfirm={run('room:returnToLobby')} prompt={t('returnConfirm')} className={row}>
                <Home className="h-4 w-4 text-rose-300" />
                {t('returnLobby')}
              </ConfirmButton>
            </section>
          )}

          <section>
            <h3 className="mb-2 text-xs font-bold text-slate-400">{t('seatsAndTakeover')}</h3>
            <div className="space-y-1.5">
              {room.seats.map((seat) => (
                <div
                  key={seat.id}
                  className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 py-1.5 pr-1.5 pl-3"
                >
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-semibold text-ivory">{seat.name}</div>
                    <div className="text-2xs text-slate-400">
                      {seat.isBot ? t('bot') : seat.connected ? t('online') : t('offline')}
                      {seat.botTakeover && ` · ${t('aiPlaying')}`}
                    </div>
                  </div>
                  {!seat.isBot && seat.id !== myPlayerId && (
                    <>
                      {inMatch && (
                        <button
                          type="button"
                          aria-label={seat.botTakeover ? t('cancelTakeover') : t('botTakeover')}
                          onClick={() => onSend('room:toggleBotTakeover', { playerId: seat.id })}
                          className={`flex h-11 w-11 items-center justify-center rounded-lg ${
                            seat.botTakeover ? 'bg-indigo-500 text-white' : 'bg-white/10 text-slate-200'
                          }`}
                        >
                          <Bot className="h-4 w-4" />
                        </button>
                      )}
                      <ConfirmButton
                        ariaLabel={t('transferHost')}
                        prompt={t('transferHost')}
                        onConfirm={() => {
                          onSend('room:transferHost', { playerId: seat.id });
                          setOpen(false);
                        }}
                        className="flex h-11 min-w-11 items-center justify-center rounded-lg bg-white/10 px-2 text-xs text-amber-200"
                      >
                        <Crown className="h-4 w-4" />
                      </ConfirmButton>
                    </>
                  )}
                  {!seat.isHost && !(inMatch && seat.isBot) && (
                    <ConfirmButton
                      ariaLabel={t('kickPlayer')}
                      prompt={t('kickPlayer')}
                      onConfirm={() =>
                        seat.isBot
                          ? onSend('room:removeBot', { playerId: seat.id })
                          : onSend('room:kickPlayer', { playerId: seat.id })
                      }
                      className={removeButton}
                    >
                      <UserMinus className="h-4 w-4" />
                    </ConfirmButton>
                  )}
                </div>
              ))}
              {room.waiting.map((guest) => (
                <div
                  key={guest.id}
                  className="flex items-center gap-2 rounded-xl border border-dashed border-white/15 py-1.5 pr-1.5 pl-3"
                >
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-semibold text-ivory">{guest.name}</div>
                    <div className="text-2xs text-sky-200">
                      {t('waitingNext')}
                      {!guest.connected && ` · ${t('offline')}`}
                    </div>
                  </div>
                  <ConfirmButton
                    ariaLabel={t('kickPlayer')}
                    prompt={t('kickPlayer')}
                    onConfirm={() => onSend('room:kickPlayer', { playerId: guest.id })}
                    className={removeButton}
                  >
                    <UserMinus className="h-4 w-4" />
                  </ConfirmButton>
                </div>
              ))}
            </div>
          </section>

          {room.seats.some((s) => s.score > 0) && (
            <ConfirmButton onConfirm={run('room:resetScores')} prompt={t('resetConfirm')} className={row}>
              <Trophy className="h-4 w-4 text-gold" />
              {t('resetScores')}
            </ConfirmButton>
          )}
        </div>
      </Sheet>
    </>
  );
};
