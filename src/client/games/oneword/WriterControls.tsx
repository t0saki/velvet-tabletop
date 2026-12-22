import React, { useEffect, useRef, useState } from 'react';
import { cleanText, clueProblem, sameWord, type OnewordAnswer } from '../../../shared/types/oneword.js';
import { useSecondsLeft } from '../../components/CountdownPill.js';
import { useI18n } from '../../i18n/useI18n.js';
import { T } from './text.js';

export const inputLook =
  'min-h-12 min-w-0 flex-1 rounded-xl border border-white/25 bg-black/40 px-3 text-base font-bold text-ivory placeholder:font-normal placeholder:text-slate-400 focus:border-gold focus:outline-none';

/** Enter also picks a candidate in a Chinese keyboard; that must never send anything. */
export const isPlainEnter = (e: React.KeyboardEvent) =>
  e.key === 'Enter' && !e.nativeEvent.isComposing && e.nativeEvent.keyCode !== 229;

/**
 * Writes one clue, or two in turn. What has been typed is sent by itself in the last second, so
 * nobody loses a clue for being slow with the button.
 */
export const WriteForm: React.FC<{
  word: OnewordAnswer;
  mine: Array<string | null>;
  deadline: number | undefined;
  onWrite: (slot: number, text: string) => void;
}> = ({ word, mine, deadline, onWrite }) => {
  const { lang, pick } = useI18n();
  const [drafts, setDrafts] = useState(() => mine.map((text) => text ?? ''));
  const [editing, setEditing] = useState<number | null>(null);
  const [composing, setComposing] = useState(false);
  const secondsLeft = useSecondsLeft(deadline);

  const slot = editing ?? mine.indexOf(null);
  const draft = drafts[slot] ?? '';
  const isTwice = mine.some((text, i) => i !== slot && text !== null && sameWord(text, draft));
  const problem = clueProblem(draft, word) ?? (isTwice ? T.twice : null);
  // A Chinese keyboard shows the pinyin first, which is no clue yet. An English one on Android
  // calls every word unfinished until the next space, and there what you see is what you wrote.
  const isHalfTyped = composing && lang === 'zh';
  const canSend = slot >= 0 && !problem && !isHalfTyped;

  const send = () => {
    if (!canSend) return;
    onWrite(slot, cleanText(draft));
    setEditing(null);
  };

  const isLastSecond = secondsLeft !== null && secondsLeft <= 1;
  const sendNow = useRef(send);
  sendNow.current = send;
  useEffect(() => {
    if (isLastSecond) sendNow.current();
  }, [isLastSecond]);

  if (slot < 0) {
    return (
      <div className="flex gap-2">
        {mine.map((_, i) => (
          <button key={i} type="button" onClick={() => setEditing(i)} className="btn-ghost min-h-12 flex-1 px-3 text-sm">
            {pick(mine.length > 1 ? T.changeNth(i + 1) : T.change)}
          </button>
        ))}
      </div>
    );
  }

  const label = pick(mine.length > 1 ? T.clueOf(slot + 1) : T.clue);
  const showProblem = problem && cleanText(draft) && !isHalfTyped;
  return (
    <div>
      <div className="flex gap-2">
        <input
          value={draft}
          onChange={(e) => setDrafts(drafts.map((old, i) => (i === slot ? e.target.value : old)))}
          onCompositionStart={() => setComposing(true)}
          onCompositionEnd={() => setComposing(false)}
          onKeyDown={(e) => {
            if (isPlainEnter(e)) send();
          }}
          maxLength={40}
          placeholder={label}
          aria-label={label}
          aria-invalid={Boolean(showProblem)}
          autoComplete="off"
          autoCapitalize="off"
          enterKeyHint="done"
          className={inputLook}
        />
        <button type="button" disabled={!canSend} onClick={send} className="btn-gold min-h-12 shrink-0 px-5 text-base">
          {pick(T.send)}
        </button>
      </div>
      <p aria-live="polite" className={`mt-1.5 min-h-5 text-xs ${showProblem ? 'font-bold text-rose-200' : 'text-slate-400'}`}>
        {pick(showProblem ? problem : T.clueHint)}
      </p>
    </div>
  );
};

/** Says whether the marked clues mean the same, or that there is nothing to mark. */
export const ReviewControls: React.FC<{
  opened: boolean;
  marked: number;
  done: boolean;
  progress: [done: number, all: number];
  onChecked: () => void;
}> = ({ opened, marked, done, progress, onChecked }) => {
  const { pick } = useI18n();
  const label = done
    ? T.waitReady(...progress)
    : marked === 0
      ? T.noDoubles
      : marked === 1
        ? T.oneMore
        : T.same(marked);
  return (
    <button
      type="button"
      disabled={!opened || done || marked === 1}
      onClick={onChecked}
      className="btn-gold min-h-12 w-full px-3 text-base"
    >
      {pick(label)}
    </button>
  );
};

/** Two answers of equal weight; it may be changed until the vote is decided. */
export const JudgeControls: React.FC<{ myVote?: boolean; onVote: (close: boolean) => void }> = ({ myVote, onVote }) => {
  const { pick } = useI18n();
  const choice = (close: boolean) => (
    <button
      type="button"
      aria-pressed={myVote === close}
      onClick={() => onVote(close)}
      className={`btn-ghost min-h-12 text-base ${myVote === close ? '!border-gold !bg-gold/20 !text-gold-soft' : ''}`}
    >
      {pick(close ? T.counts : T.countsNot)}
    </button>
  );
  return (
    <div className="grid grid-cols-2 gap-3">
      {choice(false)}
      {choice(true)}
    </div>
  );
};
