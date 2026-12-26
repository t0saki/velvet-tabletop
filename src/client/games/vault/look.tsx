import React, { useEffect, useState } from 'react';
import type { VaultDanger, VaultFind } from '../../../shared/types/vault.js';

/** Keyframes of this game. React puts the sheet into the page once, however often it is rendered. */
export const VaultMotion: React.FC = () => (
  <style href="vault-motion" precedence="default">
    {`
@keyframes vault-rattle {
  0%, 100% { transform: translate(0, 0) rotate(0); }
  15% { transform: translate(-1.2%, 0.4%) rotate(-0.5deg); }
  35% { transform: translate(1.4%, -0.4%) rotate(0.6deg); }
  55% { transform: translate(-1.6%, 0) rotate(-0.7deg); }
  75% { transform: translate(1.8%, 0.5%) rotate(0.7deg); }
}
@keyframes vault-light { from { opacity: 0.15; } to { opacity: 1; } }
@keyframes vault-open {
  0% { opacity: 0; transform: scale(0.72); filter: brightness(2.6); }
  60% { opacity: 1; transform: scale(1.06); filter: brightness(1.25); }
  100% { opacity: 1; transform: scale(1); filter: none; }
}
@keyframes vault-quake {
  0%, 100% { transform: translate(0, 0); }
  10%, 50% { transform: translate(-0.35rem, 0.2rem); }
  30%, 70% { transform: translate(0.4rem, -0.2rem); }
  85% { transform: translate(-0.15rem, 0.1rem); }
}
@keyframes vault-swarm {
  0% { transform: translateY(-110%) rotate(0); opacity: 0; }
  15%, 65% { opacity: 1; }
  100% { transform: translateY(var(--fall)) rotate(var(--spin)); opacity: 0; }
}
@keyframes vault-scatter {
  0% { transform: translate(-50%, 0) scale(1); opacity: 1; }
  100% { transform: translate(calc(-50% + var(--dx)), var(--dy)) rotate(var(--spin)) scale(0.7); opacity: 0; }
}`}
  </style>
);

export const GemIcon: React.FC<{ className?: string }> = ({ className = 'h-5 w-5' }) => (
  <svg viewBox="0 0 24 24" className={`shrink-0 ${className}`} aria-hidden>
    <path d="M6.5 3.5h11L22 9.5 12 21.5 2 9.5Z" fill="#2f8a72" stroke="#0d1f1b" strokeWidth="1.2" strokeLinejoin="round" />
    <path d="M6.5 3.5 8.4 9.5H2Z M17.5 3.5 15.6 9.5H22Z" fill="#54b394" />
    <path d="M6.5 3.5h11L15.6 9.5H8.4Z" fill="#a9e3cd" />
    <path d="M8.4 9.5h7.2L12 21.5Z" fill="#3fa384" />
  </svg>
);

export const RelicIcon: React.FC<{ className?: string }> = ({ className = 'h-5 w-5' }) => (
  <svg viewBox="0 0 24 24" className={`shrink-0 ${className}`} aria-hidden>
    <path d="M4.5 8 5.5 2.8h13L19.5 8Z" fill="#c4932b" stroke="#2a1c0c" strokeWidth="1.1" strokeLinejoin="round" />
    <path d="M6 8h12v6.5c0 4-3 7-6 7s-6-3-6-7Z" fill="#e7c85b" stroke="#2a1c0c" strokeWidth="1.1" strokeLinejoin="round" />
    <path d="M8 11.8q1.4-1.2 2.8 0M13.2 11.8q1.4-1.2 2.8 0M12 12v3.6M10 18.2h4" fill="none" stroke="#2a1c0c" strokeWidth="1.2" strokeLinecap="round" />
  </svg>
);

