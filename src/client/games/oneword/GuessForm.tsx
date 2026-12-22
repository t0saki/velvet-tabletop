import React, { useState } from 'react';
import { cleanText, guessProblem } from '../../../shared/types/oneword.js';
import { useI18n } from '../../i18n/useI18n.js';
import { ConfirmButton } from '../../ui/ConfirmButton.js';
import { inputLook, isPlainEnter } from './WriterControls.js';
import { T } from './text.js';

/** One answer or a pass, both with a second tap: there is no way back. */
export const GuessForm: React.FC<{ onGuess: (text: string) => void; onPass: () => void }> = ({ onGuess, onPass }) => {
  const { pick } = useI18n();
  const [text, setText] = useState('');
  const guess = cleanText(text);
  return (
    <div className="space-y-2">
      <input
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (isPlainEnter(e)) e.currentTarget.blur();
        }}
        maxLength={30}
        placeholder={pick(T.answer)}
        aria-label={pick(T.answer)}
        autoComplete="off"
        autoCapitalize="off"
        enterKeyHint="done"
        className={`w-full ${inputLook}`}
      />
      <div className="grid grid-cols-[1fr_2fr] gap-3">
        <ConfirmButton onConfirm={onPass} prompt={pick(T.confirmPass)} className="btn-ghost min-h-12 px-2 text-sm">
          {pick(T.passTurn)}
        </ConfirmButton>
        <ConfirmButton
          key={guess}
          disabled={guessProblem(guess) !== null}
          onConfirm={() => onGuess(guess)}
          prompt={pick(T.confirmGuess)}
          className="btn-gold min-h-12 px-3 text-base"
          armedClassName="min-h-12 rounded-2xl border-2 border-gold bg-panel-raised px-3 text-base font-bold text-gold-soft"
        >
          {pick(T.guessIt)}
        </ConfirmButton>
      </div>
      <p className="text-center text-xs text-slate-400">{pick(T.wrongCosts)}</p>
    </div>
  );
};
