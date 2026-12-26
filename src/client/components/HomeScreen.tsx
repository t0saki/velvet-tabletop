import React, { useState } from 'react';
import { Globe, Monitor, Play, Users } from 'lucide-react';
import { AVATARS, GAME_CATALOG, GAME_KINDS, fitFor, playerRange, type GameCatalogEntry } from '../../shared/catalog.js';
import type { RoomPeek } from '../../shared/protocol.js';
import { useI18n } from '../i18n/useI18n.js';
import { loadProfile, saveProfile, type Profile } from '../lib/session.js';
import { Backdrop } from '../ui/Backdrop.js';
import { ProfilePicker } from '../ui/ProfilePicker.js';
import { QuickRulesModal } from './QuickRulesModal.js';

function useProfile() {
  const [profile, setProfile] = useState<Profile>(() => {
    const saved = loadProfile();
    // A random first avatar, so ten new guests do not all arrive as the same one.
    return {
      ...saved,
      // The saved one may come from an older set.
      avatarId: (
        AVATARS.find((a) => a.id === saved.avatarId) ??
        AVATARS[Math.floor(Math.random() * AVATARS.length)]
      ).id,
    };
  });
  const update = (next: Profile) => {
    setProfile(next);
    saveProfile(next);
  };
  return [profile, update] as const;
}

const LanguageButton: React.FC = () => {
  const { lang, chooseLang } = useI18n();
  return (
    <button
      type="button"
      onClick={() => chooseLang(lang === 'zh' ? 'en' : 'zh')}
      className="btn-ghost inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 text-xs"
    >
      <Globe className="h-3.5 w-3.5" />
      {lang === 'zh' ? 'English' : '中文'}
    </button>
  );
};

/** What a guest sees after scanning the QR code: a name, an avatar and one button. */
export const JoinScreen: React.FC<{
  invite: RoomPeek;
  connected: boolean;
  onJoin: (roomCode: string, profile: Profile) => Promise<unknown>;
  onDismiss: () => void;
}> = ({ invite, connected, onJoin, onDismiss }) => {
  const { t, pick } = useI18n();
  const [profile, setProfile] = useProfile();
  const [busy, setBusy] = useState(false);
  const game = GAME_CATALOG.find((g) => g.id === invite.gameId) ?? GAME_CATALOG[0];

  return (
    <div className="relative min-h-dvh">
      <Backdrop image={game.stageImage} animate={false} />
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          await onJoin(invite.roomCode, profile);
          setBusy(false);
        }}
        className="safe-bottom relative mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-5 px-5 py-6"
      >
        <div className="text-center">
          <div className="font-mono text-sm font-bold tracking-[0.3em] text-gold">
            {invite.roomCode}
          </div>
          <h1 className="title-display mt-1 text-2xl text-ivory">
            {invite.hostName ? t('invitedTo', { host: invite.hostName }) : t('invitedToRoom')}
          </h1>
          <p className="mt-1.5 text-sm text-slate-300">
            {pick(game.title)} · {invite.seatCount} {t(invite.seatCount === 1 ? 'player' : 'players')}
          </p>
          {invite.status !== 'lobby' && (
            <p className="mt-3 rounded-xl bg-sky-500/15 px-3 py-2 text-xs text-sky-100">
              {t('invitedPlaying')}
            </p>
          )}
        </div>
        <div className="velvet-panel p-5">
          <ProfilePicker value={profile} onChange={setProfile} />
        </div>
        <button type="submit" disabled={!connected || busy} className="btn-gold min-h-14 text-lg">
          {t('joinBtn')}
        </button>
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={onDismiss}
            className="min-h-10 px-2 text-xs text-slate-400 underline-offset-4 hover:underline"
          >
            {t('notThisRoom')}
          </button>
          <LanguageButton />
        </div>
      </form>
    </div>
  );
};

