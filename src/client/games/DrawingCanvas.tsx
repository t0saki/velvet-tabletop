import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Circle, Eraser, Minus, PaintBucket, PenLine, Redo2, Square, Trash2, Undo2 } from 'lucide-react';
import { DRAWING_MAX_BYTES } from '../../shared/types/sketch.js';
import type { LocalizedText } from '../../shared/types/common.js';
import { useI18n } from '../i18n/useI18n.js';
import { loadDraft, saveDraft } from './sketch/draft.js';
import { SketchPad, type Tool } from './sketch/pad.js';
import { useAtDeadline } from './sketch/shared.js';
import { T } from './sketch/text.js';

const COLOURS = [
  '#1f1d1b', '#8d939c', '#8a5a33', '#f6d3b3', '#d9362e', '#f28a2e',
  '#f7cf3d', '#3f9a4f', '#7cc4ea', '#2f6fd0', '#8a5ac8', '#ef86ad',
];
const SIZES = [5, 11, 22, 44];
const SHAPES = ['line', 'rect', 'oval'] as const;
type Shape = (typeof SHAPES)[number];
const SHAPE_ICONS: Record<Shape, React.ReactNode> = {
  line: <Minus className="h-5 w-5 -rotate-45" />,
  rect: <Square className="h-5 w-5" />,
  oval: <Circle className="h-5 w-5" />,
};
const DRAFT_DELAY_MS = 400;

/** The short row of the toolbar that currently shows choices. */
type Tray = 'colours' | 'shapes' | 'sizes';

const ToolButton: React.FC<{
  label: LocalizedText;
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
  className?: string;
  children: React.ReactNode;
}> = ({ label, active, disabled, onClick, className = '', children }) => {
  const { pick } = useI18n();
  return (
    <button
      type="button"
      aria-label={pick(label)}
      aria-pressed={active}
      disabled={disabled}
      onClick={onClick}
      className={`flex h-11 min-w-0 flex-1 items-center justify-center rounded-xl border disabled:opacity-35 ${
        active ? 'border-gold-bright bg-gold/25 text-gold-soft' : 'border-white/12 bg-white/5 text-slate-200'
      } ${className}`}
    >
      {children}
    </button>
  );
};

/**
 * Paper, tools and the button to hand it in, filling whatever height is left. The picture is
 * only gone once the server has it: a refusal or a lost connection leaves everything as it was.
 */
