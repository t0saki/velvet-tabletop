import { useEffect, useReducer, useRef } from 'react';
import {
  ONENIGHT_FLIP_MS,
  onenightCardsTimeline,
  onenightReplayTimeline,
  onenightVoteTimeline,
  type OnenightPublicState,
  type OnenightTimeline,
} from '../../../shared/types/onenight.js';
import { soundEngine } from '../../audio/soundEngine.js';
import { remainingMs } from '../../lib/clock.js';

export interface Reveal {
  /** Ballots opened so far, in seat order. */
  opened: number;
  /** All ballots are open and have been counted. */
  counted: boolean;
  /** How many of the cards of those who are out have been called, and how many are face up. */
  called: number;
  turned: number;
  /** Steps of the night told so far; the last one is the current one. */
  told: number;
}

const COUNT_PAUSE_MS = 500;

function revealAt(pub: OnenightPublicState): Reveal {
  const left = pub.phaseDeadline ? remainingMs(pub.phaseDeadline) : 0;
  const reached = ({ leadMs, stepMs, totalMs }: OnenightTimeline, steps: number, lateMs = 0) =>
    Math.max(0, Math.min(steps, Math.floor((totalMs - left - leadMs - lateMs) / stepMs) + 1));

  const players = pub.playerIds.length;
  const cards = pub.outs?.length ?? 0;
  const steps = pub.truth?.night.length ?? 0;
  const all: Reveal = { opened: players, counted: true, called: cards, turned: cards, told: steps };
  switch (pub.phase) {
    case 'vote_reveal': {
      const line = onenightVoteTimeline(players);
      const countedAt = line.leadMs + line.stepMs * players + COUNT_PAUSE_MS;
      return { ...all, opened: reached(line, players), counted: line.totalMs - left >= countedAt };
    }
    case 'cards': {
      const line = onenightCardsTimeline(cards);
      return { ...all, called: reached(line, cards), turned: reached(line, cards, ONENIGHT_FLIP_MS) };
    }
    case 'replay':
      return { ...all, told: reached(onenightReplayTimeline(steps), steps) };
    default:
      return all;
  }
}

/**
 * Read from the server's clock, never from a timer of our own: every screen turns the same card
 * at the same moment, and a repaint, a pause or a reload cannot start it over.
 */
export function useReveal(pub: OnenightPublicState, audible: boolean): Reveal {
  const [, repaint] = useReducer((n: number) => n + 1, 0);
  const running = ['vote_reveal', 'cards', 'replay'].includes(pub.phase);
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(repaint, 100);
    return () => clearInterval(timer);
  }, [running]);

  const reveal = revealAt(pub);
  const { opened, turned, told } = reveal;
  const swaps = pub.phase === 'replay' && Boolean(pub.truth?.night[told - 1]?.swapped);
  const heard = useRef({ opened, turned, told });
  useEffect(() => {
    const before = heard.current;
    heard.current = { opened, turned, told };
    if (!running || !audible) return;
    if (opened > before.opened) soundEngine.playSfx('chipClink');
    if (turned > before.turned) soundEngine.playSfx('cardFlip');
    if (told > before.told) soundEngine.playSfx(swaps ? 'cardSlide' : 'tick');
  }, [running, audible, opened, turned, told, swaps]);

  return reveal;
}
