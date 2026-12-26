import React, { useState } from 'react';
import { Mic } from 'lucide-react';
import { cleanDreamsClue, dreamsClueProblem } from '../../../shared/types/dreams.js';
import { useI18n } from '../../i18n/useI18n.js';
import { ConfirmButton } from '../../ui/ConfirmButton.js';
import { T } from './text.js';
import { useLastSecond } from './useLastSecond.js';

export const inputLook =
  'min-h-12 w-full min-w-0 rounded-xl border border-white/25 bg-black/40 px-3 text-base text-ivory placeholder:text-slate-400 focus:border-gold focus:outline-none';

/** Room to type past the limit, so that the field can say what is wrong instead of going silent. */
export const CLUE_FIELD_MAX = 120;

export type SentClue = { text: string } | { aloud: true };

/**
 * The clue for the chosen picture, written or spoken. What has been typed is sent by itself in the
 * last second, so nobody loses a clue for being slow with the button.
 */
export const ClueForm: React.FC<{
  text: string;
  onText: (text: string) => void;
  deadline: number | undefined;
  onSend: (clue: SentClue) => void;
  onAnother: () => void;
  onAloud: (aloud: boolean) => void;
  aloud: boolean;
}> = ({ text, onText, deadline, onSend, onAnother, onAloud, aloud }) => {
  const { lang, pick } = useI18n();
  const [composing, setComposing] = useState(false);
  const problem = dreamsClueProblem(text);
  // A Chinese keyboard shows the pinyin first, which is no clue yet. An English one on Android
  // calls every word unfinished until the next space, and there what you see is what you wrote.
  const isHalfTyped = composing && lang === 'zh';

  const send = () => {
    if (aloud) onSend({ aloud: true });
    else if (!problem && !isHalfTyped) onSend({ text: cleanDreamsClue(text) });
  };
  useLastSecond(deadline, send);

  if (aloud) {
    return (
      <div className="grid grid-cols-[1fr_2fr] gap-3">
        <button type="button" onClick={() => onAloud(false)} className="btn-ghost min-h-12 px-2 text-sm">
          {pick(T.writeInstead)}
        </button>
        <button type="button" onClick={send} className="btn-gold min-h-12 px-3 text-base">
          {pick(T.saidIt)}
        </button>
      </div>
    );
  }

  const tooLong = problem !== null && cleanDreamsClue(text) !== '';
  return (
    <div>
      <input
        value={text}
        onChange={(e) => onText(e.target.value)}
        onCompositionStart={() => setComposing(true)}
        onCompositionEnd={() => setComposing(false)}
        onKeyDown={(e) => {
          // Enter also picks a candidate in a Chinese keyboard; sending needs the button anyway.
          if (e.key === 'Enter' && !e.nativeEvent.isComposing && e.nativeEvent.keyCode !== 229) e.currentTarget.blur();
        }}
        maxLength={CLUE_FIELD_MAX}
        placeholder={pick(T.cluePlaceholder)}
        aria-label={pick(T.writeClue)}
        aria-invalid={tooLong}
        autoComplete="off"
        enterKeyHint="done"
        className={inputLook}
      />
      <p aria-live="polite" className={`my-1.5 min-h-5 text-xs ${tooLong ? 'font-bold text-rose-200' : 'text-slate-300'}`}>
        {pick(tooLong ? problem : T.aim)}
      </p>
      <div className="grid grid-cols-[1fr_1fr_1.4fr] gap-2">
        <button type="button" onClick={() => onAloud(true)} className="btn-ghost flex min-h-12 items-center justify-center gap-1.5 px-1 text-sm">
          <Mic aria-hidden className="h-4 w-4 shrink-0" />
          {pick(T.sayIt)}
        </button>
        <button type="button" onClick={onAnother} className="btn-ghost min-h-12 px-1 text-sm">
          {pick(T.another)}
        </button>
        <ConfirmButton
          key={text}
          disabled={problem !== null || isHalfTyped}
          onConfirm={send}
          prompt={pick(T.confirmSend)}
          className="btn-gold min-h-12 px-2 text-base"
          armedClassName="min-h-12 rounded-2xl border-2 border-gold bg-panel-raised px-2 text-base font-bold text-gold-soft"
        >
          {pick(T.send)}
        </ConfirmButton>
      </div>
    </div>
  );
};
