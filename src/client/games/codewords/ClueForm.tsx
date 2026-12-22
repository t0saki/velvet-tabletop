import React, { useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import { MAX_CLUE_COUNT, cleanClue, codewordsClueProblem, type CodewordsPublicState } from '../../../shared/types/codewords.js';
import { useI18n } from '../../i18n/useI18n.js';
import { ConfirmButton } from '../../ui/ConfirmButton.js';

const TEXT = {
  word: { zh: '提示词', en: 'One word' },
  fewer: { zh: '少一张', en: 'Fewer' },
  more: { zh: '多一张', en: 'More' },
  give: { zh: '给出提示', en: 'Give the clue' },
};

/** One word, a number, and two taps to say it. */
export const ClueForm: React.FC<{
  pub: CodewordsPublicState;
  onGive: (word: string, count: number) => void;
}> = ({ pub, onGive }) => {
  const { pick } = useI18n();
  const [text, setText] = useState('');
  const [wanted, setWanted] = useState(1);
  const highest = Math.min(MAX_CLUE_COUNT, pub.remaining[pub.turn]);
  const count = Math.min(wanted, highest);
  const clue = cleanClue(text);
  const problem = codewordsClueProblem(clue, pub.cards.filter((card) => !card.turned).map((card) => card.word));

  return (
    <div className="space-y-2">
      <div className="flex gap-2">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
          maxLength={30}
          placeholder={pick(TEXT.word)}
          aria-label={pick(TEXT.word)}
          autoComplete="off"
          autoCapitalize="off"
          enterKeyHint="done"
          className="min-h-11 min-w-0 flex-1 rounded-xl border border-white/20 bg-black/40 px-3 text-base font-bold text-ivory placeholder:font-normal placeholder:text-slate-500"
        />
        <div className="flex items-center">
          <button
            type="button"
            aria-label={pick(TEXT.fewer)}
            disabled={count <= 1}
            onClick={() => setWanted(count - 1)}
            className="btn-ghost flex h-11 w-11 items-center justify-center"
          >
            <Minus className="h-5 w-5" />
          </button>
          <span className="w-9 text-center text-2xl font-black tabular-nums text-gold-soft">{count}</span>
          <button
            type="button"
            aria-label={pick(TEXT.more)}
            disabled={count >= highest}
            onClick={() => setWanted(count + 1)}
            className="btn-ghost flex h-11 w-11 items-center justify-center"
          >
            <Plus className="h-5 w-5" />
          </button>
        </div>
      </div>
      {problem && clue ? (
        <p role="alert" className="flex min-h-12 items-center justify-center text-center text-sm text-rose-200">
          {pick(problem)}
        </p>
      ) : (
        <ConfirmButton
          key={`${clue} ${count}`}
          disabled={Boolean(problem)}
          onConfirm={() => onGive(clue, count)}
          prompt={pick({ zh: `确定「${clue} ${count}」？再点一下`, en: `“${clue}, ${count}”? Tap again` })}
          className="btn-gold min-h-12 w-full px-3"
          armedClassName="min-h-12 w-full rounded-2xl border-2 border-gold bg-panel-raised px-3 font-bold text-gold-soft"
        >
          {pick(TEXT.give)}
        </ConfirmButton>
      )}
    </div>
  );
};
