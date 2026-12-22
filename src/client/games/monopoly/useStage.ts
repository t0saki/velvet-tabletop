import { useEffect, useRef, useState } from 'react';
import {
  MONOPOLY_MOTION,
  MONOPOLY_TILES,
  rollMs,
  type MonopolyPublicState,
} from '../../../shared/types/monopoly.js';
import { soundEngine } from '../../audio/soundEngine.js';

const TICK_MS = 50;
/** The dice stop a little before the piece sets off. */
const TUMBLE_MS = 650;

export interface Stage {
  /**
   * The facts to show. While a throw is being played out this is still the state before it,
   * so nobody reads the result before the piece has arrived.
   */
  shown: MonopolyPublicState;
  /** Where the pieces stand at this moment. */
  positions: Record<string, number>;
  dice: [number, number] | null;
  motion: 'dice' | 'walk' | 'card' | null;
}

const spin = (tick: number, offset: number) => ((tick * 7 + offset * 3) % 6) + 1;

export function useStage(pub: MonopolyPublicState, audible: boolean): Stage {
  const seq = pub.roll?.seq ?? 0;
  const latest = useRef(pub);
  // Joining in the middle of a throw shows the result right away.
  const [run, setRun] = useState({ seq, before: pub, startedAt: 0 });
  const [elapsed, setElapsed] = useState(Infinity);
  if (run.seq !== seq) {
    setRun({ seq, before: latest.current, startedAt: performance.now() });
    setElapsed(0);
  }
  useEffect(() => {
    latest.current = pub;
  }, [pub]);

  const total = pub.roll ? rollMs(pub.roll) : 0;
  useEffect(() => {
    if (run.startedAt === 0) return;
    const timer = setInterval(() => {
      const now = performance.now() - run.startedAt;
      setElapsed(now < total ? now : Infinity);
      if (now >= total) clearInterval(timer);
    }, TICK_MS);
    return () => clearInterval(timer);
  }, [run, total]);

  const moving = pub.roll !== null && pub.phase !== 'game_over' && elapsed < total;
  const wasMoving = useRef(false);
  useEffect(() => {
    const landed = wasMoving.current && !moving;
    wasMoving.current = moving;
    if (!landed || !audible) return;
    const kinds = new Set(pub.log.filter((e) => e.rollSeq === seq).map((e) => e.kind));
    if (kinds.has('jackpot')) soundEngine.playSfx('cashRegister');
    else if (kinds.has('jailed') || kinds.has('auction')) soundEngine.playSfx('gavelBang');
    else if (kinds.has('rent') || kinds.has('tax')) soundEngine.playSfx('chipClink');
  }, [moving, audible, pub, seq]);

  const positions = Object.fromEntries(pub.players.map((p) => [p.playerId, p.position]));
  if (!moving || !pub.roll) {
    return { shown: pub, positions, dice: pub.roll?.dice ?? null, motion: null };
  }
  const { playerId, from, steps, dice } = pub.roll;
  const { diceMs, stepMs } = MONOPOLY_MOTION;
  const walked = Math.max(0, Math.min(steps, Math.floor((elapsed - diceMs) / stepMs)));
  positions[playerId] = (from + walked) % MONOPOLY_TILES.length;
  const tick = Math.floor(elapsed / 90);
  return {
    shown: run.before,
    positions,
    dice: elapsed < TUMBLE_MS ? [spin(tick, 1), spin(tick, 2)] : dice,
    motion: elapsed < diceMs ? 'dice' : elapsed < diceMs + steps * stepMs ? 'walk' : 'card',
  };
}
