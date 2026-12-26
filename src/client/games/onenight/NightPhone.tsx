import React, { useEffect, useState } from 'react';
import { Eye, EyeOff, Moon } from 'lucide-react';
import type { LocalizedText } from '../../../shared/types/common.js';
import {
  onenightFulfils,
  onenightTask,
  type OnenightPlace,
  type OnenightPrivateState,
} from '../../../shared/types/onenight.js';
import { useI18n } from '../../i18n/useI18n.js';
import { PhonePlay } from '../../ui/PlayLayout.js';
import type { OnenightProps } from '../OnenightView.js';
import { Press } from '../werewolf/TargetGrid.js';
import { RoleArt } from './parts.js';
import { PlaceGrid, togglePlace } from './PlaceGrid.js';
import { nightTaskText } from './nightText.js';
import { ROLES } from './roles.js';
import { T, visibleDeadline } from './text.js';

const AUTO_COVER_MS = 30_000;

type NightProps = OnenightProps & { priv: OnenightPrivateState };

/**
 * The night on a phone. Closed, it is the same picture for every player; open, everybody finds the
 * same grid and does the same three things with it.
 */
export const NightPhone: React.FC<NightProps> = (props) => {
  const { pub, priv, room, onAction } = props;
  const { pick } = useI18n();
  const [holding, setHolding] = useState(false);
  const [keptOpen, setKeptOpen] = useState(false);
  const [picked, setPicked] = useState<OnenightPlace[] | undefined>(priv.choice);
  const paused = room.status === 'paused';
  const open = (holding || keptOpen) && !paused;

  const cover = () => {
    setHolding(false);
    setKeptOpen(false);
  };
  useEffect(() => {
    const onHide = () => document.visibilityState === 'hidden' && cover();
    document.addEventListener('visibilitychange', onHide);
    const timer = keptOpen ? setTimeout(cover, AUTO_COVER_MS) : undefined;
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      clearTimeout(timer);
    };
  }, [keptOpen]);
  // The buttons do not work during a pause, so nobody could cover an open card.
  useEffect(() => {
    if (paused) cover();
  }, [paused]);

  const send = async (places: OnenightPlace[]) => {
    const reply = await onAction({ type: 'night_choice', places });
    if (reply.ok) setKeptOpen(false);
  };
  const release = () => setHolding(false);

  return (
    <PhonePlay
      prompt={pick(priv.choice ? T.nightDone : T.nightPrompt)}
      myTurn={!priv.choice}
      deadline={visibleDeadline(pub)}
      paused={paused}
      controls={
        <div className="flex gap-2">
          <button
            type="button"
            aria-pressed={holding}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              setHolding(true);
            }}
            onPointerUp={release}
            onPointerCancel={release}
            onLostPointerCapture={release}
            onContextMenu={(e) => e.preventDefault()}
            onKeyDown={(e) => (e.key === ' ' || e.key === 'Enter') && setHolding(true)}
            onKeyUp={release}
            className="btn-ghost min-h-14 flex-1 touch-none text-base select-none"
            style={{ WebkitTouchCallout: 'none' }}
          >
            {pick(T.holdOpen)}
          </button>
          <button
            type="button"
            onClick={() => setKeptOpen(!keptOpen)}
            className="btn-ghost flex min-h-14 w-20 flex-col items-center justify-center gap-0.5 text-2xs"
          >
            {keptOpen ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            {pick(keptOpen ? T.cover : T.keepOpen)}
          </button>
        </div>
      }
    >
      <div className="velvet-panel flex min-h-[calc(100dvh-13.5rem)] flex-col p-3">
        {open ? (
          <OpenNight {...props} picked={picked} onPick={setPicked} onSend={(places) => void send(places)} />
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center text-center">
            <Moon className="h-12 w-12 text-gold/70" strokeWidth={1.25} />
            <h2 className="title-display mt-4 text-3xl text-ivory">{pick(T.nightTitle)}</h2>
            <p className="mt-2 max-w-72 text-sm text-balance text-slate-300">{pick(T.nightTvNote)}</p>
            <p className="mt-6 max-w-72 text-sm text-balance text-slate-400">{pick(T.nightHow)}</p>
          </div>
        )}
      </div>
    </PhonePlay>
  );
};

const OpenNight: React.FC<
  NightProps & {
    /** Undefined until something was tapped; empty for picking nothing on purpose. */
    picked: OnenightPlace[] | undefined;
    onPick: (places: OnenightPlace[]) => void;
    onSend: (places: OnenightPlace[]) => void;
  }
> = ({ pub, priv, seats, picked, onPick, onSend }) => {
  const { pick } = useI18n();
  const task = onenightTask(priv.role, priv.wolfIds?.length === 0);
  const words = nightTaskText(priv, seats.nameOf);
  const isComplete = picked !== undefined && onenightFulfils(task, picked);
  const isSent = isComplete && JSON.stringify(picked) === JSON.stringify(priv.choice);
  const nothing = picked?.length === 0;

  let label: LocalizedText = T.pickFirst;
  if (isSent) label = T.chosen;
  else if (nothing) label = T.confirmNothing;
  else if (isComplete) label = words.confirm(picked);
  else if (picked) label = T.claimMore;

  return (
    <div className="flex flex-1 flex-col gap-3 [@media(max-height:600px)]:gap-2">
      <div className="flex items-start gap-3">
        <RoleArt role={priv.role} className="w-13" />
        <div className="min-w-0 flex-1">
          <p className="text-xs text-slate-400">{pick(ROLES[priv.role].name)}</p>
          <p className="text-base leading-tight font-bold text-ivory [@media(max-height:600px)]:text-sm">
            {pick(words.question)}
          </p>
          <p className="mt-0.5 text-xs leading-snug text-slate-300">{pick(words.hint)}</p>
        </div>
      </div>
      <PlaceGrid
        playerIds={pub.playerIds.filter((id) => id !== priv.playerId)}
        task={task}
        picked={picked ?? []}
        onToggle={(place) => onPick(togglePlace(task, picked ?? [], place))}
        seats={seats}
      />
      <div className="mt-auto grid grid-cols-[2fr_3fr] gap-2">
        <Press
          onPress={() => onPick([])}
          disabled={!task.optional}
          pressed={nothing}
          className={`min-h-12 rounded-xl border px-1 text-sm leading-tight font-bold disabled:opacity-25 ${
            nothing ? 'border-gold bg-gold/25 text-gold-soft' : 'border-white/12 bg-white/5 text-ivory'
          }`}
        >
          {pick(words.skip)}
        </Press>
        <Press
          onPress={() => picked && onSend(picked)}
          disabled={!isComplete || isSent}
          className="btn-gold min-h-12 px-2 text-sm leading-tight"
        >
          {pick(label)}
        </Press>
      </div>
    </div>
  );
};
