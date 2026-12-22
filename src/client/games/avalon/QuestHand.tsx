import React, { useState } from 'react';
import { Eye } from 'lucide-react';
import type { AvalonCard, AvalonFaction } from '../../../shared/types/avalon.js';
import { soundEngine } from '../../audio/soundEngine.js';
import { useI18n } from '../../i18n/useI18n.js';
import { QuestCard } from './parts.js';
import { TEXT } from './text.js';

/**
 * Two cards face down, in random order. The player holds to see which is which, lets go and
 * picks one, so neither the screen nor the tap tells a neighbour anything. What a good player
 * needs to know about the fail card is only written under the hold.
 */
export const QuestHand: React.FC<{
  faction: AvalonFaction;
  onPlay: (card: AvalonCard) => void;
}> = ({ faction, onPlay }) => {
  const { pick } = useI18n();
  const [cards] = useState<AvalonCard[]>(() =>
    Math.random() < 0.5 ? ['success', 'fail'] : ['fail', 'success'],
  );
  const [holding, setHolding] = useState(false);
  const [hasLooked, setHasLooked] = useState(false);
  const [chosen, setChosen] = useState<number | null>(null);

  const look = () => {
    if (!holding) soundEngine.haptic(8);
    setHolding(true);
    setHasLooked(true);
  };
  const cover = () => setHolding(false);

  return (
    <div>
      <div className="flex items-center gap-3">
        <div className="flex gap-3">
          {cards.map((card, i) => (
            <button
              key={card}
              type="button"
              disabled={!hasLooked}
              aria-pressed={chosen === i}
              aria-label={`${i + 1}`}
              onClick={() => setChosen(i)}
              className={`rounded-xl p-1 transition ${
                chosen === i ? 'bg-gold shadow-[0_0_1.2rem_rgb(212_175_55/0.5)]' : 'bg-white/10'
              }`}
            >
              <QuestCard card={card} open={holding} className="w-[4.6rem] text-xs" />
            </button>
          ))}
        </div>
        <p className="min-w-0 flex-1 text-sm leading-snug text-slate-200">
          {pick(holding ? (faction === 'good' ? TEXT.goodCards : TEXT.evilCards) : TEXT.coveredCards)}
        </p>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-3">
        <button
          type="button"
          onPointerDown={look}
          onPointerUp={cover}
          onPointerLeave={cover}
          onPointerCancel={cover}
          onBlur={cover}
          onKeyDown={(e) => (e.key === ' ' || e.key === 'Enter') && look()}
          onKeyUp={cover}
          onContextMenu={(e) => e.preventDefault()}
          style={{ WebkitTouchCallout: 'none' }}
          className="btn-ghost inline-flex min-h-12 touch-none items-center justify-center gap-2 px-2 text-sm select-none"
        >
          <Eye className="h-4 w-4 text-gold" />
          {pick(TEXT.holdCards)}
        </button>
        <button
          type="button"
          disabled={chosen === null}
          onClick={() => chosen !== null && onPlay(cards[chosen])}
          className="btn-gold min-h-12 px-2 text-sm"
        >
          {pick(TEXT.handIn)}
        </button>
      </div>
    </div>
  );
};
