import React, { useLayoutEffect, useRef, useState } from 'react';
import type { JewelsMove, JewelsPublicState, JewelsToken } from '../../../shared/types/jewels.js';
import { CardFace } from './Card.js';
import { Gem } from './look.js';

/** Names of the places on the TV that things fly between. Put them on elements as `data-spot`. */
export const spot = {
  bank: (token: JewelsToken) => `bank-${token}`,
  card: (level: number, slot: number) => `card-${level}-${slot}`,
  deck: (level: number) => `deck-${level}`,
  player: (id: string) => `player-${id}`,
};

interface Flight {
  key: string;
  what: React.ReactNode;
  from: DOMRect;
  to: DOMRect;
  delayMs: number;
  /** Things worth a look grow on their way. */
  grows: boolean;
}

const GEM_REM = 2.6;
const GEM_MS = 750;
const CARD_MS = 1_300;

const centre = (r: DOMRect) => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 });

const FlyingThing: React.FC<Omit<Flight, 'key'> & { onDone: () => void }> = ({ what, from, to, delayMs, grows, onDone }) => {
  const el = useRef<HTMLDivElement>(null);
  const done = useRef(onDone);
  done.current = onDone;
  useLayoutEffect(() => {
    const a = centre(from);
    const b = centre(to);
    const at = (t: number, scale: number) =>
      `translate(-50%, -50%) translate(${a.x + (b.x - a.x) * t}px, ${a.y + (b.y - a.y) * t}px) scale(${scale})`;
    const frames: Keyframe[] = grows
      ? [
          { transform: at(0, 1) },
          { transform: at(0.12, 1.3), offset: 0.35 },
          { opacity: 1, offset: 0.85 },
          { transform: at(1, 0.3), opacity: 0.3 },
        ]
      : [{ transform: at(0, 1) }, { opacity: 1, offset: 0.85 }, { transform: at(1, 0.7), opacity: 0.3 }];
    const flight = el.current?.animate(frames, {
      duration: grows ? CARD_MS : GEM_MS,
      delay: delayMs,
      easing: 'cubic-bezier(0.45, 0, 0.3, 1)',
      fill: 'both',
    });
    if (!flight) return;
    flight.onfinish = () => done.current();
    return () => flight.cancel();
  }, [from, to, delayMs, grows]);
  return (
    <div ref={el} className="absolute top-0 left-0">
      {what}
    </div>
  );
};

/** Everything that changed hands in one move. */
function flightsOf(move: JewelsMove, rectOf: (name: string) => DOMRect | undefined): Flight[] {
  const { turn, playerId, gained, returned, cardId, level, slot } = move;
  const home = rectOf(spot.player(playerId));
  if (!home) return [];
  const flights: (Omit<Flight, 'from' | 'to'> & { from?: DOMRect; to?: DOMRect })[] = [];
  const gem = (token: JewelsToken) => (
    <span className="block" style={{ width: `${GEM_REM}rem`, height: `${GEM_REM}rem` }}>
      <Gem token={token} silent className="h-full w-full" />
    </span>
  );
  gained.forEach((token, i) =>
    flights.push({ key: `${turn}-in${i}`, what: gem(token), from: rectOf(spot.bank(token)), to: home, delayMs: i * 110, grows: false }),
  );
  returned.forEach((token, i) =>
    flights.push({ key: `${turn}-out${i}`, what: gem(token), from: home, to: rectOf(spot.bank(token)), delayMs: i * 90, grows: false }),
  );
  if (cardId !== null && level !== null && slot !== null) {
    const from = rectOf(spot.card(level, slot));
    flights.push({
      key: `${turn}-card`,
      what: from && (
        <span className="block" style={{ width: from.width }}>
          <CardFace cardId={cardId} className="aspect-square w-full border-2 border-gold-bright shadow-2xl" />
        </span>
      ),
      from,
      to: home,
      delayMs: 0,
      grows: true,
    });
  }
  return flights.filter((f): f is Flight => f.from !== undefined && f.to !== undefined);
}

/**
 * Shows each new move as things flying across the TV. A screen that joins later, or draws itself
 * again for any other reason, shows nothing: only a move it has not seen yet starts a flight.
 */
export const Flights: React.FC<{ pub: JewelsPublicState; stage: React.RefObject<HTMLDivElement | null> }> = ({ pub, stage }) => {
  const [flights, setFlights] = useState<Flight[]>([]);
  const move = pub.moves.at(-1);
  const seenTurn = useRef(move?.turn ?? 0);

  useLayoutEffect(() => {
    if (!move || move.turn === seenTurn.current) return;
    seenTurn.current = move.turn;
    const rectOf = (name: string) =>
      stage.current?.querySelector(`[data-spot="${CSS.escape(name)}"]`)?.getBoundingClientRect();
    const added = flightsOf(move, rectOf);
    setFlights((old) => [...old, ...added]);
  }, [move, stage]);

  return (
    <div className="pointer-events-none fixed inset-0 z-30 overflow-hidden motion-reduce:hidden" aria-hidden>
      {flights.map(({ key, ...flight }) => (
        <FlyingThing key={key} {...flight} onDone={() => setFlights((old) => old.filter((f) => f.key !== key))} />
      ))}
    </div>
  );
};
