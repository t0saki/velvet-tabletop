import { useEffect, useRef, useState } from 'react';
import {
  dreamsDecoyOrder,
  dreamsHangTimeline,
  dreamsRevealTimeline,
  type DreamsPublicState,
} from '../../../shared/types/dreams.js';
import { soundEngine } from '../../audio/soundEngine.js';
import { remainingMs } from '../../lib/clock.js';

const TICK_MS = 80;

/** How far the hanging and the reveal have come. */
export interface DreamsStage {
  /** Pictures on the wall. */
  hung: number;
  /** Votes, in table order. */
  votes: number;
  /** Owners of the wrong pictures; see dreamsDecoyOrder. */
  owners: number;
  /** The storyteller's picture is known. */
  answered: boolean;
}

export interface WallPicture {
  id: string;
  number: number;
  voterIds: string[];
  ownerId?: string;
  isAnswer: boolean;
  drawn?: boolean;
}

const passed = (elapsed: number, startsAt: number, stepMs: number, all: number) =>
  Math.max(0, Math.min(all, Math.floor((elapsed - startsAt) / stepMs) + 1));

const isOpen = ({ phase }: DreamsPublicState) => phase === 'reveal' || phase === 'result';

function stageAt(pub: DreamsPublicState): DreamsStage {
  const { phase, phaseDeadline, wall } = pub;
  if (phase === 'show' && phaseDeadline) {
    const { leadMs, stepMs, totalMs } = dreamsHangTimeline(wall.length);
    const elapsed = totalMs - remainingMs(phaseDeadline);
    return { hung: passed(elapsed, leadMs, stepMs, wall.length), votes: 0, owners: 0, answered: false };
  }
  if (phase === 'reveal' && phaseDeadline) {
    const votes = pub.history.at(-1)!.pictures.flatMap((p) => p.voterIds).length;
    const others = wall.length - 1;
    const { votesAt, voteMs, ownersAt, ownerMs, answerAt, totalMs } = dreamsRevealTimeline(votes, others);
    const elapsed = totalMs - remainingMs(phaseDeadline);
    return {
      hung: wall.length,
      votes: passed(elapsed, votesAt, voteMs, votes),
      owners: passed(elapsed, ownersAt, ownerMs, others),
      answered: elapsed >= answerAt,
    };
  }
  const open = isOpen(pub);
  return { hung: wall.length, votes: open ? wall.length : 0, owners: open ? wall.length : 0, answered: open };
}

/** The wall as everybody may see it at this moment. */
export function wallAt(pub: DreamsPublicState, stage: DreamsStage): WallPicture[] {
  const round = isOpen(pub) ? pub.history.at(-1) : undefined;
  if (!round) return pub.wall.map((id, i) => ({ id, number: i + 1, voterIds: [], isAnswer: false }));
  const voted = pub.playerIds.filter((id) => round.pictures.some((p) => p.voterIds.includes(id)));
  const arrived = voted.slice(0, stage.votes);
  const named = dreamsDecoyOrder(round).slice(0, stage.owners).map((p) => p.id);
  return round.pictures.map(({ id, ownerId, voterIds, drawn }, i) => {
    const isTellers = ownerId === round.tellerId;
    const known = isTellers ? stage.answered : named.includes(id);
    return {
      id,
      number: i + 1,
      voterIds: voterIds.filter((voter) => arrived.includes(voter)),
      ownerId: known ? ownerId : undefined,
      isAnswer: isTellers && known,
      drawn: known ? drawn : undefined,
    };
  });
}

const same = (a: DreamsStage, b: DreamsStage) =>
  a.hung === b.hung && a.votes === b.votes && a.owners === b.owners && a.answered === b.answered;

/**
 * Follows the server's clock, so every screen shows the same step at the same moment, a pause
 * holds it, and a screen that reconnects joins in the middle.
 */
export function useStage(pub: DreamsPublicState, audible: boolean): DreamsStage {
  const [stage, setStage] = useState(() => stageAt(pub));
  const running = pub.phase === 'show' || pub.phase === 'reveal';

  useEffect(() => {
    const update = () => {
      const next = stageAt(pub);
      setStage((now) => (same(now, next) ? now : next));
    };
    update();
    if (!running) return;
    const timer = setInterval(update, TICK_MS);
    return () => clearInterval(timer);
  }, [pub, running]);

  const heard = useRef(stage);
  useEffect(() => {
    const before = heard.current;
    heard.current = stage;
    if (!running || !audible) return;
    if (stage.hung > before.hung) soundEngine.playSfx('cardSlide');
    if (stage.votes > before.votes) soundEngine.playSfx('tick');
    if (stage.owners > before.owners) soundEngine.playSfx('cardFlip');
    if (stage.answered && !before.answered) soundEngine.playSfx('chipClink');
  }, [stage, running, audible]);

  // The effect above runs after paint; never show an older stage together with a newer phase.
  return running ? stage : stageAt(pub);
}
