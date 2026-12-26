import React, { useEffect, useRef } from 'react';
import confetti from 'canvas-confetti';
import { Bot, Eye, PauseCircle, Volume2, WifiOff } from 'lucide-react';
import { getGameCatalogEntry } from '../shared/catalog.js';
import { soundEngine } from './audio/soundEngine.js';
import { EmojiReactionBar, FloatingReactions } from './components/EmojiReactionBar.js';
import { HomeScreen, JoinScreen } from './components/HomeScreen.js';
import { LobbyScreen } from './components/LobbyScreen.js';
import { useRoomSocket, type Problem, type RoomConnection } from './hooks/useRoomSocket.js';
import { ERROR_TEXT, EVICTION_TEXT } from './i18n/translations.js';
import { useI18n } from './i18n/useI18n.js';
import { keepAwake } from './lib/wakeLock.js';
import { openedAsTv } from './lib/session.js';
import { GameStage, usePreloadedGame } from './shell/GameStage.js';
import { HostControls } from './shell/HostControls.js';
import { MenuSheet, useSound } from './shell/MenuSheet.js';
import { Backdrop } from './ui/Backdrop.js';
import { QrImage, useJoinLink } from './ui/JoinCode.js';

function describe(problem: Problem) {
  if (problem.kind === 'evicted') return EVICTION_TEXT[problem.reason];
  if (problem.kind === 'notice') return problem.message;
  return problem.failure.message ?? ERROR_TEXT[problem.failure.code];
}

const Toast: React.FC<{ problem: Problem | null; onClose: () => void }> = ({ problem, onClose }) => {
  const { pick } = useI18n();
  useEffect(() => {
    if (!problem) return;
    const timer = setTimeout(onClose, 4_000);
    return () => clearTimeout(timer);
  }, [problem]);
  if (!problem) return null;
  return (
    <div role="alert" className="fixed inset-x-0 top-16 z-[60] flex justify-center px-4">
      <button
        type="button"
        onClick={onClose}
        className="animate-sheet-in rounded-2xl border border-rose-400/50 bg-[#2a1219] px-5 py-3 text-sm font-semibold text-rose-50 shadow-2xl"
      >
        {pick(describe(problem))}
      </button>
    </div>
  );
};

export const App: React.FC = () => {
  const { lang, suggestLang, t } = useI18n();
  const conn = useRoomSocket();
  const { room, isTv } = conn;

  const roomLanguage = room?.language ?? conn.invite?.language;
  useEffect(() => {
    if (roomLanguage) suggestLang(roomLanguage, isTv);
  }, [roomLanguage, isTv, suggestLang]);

  useEffect(() => {
    document.documentElement.toggleAttribute('data-tv', isTv || (!room && openedAsTv));
  }, [isTv, room]);

  let screen: React.ReactNode;
  if (room) {
    screen = <RoomScreen conn={conn} room={room} />;
  } else if (conn.restoring) {
    screen = (
      <div className="flex min-h-dvh items-center justify-center text-sm text-slate-300">
        {t('returning')}
      </div>
    );
  } else if (conn.invite) {
    screen = (
      <JoinScreen
        invite={conn.invite}
        connected={conn.connected}
        onJoin={(code, profile) => conn.joinRoom(code, 'player', profile)}
        onDismiss={conn.dismissInvite}
      />
    );
  } else {
    screen = (
      <HomeScreen
        connected={conn.connected}
        onCreate={(role, profile) => conn.createRoom(role, lang, profile)}
        onJoin={conn.joinRoom}
      />
    );
  }

  return (
    <>
      {screen}
      <Toast problem={conn.problem} onClose={conn.clearProblem} />
    </>
  );
};

const Notice: React.FC<{ tone: 'amber' | 'sky' | 'indigo'; children: React.ReactNode }> = ({
  tone,
  children,
}) => {
  const tones = {
    amber: 'bg-amber-500/20 text-amber-100',
    sky: 'bg-sky-500/20 text-sky-100',
    indigo: 'bg-indigo-500/25 text-indigo-100',
  };
  return (
    <div className={`flex min-h-10 items-center justify-center gap-2 px-4 py-1.5 text-sm font-semibold ${tones[tone]}`}>
      {children}
    </div>
  );
};

/** Games you win or lose together say so in their result, and give points for a brave try as well. */
const isSharedDefeat = (game: unknown) =>
  (game as { result?: { won?: boolean } | null } | null)?.result?.won === false;

