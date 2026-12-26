import React from 'react';
import { ArrowRight } from 'lucide-react';
import type { LocalizedText } from '../../../shared/types/common.js';
import { ISLES_RESOURCES, type IslesCards, type IslesOffer, type IslesPlayerPublic, type IslesTerms } from '../../../shared/types/isles.js';
import { useI18n } from '../../i18n/useI18n.js';
import type { SeatOf } from '../../ui/useSeats.js';
import { CardList, Settler } from './look.js';
import { T } from './text.js';
import { ReplyMark } from './TradeControls.js';

/** How many kinds of cards are on the two sides together. */
export const kindsIn = ({ give, want }: IslesTerms): number => ISLES_RESOURCES.filter((r) => give[r] + want[r] > 0).length;

const Side: React.FC<{ label: LocalizedText; cards: IslesCards; roomy: boolean }> = ({ label, cards, roomy }) => {
  const { pick } = useI18n();
  return (
    <span className="flex items-center gap-2">
      <span className="text-xl text-slate-300">{pick(label)}</span>
      <span className={`flex gap-2 ${roomy ? 'text-3xl' : 'text-2xl'}`}>
        <CardList cards={cards} iconClass={roomy ? 'h-10 w-10' : 'h-7 w-7'} />
      </span>
    </span>
  );
};

/** An offer large enough to be discussed across the room. It leaves the island in view, which is what people talk about. */
export const TvOffer: React.FC<{ offer: IslesOffer; asker: IslesPlayerPublic; seatOf: SeatOf }> = ({ offer, asker, seatOf }) => {
  const roomy = kindsIn(offer) < 3;
  return (
    <div
      className={`animate-sheet-in absolute inset-x-4 bottom-4 flex flex-wrap items-center justify-center gap-y-2 rounded-3xl border border-gold bg-panel py-3 shadow-2xl ${roomy ? 'gap-x-5 px-5' : 'gap-x-3 px-3'}`}>
      <Settler seat={seatOf(asker.playerId)} color={asker.color} className={roomy ? 'h-14 w-14' : 'h-12 w-12'} />
      <Side label={T.tvGives} cards={offer.give} roomy={roomy} />
      <ArrowRight className="h-8 w-8 shrink-0 text-gold" />
      <Side label={T.tvWants} cards={offer.want} roomy={roomy} />
    </div>
  );
};

/** One player's answer, in their own row. Other terms are told from their side: what they give for what. */
export const TvReply: React.FC<{ reply: IslesOffer['replies'][string] | undefined }> = ({ reply }) => {
  const { pick } = useI18n();
  if (typeof reply === 'object') {
    const roomy = kindsIn(reply) < 3;
    const icons = roomy ? 'h-5 w-5' : 'h-4 w-4';
    return (
      <span className={`animate-card-deal flex items-center gap-1 ${roomy ? '' : 'text-sm'}`}>
        <CardList cards={reply.want} iconClass={icons} />
        <span className="px-0.5 text-base">{pick(T.inExchangeFor)}</span>
        <CardList cards={reply.give} iconClass={icons} />
      </span>
    );
  }
  const label = reply === undefined ? T.thinking : reply === 'yes' ? T.yes : T.no;
  return (
    <span key={reply} className={`flex items-center gap-1.5 text-lg font-bold ${reply === undefined ? 'text-slate-300' : 'animate-card-deal'}`}>
      <ReplyMark reply={reply} className="h-6 w-6" />
      {pick(label)}
    </span>
  );
};