export const DrawingCanvas: React.FC<{
  /** Same key, same drawing: a reload brings it back. */
  draftKey: string;
  deadline?: number;
  paused: boolean;
  /** Resolves to true when the server took the picture. */
  onSubmit: (dataUrl: string) => Promise<boolean>;
}> = ({ draftKey, deadline, paused, onSubmit }) => {
  const { pick } = useI18n();
  const canvas = useRef<HTMLCanvasElement>(null);
  const pad = useRef<SketchPad | null>(null);
  const pointer = useRef<number | null>(null);
  const draftTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const [tool, setTool] = useState<Tool>('pen');
  const [shape, setShape] = useState<Shape>('line');
  const [colour, setColour] = useState(COLOURS[0]);
  const [size, setSize] = useState(SIZES[1]);
  const [tray, setTray] = useState<Tray>('colours');
  const [history, setHistory] = useState({ undo: false, redo: false });
  const [sending, setSending] = useState(false);
  const [notSent, setNotSent] = useState(false);
  const [askBlank, setAskBlank] = useState(false);
  const inFlight = useRef(false);

  const saveNow = useCallback(() => {
    clearTimeout(draftTimer.current);
    const p = pad.current;
    if (p) saveDraft('drawing', draftKey, p.isBlank() ? '' : p.toDataUrl(DRAWING_MAX_BYTES));
  }, [draftKey]);

  const changed = useCallback(() => {
    const p = pad.current!;
    setHistory({ undo: p.canUndo, redo: p.canRedo });
    setAskBlank(false);
    clearTimeout(draftTimer.current);
    draftTimer.current = setTimeout(saveNow, DRAFT_DELAY_MS);
  }, [saveNow]);

  useEffect(() => {
    pad.current = new SketchPad(canvas.current!);
    const draft = loadDraft('drawing', draftKey);
    if (draft) void pad.current.load(draft).catch(() => {});
    window.addEventListener('pagehide', saveNow);
    return () => {
      window.removeEventListener('pagehide', saveNow);
      clearTimeout(draftTimer.current);
    };
  }, [draftKey, saveNow]);

  const submit = async (): Promise<void> => {
    const p = pad.current;
    if (!p || inFlight.current) return;
    p.end();
    pointer.current = null;
    inFlight.current = true;
    setSending(true);
    setNotSent(false);
    saveNow();
    const taken = await onSubmit(p.toDataUrl(DRAWING_MAX_BYTES));
    inFlight.current = false;
    setSending(false);
    setNotSent(!taken);
  };

  useAtDeadline(deadline, paused, () => {
    if (pad.current && !pad.current.isBlank()) void submit();
  });

  const locked = paused || sending;

  const pointOf = (e: { clientX: number; clientY: number }) => {
    const box = canvas.current!.getBoundingClientRect();
    return {
      x: ((e.clientX - box.left) / box.width) * canvas.current!.width,
      y: ((e.clientY - box.top) / box.height) * canvas.current!.height,
    };
  };
  const lift = (e: React.PointerEvent) => {
    if (e.pointerId !== pointer.current) return;
    pointer.current = null;
    pad.current!.end();
    changed();
  };

  const choose = (next: Tool, opens: Tray = 'colours') => {
    setTool(next);
    setTray(opens);
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2 [@media(orientation:landscape)_and_(max-height:520px)]:flex-row">
      <div className="flex min-h-0 flex-1 items-center justify-center [container-type:size]">
        <canvas
          ref={canvas}
          aria-label={pick(T.canvas)}
          onPointerDown={(e) => {
            // One finger draws. A palm or a second finger that joins in is ignored.
            if (locked || pointer.current !== null || !e.isPrimary || e.button !== 0) return;
            e.preventDefault();
            e.currentTarget.setPointerCapture(e.pointerId);
            pointer.current = e.pointerId;
            pad.current!.begin(pointOf(e), { tool, colour, size });
          }}
          onPointerMove={(e) => {
            if (e.pointerId !== pointer.current) return;
            const points = e.nativeEvent.getCoalescedEvents?.() ?? [];
            for (const p of points.length ? points : [e.nativeEvent]) pad.current!.move(pointOf(p));
          }}
          onPointerUp={lift}
          onPointerCancel={lift}
          onLostPointerCapture={lift}
          onContextMenu={(e) => e.preventDefault()}
          className={`touch-none rounded-xl bg-white shadow-xl select-none ${locked ? 'opacity-60' : 'cursor-crosshair'}`}
          style={{ width: 'min(100cqw, 133.33cqh)', aspectRatio: '4 / 3', WebkitTouchCallout: 'none' }}
        />
      </div>

      <div
        inert={locked}
        className={`mx-auto flex w-full max-w-lg shrink-0 flex-col gap-2 [@media(orientation:landscape)_and_(max-height:520px)]:w-68 [@media(orientation:landscape)_and_(max-height:520px)]:justify-center ${locked ? 'opacity-50' : ''}`}
      >
        <div className="flex gap-2">
          <ToolButton label={T.tools.pen} active={tool === 'pen'} onClick={() => choose('pen')}>
            <PenLine className="h-5 w-5" />
          </ToolButton>
          <ToolButton label={T.tools.fill} active={tool === 'fill'} onClick={() => choose('fill')}>
            <PaintBucket className="h-5 w-5" />
          </ToolButton>
          <ToolButton
            label={T.shapes}
            active={(SHAPES as readonly string[]).includes(tool)}
            onClick={() => choose(shape, tray === 'shapes' ? 'colours' : 'shapes')}
          >
            {SHAPE_ICONS[shape]}
          </ToolButton>
          <ToolButton label={T.tools.eraser} active={tool === 'eraser'} onClick={() => choose('eraser')}>
            <Eraser className="h-5 w-5" />
          </ToolButton>
          <ToolButton label={T.size} active={tray === 'sizes'} onClick={() => setTray(tray === 'sizes' ? 'colours' : 'sizes')}>
            <Dot size={size} />
          </ToolButton>
          <ToolButton
            label={T.undo}
            disabled={!history.undo}
            onClick={() => {
              pad.current!.undo();
              changed();
            }}
          >
            <Undo2 className="h-5 w-5" />
          </ToolButton>
        </div>

        {/* Always as tall as two rows of colours, so that nothing jumps. */}
        <div className="grid h-24 grid-cols-6 grid-rows-2 gap-2">
          {tray === 'colours' &&
            COLOURS.map((c) => (
              <button
                key={c}
                type="button"
                aria-label={`${pick(T.colour)} ${COLOURS.indexOf(c) + 1}`}
                aria-pressed={colour === c}
                onClick={() => {
                  setColour(c);
                  if (tool === 'eraser') setTool('pen');
                }}
                className={`rounded-xl border-2 ${
                  colour === c && tool !== 'eraser' ? 'border-ivory ring-2 ring-gold-bright' : 'border-white/20'
                }`}
                style={{ backgroundColor: c }}
              />
            ))}
          {tray === 'shapes' &&
            SHAPES.map((s) => (
              <button
                key={s}
                type="button"
                aria-pressed={shape === s}
                onClick={() => {
                  setShape(s);
                  choose(s);
                }}
                className={`col-span-2 row-span-2 flex flex-col items-center justify-center gap-1 rounded-xl border text-xs ${
                  shape === s ? 'border-gold-bright bg-gold/20 text-gold-soft' : 'border-white/12 bg-white/5 text-slate-200'
                }`}
              >
                {SHAPE_ICONS[s]}
                {pick(T.tools[s])}
              </button>
            ))}
          {tray === 'sizes' && (
            <div className="col-span-6 row-span-2 grid grid-cols-4 gap-2">
              {SIZES.map((s) => (
                <button
                  key={s}
                  type="button"
                  aria-label={`${pick(T.size)} ${SIZES.indexOf(s) + 1}`}
                  aria-pressed={size === s}
                  onClick={() => {
                    setSize(s);
                    setTray('colours');
                  }}
                  className={`flex items-center justify-center rounded-xl border ${
                    size === s ? 'border-gold-bright bg-gold/20' : 'border-white/12 bg-white/5'
                  }`}
                >
                  <Dot size={s} />
                </button>
              ))}
            </div>
          )}
        </div>

        {notSent && (
          <p role="alert" className="text-center text-sm font-semibold text-amber-200">
            {pick(T.notSent)}
          </p>
        )}
        {askBlank ? (
          <div className="flex items-center gap-2" role="alert">
            <p className="min-w-0 flex-1 text-sm font-semibold text-ivory">{pick(T.blankPage)}</p>
            <button type="button" onClick={() => void submit()} className="btn-ghost h-12 px-3 text-sm">
              {pick(T.handInBlank)}
            </button>
            <button type="button" onClick={() => setAskBlank(false)} className="btn-gold h-12 px-4 text-sm">
              {pick(T.keepDrawing)}
            </button>
          </div>
        ) : (
          <div className="flex gap-2">
            <ToolButton
              label={T.redo}
              className="h-12 max-w-14"
              disabled={!history.redo}
              onClick={() => {
                pad.current!.redo();
                changed();
              }}
            >
              <Redo2 className="h-5 w-5" />
            </ToolButton>
            <ToolButton
              label={T.clear}
              className="h-12 max-w-14"
              onClick={() => {
                pad.current!.clear();
                changed();
              }}
            >
              <Trash2 className="h-5 w-5" />
            </ToolButton>
            <button
              type="button"
              onClick={() => (pad.current!.isBlank() ? setAskBlank(true) : void submit())}
              className="btn-gold h-12 min-w-0 flex-[3] text-base"
            >
              {pick(sending ? T.sending : T.handIn)}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

const Dot: React.FC<{ size: number }> = ({ size }) => (
  <span
    className="rounded-full bg-ivory"
    // As thick as the line will be on a phone screen.
    style={{ width: `${0.2 + size / 38}rem`, height: `${0.2 + size / 38}rem` }}
  />
);
