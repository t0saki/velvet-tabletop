import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, BookOpen, Bot, Minus, Pencil, Play, QrCode } from 'lucide-react';
import { GAME_CATALOG, fitFor, getGameCatalogEntry, playerRange, type GameCatalogEntry } from '../../shared/catalog.js';
import { GAME_OPTIONS, type OptionSpec } from '../../shared/options/index.js';
import type { ClientEvent } from '../../shared/protocol.js';
import type { PlayerSeat, RoomPublicState } from '../../shared/types.js';
import { useI18n } from '../i18n/useI18n.js';
import { saveProfile, type Profile } from '../lib/session.js';
import { InviteCard } from '../ui/InviteCard.js';
import { ProfilePicker } from '../ui/ProfilePicker.js';
import { Sheet } from '../ui/Sheet.js';
import { AvatarBadge } from './AvatarBadge.js';
import { QuickRulesModal } from './QuickRulesModal.js';

type Send = (event: ClientEvent, payload?: object) => unknown;

export const LobbyScreen: React.FC<{
  room: RoomPublicState;
  mySeat: PlayerSeat | null;
  canControl: boolean;
  isTv: boolean;
  onSend: Send;
}> = ({ room, mySeat, canControl, isTv, onSend }) =>
  isTv ? (
    <TvLobby room={room} canControl={canControl} onSend={onSend} />
  ) : (
    <PhoneLobby room={room} mySeat={mySeat} canControl={canControl} onSend={onSend} />
  );

// ------------------------------------------------------------------ TV

const TvLobby: React.FC<{ room: RoomPublicState; canControl: boolean; onSend: Send }> = ({
  room,
  canControl,
  onSend,
}) => {
  const { t, pick } = useI18n();
  const [choosing, setChoosing] = useState(false);
  const game = getGameCatalogEntry(room.selectedGameId);
  return (
    <div className="mx-auto grid max-w-7xl gap-6 p-6 lg:grid-cols-[minmax(0,22rem)_1fr]">
      <div className="velvet-panel flex items-center justify-center p-6">
        <InviteCard roomCode={room.roomCode} big />
      </div>
      <div className="flex flex-col gap-6">
        <div className="flex items-center overflow-hidden rounded-3xl border border-white/10 bg-cover-ink">
          <div className="min-w-0 flex-1 p-7">
            <div className="text-sm font-bold text-gold-soft">
              {pick(game.classicTag)} · {playerRange(game)} {t('players')}
            </div>
            <h2 className="title-display mt-1 text-4xl text-ivory">{pick(game.title)}</h2>
            <p className="mt-2 max-w-lg text-base text-slate-200">{pick(game.subtitle)}</p>
          </div>
          <img src={game.coverImage} alt="" className="h-48 w-64 shrink-0 object-contain" />
        </div>
        <div className="velvet-panel flex-1 p-6">
          <SeatedHeading room={room} showTv={false} />
          {room.seats.length === 0 ? (
            <p className="py-12 text-center text-xl text-slate-300">{t('emptyLobbyTv')}</p>
          ) : (
            <div className="mt-5 grid grid-cols-5 gap-x-3 gap-y-5">
              {room.seats.map((seat) => (
                <AvatarBadge key={seat.id} seat={seat} size="lg" />
              ))}
            </div>
          )}
        </div>
        {canControl && room.seats.length > 0 && (
          <div className="flex items-stretch gap-3">
            <button
              type="button"
              onClick={() => setChoosing(true)}
              className="btn-ghost min-h-14 shrink-0 px-8 text-base"
            >
              {t('chooseGame')}
            </button>
            <BotButtons room={room} onSend={onSend} />
            <div className="flex-1">
              <StartButton room={room} game={game} onSend={onSend} />
            </div>
          </div>
        )}
      </div>
      <GameSheet room={room} open={choosing} onClose={() => setChoosing(false)} onSend={onSend} />
    </div>
  );
};

// ------------------------------------------------------------------ phone

