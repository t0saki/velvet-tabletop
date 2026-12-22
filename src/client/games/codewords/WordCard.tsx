import React from 'react';
import type { CodewordsCard, CodewordsOwner } from '../../../shared/types/codewords.js';
import { useI18n } from '../../i18n/useI18n.js';
import { Face } from '../../ui/Face.js';
import { OWNER_LOOK, type Pointer } from './shared.js';

const HAN = /\p{Script=Han}/u;

/** Generous, because the wide system fonts on some TVs need nearly this much. */
function charWidthInEm(char: string): number {
  if (HAN.test(char)) return 1.05;
  if (/[mw]/i.test(char)) return 1.05;
  if (/[ijl]/i.test(char)) return 0.4;
  if (/[ftr]/.test(char)) return 0.52;
  return /[A-Z]/.test(char) ? 0.82 : 0.72;
}

/** As large as the card allows, up to `maxRem`: "Watermelon" has to fit where "Fox" does. */
function fitText(text: string, maxRem: number): React.CSSProperties {
  const widthInEm = [...text].reduce((sum, char) => sum + charWidthInEm(char), 0);
  return { fontSize: `min(${maxRem}rem, ${(88 / widthInEm).toFixed(1)}cqw)` };
}

/**
 * One card on the table. Turning is a plain transition between two states, so an unrelated
 * re-render or a reload never plays it again.
 */
export const WordCard: React.FC<{
  card: CodewordsCard;
  word: string;
  translation?: string | null;
  /** Colour to show on a face-up card: the captain's key, or everything at the end. */
  keyOwner?: CodewordsOwner;
  pointers: Pointer[];
  /** This is the card in question while everybody holds their breath. */
  spotlight?: boolean;
  faded?: boolean;
  mine?: boolean;
  large?: boolean;
  onTap?: () => void;
}> = ({ card, word, translation, keyOwner, pointers, spotlight, faded, mine, large, onTap }) => {
  const { pick } = useI18n();
  const look = keyOwner && OWNER_LOOK[keyOwner];
  const maxRem = large ? 2.4 : 1.05;
  const face = look ? look.face : 'border-gold/60 bg-paper text-ink';
  return (
    <button
      type="button"
      disabled={!onTap}
      aria-pressed={mine}
      aria-label={card.turned && card.owner ? `${word}: ${pick(OWNER_LOOK[card.owner].name)}` : word}
      onClick={onTap}
      style={{ containerType: 'inline-size' }}
      className={`perspective-1000 relative h-full w-full select-none transition-[transform,opacity] duration-500 ${
        spotlight ? 'z-20 scale-110' : ''
      } ${faded ? 'opacity-40' : ''}`}
    >
      <div
        className={`preserve-3d grid h-full w-full transition-transform duration-700 ${card.turned ? 'rotate-y-180' : ''}`}
      >
        <div
          className={`backface-hidden col-start-1 row-start-1 flex min-w-0 flex-col items-center justify-center overflow-hidden border ${
            large ? 'rounded-2xl' : 'rounded-lg'
          } ${face} ${mine || spotlight ? 'ring-4 ring-gold' : ''}`}
        >
          <span className="font-bold leading-tight whitespace-nowrap" style={fitText(word, maxRem)}>
            {word}
          </span>
          {translation && (
            <span className="leading-tight whitespace-nowrap opacity-70" style={fitText(translation, 0.625)}>
              {translation}
            </span>
          )}
          {look && <look.Icon aria-hidden className={large ? 'mt-1 h-6 w-6' : 'mt-0.5 h-3 w-3'} />}
        </div>
        <div
          className={`backface-hidden rotate-y-180 relative col-start-1 row-start-1 overflow-hidden ${
            large ? 'rounded-2xl border-2' : 'rounded-lg border'
          } ${card.owner ? OWNER_LOOK[card.owner].face : ''}`}
        >
          {card.owner && (
            <>
              <img src={`/images/tiles/${card.owner}.webp`} alt="" className="absolute inset-0 h-full w-full object-cover" />
              <span
                className={`absolute inset-x-0 bottom-0 text-center leading-snug font-bold whitespace-nowrap ${OWNER_LOOK[card.owner].face}`}
                style={fitText(word, large ? 1.1 : 0.625)}
              >
                {word}
              </span>
            </>
          )}
        </div>
      </div>
      {pointers.length > 0 && (
        <div className={`absolute z-10 flex justify-end ${large ? '-top-5 right-1' : '-top-1.5 -right-1'}`}>
          {pointers.map(({ seat, counts }) => (
            <Face
              key={seat.id}
              seat={seat}
              ring={counts ? 'border border-gold' : 'border border-dashed border-slate-400'}
              className={large ? '-ml-2.5 h-10 w-10' : '-ml-2 h-5 w-5'}
            />
          ))}
        </div>
      )}
    </button>
  );
};
