import { useEffect, useReducer, useRef } from 'react';
import {
  VOTE_REVEAL,
  revealedCardCount,
  type AvalonPublicState,
} from '../../../shared/types/avalon.js';
import { soundEngine } from '../../audio/soundEngine.js';
import { remainingMs } from '../../lib/clock.js';

export interface Reveal {
  votesOpen: boolean;
  verdictShown: boolean;
  /** How many quest cards are face up. */
  cardsOpen: number;
}

function revealAt(pub: AvalonPublicState): Reveal {
  const left = pub.phaseDeadline ? remainingMs(pub.phaseDeadline) : 0;
  const voting = pub.phase === 'vote_reveal';
  const voteAge = VOTE_REVEAL.totalMs - left;
  const cards = pub.questCards?.length ?? 0;
  return {
    votesOpen: !voting || voteAge >= VOTE_REVEAL.flipMs,
    verdictShown: !voting || voteAge >= VOTE_REVEAL.verdictMs,
    cardsOpen: pub.phase === 'quest_reveal' ? revealedCardCount(cards, left) : cards,
  };
}

/**
 * Read from the server's clock, never from a timer of our own: every screen turns the same card
 * at the same moment, and a repaint, a pause or a reload cannot start it over.
 */
export function useReveal(pub: AvalonPublicState, audible: boolean): Reveal {
  const [, repaint] = useReducer((n: number) => n + 1, 0);
  const running = pub.phase === 'vote_reveal' || pub.phase === 'quest_reveal';
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(repaint, 100);
    return () => clearInterval(timer);
  }, [running]);

  const reveal = revealAt(pub);
  const { votesOpen, cardsOpen } = reveal;
  const heard = useRef({ votesOpen, cardsOpen });
  useEffect(() => {
    const before = heard.current;
    heard.current = { votesOpen, cardsOpen };
    if (!running || !audible) return;
    if (votesOpen && !before.votesOpen) soundEngine.playSfx('cardFlip');
    if (cardsOpen > before.cardsOpen) {
      soundEngine.playSfx(pub.questCards?.[cardsOpen - 1] === 'fail' ? 'swordClash' : 'cardFlip');
    }
  }, [running, audible, votesOpen, cardsOpen]);

  return reveal;
}