const PhoneLobby: React.FC<{
  room: RoomPublicState;
  mySeat: PlayerSeat | null;
  canControl: boolean;
  onSend: Send;
}> = ({ room, mySeat, canControl, onSend }) => {
  const { t, pick } = useI18n();
  const [sheet, setSheet] = useState<'invite' | 'games' | 'rules' | 'profile' | null>(null);
  const game = getGameCatalogEntry(room.selectedGameId);
  const close = () => setSheet(null);

  return (
    <div className="mx-auto max-w-2xl space-y-4 px-4 pt-4 pb-40">
      <section className="overflow-hidden rounded-3xl border border-white/10 bg-cover-ink">
        <img src={game.coverImage} alt="" className="h-40 w-full object-contain sm:h-52" />
        <div className="p-4 pt-1">
          <h2 className="title-display text-2xl text-ivory">{pick(game.title)}</h2>
          <div className="mt-1 text-xs font-bold text-gold-soft">
            {pick(game.classicTag)} · {playerRange(game)} {t('players')} · {game.durationMins[0]}–
            {game.durationMins[1]} {t('minutes')}
          </div>
          <p className="mt-1 text-sm text-slate-300">{pick(game.subtitle)}</p>
          <div className="mt-3 flex gap-2">
            {canControl && (
              <button
                type="button"
                onClick={() => setSheet('games')}
                className="btn-gold min-h-11 flex-1 text-sm"
              >
                {t('chooseGame')}
              </button>
            )}
            <button
              type="button"
              onClick={() => setSheet('rules')}
              className="btn-ghost inline-flex min-h-11 flex-1 items-center justify-center gap-2 text-sm"
            >
              <BookOpen className="h-4 w-4" />
              {t('quickRules')}
            </button>
          </div>
        </div>
      </section>

      <section className="velvet-panel p-4">
        <div className="flex items-center justify-between gap-2">
          <SeatedHeading room={room} />
          <button
            type="button"
            onClick={() => setSheet('invite')}
            className="btn-ghost inline-flex min-h-10 items-center gap-1.5 px-4 text-xs"
          >
            <QrCode className="h-4 w-4 text-gold" />
            {t('invite')}
          </button>
        </div>
        <SeatGrid room={room} mySeat={mySeat} canControl={canControl} onSend={onSend} />
        <div className="mt-4 flex flex-wrap gap-2">
          {mySeat && (
            <button
              type="button"
              onClick={() => setSheet('profile')}
              className="btn-ghost inline-flex min-h-10 items-center gap-1.5 px-4 text-xs"
            >
              <Pencil className="h-3.5 w-3.5" />
              {t('editProfile')}
            </button>
          )}
          {canControl && <BotButtons room={room} onSend={onSend} />}
        </div>
      </section>

      {canControl && <OptionsPanel room={room} onSend={onSend} />}

      <div className="safe-bottom fixed inset-x-0 bottom-0 z-20 bg-gradient-to-t from-ink via-ink/95 to-transparent px-4 pt-6">
        <div className="mx-auto max-w-2xl">
          {canControl ? (
            <StartButton room={room} game={game} onSend={onSend} />
          ) : (
            <p className="flex min-h-14 items-center justify-center text-sm text-slate-300">
              {t('waitingHost')}
            </p>
          )}
        </div>
      </div>

      <Sheet open={sheet === 'invite'} onClose={close} title={t('invite')}>
        <InviteCard roomCode={room.roomCode} />
      </Sheet>
      <GameSheet room={room} open={sheet === 'games'} onClose={close} onSend={onSend} />
      <QuickRulesModal game={game} open={sheet === 'rules'} onClose={close} />
      {mySeat && sheet === 'profile' && (
        <ProfileSheet seat={mySeat} onClose={close} onSend={onSend} />
      )}
    </div>
  );
};

const BotButtons: React.FC<{ room: RoomPublicState; onSend: Send }> = ({ room, onSend }) => {
  const { t } = useI18n();
  return (
    <>
      <button
        type="button"
        disabled={room.seats.length >= 10}
        onClick={() => onSend('room:addBot')}
        className="btn-ghost inline-flex min-h-10 shrink-0 items-center gap-1.5 px-4 text-xs"
      >
        <Bot className="h-4 w-4 text-indigo-300" />
        {t('addBot')}
      </button>
      {room.seats.some((s) => s.isBot) && (
        <button
          type="button"
          onClick={() => onSend('room:removeBot')}
          className="btn-ghost inline-flex min-h-10 shrink-0 items-center gap-1.5 px-4 text-xs"
        >
          <Minus className="h-4 w-4" />
          {t('removeBot')}
        </button>
      )}
    </>
  );
};

const GameSheet: React.FC<{
  room: RoomPublicState;
  open: boolean;
  onClose: () => void;
  onSend: Send;
}> = ({ room, open, onClose, onSend }) => {
  const { t } = useI18n();
  return (
    <Sheet open={open} onClose={onClose} title={t('chooseGame')}>
      <GamePicker
        room={room}
        onPick={(id) => {
          onSend('room:selectGame', { gameId: id });
          onClose();
        }}
      />
    </Sheet>
  );
};

