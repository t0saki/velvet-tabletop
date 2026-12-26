import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Maximize2, X } from 'lucide-react';
import { useI18n } from '../../i18n/useI18n.js';
import { Picture } from './Picture.js';
import { T } from './text.js';

export interface BrowserMark {
  /** Played or voted for. */
  chosen?: boolean;
  /** Hangs on the wall, but is this player's own. */
  own?: boolean;
}

const unmarked = (): BrowserMark => ({});

/** On a small screen more than six small pictures in one row could not be tapped. */
const ONE_ROW_UP_TO = 6;

/**
 * One large picture to swipe through, one at a time so that none is passed over, and all of them
 * small below. The large one is what the buttons in the dock are about. It takes the height it is
 * given.
 */
export const PictureBrowser: React.FC<{
  pictures: string[];
  current: number;
  onCurrent: (index: number) => void;
  /** The pictures on the wall have numbers, those in the hand do not. */
  numbered?: boolean;
  markOf?: (id: string) => BrowserMark;
}> = ({ pictures, current, onCurrent, numbered = false, markOf = unmarked }) => {
  const { pick } = useI18n();
  const [enlarged, setEnlarged] = useState<string | null>(null);
  const strip = useRef<HTMLUListElement>(null);
  const settled = useRef(-1);
  const latest = useRef(current);
  latest.current = current;

  const slides = () => [...(strip.current?.querySelectorAll<HTMLElement>('[data-slide]') ?? [])];

  const centre = () => {
    const el = strip.current;
    const slide = slides()[latest.current];
    if (el && slide) el.scrollLeft = slide.offsetLeft - (el.clientWidth - slide.offsetWidth) / 2;
  };

  // A finger that has just moved on to this picture is still holding the strip: leave it alone.
  useLayoutEffect(() => {
    if (settled.current !== current) centre();
    settled.current = current;
  }, [current]);

  // When the pictures change their size, the wrong one would end up in the middle.
  useLayoutEffect(() => {
    const observer = new ResizeObserver(centre);
    observer.observe(strip.current!);
    return () => observer.disconnect();
  }, []);

  const onScroll = () => {
    const el = strip.current!;
    const middle = el.scrollLeft + el.clientWidth / 2;
    const distances = slides().map((s) => Math.abs(s.offsetLeft + s.offsetWidth / 2 - middle));
    const nearest = distances.indexOf(Math.min(...distances));
    if (nearest < 0 || nearest === current) return;
    settled.current = nearest;
    onCurrent(nearest);
  };

  return (
    <>
      <ul
        ref={strip}
        onScroll={onScroll}
        className="[container-type:size] relative -mx-3 flex min-h-0 flex-1 snap-x snap-mandatory items-center gap-3 overflow-x-auto overflow-y-hidden [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        <li aria-hidden className="w-2/5 shrink-0" />
        {pictures.map((id, i) => {
          const { chosen, own } = markOf(id);
          return (
            <li key={id} data-slide className="aspect-[3/4] w-[min(82cqw,75cqh)] shrink-0 snap-center snap-always">
              <button
                type="button"
                onClick={() => (i === current ? setEnlarged(id) : onCurrent(i))}
                aria-label={i === current ? pick(T.enlarge) : pick(T.pictureNumber(i + 1))}
                className={`relative block h-full w-full overflow-hidden rounded-xl border-2 transition-opacity ${
                  chosen ? 'border-gold-bright' : 'border-white/15'
                } ${i === current ? '' : 'opacity-45'}`}
              >
                <Picture id={id} className="h-full w-full" />
                {numbered && <NumberTag number={i + 1} className="top-2 left-2 h-9 min-w-9 text-xl" />}
                {own && (
                  <span className="absolute inset-x-0 bottom-0 bg-ink/85 py-1.5 text-sm font-bold text-gold-soft">{pick(T.yours)}</span>
                )}
                {chosen && <ChosenTag className="top-2 right-2 h-9 w-9" />}
                <Maximize2 aria-hidden className={`absolute right-2 h-7 w-7 rounded-lg bg-ink/70 p-1.5 text-ivory ${own ? 'bottom-10' : 'bottom-2'}`} />
              </button>
            </li>
          );
        })}
        <li aria-hidden className="w-2/5 shrink-0" />
      </ul>
      <ul className="-mx-2 flex shrink-0 flex-wrap justify-center gap-2">
        {pictures.map((id, i) => {
          const { chosen, own } = markOf(id);
          return (
            <li key={id} className={pictures.length > ONE_ROW_UP_TO ? 'w-[calc((100%-1.5rem)/4)]' : 'w-[calc((100%-2.5rem)/6)]'}>
              <button
                type="button"
                onClick={() => onCurrent(i)}
                aria-label={pick(T.pictureNumber(i + 1))}
                aria-current={i === current}
                className={`relative block w-full overflow-hidden rounded-lg border-2 ${
                  i === current ? 'border-ivory' : 'border-transparent opacity-65'
                }`}
              >
                <Picture id={id} className={`w-full ${pictures.length > ONE_ROW_UP_TO ? '!aspect-auto h-12' : ''}`} />
                {numbered && <NumberTag number={i + 1} className="top-0.5 left-0.5 h-5 min-w-5 text-xs" />}
                {own && <span className="absolute inset-x-0 bottom-0 truncate bg-ink/85 text-3xs font-bold text-gold-soft">{pick(T.yours)}</span>}
                {chosen && <ChosenTag className="right-0.5 bottom-0.5 h-5 w-5" />}
              </button>
            </li>
          );
        })}
      </ul>
      {enlarged && <Enlarged id={enlarged} onClose={() => setEnlarged(null)} />}
    </>
  );
};

export const NumberTag: React.FC<{ number: number; className: string }> = ({ number, className }) => (
  <span
    className={`title-display absolute flex items-center justify-center rounded-lg bg-ink/85 px-1 leading-none text-gold-soft tabular-nums ring-1 ring-gold/60 ${className}`}
  >
    {number}
  </span>
);

const ChosenTag: React.FC<{ className: string }> = ({ className }) => (
  <span className={`absolute flex items-center justify-center rounded-full bg-gold text-ink ${className}`}>
    <Check aria-hidden className="h-2/3 w-2/3" strokeWidth={3} />
  </span>
);

/** The whole screen for one picture; a tap anywhere closes it. */
export const Enlarged: React.FC<{ id: string; onClose: () => void }> = ({ id, onClose }) => {
  const { pick } = useI18n();
  const close = useRef<HTMLButtonElement>(null);
  useEffect(() => close.current?.focus({ preventScroll: true }), []);
  return createPortal(
    <button
      ref={close}
      type="button"
      onClick={onClose}
      aria-label={pick(T.close)}
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/95 p-3"
    >
      <Picture id={id} className="animate-sheet-in max-h-full w-[min(100%,calc((100dvh-1.5rem)*0.75))] rounded-xl" />
      <X aria-hidden className="absolute top-4 right-4 h-10 w-10 rounded-full bg-ink/85 p-2.5 text-ivory" />
    </button>,
    document.body,
  );
};
