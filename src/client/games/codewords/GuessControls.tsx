import React from 'react';
import type { CodewordsPublicState, CodewordsTarget } from '../../../shared/types/codewords.js';
import { useSecondsLeft } from '../../components/CountdownPill.js';
import { useI18n } from '../../i18n/useI18n.js';

const TEXT = {
  pickFirst: { zh: '先点一张卡', en: 'Tap a card first' },
  stop: { zh: '不翻了', en: 'Stop' },
  stopping: { zh: '还想翻', en: 'Go on' },
  end: { zh: '结束这一轮', en: 'End our turn' },
};

/** The card I point at goes on the gold button; it opens once my team agrees. */
export const GuessControls: React.FC<{
  pub: CodewordsPublicState;
  myId: string;
  word: (card: number) => string;
  onPoint: (target: CodewordsTarget | null) => void;
  onConfirm: (target: CodewordsTarget) => void;
}> = ({ pub, myId, word, onPoint, onConfirm }) => {
  const { pick } = useI18n();
  const unopposedIn = useSecondsLeft(pub.unopposedAt);
  const mine = pub.pointers.find((p) => p.playerId === myId)?.target;
  const votes = pub.pointers.filter((p) => pub.voterIds.includes(p.playerId));
  const missing = pub.majority - votes.filter((p) => p.target === mine).length;
  const agreed = mine !== undefined && (missing <= 0 || unopposedIn === 0);
  const name = mine === undefined || mine === 'stop' ? '' : word(mine);

  const label = () => {
    if (mine === undefined) return pick(TEXT.pickFirst);
    if (agreed) return mine === 'stop' ? pick(TEXT.end) : pick({ zh: `翻开「${name}」`, en: `Turn “${name}”` });
    if (unopposedIn !== null) {
      return pick({ zh: `没人反对，${unopposedIn} 秒后可以翻`, en: `Ready in ${unopposedIn}s if nobody objects` });
    }
    return pick({ zh: `意见不同，还差 ${missing} 人`, en: `You disagree: ${missing} more needed` });
  };

  const canStop = (pub.clues.at(-1)?.cards.length ?? 0) > 0;
  return (
    <div className="flex gap-2">
      <button
        type="button"
        disabled={!canStop}
        aria-pressed={mine === 'stop'}
        onClick={() => onPoint(mine === 'stop' ? null : 'stop')}
        className={`btn-ghost min-h-12 shrink-0 px-4 text-sm ${mine === 'stop' ? '!border-gold text-gold-soft' : ''}`}
      >
        {pick(mine === 'stop' ? TEXT.stopping : TEXT.stop)}
      </button>
      <button
        type="button"
        disabled={!agreed}
        onClick={() => mine !== undefined && onConfirm(mine)}
        className="btn-gold min-h-12 min-w-0 flex-1 truncate px-3 text-sm"
      >
        {label()}
      </button>
    </div>
  );
};
