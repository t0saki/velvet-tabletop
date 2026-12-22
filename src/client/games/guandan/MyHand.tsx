import React, { useEffect, useState } from 'react';
import { Eye, EyeOff, Layers, Shuffle } from 'lucide-react';
import {
  gdStraightFlushes,
  type GuandanCard,
  type GuandanPublicState,
} from '../../../shared/types/guandan.js';
import { soundEngine } from '../../audio/soundEngine.js';
import { useI18n } from '../../i18n/useI18n.js';
import { CardBack } from './cards.js';
import { Hand, type HandOrder } from './Hand.js';
import { T } from './text.js';

export interface HandCover {
  open: boolean;
  setOpen: (open: boolean) => void;
}

/** Once opened, the hand stays open for the deal. It covers itself when the screen locks. */
export function useHandCover(deal: number): HandCover {
  const [openDeal, setOpenDeal] = useState<number | null>(null);
  useEffect(() => {
    const onHide = () => document.visibilityState === 'hidden' && setOpenDeal(null);
    document.addEventListener('visibilitychange', onHide);
    return () => document.removeEventListener('visibilitychange', onHide);
  }, []);
  return { open: openDeal === deal, setOpen: (open) => setOpenDeal(open ? deal : null) };
}

export const MyHand: React.FC<{
  pub: GuandanPublicState;
  hand: readonly GuandanCard[];
  cover: HandCover;
  selected: ReadonlySet<GuandanCard>;
  allowed?: ReadonlySet<GuandanCard>;
  onSelect: (cards: readonly GuandanCard[], on: boolean) => void;
  /** What the selected cards are. */
  status: string | null;
  /** Another way to read the selected cards, when there is one. */
  onOtherReading?: () => void;
}> = ({ pub, hand, cover, selected, allowed, onSelect, status, onOtherReading }) => {
  const { pick } = useI18n();
  const [order, setOrder] = useState<HandOrder>('rank');
  const turnOver = (next: boolean) => {
    soundEngine.playSfx('cardFlip');
    cover.setOpen(next);
  };

  if (!cover.open) {
    return (
      <button
        type="button"
        onClick={() => turnOver(true)}
        className="velvet-panel flex min-h-60 [@media(max-height:600px)]:min-h-48 w-full flex-col items-center justify-center gap-4 px-4"
      >
        <span className="flex">
          {Array.from({ length: 7 }, (_, i) => (
            <CardBack key={i} className={`h-23 w-16 shadow-lg ${i ? '-ml-8' : ''}`} />
          ))}
        </span>
        <span className="flex items-center gap-2 text-base font-bold text-ivory">
          <Eye className="h-5 w-5 text-gold" />
          {pick(T.tapToOpen)}
        </span>
        <span className="text-xs text-slate-400">{pick(T.keepHidden)}</span>
      </button>
    );
  }

  const noFlush = order === 'flush' && gdStraightFlushes(hand, pub.level).length === 0;
  const fresh =
    pub.phase === 'return' || pub.opening
      ? new Set(pub.tribute?.gifts.flatMap((g) => [g.card, g.back]).filter((c) => c !== null))
      : new Set<GuandanCard>();
  const tool =
    'flex h-11 w-13 shrink-0 flex-col items-center justify-center gap-0.5 rounded-xl border border-white/15 bg-white/5 text-3xs whitespace-nowrap font-bold text-slate-200 disabled:opacity-35';
  return (
    <section aria-label={pick(T.myHand)} className="space-y-1.5">
      <div className="flex items-center gap-2">
        <p
          className="line-clamp-2 min-w-0 flex-1 text-sm leading-tight font-bold text-gold-soft max-[340px]:text-xs"
          aria-live="polite"
        >
          {status ?? <span className="font-normal text-slate-300">{pick(noFlush ? T.noFlush : T.tapOrSwipe)}</span>}
        </p>
        <button type="button" className={tool} disabled={!onOtherReading} onClick={onOtherReading}>
          <Shuffle className="h-4 w-4" />
          {pick(T.otherReading)}
        </button>
        <button type="button" className={tool} onClick={() => setOrder(order === 'rank' ? 'flush' : 'rank')}>
          <Layers className="h-4 w-4" />
          {pick(order === 'rank' ? T.byFlush : T.byRank)}
        </button>
        <button type="button" className={tool} onClick={() => turnOver(false)}>
          <EyeOff className="h-4 w-4" />
          {pick(T.cover)}
        </button>
      </div>
      <Hand
        hand={hand}
        level={pub.level}
        order={order}
        selected={selected}
        fresh={fresh}
        allowed={allowed}
        onSelect={onSelect}
      />
    </section>
  );
};
