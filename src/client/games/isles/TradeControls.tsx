import React from 'react';
import { ArrowRight, Check, Ellipsis, X } from 'lucide-react';
import type { LocalizedText } from '../../../shared/types/common.js';
import {
  holdsCards,
  type IslesCards,
  type IslesMove,
  type IslesOffer,
  type IslesPlayerPublic,
} from '../../../shared/types/isles.js';
import { useI18n } from '../../i18n/useI18n.js';
import type { SeatOf } from '../../ui/useSeats.js';
import { CardList, Settler } from './look.js';
import { T, cardsText } from './text.js';

const Side: React.FC<{ label: LocalizedText; cards: IslesCards }> = ({ label, cards }) => {
  const { pick } = useI18n();
  return (
    <div className="space-y-1 text-center">
      <p className="text-xs text-slate-300">{pick(label)}</p>
      <p className="flex flex-wrap justify-center gap-1">
        <CardList cards={cards} iconClass="h-5 w-5" />
      </p>
    </div>
  );
};

/** For everyone who was asked. An answer can be changed until the deal is made. */
export const AnswerControls: React.FC<{
  offer: IslesOffer;
  hand: IslesCards;
  myId: string;
  onMove: (move: IslesMove) => void;
  onCounter: () => void;
}> = ({ offer, hand, myId, onMove, onCounter }) => {
  const { pick } = useI18n();
  const reply = offer.replies[myId];
  const counter = typeof reply === 'object' ? reply : null;
  const { give, want } = counter ?? offer;
  const canGive = holdsCards(hand, offer.want);
  const look = (chosen: boolean) => (chosen ? 'ring-2 ring-gold-bright !border-gold-bright' : '');
  return (
    <>
      <div className="flex items-center justify-center gap-4 rounded-xl bg-white/5 px-2 py-2 text-base">
        <Side label={T.youGive} cards={want} />
        <ArrowRight className="h-5 w-5 shrink-0 text-gold" />
        <Side label={T.youReceive} cards={give} />
      </div>
      {!canGive && <p className="text-center text-xs text-amber-200">{pick(T.cannotGive(cardsText(offer.want)))}</p>}
      <div className="grid grid-cols-3 gap-2">
        <button type="button" onClick={() => onMove({ type: 'reply', yes: false })} className={`btn-ghost min-h-12 text-base ${look(reply === 'no')}`}>
          {pick(T.no)}
        </button>
        <button type="button" onClick={onCounter} className={`btn-ghost min-h-12 text-base ${look(counter !== null)}`}>
          {pick(T.counter)}
        </button>
        <button
          type="button"
          disabled={!canGive}
          onClick={() => onMove({ type: 'reply', yes: true })}
          className={`btn-gold min-h-12 text-base ${look(reply === 'yes')}`}
        >
          {pick(T.yes)}
        </button>
      </div>
    </>
  );
};

export const ReplyMark: React.FC<{ reply: IslesOffer['replies'][string] | undefined; className?: string }> = ({
  reply,
  className = 'h-4 w-4',
}) => {
  if (reply === undefined) return <Ellipsis className={`${className} text-slate-300`} />;
  return reply === 'no' ? <X className={`${className} text-rose-300`} /> : <Check className={`${className} text-emerald-300`} />;
};

/** For the player who asked: everybody who would trade, each with their terms. */
export const PartnerControls: React.FC<{
  offer: IslesOffer;
  others: IslesPlayerPublic[];
  hand: IslesCards;
  seatOf: SeatOf;
  onMove: (move: IslesMove) => void;
}> = ({ offer, others, hand, seatOf, onMove }) => {
  const { pick } = useI18n();
  const willing = others.filter((p) => offer.replies[p.playerId] && offer.replies[p.playerId] !== 'no');
  const rest = others.filter((p) => !willing.includes(p));
  return (
    <>
      <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 text-base">
        <CardList cards={offer.give} iconClass="h-5 w-5" />
        <ArrowRight className="h-4 w-4 text-gold" />
        <CardList cards={offer.want} iconClass="h-5 w-5" />
      </div>
      {willing.map((p) => {
        const reply = offer.replies[p.playerId];
        const terms = typeof reply === 'object' ? reply : null;
        const enough = !terms || holdsCards(hand, terms.give);
        return (
          <button
            key={p.playerId}
            type="button"
            disabled={!enough}
            onClick={() => onMove({ type: 'deal', withId: p.playerId })}
            className="btn-gold flex min-h-12 w-full items-center gap-2.5 px-3 text-base"
          >
            <Settler seat={seatOf(p.playerId)} color={p.color} className="h-8 w-8" />
            <span className="min-w-0 flex-1 truncate text-left">{terms ? seatOf(p.playerId)?.name : pick(T.acceptWith(seatOf(p.playerId)?.name ?? ''))}</span>
            {terms && (
              <span className="flex items-center gap-1 text-sm">
                <CardList cards={terms.give} iconClass="h-4 w-4" />
                <ArrowRight className="h-4 w-4" />
                <CardList cards={terms.want} iconClass="h-4 w-4" />
              </span>
            )}
          </button>
        );
      })}
      <div className="flex items-center gap-3">
        <span className="flex min-w-0 flex-1 flex-wrap items-center gap-2.5">
          {rest.map((p) => (
            <span key={p.playerId} className="flex items-center gap-0.5">
              <Settler seat={seatOf(p.playerId)} color={p.color} className="h-7 w-7" />
              <ReplyMark reply={offer.replies[p.playerId]} />
            </span>
          ))}
        </span>
        <button type="button" onClick={() => onMove({ type: 'withdraw' })} className="btn-ghost min-h-11 px-4 text-sm">
          {pick(T.withdraw)}
        </button>
      </div>
    </>
  );
};
