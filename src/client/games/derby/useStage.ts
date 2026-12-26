import { useEffect, useReducer, useRef } from 'react';
import {
  DERBY_FINISH,
  DERBY_LINEUP,
  DERBY_SPACES,
  finaleTimeline,
  legTimeline,
  moveMs,
  moveSteps,
  placeGroup,
  DERBY_MOTION,
  type DerbyFinaleStep,
  type DerbyPublicState,
  type DerbyReveal,
  type DerbyTortoise,
  type DerbyTrack,
} from '../../../shared/types/derby.js';
import { soundEngine, type SfxName } from '../../audio/soundEngine.js';
import { remainingMs } from '../../lib/clock.js';

const TICK_MS = 50;

export interface Stage {
  /** How many beats of the running phase have passed: places taken, steps or payouts shown. */
  beat: number;
  /** Where the tortoises are to be seen right now. */
  track: DerbyTrack;
  /** What everybody owns, as far as it has been shown. */
  coins: Record<string, number>;
  die: 'hidden' | 'rolling' | 'shown';
  /** The moving group stands on somebody's board at this moment. */
  onBoard: boolean;
  /** While the bets on the race are opened: which pile, and how many bets lie open in all. */
  finale: Pick<DerbyFinaleStep, 'pile' | 'opened'> | null;
}

/** The moments at which something happens in the running phase, and its length. */
function scriptOf(pub: DerbyPublicState): { beats: number[]; totalMs: number } {
  switch (pub.phase) {
    case 'lineup': {
      const { leadMs, stepMs, totalMs } = DERBY_LINEUP;
      return { beats: pub.lineup.map((_, i) => leadMs + i * stepMs), totalMs };
    }
    case 'moving':
      return { beats: [DERBY_MOTION.rollMs, ...moveSteps(pub.move!).map((s) => s.atMs)], totalMs: moveMs(pub.move!) };
    case 'leg_end': {
      const { leadMs, stepMs, totalMs } = legTimeline(pub.legResult!);
      return { beats: pub.legResult!.payouts.map((_, i) => leadMs + i * stepMs), totalMs };
    }
    case 'finale': {
      const { steps, totalMs } = finaleTimeline(pub.finale!);
      return { beats: steps.map((s) => s.atMs), totalMs };
    }
    default:
      return { beats: [], totalMs: 0 };
  }
}

function beatOf(pub: DerbyPublicState): number {
  const { beats, totalMs } = scriptOf(pub);
  if (beats.length === 0 || !pub.phaseDeadline) return beats.length;
  const elapsed = totalMs - remainingMs(pub.phaseDeadline);
  return beats.filter((at) => at <= elapsed).length;
}

function stageAt(pub: DerbyPublicState, beat: number): Stage {
  const still: Stage = { beat, track: pub.track, coins: pub.coins, die: 'hidden', onBoard: false, finale: null };
  switch (pub.phase) {
    case 'lineup': {
      const here = new Set<DerbyTortoise>(pub.lineup.slice(0, beat).map((d) => d.tortoise));
      return { ...still, track: pub.track.map((stack) => stack.filter((t) => here.has(t))) };
    }
    case 'moving': {
      const { group, board, playerId } = pub.move!;
      const steps = moveSteps(pub.move!);
      const step = steps[beat - 2];
      const coins = { ...pub.coins };
      if (beat > 0) coins[playerId] += 1;
      if (board && beat >= steps.length) coins[board.playerId] += 1;
      return {
        ...still,
        track: step ? placeGroup(pub.track, group, step.space, step.under) : pub.track,
        coins,
        die: beat === 0 ? 'rolling' : 'shown',
        onBoard: board !== null && beat === steps.length,
      };
    }
    case 'leg_end': {
      const paid = pub.legResult!.payouts.slice(0, beat).map((p) => [p.playerId, p.coins]);
      return { ...still, coins: { ...pub.coins, ...Object.fromEntries(paid) } };
    }
    case 'finale': {
      const finale = finaleTimeline(pub.finale!).steps[Math.max(0, beat - 1)];
      const paid = pub.finale!.slice(0, finale.opened).map((r) => [r.playerId, r.coins]);
      return { ...still, coins: { ...pub.coins, ...Object.fromEntries(paid) }, finale };
    }
    default:
      return still;
  }
}