export const HomeScreen: React.FC<{
  connected: boolean;
  onCreate: (role: 'player' | 'tv', profile: Profile) => void;
  onJoin: (roomCode: string, role: 'player' | 'tv', profile: Profile) => void;
}> = ({ connected, onCreate, onJoin }) => {
  const { t } = useI18n();
  const [profile, setProfile] = useProfile();
  const [code, setCode] = useState('');
  const ready = connected && code.trim().length >= 4;

  return (
    <div className="relative min-h-dvh">
      <Backdrop
        image="/images/stage-lobby.webp"
        video="/videos/lobby-velvet-25.mp4"
        animate={window.innerWidth >= 1024}
      />
      <div className="safe-bottom relative mx-auto max-w-6xl px-4 pt-5 sm:px-6">
        <header className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <img src="/images/brand.svg" alt="" className="h-12 w-12 rounded-xl" />
            <div>
              <h1 className="title-display text-xl text-gold-soft sm:text-2xl">{t('brandName')}</h1>
              <p className="text-2xs text-slate-300">{t('brandSub')}</p>
            </div>
          </div>
          <LanguageButton />
        </header>

        {!connected && (
          <p className="mt-4 rounded-xl bg-amber-500/15 px-4 py-2.5 text-center text-sm text-amber-100">
            {t('reconnecting')}
          </p>
        )}

        <div className="mt-6 grid gap-5 lg:grid-cols-5">
          <section className="velvet-panel p-5 sm:p-7 lg:col-span-3">
            <h2 className="title-display text-2xl text-ivory sm:text-3xl">{t('homeTitle')}</h2>
            <p className="mt-1 mb-5 text-sm text-slate-300">{t('homeHint')}</p>
            <ProfilePicker value={profile} onChange={setProfile} />
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                disabled={!connected}
                onClick={() => onCreate('player', profile)}
                className="btn-gold inline-flex min-h-13 items-center justify-center gap-2 px-5 text-base"
              >
                <Play className="h-4 w-4 fill-current" />
                {t('createAndPlay')}
              </button>
              <button
                type="button"
                disabled={!connected}
                onClick={() => onCreate('tv', profile)}
                className="btn-ghost inline-flex min-h-13 items-center justify-center gap-2 px-5 text-base"
              >
                <Monitor className="h-4 w-4 text-gold" />
                {t('createTvStage')}
              </button>
            </div>
          </section>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (ready) onJoin(code, 'player', profile);
            }}
            className="velvet-panel flex flex-col p-5 sm:p-7 lg:col-span-2"
          >
            <h2 className="title-display text-xl text-ivory">{t('joinRoom')}</h2>
            <p className="mt-1 text-sm text-slate-300">{t('joinHint')}</p>
            <input
              type="text"
              maxLength={4}
              autoCapitalize="characters"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
              placeholder={t('roomCodePlaceholder')}
              aria-label={t('roomCode')}
              className="my-5 w-full rounded-2xl border border-gold/40 bg-ink px-4 py-4 text-center font-mono text-3xl font-black tracking-[0.35em] text-gold-soft uppercase placeholder:text-lg placeholder:font-normal placeholder:tracking-normal placeholder:text-slate-500 focus:border-gold focus:outline-none"
            />
            <button type="submit" disabled={!ready} className="btn-gold min-h-13 text-base">
              {t('joinBtn')}
            </button>
            <button
              type="button"
              disabled={!ready}
              onClick={() => onJoin(code, 'tv', profile)}
              className="mt-2 min-h-11 text-xs text-slate-300 underline-offset-4 hover:underline disabled:opacity-40"
            >
              {t('joinAsTv')}
            </button>
          </form>
        </div>

        <GameShelf />
      </div>
    </div>
  );
};

const GameShelf: React.FC = () => {
  const { t, pick } = useI18n();
  const [count, setCount] = useState<number | null>(null);
  const [rules, setRules] = useState<GameCatalogEntry | null>(null);
  const games = GAME_CATALOG.filter((g) => count === null || fitFor(g, count) !== 'no');

  return (
    <section className="mt-10">
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <h2 className="title-display mr-auto text-xl text-ivory">{t('gameShelf')}</h2>
        <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 sm:mx-0 sm:px-0">
          {[null, 3, 4, 5, 6, 8, 10].map((n) => (
            <button
              key={n ?? 'all'}
              type="button"
              aria-pressed={count === n}
              onClick={() => setCount(n)}
              className={`min-h-11 shrink-0 rounded-full border px-3.5 text-xs font-bold ${
                count === n
                  ? 'border-gold bg-gold text-ink'
                  : 'border-white/15 bg-white/5 text-slate-300'
              }`}
            >
              {n === null ? t('allPlayers') : t('playersN', { n })}
            </button>
          ))}
        </div>
      </div>
      {GAME_KINDS.map((kind) => {
        const shelf = games.filter((g) => g.kind === kind.id);
        if (shelf.length === 0) return null;
        return (
          <section key={kind.id} className="mb-6">
            <h3 className="mb-2.5 text-sm font-bold text-slate-300">{pick(kind.label)}</h3>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-6">
              {shelf.map((game) => (
                <GameCard key={game.id} game={game} onOpen={() => setRules(game)} />
              ))}
            </div>
          </section>
        );
      })}
      {rules && <QuickRulesModal game={rules} open onClose={() => setRules(null)} />}
    </section>
  );
};

const GameCard: React.FC<{ game: GameCatalogEntry; onOpen: () => void }> = ({ game, onOpen }) => {
  const { t, pick } = useI18n();
  return (
    <button
      type="button"
      onClick={onOpen}
      className="group flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-cover-ink text-left transition hover:border-gold/60"
    >
      <img
        src={game.coverImage}
        alt=""
        loading="lazy"
        className="aspect-[4/3] w-full object-contain transition-transform duration-500 group-hover:scale-105"
      />
      <div className="flex w-full flex-1 flex-col px-3 pt-1 pb-3">
        <div className="text-2xs font-bold text-gold-soft">{pick(game.classicTag)}</div>
        <div className="title-display mt-0.5 text-base leading-snug text-balance text-ivory">{pick(game.title)}</div>
        <div className="mt-auto flex items-center gap-1 pt-1.5 text-2xs text-slate-300">
          <Users className="h-3 w-3 text-gold" />
          {playerRange(game)} · {game.durationMins[0]}–{game.durationMins[1]} {t('minutes')}
        </div>
      </div>
    </button>
  );
};
