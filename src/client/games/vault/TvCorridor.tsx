import React from 'react';
import type { LocalizedText } from '../../../shared/types/common.js';
import {
  VAULT_DANGERS,
  VAULT_DOORS,
  cardsOfDanger,
  dangersMet,
  doorsLeft,
  gemsOnFloor,
  relicsOnFloor,
  type VaultCollapse,
  type VaultDanger,
  type VaultFind,
  type VaultPublicState,
  type VaultRoom,
  type VaultTurn,
} from '../../../shared/types/vault.js';
import { useI18n } from '../../i18n/useI18n.js';
import type { SeatOf } from '../../ui/useSeats.js';
import { Explorers } from './Explorers.js';
import { DangerGlyph, FindPicture, GemIcon, RelicIcon, VaultDoor, WayOut } from './look.js';
import { DANGER, T, findDetail, findText, isWayOut, riskPercent, turnDetail } from './text.js';

/** The vault: the rooms so far, the one everybody stands in, and the next door. */
export const TvCorridor: React.FC<{ pub: VaultPublicState; turned: boolean; seatOf: SeatOf }> = ({
  pub,
  turned,
  seatOf,
}) => {
  const { pick } = useI18n();
  const struck = pub.phase === 'collapse';
  const current = pub.rooms.at(-1);

  return (
    <div className="flex min-h-0 min-w-0 flex-col gap-4">
      <div
        className={`velvet-panel relative flex min-h-0 flex-1 overflow-hidden ${struck ? '!border-rose-400/70' : ''}`}
        style={struck ? { animation: 'vault-quake 600ms ease-out both' } : undefined}
      >
        <img
          src="/images/stage-vault.webp"
          alt=""
          onError={(e) => {
            e.currentTarget.style.visibility = 'hidden';
          }}
          className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-300 ${struck ? 'opacity-10' : 'opacity-55'}`}
        />
        <div className="relative flex min-w-0 flex-1 flex-col">
          {(current || pub.expedition > 1) && <Trail pub={pub} />}
          <div className="flex min-h-0 flex-1 flex-col gap-3 px-4 pt-4 pb-3">
            <div className="relative flex min-h-0 flex-1 items-center justify-center" style={{ containerType: 'size' }}>
              {current ? (
                <Find key={pub.rooms.length} pub={pub} room={current} turned={turned} />
              ) : (
                <BeforeTheFirstDoor pub={pub} />
              )}
            </div>
            <Explorers pub={pub} turned={turned} seatOf={seatOf} />
          </div>
          {pub.collapse && <Swarm danger={pub.collapse.danger} />}
        </div>
        {!struck && <NextDoor pub={pub} />}
      </div>
      <div className="flex h-24 shrink-0 gap-4">
        <Dangers pub={pub} />
        <div className="velvet-panel flex w-46 flex-col justify-center rounded-3xl px-4">
          <p className="text-base text-slate-300">{pick(T.floor)}</p>
          <p className="flex items-center gap-2">
            <GemIcon className="h-7 w-7" />
            <span className="title-display text-4xl leading-none text-ivory tabular-nums">{gemsOnFloor(pub.rooms)}</span>
            {relicsOnFloor(pub.rooms).map((worth) => (
              <RelicIcon key={worth} className="h-8 w-8" />
            ))}
          </p>
        </div>
      </div>
    </div>
  );
};

/** The way through the vault: the rooms so far with what still lies there, closed doors, and the way out. */
const Trail: React.FC<{ pub: VaultPublicState }> = ({ pub }) => {
  const { pick } = useI18n();
  const out = isWayOut(pub);
  const isNext = (closed: number) => closed === 0 && pub.phase === 'door';
  return (
    <ol className="relative flex h-24 shrink-0 items-start justify-between gap-2 border-b border-gold/20 bg-black/50 px-4 pt-3">
      {pub.rooms.map((room, i) => (
        <OpenRoom key={i} room={room} isCurrent={i === pub.rooms.length - 1} collapse={pub.collapse} />
      ))}
      {Array.from({ length: doorsLeft(pub.rooms) }, (_, i) => (
        <li
          key={VAULT_DOORS - i}
          aria-label={pick(T.closed)}
          className={`${STAGE} transition-opacity duration-300 ${pub.collapse ? 'opacity-30' : isNext(i) ? '' : 'opacity-60'}`}
        >
          <VaultDoor opening={isNext(i)} className="h-15" />
        </li>
      ))}
      <li className={`${STAGE} transition-opacity duration-300 ${out ? '' : pub.collapse ? 'opacity-30' : 'opacity-80'}`}>
        <WayOut className="h-13" />
        <span className="text-base leading-6 whitespace-nowrap text-gold-soft">{pick(T.wayOut)}</span>
      </li>
    </ol>
  );
};

const STAGE = 'flex w-13 flex-col items-center';

const OpenRoom: React.FC<{ room: VaultRoom; isCurrent: boolean; collapse: VaultCollapse | null }> = ({
  room: { find, floor, relicTo },
  isCurrent,
  collapse,
}) => {
  const isDanger = find.kind === 'danger';
  const struck = isDanger && find.danger === collapse?.danger;
  const look = isDanger ? (isCurrent ? 'border-rose-400' : 'border-rose-400/80') : isCurrent ? 'border-gold' : 'border-white/20';
  return (
    <li className={`${STAGE} transition-opacity duration-300 ${collapse && !struck ? 'opacity-30' : ''}`}>
      <FindPicture
        find={find}
        className={`h-13 w-13 animate-card-deal rounded-t-full rounded-b-lg border-2 ${look} ${relicTo ? 'grayscale' : ''}`}
      />
      <span className="flex h-6 items-center gap-0.5 text-base font-bold text-ivory tabular-nums">
        {floor > 0 && (
          <>
            <GemIcon className="h-4 w-4" />
            {floor}
          </>
        )}
        {find.kind === 'relic' && !relicTo && <RelicIcon className="h-5 w-5" />}
      </span>
    </li>
  );
};

/** What was behind the door; once the choices are open, what they came to. */
const Find: React.FC<{ pub: VaultPublicState; room: VaultRoom; turned: boolean }> = ({ pub, room, turned }) => {
  const { pick } = useI18n();
  const struck = pub.phase === 'collapse';
  // Everybody looks at the door now, or at the people who are about to show their choice.
  const dimmed = pub.phase === 'door' || (pub.phase === 'turn' && !turned && !isWayOut(pub));
  return (
    <div className={`transition-opacity duration-300 ${dimmed ? 'opacity-35' : ''}`}>
      <div
        className="flex max-w-full items-center justify-center gap-6"
        style={{ animation: 'vault-open 480ms cubic-bezier(0.22, 1, 0.36, 1) both' }}
      >
        <FindPicture
          find={turned ? outcomePicture(pub.turn!, pub.rooms, room.find) : room.find}
          className={`w-[min(14rem,40cqw,100cqh)] rounded-3xl border-2 ${
            room.find.kind === 'danger' && !turned ? 'border-rose-400' : 'border-gold/50'
          } ${struck ? 'shadow-[0_0_4rem_rgb(225_29_72/0.6)]' : ''}`}
        />
        <div className="min-w-0 max-w-96 break-keep">
          {turned ? (
            <p className="title-display text-3xl leading-snug text-balance text-ivory">{pick(turnDetail(pub.turn!, pub.rooms))}</p>
          ) : (
            <>
              <p className="title-display text-4xl leading-tight text-ivory">{pick(findText(room))}</p>
              <p className="mt-2 text-xl leading-snug text-balance text-slate-100">
                {pick(struck ? T.allLost : findDetail(room, pub))}
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

/** The picture for what the choices came to: the relic that was at stake, or the gems carried out. */
function outcomePicture({ homeIds, relics }: VaultTurn, rooms: readonly VaultRoom[], found: VaultFind): VaultFind {
  if (homeIds.length === 0) return found;
  const [relic] = [...relics, ...relicsOnFloor(rooms)];
  return relic === undefined ? { kind: 'gems', value: 0 } : { kind: 'relic', value: relic };
}

/** The rules that matter, before the very first door; after that, what is new. */
const BeforeTheFirstDoor: React.FC<{ pub: VaultPublicState }> = ({ pub }) => {
  const { pick } = useI18n();
  if (pub.expedition > 1) {
    return (
      <div className="flex h-full items-center justify-center gap-6">
        <FindPicture find={{ kind: 'relic', value: 0 }} className="h-full max-h-48 rounded-3xl" />
        <p className="title-display max-w-72 text-3xl leading-snug text-gold-soft">{pick(T.newRelic(pub))}</p>
      </div>
    );
  }
  const picture = 'min-h-0 max-h-36 flex-1 rounded-3xl';
  const hints: [LocalizedText, React.ReactNode][] = [
    [T.hints.gems, <FindPicture find={{ kind: 'gems', value: 0 }} className={picture} />],
    [T.hints.danger, <FindPicture find={{ kind: 'danger', danger: 'snakes' }} className={picture} />],
    [T.hints.relic, <FindPicture find={{ kind: 'relic', value: 0 }} className={picture} />],
    [T.hints.wayOut, <WayOut className={picture} />],
  ];
  return (
    <ul className="grid h-full w-full grid-cols-4 gap-5">
      {hints.map(([text, image]) => (
        <li key={text.en} className="flex min-h-0 flex-col items-center gap-2.5 text-center">
          {image}
          <p className="h-19 text-lg leading-snug text-balance break-keep text-ivory">{pick(text)}</p>
        </li>
      ))}
    </ul>
  );
};

const NextDoor: React.FC<{ pub: VaultPublicState }> = ({ pub }) => {
  const { pick } = useI18n();
  const opening = pub.phase === 'door';
  const percent = riskPercent(pub);
  const frame = 'relative flex w-56 shrink-0 flex-col items-center justify-end gap-2 border-l border-gold/20 bg-black/55 px-3 pt-4 pb-3';
  if (isWayOut(pub)) {
    return (
      <div className={frame}>
        <p className="title-display text-4xl text-gold-soft">{pick(T.wayOut)}</p>
        <WayOut className="min-h-0 w-full flex-1 animate-card-deal" />
      </div>
    );
  }
  const isLast = doorsLeft(pub.rooms) === 1;
  return (
    <div className={frame}>
      <p className={`text-xl ${isLast ? 'font-bold text-gold-soft' : 'text-slate-200'}`}>{pick(isLast ? T.lastDoor : T.nextDoor)}</p>
      {pub.showRisk && (
        <p className="text-center leading-none">
          {percent > 0 && <span className="title-display text-6xl text-rose-200 tabular-nums">{percent}%</span>}
          <span className="mt-1.5 block text-xl text-slate-200">{pick(percent > 0 ? T.chance : T.noDangerYet)}</span>
        </p>
      )}
      <VaultDoor opening={opening} className="min-h-0 w-full flex-1" />
    </div>
  );
};

const Dangers: React.FC<{ pub: VaultPublicState }> = ({ pub }) => {
  const { pick } = useI18n();
  const met = dangersMet(pub.rooms);
  return (
    <ul className="grid min-w-0 flex-1 grid-cols-5 gap-2.5">
      {VAULT_DANGERS.map((danger) => {
        const seen = met.includes(danger);
        const left = cardsOfDanger(danger, pub.removed) - (seen ? 1 : 0);
        const look = !seen
          ? 'border-white/10 bg-panel/80 text-slate-400'
          : left > 0
            ? 'border-rose-400 bg-rose-950/85 text-rose-100'
            : 'border-white/40 bg-panel/80 text-slate-200';
        return (
          <li key={danger} className={`flex items-center gap-1.5 rounded-2xl border-2 px-2 ${look}`}>
            <DangerGlyph danger={danger} className="h-8.5 w-8.5" />
            <div className="min-w-0">
              <p className="truncate text-base leading-tight font-bold">{pick(DANGER[danger])}</p>
              <p className="text-base leading-tight whitespace-nowrap">{pick(T.hiding(left))}</p>
            </div>
          </li>
        );
      })}
    </ul>
  );
};

/** Where the danger comes down on them: [left %, width rem, fall rem, turn, delay ms]. */
const SWARM = [
  [4, 7, 20, 40, 60],
  [20, 4.5, 24, -70, 300],
  [33, 8, 19, 25, 180],
  [52, 5, 23, -35, 380],
  [66, 9, 18, 45, 0],
  [86, 6, 22, -50, 240],
] as const;

const Swarm: React.FC<{ danger: VaultDanger }> = ({ danger }) => (
  <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden text-rose-800">
    {SWARM.map(([left, size, fall, spin, delay]) => (
      <span
        key={left}
        className="absolute top-0"
        style={{
          left: `${left}%`,
          width: `${size}rem`,
          ['--fall' as string]: `${fall}rem`,
          ['--spin' as string]: `${spin}deg`,
          animation: `vault-swarm 1100ms cubic-bezier(0.4, 0, 0.9, 0.7) ${delay}ms both`,
        }}
      >
        <DangerGlyph danger={danger} className="h-auto w-full" />
      </span>
    ))}
  </div>
);
