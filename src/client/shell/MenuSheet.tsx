import React, { useState, useSyncExternalStore } from 'react';
import { BookOpen, LogOut, Maximize, Menu, Trophy } from 'lucide-react';
import type { GameCatalogEntry } from '../../shared/catalog.js';
import type { Language, RoomPublicState } from '../../shared/types.js';
import { soundEngine } from '../audio/soundEngine.js';
import { QuickRulesModal } from '../components/QuickRulesModal.js';
import { useI18n } from '../i18n/useI18n.js';
import { ConfirmButton } from '../ui/ConfirmButton.js';
import { InviteCard } from '../ui/InviteCard.js';
import { Sheet } from '../ui/Sheet.js';

export function useSound() {
  return useSyncExternalStore(soundEngine.subscribe, soundEngine.getSnapshot);
}

const Switch: React.FC<{ on: boolean; onChange: (on: boolean) => void; children: React.ReactNode }> = ({
  on,
  onChange,
  children,
}) => (
  <button
    type="button"
    role="switch"
    aria-checked={on}
    onClick={() => onChange(!on)}
    className="flex min-h-12 w-full items-center justify-between gap-4 text-left text-sm text-slate-200"
  >
    {children}
    <span className={`h-7 w-12 shrink-0 rounded-full p-1 transition ${on ? 'bg-gold' : 'bg-white/15'}`}>
      <span className={`block h-5 w-5 rounded-full bg-white transition ${on ? 'translate-x-5' : ''}`} />
    </span>
  </button>
);

/** Everything a guest needs once or twice a night, kept out of the game's way. */
export const MenuSheet: React.FC<{
  room: RoomPublicState;
  game: GameCatalogEntry;
  isTv: boolean;
  speaks: boolean;
  canControl: boolean;
  onSpeaks: (on: boolean) => void;
  onRoomLanguage: (lang: Language) => void;
  onLeave: () => void;
}> = ({ room, game, isTv, speaks, canControl, onSpeaks, onRoomLanguage, onLeave }) => {
  const { t, lang, chooseLang } = useI18n();
  const sound = useSound();
  const [open, setOpen] = useState(false);
  const [rules, setRules] = useState(false);
  const ranked = [...room.seats].filter((s) => s.score > 0).sort((a, b) => b.score - a.score);
  const row = 'btn-ghost flex min-h-12 w-full items-center gap-3 px-4 text-sm';

  return (
    <>
      <button
        type="button"
        aria-label={t('menu')}
        onClick={() => setOpen(true)}
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/5 text-slate-100"
      >
        <Menu className="h-4 w-4" />
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title={t('menu')}>
        <div className="space-y-5 pb-2">
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              setRules(true);
            }}
            className={row}
          >
            <BookOpen className="h-4 w-4 text-gold" />
            {t('quickRules')}
          </button>

          {ranked.length > 0 && (
            <section>
              <h3 className="mb-2 flex items-center gap-2 text-xs font-bold text-slate-400">
                <Trophy className="h-3.5 w-3.5 text-gold" />
                {t('scoreboard')}
              </h3>
              <ol className="space-y-1">
                {ranked.map((s, i) => (
                  <li key={s.id} className="flex items-baseline gap-3 text-sm">
                    <span className="title-display w-5 text-right text-gold">{i + 1}</span>
                    <span className="min-w-0 flex-1 truncate text-slate-100">{s.name}</span>
                    <span className="font-bold text-gold-soft tabular-nums">{s.score}</span>
                  </li>
                ))}
              </ol>
            </section>
          )}

          <section>
            <h3 className="text-xs font-bold text-slate-400">{t('sound')}</h3>
            <div className="divide-y divide-white/8">
              <Switch on={speaks} onChange={onSpeaks}>
                {t('soundHere')}
              </Switch>
              <Switch on={sound.voice} onChange={(on) => soundEngine.setEnabled('voice', on)}>
                {t('soundVoice')}
              </Switch>
              <Switch on={sound.bgm} onChange={(on) => soundEngine.setEnabled('bgm', on)}>
                {t('soundMusic')}
              </Switch>
              <Switch on={sound.sfx} onChange={(on) => soundEngine.setEnabled('sfx', on)}>
                {t('soundEffects')}
              </Switch>
            </div>
          </section>

          {/* A TV shows the room's language, which only whoever runs the room can change. */}
          {(!isTv || canControl) && <section className="flex items-center justify-between gap-3">
            <h3 className="text-xs font-bold text-slate-400">{t('language')}</h3>
            <div className="flex gap-1.5">
              {(['zh', 'en'] as const).map((l) => (
                <button
                  key={l}
                  type="button"
                  aria-pressed={lang === l}
                  onClick={() => {
                    if (!isTv) chooseLang(l);
                    // The host's choice also sets the announcer and the TV.
                    if (canControl) onRoomLanguage(l);
                  }}
                  className={`min-h-11 rounded-full px-4 text-xs font-bold ${
                    lang === l ? 'bg-gold text-ink' : 'bg-white/8 text-slate-200'
                  }`}
                >
                  {l === 'zh' ? '中文' : 'English'}
                </button>
              ))}
            </div>
          </section>}

          {document.fullscreenEnabled && (
            <button
              type="button"
              onClick={() => {
                if (document.fullscreenElement) void document.exitFullscreen();
                else void document.documentElement.requestFullscreen();
                setOpen(false);
              }}
              className={row}
            >
              <Maximize className="h-4 w-4 text-gold" />
              {t('fullscreen')}
            </button>
          )}

          <section className="rounded-2xl border border-white/10 bg-white/5 p-4">
            <InviteCard roomCode={room.roomCode} />
          </section>

          <ConfirmButton
            onConfirm={onLeave}
            prompt={room.status === 'lobby' ? undefined : t('leaveConfirm')}
            className={`${row} !text-rose-200`}
          >
            <LogOut className="h-4 w-4" />
            {t('leaveHome')}
          </ConfirmButton>
        </div>
      </Sheet>
      <QuickRulesModal game={game} open={rules} onClose={() => setRules(false)} />
    </>
  );
};