const RoomScreen: React.FC<{
  conn: RoomConnection;
  room: NonNullable<RoomConnection['room']>;
}> = ({ conn, room }) => {
  const { t } = useI18n();
  const { isTv, mySeat, you, speaks, send } = conn;
  const game = getGameCatalogEntry(room.selectedGameId);
  const inMatch = room.status !== 'lobby' && room.gamePublic != null;
  const canControl = Boolean(you?.canControl);
  const phase = (room.gamePublic as { phase?: string } | null)?.phase;

  usePreloadedGame(room.selectedGameId);

  useEffect(() => {
    keepAwake(true);
    return () => keepAwake(false);
  }, []);

  useEffect(() => {
    if (speaks) soundEngine.playBgm(inMatch ? game.bgmTrack : '/audio/bgm/lobby.mp3');
    else soundEngine.stopBgm();
  }, [speaks, inMatch, game.bgmTrack]);

  const points = room.seats.reduce((sum, seat) => sum + seat.score, 0);
  const lostTogether = isSharedDefeat(room.gamePublic);
  const last = useRef({ phase, points });
  useEffect(() => {
    // Only when a match ends in front of us and somebody won something, not when a finished one
    // is opened again.
    const before = last.current;
    last.current = { phase, points };
    if (phase !== 'game_over' || before.phase === phase || !before.phase) return;
    if (points <= before.points || lostTogether) return;
    void confetti({
      particleCount: isTv ? 180 : 80,
      spread: 80,
      origin: { y: 0.6 },
      disableForReducedMotion: true,
      colors: ['#d4af37', '#f3e09f', '#f5f2eb', game.accentColor],
    });
  }, [phase, points, lostTogether, isTv, game.accentColor]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [inMatch, room.matchId]);

  return (
    <div className={isTv ? 'relative flex h-dvh flex-col overflow-hidden' : 'relative min-h-dvh overflow-x-clip'}>
      <Backdrop image={game.stageImage} video={game.backdropVideo} animate={isTv} />

      <header className="sticky top-0 z-40 border-b border-white/10 bg-ink/90 pt-[env(safe-area-inset-top)] backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-7xl items-center gap-2 px-3 sm:px-6">
          <img src="/images/brand.svg" alt="" className="h-8 w-8 rounded-lg" />
          <span className="font-mono text-base font-black tracking-widest text-gold-soft">
            {room.roomCode}
          </span>
          <span className="min-w-0 flex-1 truncate text-sm text-slate-300">
            {isTv ? t('tvBadge') : mySeat?.name}
          </span>
          <SoundPrompt show={speaks} />
          {isTv && inMatch && <TvInvite roomCode={room.roomCode} />}
          {!isTv && <EmojiReactionBar onSend={(emoji) => send('room:reaction', { emoji })} />}
          {canControl && (
            <HostControls
              room={room}
              matchOver={phase === 'game_over'}
              myPlayerId={you?.playerId ?? null}
              onSend={send}
            />
          )}
          <MenuSheet
            room={room}
            game={game}
            isTv={isTv}
            speaks={speaks}
            canControl={canControl}
            onSpeaks={conn.setSpeaks}
            onRoomLanguage={(language) => send('room:setLanguage', { language })}
            onLeave={conn.leaveRoom}
          />
        </div>
        {!conn.connected && (
          <Notice tone="amber">
            <WifiOff className="h-4 w-4" />
            {t('reconnecting')}
          </Notice>
        )}
        {room.status === 'paused' && (
          <Notice tone="amber">
            <PauseCircle className="h-4 w-4" />
            {t('pausedBanner')}
            {canControl && (
              <button type="button" onClick={() => send('room:resume')} className="ml-1 underline">
                {t('resumeGame')}
              </button>
            )}
          </Notice>
        )}
        {room.waitingForPlayers && room.status === 'playing' && (
          <Notice tone="amber">
            <PauseCircle className="h-4 w-4" />
            {t('waitingForPlayers')}
          </Notice>
        )}
        {you?.role === 'spectator' && (
          <Notice tone="sky">
            <Eye className="h-4 w-4 shrink-0" />
            {you.noSeatNext ? t('tableFull', { max: game.maxPlayers }) : t('spectating')}
          </Notice>
        )}
        {inMatch && mySeat?.botTakeover && (
          <Notice tone="indigo">
            <Bot className="h-4 w-4" />
            {t('takeoverMine')}
            <button
              type="button"
              onClick={() => send('room:toggleBotTakeover', { playerId: mySeat.id })}
              className="ml-1 rounded-full bg-white/20 px-3 py-1"
            >
              {t('takeBack')}
            </button>
          </Notice>
        )}
      </header>

      <main className={`relative z-10 ${isTv ? 'min-h-0 flex-1 overflow-y-auto' : ''}`}>
        {inMatch ? (
          <GameStage
            room={room}
            pub={room.gamePublic}
            priv={conn.priv}
            isTvMode={isTv}
            isHost={canControl}
            canSpeakStage={speaks}
            onAction={(action) => send('game:action', action)}
            onEmit={send}
          />
        ) : (
          <LobbyScreen
            room={room}
            mySeat={mySeat}
            canControl={canControl}
            isTv={isTv}
            onSend={send}
          />
        )}
      </main>

      <FloatingReactions reactions={conn.reactions} />
    </div>
  );
};

/** Browsers stay silent until the first tap; a TV restored after a reload needs reminding. */
const SoundPrompt: React.FC<{ show: boolean }> = ({ show }) => {
  const { t } = useI18n();
  const { unlocked } = useSound();
  if (!show || unlocked) return null;
  return (
    <button
      type="button"
      aria-label={t('unlockAudio')}
      className="btn-gold inline-flex h-10 min-w-10 shrink-0 animate-pulse items-center justify-center gap-1.5 rounded-full text-xs whitespace-nowrap sm:px-4"
    >
      <Volume2 className="h-4 w-4" />
      <span className="hidden sm:inline">{t('unlockAudio')}</span>
    </button>
  );
};

/** Late arrivals and dropped phones can still scan their way in during a match. */
const TvInvite: React.FC<{ roomCode: string }> = ({ roomCode }) => {
  const { qr } = useJoinLink(roomCode);
  return <QrImage qr={qr} className="h-13 !rounded-md" />;
};
