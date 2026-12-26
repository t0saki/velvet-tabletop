import React, { useEffect, useId, useState } from 'react';
import { KAIJU_FACES, type KaijuBeat, type KaijuFace, type KaijuPublicState } from '../../../shared/types/kaiju.js';
import type { LocalizedText } from '../../../shared/types/common.js';
import { useI18n } from '../../i18n/useI18n.js';
import { LAND, TUMBLE, landingDelay } from './motion.js';

export const FACE_NAMES: Record<KaijuFace, LocalizedText> = {
  1: { zh: '1', en: '1' },
  2: { zh: '2', en: '2' },
  3: { zh: '3', en: '3' },
  claw: { zh: '爪', en: 'Claw' },
  heart: { zh: '心', en: 'Heart' },
  bolt: { zh: '电', en: 'Energy' },
};

const CLAWS =
  'M24 20 Q44 44 33 82 Q24 54 24 20Z M46 16 Q66 46 52 88 Q43 54 46 16Z M69 20 Q87 46 72 80 Q65 52 69 20Z';

/** Three fresh scratches across whatever was hit. */
export const ClawMarks: React.FC<{ className: string; style?: React.CSSProperties }> = (props) => (
  <svg viewBox="15 10 72 84" preserveAspectRatio="none" aria-hidden {...props}>
    <path d={CLAWS} fill="#c8203c" stroke="var(--color-paper)" strokeWidth="1.6" />
  </svg>
);

const SYMBOLS: Record<'claw' | 'heart' | 'bolt', React.ReactNode> = {
  claw: <path d={CLAWS} fill="#a3182f" />,
  heart: <path d="M50 82 C18 58 18 24 38 24 Q48 24 50 37 Q52 24 62 24 C82 24 82 58 50 82Z" fill="#c2506b" />,
  bolt: <path d="M58 13 L25 56 L46 56 L40 88 L75 43 L54 43Z" fill="#1f7a78" />,
};

/** An ivory die, or an empty one to fill. */
export const Die: React.FC<{ face: KaijuFace; className?: string }> = ({ face, className = 'h-8 w-8' }) => {
  const id = useId();
  const { pick } = useI18n();
  return (
    <svg viewBox="0 0 100 100" className={`shrink-0 ${className}`} role="img" aria-label={pick(FACE_NAMES[face])}>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0.6" y2="1">
          <stop offset="0" stopColor="var(--color-paper)" />
          <stop offset="1" stopColor="#d9c9a3" />
        </linearGradient>
      </defs>
      <rect x="3" y="3" width="94" height="94" rx="20" fill={`url(#${id})`} stroke="#8f7a4a" strokeWidth="2" />
      {typeof face === 'number' ? (
        <text x="50" y="75" textAnchor="middle" fontSize="72" fontWeight="700" fontFamily="var(--font-display)" fill="#2a1c0c">
          {face}
        </text>
      ) : (
        SYMBOLS[face]
      )}
    </svg>
  );
};

const SPIN_MS = 90;

/** A die in the air: the result is not known to anybody yet. */
const FlyingDie: React.FC<{ index: number; className?: string }> = ({ index, className }) => {
  const [step, setStep] = useState(index * 2);
  useEffect(() => {
    const timer = setInterval(() => setStep((n) => n + 1), SPIN_MS + index * 7);
    return () => clearInterval(timer);
  }, [index]);
  return (
    <span className="block" style={{ animation: TUMBLE(index) }}>
      <Die face={KAIJU_FACES[(step * 5) % KAIJU_FACES.length]} className={className} />
    </span>
  );
};

/** A die in the air or on the table. One that has been in the air takes its turn to come to rest. */
export const AnyDie: React.FC<{ face: KaijuFace | null; index: number; className?: string }> = ({ face, index, className }) => {
  const flying = face === null;
  const [motion, setMotion] = useState<'still' | 'flying' | 'landed'>(flying ? 'flying' : 'still');
  useEffect(() => {
    if (flying) {
      setMotion('flying');
      return;
    }
    const timer = setTimeout(() => setMotion((was) => (was === 'flying' ? 'landed' : was)), landingDelay(index));
    return () => clearTimeout(timer);
  }, [flying, index]);

  if (face === null || motion === 'flying') return <FlyingDie index={index} className={className} />;
  return (
    <span className="block" style={motion === 'landed' ? { animation: LAND } : undefined}>
      <Die face={face} className={className} />
    </span>
  );
};

/** What the player holds on to only matters until the dice take effect. */
export const showsKept = (pub: KaijuPublicState, i: number): boolean =>
  pub.kept.includes(i) && ['decide', 'rolling', 'landed'].includes(pub.phase);

/** Whether a die is what the current step of the turn is about; the others step back. */
export function dieCounts(face: KaijuFace | null, dice: ReadonlyArray<KaijuFace | null>, beat: KaijuBeat | null): boolean {
  if (face === null || !beat) return true;
  if (beat.kind === 'claws') return face === 'claw';
  if (beat.kind !== 'gain') return true;
  const own = beat.changes[beat.actorId] ?? {};
  if (face === 'bolt') return true;
  if (face === 'heart') return Boolean(own.life);
  return typeof face === 'number' && dice.filter((d) => d === face).length >= 3;
}