const SeatedHeading: React.FC<{ room: RoomPublicState; showTv?: boolean }> = ({
  room,
  showTv = true,
}) => {
  const { t } = useI18n();
  return (
    <h3 className="text-sm font-bold text-ivory">
      {t('seated')} <span className="text-gold-soft tabular-nums">{room.seats.length}</span>
      <span className="text-slate-500"> / 10</span>
      {showTv && room.hasTvConnected && (
        <span className="ml-2 text-2xs font-semibold text-emerald-300">{t('tvConnected')}</span>
      )}
    </h3>
  );
};

/** Seat order matters in several games, so the host can shuffle people around the table. */
const SeatGrid: React.FC<{
  room: RoomPublicState;
  mySeat: PlayerSeat | null;
  canControl: boolean;
  onSend: Send;
}> = ({ room, mySeat, canControl, onSend }) => {
  const { t } = useI18n();
  const [moving, setMoving] = useState<string | null>(null);
  const movingIdx = room.seats.findIndex((s) => s.id === moving);
  const move = (direction: -1 | 1) => onSend('room:moveSeat', { playerId: moving, direction });

  if (room.seats.length === 0) {
    return <p className="py-8 text-center text-sm text-slate-400">{t('emptyLobby')}</p>;
  }
  return (
    <>
      <div className="mt-4 grid grid-cols-4 gap-x-2 gap-y-4 sm:grid-cols-5">
        {room.seats.map((seat) => (
          <button
            key={seat.id}
            type="button"
            disabled={!canControl}
            onClick={() => setMoving(moving === seat.id ? null : seat.id)}
            className={`rounded-2xl py-2 ${moving === seat.id ? 'bg-gold/15 ring-1 ring-gold' : ''}`}
          >
            <AvatarBadge seat={seat} isMe={seat.id === mySeat?.id} />
          </button>
        ))}
      </div>
      {canControl && movingIdx >= 0 && (
        <div className="mt-3 flex items-center justify-center gap-3">
          <button
            type="button"
            aria-label="←"
            disabled={movingIdx === 0}
            onClick={() => move(-1)}
            className="btn-ghost flex h-11 w-14 items-center justify-center"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <span className="max-w-32 truncate text-sm font-bold">{room.seats[movingIdx].name}</span>
          <button
            type="button"
            aria-label="→"
            disabled={movingIdx === room.seats.length - 1}
            onClick={() => move(1)}
            className="btn-ghost flex h-11 w-14 items-center justify-center"
          >
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      )}
    </>
  );
};

const StartButton: React.FC<{ room: RoomPublicState; game: GameCatalogEntry; onSend: Send }> = ({
  room,
  game,
  onSend,
}) => {
  const { t } = useI18n();
  const n = room.seats.length;
  const label =
    n < game.minPlayers
      ? t('needMorePlayers', { n: game.minPlayers - n })
      : n > game.maxPlayers
        ? t('tooManyPlayers', { max: game.maxPlayers })
        : t('startGame');
  return (
    <button
      type="button"
      disabled={fitFor(game, n) === 'no'}
      onClick={() => onSend('room:startGame')}
      className="btn-gold flex min-h-14 w-full items-center justify-center gap-2 px-4 text-base"
    >
      <Play className="h-5 w-5 shrink-0 fill-current" />
      {label}
    </button>
  );
};

const GamePicker: React.FC<{ room: RoomPublicState; onPick: (id: string) => void }> = ({
  room,
  onPick,
}) => {
  const { t, pick } = useI18n();
  const n = room.seats.length;
  const rank = { best: 0, ok: 1, no: 2 } as const;
  const games = [...GAME_CATALOG].sort((a, b) => rank[fitFor(a, n)] - rank[fitFor(b, n)]);
  const fits = games.filter((g) => fitFor(g, n) !== 'no');
  const others = games.filter((g) => fitFor(g, n) === 'no');

  const list = (items: GameCatalogEntry[], dim: boolean) => (
    <div className="space-y-2">
      {items.map((g) => (
        <button
          key={g.id}
          type="button"
          onClick={() => onPick(g.id)}
          className={`flex w-full items-center gap-3 rounded-2xl border p-2 text-left ${
            g.id === room.selectedGameId ? 'border-gold bg-gold/15' : 'border-white/10 bg-white/5'
          } ${dim ? 'opacity-55' : ''}`}
        >
          <img src={g.coverImage} alt="" className="h-16 w-[5.4rem] shrink-0 rounded-xl object-cover" />
          <span className="min-w-0 flex-1">
            <span className="title-display block truncate text-base text-ivory">{pick(g.title)}</span>
            <span className="block truncate text-xs text-slate-300">
              {pick(g.classicTag)} · {playerRange(g)} {t('players')}
            </span>
            {fitFor(g, n) === 'best' && (
              <span className="text-2xs font-bold text-emerald-300">{t('perfectAt', { n })}</span>
            )}
          </span>
        </button>
      ))}
    </div>
  );

  return (
    <div className="space-y-4 pb-2">
      {fits.length > 0 && (
        <div>
          <h3 className="mb-2 text-xs font-bold text-slate-400">{t('fitsNow', { n })}</h3>
          {list(fits, false)}
        </div>
      )}
      {others.length > 0 && (
        <div>
          <h3 className="mb-2 text-xs font-bold text-slate-400">{t('otherGames')}</h3>
          {list(others, true)}
        </div>
      )}
    </div>
  );
};