/** Lines cut into a figure take the colour of what is behind it: --glyph-gap. */
const GLYPHS: Record<VaultDanger, React.ReactNode> = {
  snakes: (
    <>
      <path d="M5 20.5c5 1.4 11 .6 11-2.8 0-3.6-8.5-2.6-8.5-6.4 0-2.6 3-3.6 6-3.3" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" />
      <path d="M12.6 5.2c3-1.6 6.6-.6 7.4 2-1 2.4-4.6 3.4-7.4 2.2Z" fill="currentColor" />
      <path d="M20 7.2l2.4-.8M20 7.2l2.2 1.2" stroke="currentColor" strokeWidth="1" strokeLinecap="round" />
    </>
  ),
  spiders: (
    <>
      <path d="M12 1.5v6" stroke="currentColor" strokeWidth="1.1" />
      <ellipse cx="12" cy="15" rx="4" ry="4.8" fill="currentColor" />
      <circle cx="12" cy="8.6" r="2.4" fill="currentColor" />
      <path
        d="M9.6 10 5.4 7.6 3.4 3.8M9 12.4 4 11.6 1.6 8.8M8.4 15 4 16.6 2.2 20.2M9.4 17.8 6.6 20.2 6.4 22.8M14.4 10l4.2-2.4 2-3.8M15 12.4l5-.8 2.4-2.8M15.6 15l4.4 1.6 1.8 3.6M14.6 17.8l2.8 2.4.2 2.6"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </>
  ),
  rocks: (
    <>
      <path d="M8.2 5.2 15 3.6l5 4.6.6 6.4-4.4 5-7.6.4L3.8 15l.6-6Z" fill="currentColor" />
      <path d="M15 3.8 12 9.4l3.4 4.2L12.6 20M12 9.4 4.8 9.8M15.4 13.6l5-.4" fill="none" stroke="var(--glyph-gap,var(--color-ink))" strokeWidth="1.2" />
    </>
  ),
  fire: (
    <path
      d="M12.4 1.8c.8 4-4.8 6-5.6 11-.7 4.4 2 8.8 5.6 8.8s6.4-3.2 6-7.8c-.2-2.8-1.6-4.4-2.6-6-.2 1.6-.8 2.6-1.8 3.2.4-3.6-.2-7-1.6-9.2Zm-.2 11.4c1.8 1.6 2.6 2.8 2.4 4.6-.2 1.4-1.2 2.4-2.4 2.4s-2.4-1-2.4-2.6c0-1.8 1.4-2.6 2.4-4.4Z"
      fill="currentColor"
      fillRule="evenodd"
    />
  ),
  mummy: (
    <>
      <path d="M12 1.8c4.4 0 6.8 3.2 6.8 7.6 0 5.6-2.6 12.8-6.8 12.8S5.2 15 5.2 9.4C5.2 5 7.6 1.8 12 1.8Z" fill="currentColor" />
      <path d="M5.6 7.2 18 4.6M5.4 12.6l13.2-1.4M6.4 16.6l11-2.4M8.4 20l7.4-2.6" stroke="var(--glyph-gap,var(--color-ink))" strokeWidth="1.1" />
      <path d="M7.6 9.6h3.6M13.4 9h3.4" stroke="var(--glyph-gap,var(--color-ink))" strokeWidth="2.2" strokeLinecap="round" />
    </>
  ),
};

export const DangerGlyph: React.FC<{ danger: VaultDanger; className?: string }> = ({
  danger,
  className = 'h-6 w-6',
}) => (
  <svg viewBox="0 0 24 24" className={`shrink-0 ${className}`} aria-hidden>
    {GLYPHS[danger]}
  </svg>
);

const pictureOf = (find: VaultFind) => (find.kind === 'danger' ? find.danger : find.kind);

/** Fetches the pictures before the first door opens. */
export function usePictures(): void {
  useEffect(() => {
    for (const name of ['gems', 'relic', 'snakes', 'spiders', 'rocks', 'fire', 'mummy']) {
      new Image().src = `/images/vault/${name}.webp`;
    }
  }, []);
}