/** The bet that was opened last, or null while a new pile is announced. */
export function latestBet(pub: DerbyPublicState, { finale }: Stage): DerbyReveal | null {
  const bet = finale && pub.finale![finale.opened - 1];
  return bet?.pile === finale?.pile ? (bet ?? null) : null;
}

function soundOf(pub: DerbyPublicState, stage: Stage): SfxName | null {
  switch (pub.phase) {
    case 'lineup':
      return 'cardSlide';
    case 'moving':
      if (stage.onBoard) return 'chipClink';
      return stage.beat > 1 ? 'tick' : null;
    case 'leg_end':
      return pub.legResult!.payouts[stage.beat - 1].gain > 0 ? 'chipClink' : 'tick';
    case 'finale': {
      const bet = latestBet(pub, stage);
      return bet && (bet.gain > 0 ? 'cashRegister' : 'cardFlip');
    }
    default:
      return null;
  }
}

/**
 * Follows the server's clock: every screen shows the same step at the same moment, a pause holds
 * it, a screen that reconnects joins in the middle, and other updates do not start it again.
 */
export function useStage(pub: DerbyPublicState, audible: boolean): Stage {
  const [, redraw] = useReducer((n: number) => n + 1, 0);
  const beat = beatOf(pub);
  const stage = stageAt(pub, beat);
  const scene = `${pub.phase}-${pub.leg}-${pub.turn}`;
  const seen = useRef({ scene, beat });

  useEffect(() => {
    const before = seen.current;
    seen.current = { scene, beat };
    const isNew = before.scene === scene && beat > before.beat;
    const sound = isNew && audible ? soundOf(pub, stage) : null;
    if (sound) soundEngine.playSfx(sound);
  });

  useEffect(() => {
    if (scriptOf(pub).beats.length === 0) return;
    const timer = setInterval(() => {
      if (beatOf(pub) !== seen.current.beat) redraw();
    }, TICK_MS);
    return () => clearInterval(timer);
  }, [pub]);

  return stage;
}

/** A place for the die and for short news: a column of the lower lane, and whether above the upper lane. */
export interface FreeSpot {
  column: number;
  isAbove: boolean;
}

const SPOTS: FreeSpot[] = [
  ...[4.5, 6.5, 2.5].map((column) => ({ column, isAbove: false })),
  ...[4.5, 6.5, 2.5].map((column) => ({ column, isAbove: true })),
];

/** Where nothing higher than one tortoise stands or walks: between the lanes if possible, else above them. */
export function freeSpot({ phase, track, move }: Pick<DerbyPublicState, 'phase' | 'track' | 'move'>): FreeSpot {
  if (phase === 'lineup') return { column: 5.5, isAbove: false };
  const front = track.findLastIndex((stack) => stack.length > 0);
  const height = (space: number) => {
    if (space < 1 || space > DERBY_SPACES) return 0;
    const passes = move && space >= move.from && space <= move.landed + 1;
    const stack = track[space].length + (passes ? move.group.length : 0);
    // Above the leader there is a sign that says so.
    return stack > 0 && space >= front ? stack + 1 : stack;
  };
  const crowd = ({ column, isAbove }: FreeSpot) =>
    Math.max(...[-1.5, -0.5, 0.5, 1.5].map((d) => height(isAbove ? DERBY_FINISH - column - d : column + d)));
  return SPOTS.find((spot) => crowd(spot) <= 1) ?? SPOTS.reduce((best, spot) => (crowd(spot) < crowd(best) ? spot : best));
}
