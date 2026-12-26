import React, { Suspense, lazy, useEffect } from 'react';
import type { GameId } from '../../shared/types.js';
import type { GameViewProps } from '../games/viewProps.js';
import { useI18n } from '../i18n/useI18n.js';
import { ErrorBoundary } from '../ui/ErrorBoundary.js';

type AnyGameView = React.FC<GameViewProps<any, any>>;

const LOADERS: Record<GameId, () => Promise<AnyGameView>> = {
  avalon: () => import('../games/AvalonView.js').then((m) => m.AvalonView),
  werewolf: () => import('../games/WerewolfView.js').then((m) => m.WerewolfView),
  texas: () => import('../games/TexasView.js').then((m) => m.TexasView),
  monopoly: () => import('../games/MonopolyView.js').then((m) => m.MonopolyView),
  sketch: () => import('../games/SketchView.js').then((m) => m.SketchView),
  undercover: () => import('../games/UndercoverView.js').then((m) => m.UndercoverView),
  liarsdice: () => import('../games/LiarsdiceView.js').then((m) => m.LiarsdiceView),
  codewords: () => import('../games/CodewordsView.js').then((m) => m.CodewordsView),
  oneword: () => import('../games/OnewordView.js').then((m) => m.OnewordView),
  guandan: () => import('../games/GuandanView.js').then((m) => m.GuandanView),
  intrigue: () => import('../games/IntrigueView.js').then((m) => m.IntrigueView),
  onenight: () => import('../games/OnenightView.js').then((m) => m.OnenightView),
  dreams: () => import('../games/DreamsView.js').then((m) => m.DreamsView),
  dial: () => import('../games/DialView.js').then((m) => m.DialView),
  lifts: () => import('../games/LiftsView.js').then((m) => m.LiftsView),
  vault: () => import('../games/VaultView.js').then((m) => m.VaultView),
  derby: () => import('../games/DerbyView.js').then((m) => m.DerbyView),
  kaiju: () => import('../games/KaijuView.js').then((m) => m.KaijuView),
  isles: () => import('../games/IslesView.js').then((m) => m.IslesView),
  jewels: () => import('../games/JewelsView.js').then((m) => m.JewelsView),
  lastcard: () => import('../games/LastcardView.js').then((m) => m.LastcardView),
  silence: () => import('../games/SilenceView.js').then((m) => m.SilenceView),
};

const VIEWS = Object.fromEntries(
  Object.entries(LOADERS).map(([id, load]) => [
    id,
    lazy(() => load().then((view) => ({ default: view }))),
  ]),
) as unknown as Record<GameId, AnyGameView>;

/** Fetch the chosen game's code while people are still in the lobby. */
export function usePreloadedGame(gameId: GameId | undefined): void {
  useEffect(() => {
    if (gameId) void LOADERS[gameId]().catch(() => {});
  }, [gameId]);
}

export const GameStage: React.FC<GameViewProps<unknown, unknown>> = (props) => {
  const { t } = useI18n();
  const View = VIEWS[props.room.selectedGameId];
  return (
    <ErrorBoundary
      key={props.room.matchId}
      fallback={
        <div className="mx-auto max-w-sm px-6 py-24 text-center">
          <p className="title-display text-xl text-ivory">{t('viewCrashed')}</p>
          <p className="mt-2 text-sm text-slate-300">{t('viewCrashedHint')}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="btn-gold mt-5 min-h-12 px-8"
          >
            {t('reload')}
          </button>
        </div>
      }
    >
      <Suspense fallback={null}>
        <View {...props} />
      </Suspense>
    </ErrorBoundary>
  );
};