const OptionsPanel: React.FC<{ room: RoomPublicState; onSend: Send }> = ({ room, onSend }) => {
  const { t } = useI18n();
  const specs = GAME_OPTIONS[room.selectedGameId];
  if (specs.length === 0) return null;
  return (
    <section className="velvet-panel p-4">
      <h3 className="mb-1 text-sm font-bold text-ivory">{t('gameOptions')}</h3>
      <div className="divide-y divide-white/8">
        {specs.map((spec) => (
          <OptionRow
            key={spec.key}
            spec={spec}
            value={room.gameOptions[spec.key]}
            onChange={(value) => onSend('room:updateOptions', { [spec.key]: value })}
          />
        ))}
      </div>
    </section>
  );
};

const OptionRow: React.FC<{
  spec: OptionSpec;
  value: unknown;
  onChange: (value: unknown) => void;
}> = ({ spec, value, onChange }) => {
  const { pick } = useI18n();
  if (spec.kind === 'toggle') {
    const on = Boolean(value);
    return (
      <button
        type="button"
        role="switch"
        aria-checked={on}
        onClick={() => onChange(!on)}
        className="flex min-h-12 w-full items-center justify-between gap-4 py-2 text-left text-sm text-slate-200"
      >
        {pick(spec.label)}
        <span className={`h-7 w-12 shrink-0 rounded-full p-1 transition ${on ? 'bg-gold' : 'bg-white/15'}`}>
          <span className={`block h-5 w-5 rounded-full bg-white transition ${on ? 'translate-x-5' : ''}`} />
        </span>
      </button>
    );
  }
  if (spec.kind === 'multi') {
    const chosen = Array.isArray(value) ? (value as string[]) : [];
    const toggle = (choice: string) => {
      const next = chosen.includes(choice) ? chosen.filter((c) => c !== choice) : [...chosen, choice];
      if (next.length > 0) onChange(next);
    };
    return (
      <div role="group" aria-label={pick(spec.label)} className="py-3 text-sm text-slate-200">
        <p className="mb-2.5">{pick(spec.label)}</p>
        <div className="flex flex-wrap gap-2">
          {spec.choices.map((c) => (
            <button
              key={c.value}
              type="button"
              aria-pressed={chosen.includes(c.value)}
              onClick={() => toggle(c.value)}
              className={`min-h-10 rounded-full px-3.5 text-sm font-bold ${
                chosen.includes(c.value) ? 'bg-gold text-ink' : 'bg-white/8 text-slate-200'
              }`}
            >
              {pick(c.label)}
            </button>
          ))}
        </div>
      </div>
    );
  }
  return (
    <label className="flex min-h-12 items-center justify-between gap-4 py-2 text-sm text-slate-200">
      {pick(spec.label)}
      <select
        value={String(value)}
        onChange={(e) => onChange(spec.choices.find((c) => String(c.value) === e.target.value)?.value)}
        className="max-w-[55%] rounded-xl border border-white/15 bg-ink px-3 py-2 text-base text-gold-soft"
      >
        {spec.choices.map((c) => (
          <option key={c.value} value={String(c.value)}>
            {pick(c.label)}
          </option>
        ))}
      </select>
    </label>
  );
};

const ProfileSheet: React.FC<{ seat: PlayerSeat; onClose: () => void; onSend: Send }> = ({
  seat,
  onClose,
  onSend,
}) => {
  const { t } = useI18n();
  const [profile, setProfile] = useState<Profile>({ name: seat.name, avatarId: seat.avatarId });
  return (
    <Sheet
      open
      onClose={onClose}
      title={t('editProfile')}
      footer={
        <button
          type="button"
          onClick={() => {
            saveProfile(profile);
            onSend('room:updateProfile', profile);
            onClose();
          }}
          className="btn-gold min-h-12 w-full text-base"
        >
          {t('save')}
        </button>
      }
    >
      <ProfilePicker value={profile} onChange={setProfile} />
    </Sheet>
  );
};
