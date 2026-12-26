import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeftRight, Volume2 } from 'lucide-react';
import { dialCleanHint, dialHintProblem, type DialEnds } from '../../../shared/types/dial.js';
import { useSecondsLeft } from '../../components/CountdownPill.js';
import { useI18n } from '../../i18n/useI18n.js';
import { ConfirmButton } from '../../ui/ConfirmButton.js';
import { T } from './text.js';

export const ScaleChoice: React.FC<{ offered: DialEnds[]; onPick: (scale: number) => void }> = ({ offered, onPick }) => {
  const { pick } = useI18n();
  return (
    <div className="space-y-2.5">
      {offered.map((scale, i) => (
        <button
          key={i}
          type="button"
          onClick={() => onPick(i)}
          className="flex min-h-14 w-full items-center gap-2 rounded-2xl border border-gold/60 bg-gold/10 px-3 py-1.5 text-base leading-tight font-bold text-ivory active:bg-gold/25"
        >
          <span className="flex-1 text-left">{pick(scale.left)}</span>
          <ArrowLeftRight className="h-4.5 w-4.5 shrink-0 text-gold" />
          <span className="flex-1 text-right">{pick(scale.right)}</span>
        </button>
      ))}
    </div>
  );
};

/**
 * One hint, written or said aloud, with a second tap: there is no way back. What has been typed
 * is sent by itself in the last second, so nobody loses a round for being slow with the button.
 */
export const HintForm: React.FC<{
  scale: DialEnds;
  deadline: number | undefined;
  paused: boolean;
  onHint: (text: string) => void;
  onAloud: () => void;
  onSwap: () => void;
}> = ({ scale, deadline, paused, onHint, onAloud, onSwap }) => {
  const { lang, pick } = useI18n();
  const [draft, setDraft] = useState('');
  const [isComposing, setIsComposing] = useState(false);
  const secondsLeft = useSecondsLeft(deadline);

  const hint = dialCleanHint(draft);
  const problem = dialHintProblem(draft, scale);
  // A Chinese keyboard shows the pinyin first, which is no hint yet.
  const isHalfTyped = isComposing && lang === 'zh';
  const canSend = !problem && !isHalfTyped;

  const isLastSecond = secondsLeft !== null && secondsLeft <= 1 && !paused;
  const sendNow = useRef(() => {});
  sendNow.current = () => {
    if (canSend) onHint(hint);
  };
  useEffect(() => {
    if (isLastSecond) sendNow.current();
  }, [isLastSecond]);

  const showProblem = problem && hint && !isHalfTyped;
  return (
    <div>
      <div className="flex gap-2">
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onCompositionStart={() => setIsComposing(true)}
          onCompositionEnd={() => setIsComposing(false)}
          onKeyDown={(e) => {
            // Enter also picks a candidate in a Chinese keyboard.
            if (e.key === 'Enter' && !e.nativeEvent.isComposing && e.nativeEvent.keyCode !== 229) e.currentTarget.blur();
          }}
          maxLength={60}
          placeholder={pick(T.hintLabel)}
          aria-label={pick(T.hintLabel)}
          aria-invalid={Boolean(showProblem)}
          autoComplete="off"
          autoCapitalize="off"
          enterKeyHint="done"
          className="min-h-13 min-w-0 flex-1 rounded-xl border border-white/25 bg-black/40 px-3 text-base font-bold text-ivory placeholder:font-normal placeholder:text-slate-400 focus:border-gold focus:outline-none"
        />
        <ConfirmButton
          key={hint}
          disabled={!canSend}
          onConfirm={() => onHint(hint)}
          prompt={pick(T.sure)}
          className="btn-gold min-h-13 w-24 shrink-0 text-base"
          armedClassName="min-h-13 w-24 shrink-0 rounded-2xl border-2 border-gold bg-panel-raised text-base font-bold text-gold-soft"
        >
          {pick(T.send)}
        </ConfirmButton>
      </div>
      <p aria-live="polite" className={`mt-1.5 min-h-5 text-xs ${showProblem ? 'font-bold text-rose-200' : 'text-slate-400'}`}>
        {pick(showProblem ? problem : T.hintRule)}
      </p>
      <div className="mt-1.5 grid grid-cols-2 gap-2.5">
        <button type="button" onClick={onSwap} className="btn-ghost inline-flex min-h-12 items-center justify-center gap-2 px-2 text-sm">
          <ArrowLeftRight className="h-4 w-4 shrink-0" />
          {pick(T.swap)}
        </button>
        <ConfirmButton
          onConfirm={onAloud}
          prompt={pick(T.sureAloud)}
          className="btn-ghost inline-flex min-h-12 items-center justify-center gap-2 px-2 text-sm"
        >
          <Volume2 className="h-4 w-4 shrink-0" />
          {pick(T.aloud)}
        </ConfirmButton>
      </div>
    </div>
  );
};