/** What was behind a door. Without the painting, a plain emblem in the same colours takes its place. */
export const FindPicture: React.FC<{ find: VaultFind; className: string }> = ({ find, className }) => {
  const name = pictureOf(find);
  const [missing, setMissing] = useState(false);
  return (
    <span className={`relative block aspect-square shrink-0 overflow-hidden bg-cover-ink ${className}`}>
      {missing ? (
        <span
          className={`absolute inset-[14%] flex items-center justify-center rounded-full ${
            find.kind === 'danger' ? 'bg-amber-600 text-ink [--glyph-gap:var(--color-amber-600)]' : find.kind === 'relic' ? 'bg-rose-900' : 'bg-ivory/90'
          }`}
        >
          {find.kind === 'danger' ? (
            <DangerGlyph danger={find.danger} className="h-3/5 w-3/5" />
          ) : find.kind === 'relic' ? (
            <RelicIcon className="h-3/5 w-3/5" />
          ) : (
            <GemIcon className="h-3/5 w-3/5" />
          )}
        </span>
      ) : (
        <img
          src={`/images/vault/${name}.webp`}
          alt=""
          onError={() => setMissing(true)}
          className="h-full w-full object-cover"
        />
      )}
    </span>
  );
};

/** The stone arch that every door of the vault stands in. */
const Arch: React.FC = () => (
  <>
    <path d="M4 140V52C4 24 24 4 50 4s46 20 46 48v88Z" fill="#23303a" stroke="var(--color-gold)" strokeOpacity="0.55" strokeWidth="1.4" />
    <path
      d="M4 74h12M4 98h12M4 122h12M84 74h12M84 98h12M84 122h12M8 38l12 6M22 17l8 11M50 4v12M78 17l-8 11M92 38l-12 6"
      stroke="var(--color-ink)"
      strokeWidth="1.6"
    />
  </>
);

/** The far end of the vault: steps up into the daylight. */
export const WayOut: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg viewBox="0 0 100 140" className={className} aria-hidden>
    <Arch />
    <path d="M16 140V54c0-22 15-38 34-38s34 16 34 38v86Z" fill="#ffd98a" />
    <circle cx="50" cy="62" r="17" fill="#fff3d0" />
    <path d="M50 36v-8M31.6 43.6 26 38M68.4 43.6 74 38M24 62h-6M76 62h6" stroke="#fff3d0" strokeWidth="3" strokeLinecap="round" />
    <path d="M32 86h36v11H32Z" fill="#c4932b" />
    <path d="M27 97h46v13H27Z" fill="#a37420" />
    <path d="M22 110h56v14H22Z" fill="#7d5618" />
    <path d="M16 124h68v16H16Z" fill="#573a12" />
  </svg>
);

/** The next door: oak and iron in a stone arch. While it is about to open, light leaks out. */
export const VaultDoor: React.FC<{ opening?: boolean; className?: string }> = ({ opening = false, className = '' }) => (
  <svg viewBox="0 0 100 140" className={className} aria-hidden>
    <Arch />
    <path d="M16 140V54c0-22 15-38 34-38s34 16 34 38v86Z" fill={opening ? '#ffd98a' : 'var(--color-ink)'} />
    <g style={opening ? { animation: 'vault-rattle 260ms linear infinite', transformOrigin: '50% 100%' } : undefined}>
      <path d="M18.5 140V55c0-20 13-35 30.7-36.4V140Z" fill="#7c2f22" />
      <path d="M81.5 140V55c0-20-13-35-30.7-36.4V140Z" fill="#6c281d" />
      <path d="M28.7 140V31M39 140V22.4M61 140V22.4M71.3 140V31" stroke="#3d150f" strokeWidth="1.4" />
      <path d="M18.5 60h30.7v8H18.5ZM50.8 60h30.7v8H50.8ZM18.5 112h30.7v8H18.5ZM50.8 112h30.7v8H50.8Z" fill="#1b2229" />
      {[23, 34, 45, 55, 66, 77].flatMap((x) => [64, 116].map((y) => <circle key={`${x}-${y}`} cx={x} cy={y} r="1.5" fill="var(--color-gold)" />))}
      <circle cx="43.5" cy="90" r="4" fill="none" stroke="var(--color-gold)" strokeWidth="2" />
      <circle cx="56.5" cy="90" r="4" fill="none" stroke="var(--color-gold)" strokeWidth="2" />
    </g>
    {opening && (
      <path
        d="M49.2 18h1.6v122h-1.6Z"
        fill="#fff3d0"
        stroke="#ffd98a"
        strokeWidth="3"
        style={{ animation: 'vault-light 1.4s ease-in both' }}
      />
    )}
  </svg>
);
