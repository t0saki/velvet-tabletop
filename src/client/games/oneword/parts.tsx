import React from 'react';
import { Check, Minus, X } from 'lucide-react';
import { ONEWORD_CATEGORIES } from '../../../shared/options/oneword.js';
import type { LocalizedText } from '../../../shared/types/common.js';
import type { OnewordOutcome, OnewordPrivateState, OnewordPublicState } from '../../../shared/types/oneword.js';
import type { PlayerSeat } from '../../../shared/types.js';
import { useI18n } from '../../i18n/useI18n.js';
import { Face } from '../../ui/Face.js';
import type { GameViewProps } from '../viewProps.js';
import { T } from './text.js';

export type OnewordProps = GameViewProps<OnewordPublicState, OnewordPrivateState>;

/**
 * The word in this guest's language, with the other one below it: clues may be in either. A word
 * that comes with its category says so, for 栈 is hard to place among fruit and film stars.
 */
export const BothLanguages: React.FC<{
  word: LocalizedText & { categoryId?: string };
  className: string;
  subClassName: string;
}> = ({ word, className, subClassName }) => {
  const { lang } = useI18n();
  // Git and NASA are the same in both.
  const other = word[lang === 'zh' ? 'en' : 'zh'];
  const category = word.categoryId === undefined ? undefined : ONEWORD_CATEGORIES[word.categoryId];
  return (
    <>
      <span className={`block font-black text-gold-soft ${className}`}>{word[lang]}</span>
      {other !== word[lang] && <span className={`block text-slate-300 ${subClassName}`}>{other}</span>}
      {category && <span className="mt-1 block text-xs font-bold text-gold-soft/70">{category[lang]}</span>}
    </>
  );
};

const PIP: Record<OnewordOutcome, { Icon: typeof Check; look: string; label: LocalizedText }> = {
  correct: { Icon: Check, look: 'border-gold bg-gold text-ink', label: { zh: '猜对', en: 'correct' } },
  wrong: { Icon: X, look: 'border-rose-400 bg-rose-950 text-rose-200', label: { zh: '猜错', en: 'wrong' } },
  passed: { Icon: Minus, look: 'border-slate-400 bg-panel text-slate-300', label: { zh: '跳过', en: 'passed' } },
  no_clues: { Icon: Minus, look: 'border-slate-400 bg-panel text-slate-300', label: { zh: '没有提示', en: 'no clues' } },
};

export const OutcomePip: React.FC<{ outcome: OnewordOutcome; className: string }> = ({ outcome, className }) => {
  const { pick } = useI18n();
  const { Icon, look, label } = PIP[outcome];
  return (
    <span
      role="img"
      aria-label={pick(label)}
      className={`flex shrink-0 items-center justify-center rounded-full border ${look} ${className}`}
    >
      <Icon className="h-3/5 w-3/5" strokeWidth={3} />
    </span>
  );
};

/** One dot per round: what is behind us and how much is left. */
export const RoundTrack: React.FC<{ pub: OnewordPublicState; className?: string; pipClassName: string }> = ({
  pub,
  className = '',
  pipClassName,
}) => (
  <ol className={`flex items-center ${className}`}>
    {Array.from({ length: pub.rounds }, (_, i) => {
      const round = pub.history[i];
      return (
        <li key={i}>
          {round ? (
            <OutcomePip outcome={round.outcome} className={pipClassName} />
          ) : (
            <span
              className={`block rounded-full border ${pipClassName} ${
                i === pub.history.length ? 'border-2 border-gold-bright' : 'border-white/25'
              }`}
            />
          )}
        </li>
      );
    })}
  </ol>
);

/** Roughly how wide a text is in bold, measured in its own font size. */
const widthInEm = (text: string) =>
  [...text].reduce((sum, char) => sum + (char.charCodeAt(0) > 0x2e80 ? 1 : 0.72), 0);

/** As large as fits on one line of the card. */
const FittedText: React.FC<{ text: string; maxRem: number; className: string }> = ({ text, maxRem, className }) => (
  <span className="@container block w-full">
    <span
      className={`block leading-tight font-black break-words ${className}`}
      style={{ fontSize: `min(${maxRem}rem, calc(100cqw / ${widthInEm(text)}))` }}
    >
      {text}
    </span>
  </span>
);

/**
 * A clue on the table. Face down there is no text on the page at all, only the back of the card.
 * Once the round is over a cancelled clue is turned up again, crossed out.
 */
export const ClueCard: React.FC<{
  text?: string;
  cancelled?: boolean;
  author: PlayerSeat | undefined;
  large?: boolean;
  className?: string;
}> = ({ text, cancelled, author, large, className = '' }) => {
  const { pick } = useI18n();
  const byline = (
    <span className={`relative flex max-w-full items-center justify-center ${large ? 'gap-2 text-base' : 'gap-1 text-2xs'}`}>
      <Face seat={author} className={large ? 'h-8 w-8' : 'h-4.5 w-4.5'} />
      <span className="truncate">{author?.name}</span>
    </span>
  );
  const frame = `flex min-w-0 flex-col items-center justify-center rounded-xl border-2 text-center shadow-lg ${
    large ? 'gap-2 px-3 py-3' : 'gap-0.5 px-2 py-1.5'
  } ${className}`;

  if (text === undefined) {
    return (
      <div key="down" className={`animate-card-deal relative overflow-hidden border-gold/30 bg-ink text-slate-300 ${frame}`}>
        <img src="/images/card-back.webp" alt="" className="absolute inset-0 h-full w-full object-cover opacity-30" />
        <span className={`relative font-bold text-rose-200 ${large ? 'text-2xl' : 'text-sm'}`}>{pick(T.cancelled)}</span>
        {byline}
      </div>
    );
  }
  return (
    <div
      key="up"
      className={`${cancelled === undefined ? 'animate-card-deal' : cancelled ? 'animate-flip-in' : ''} ${frame} ${
        cancelled ? 'border-rose-400/60 bg-rose-950/80 text-rose-100' : 'border-gold/70 bg-paper text-ink'
      }`}
    >
      <FittedText text={text} maxRem={large ? 3 : 1.5} className={cancelled ? 'line-through decoration-rose-300/70' : ''} />
      {byline}
    </div>
  );
};
