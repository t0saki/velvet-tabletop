import { useLayoutEffect, type RefObject } from 'react';

const WALK_MS = 600;

const still = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Marks the played card of a player, where guests come from and fines go to. */
export const playedMark = (playerId: string) => ({ 'data-played': playerId });
const playedCard = (playerId: string) => document.querySelector(`[data-played="${CSS.escape(playerId)}"]`);

function offsetTo(el: Element, other: Element): { x: number; y: number } {
  const a = el.getBoundingClientRect();
  const b = other.getBoundingClientRect();
  return { x: b.x + b.width / 2 - a.x - a.width / 2, y: b.y + b.height / 2 - a.y - a.height / 2 };
}

/** Lets a guest hop from the player's card to where it is drawn. Runs once, when it appears. */
export function useWalkIn(ref: RefObject<HTMLElement | null>, playerId: string | undefined): void {
  useLayoutEffect(() => {
    const el = ref.current;
    const from = playerId && playedCard(playerId);
    if (!el || !from || still()) return;
    const { x, y } = offsetTo(el, from);
    const walk = el.animate(
      [
        { transform: `translate(${x}px, ${y}px) scale(0.8)` },
        { transform: `translate(${x * 0.45}px, ${y * 0.55 - Math.abs(y) * 0.25}px) scale(1.12) rotate(-5deg)`, offset: 0.55 },
        { transform: 'none' },
      ],
      { duration: WALK_MS, easing: 'cubic-bezier(0.35, 0, 0.25, 1)' },
    );
    return () => walk.cancel();
  }, []);
}

/** Lets a ticket fly from where it is drawn to the player who pays, and vanish there. */
export function useFlyTo(ref: RefObject<HTMLElement | null>, playerId: string, delayMs: number): void {
  useLayoutEffect(() => {
    const el = ref.current;
    const to = playedCard(playerId);
    if (!el || !to || still()) return;
    const { x, y } = offsetTo(el, to);
    const flight = el.animate(
      [
        { transform: 'scale(0.6)', opacity: 0 },
        { transform: 'translateY(-1.2em) scale(1.25)', opacity: 1, offset: 0.25 },
        { transform: `translate(${x}px, ${y}px) scale(1)`, opacity: 1, offset: 0.92 },
        { transform: `translate(${x}px, ${y}px) scale(0.5)`, opacity: 0 },
      ],
      { duration: 620, delay: delayMs, easing: 'ease-in-out', fill: 'both' },
    );
    return () => flight.cancel();
  }, []);
}

export function useShake(ref: RefObject<HTMLElement | null>, shaking: boolean): void {
  useLayoutEffect(() => {
    if (!shaking || !ref.current || still()) return;
    const swing = [0, -1, 1, -0.8, 0.8, -0.5, 0.5, 0].map((k) => ({
      transform: `translate(${k * 0.35}em, ${Math.abs(k) * 0.12}em) rotate(${k * 1.1}deg)`,
    }));
    const shake = ref.current.animate(swing, { duration: 600, easing: 'linear' });
    return () => shake.cancel();
  }, [ref, shaking]);
}
