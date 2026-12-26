import React, { useState } from 'react';
import { Check, Dices } from 'lucide-react';
import {
  GAME_CATALOG,
  GAME_KINDS,
  fitFor,
  playerRange,
  type GameCatalogEntry,
  type GameKind,
} from '../../shared/catalog.js';
import type { ClientEvent } from '../../shared/protocol.js';
import type { GameId, RoomPublicState } from '../../shared/types.js';
import { useI18n } from '../i18n/useI18n.js';
import { Sheet } from '../ui/Sheet.js';

type Filter = GameKind | 'all' | 'short';

/** Over within this many minutes, even at a slow table. */
const SHORT_MINUTES = 20;
const FIT_RANK = { best: 0, ok: 1, no: 2 } as const;

const passes = (game: GameCatalogEntry, filter: Filter) =>
  filter === 'all' || (filter === 'short' ? game.durationMins[1] <= SHORT_MINUTES : game.kind === filter);

/** Something that suits this many people and has been on the table least often tonight. */
function suggestGame(games: GameCatalogEntry[], room: RoomPublicState): GameId | undefined {
  const others = games.filter((g) => g.id !== room.selectedGameId);
  const rank = (g: GameCatalogEntry) =>
    FIT_RANK[fitFor(g, room.seats.length)] * 1_000 + (room.played[g.id] ?? 0);
  const lowest = Math.min(...others.map(rank));
  const candidates = others.filter((g) => rank(g) === lowest);
  return candidates[Math.floor(Math.random() * candidates.length)]?.id;
}

export const GameSheet: React.FC<{
  room: RoomPublicState;
  open: boolean;
  onClose: () => void;
  onSend: (event: ClientEvent, payload?: object) => unknown;
}> = ({ room, open, onClose, onSend }) => {
  const { t } = useI18n();
  return (
    <Sheet open={open} onClose={onClose} title={t('chooseGame')} wide>
      <GamePicker
        room={room}
        onPick={(gameId) => {
          onSend('room:selectGame', { gameId });
          onClose();
        }}
      />
    </Sheet>
  );
};

const GamePicker: React.FC<{ room: RoomPublicState; onPick: (id: GameId) => void }> = ({ room, onPick }) => {
  const { t, pick } = useI18n();
  const [filter, setFilter] = useState<Filter>('all');
  const n = room.seats.length;
  const games = GAME_CATALOG.filter((g) => passes(g, filter)).sort(
    (a, b) => FIT_RANK[fitFor(a, n)] - FIT_RANK[fitFor(b, n)],
  );
  const fits = games.filter((g) => fitFor(g, n) !== 'no');
  const others = games.filter((g) => fitFor(g, n) === 'no');
  const suggestion = () => {
    const id = suggestGame(fits, room);
    if (id) onPick(id);
  };

  const filters: Array<{ id: Filter; label: string }> = [
    { id: 'all', label: t('allGames') },
    ...GAME_KINDS.map((kind) => ({ id: kind.id, label: pick(kind.label) })),
    { id: 'short', label: t('shortGames', { n: SHORT_MINUTES }) },
  ];

  return (
    <div className="space-y-4 pb-2">
      <div role="group" aria-label={t('chooseGame')} className="-mx-5 flex gap-2 overflow-x-auto px-5 sm:mx-0 sm:flex-wrap sm:px-0">
        {filters.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            aria-pressed={filter === id}
            onClick={() => setFilter(id)}
            className={`min-h-11 shrink-0 rounded-full px-3.5 text-xs font-bold ${
              filter === id ? 'bg-gold text-ink' : 'bg-white/8 text-slate-200'
            }`}
          >
            {label}
          </button>
        ))}
      </div>
      {fits.length > 1 && (
        <button
          type="button"
          onClick={suggestion}
          className="btn-ghost flex min-h-12 w-full items-center justify-center gap-2 text-sm"
        >
          <Dices className="h-4 w-4 text-gold" />
          {t('suggestGame')}
        </button>
      )}
      <GameList title={t('fitsNow', { n })} games={fits} room={room} onPick={onPick} />
      <GameList title={t('otherGames')} games={others} room={room} onPick={onPick} dim />
    </div>
  );
};

const GameList: React.FC<{
  title: string;
  games: GameCatalogEntry[];
  room: RoomPublicState;
  onPick: (id: GameId) => void;
  dim?: boolean;
}> = ({ title, games, room, onPick, dim = false }) => {
  if (games.length === 0) return null;
  return (
    <section>
      <h3 className="mb-2 text-xs font-bold text-slate-400">{title}</h3>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
        {games.map((game) => (
          <GameRow key={game.id} game={game} room={room} dim={dim} onPick={() => onPick(game.id)} />
        ))}
      </div>
    </section>
  );
};

const GameRow: React.FC<{
  game: GameCatalogEntry;
  room: RoomPublicState;
  dim: boolean;
  onPick: () => void;
}> = ({ game, room, dim, onPick }) => {
  const { t, pick } = useI18n();
  const n = room.seats.length;
  const played = room.played[game.id] ?? 0;
  const [from, to] = game.durationMins;
  return (
    <button
      type="button"
      onClick={onPick}
      className={`flex w-full items-center gap-3 rounded-2xl border p-2 text-left ${
        game.id === room.selectedGameId ? 'border-gold bg-gold/15' : 'border-white/10 bg-white/5'
      } ${dim ? 'opacity-55' : ''}`}
    >
      <img
        src={game.coverImage}
        alt=""
        loading="lazy"
        className="h-16 w-[5.4rem] shrink-0 rounded-xl bg-cover-ink object-cover"
      />
      <span className="min-w-0 flex-1">
        <span className="title-display block truncate text-base text-ivory">{pick(game.title)}</span>
        <span className="block truncate text-xs text-slate-300">{pick(game.classicTag)}</span>
        <span className="flex flex-wrap items-center gap-x-2 text-2xs text-slate-400">
          <span className="whitespace-nowrap">
            {playerRange(game)} {t('players')} · {from}–{to} {t('minutes')}
          </span>
          {fitFor(game, n) === 'best' && (
            <span className="font-bold whitespace-nowrap text-emerald-300">{t('perfectAt', { n })}</span>
          )}
          {played > 0 && (
            <span className="inline-flex items-center gap-0.5 whitespace-nowrap text-gold-soft">
              <Check className="h-3 w-3" />
              {t('playedTonight', { n: played })}
            </span>
          )}
        </span>
      </span>
    </button>
  );
};
