import React from 'react';
import { ArrowLeftRight, Check } from 'lucide-react';
import type { CodewordsPublicState, CodewordsTeam } from '../../../shared/types/codewords.js';
import type { PlayerSeat, RoomPublicState } from '../../../shared/types.js';
import { soundEngine } from '../../audio/soundEngine.js';
import { useI18n } from '../../i18n/useI18n.js';
import { PhonePlay, TvPlay } from '../../ui/PlayLayout.js';
import { Face } from '../../ui/Face.js';
import { useSeats } from '../../ui/useSeats.js';
import type { GameViewProps } from '../viewProps.js';
import { captainRing, CaptainMark, OWNER_LOOK, TEAMS } from './shared.js';

const TEXT = {
  captain: { zh: '队长', en: 'Captain' },
  wantsSwitch: { zh: '想换队', en: 'Wants to switch' },
  ready: { zh: '准备好了', en: 'Ready' },
  waitReady: { zh: '已准备，等其他人', en: 'Ready. Waiting for the others' },
  switchTeam: { zh: '换到对面', en: 'Switch team' },
  cancelSwitch: { zh: '不换了', en: 'Stay here' },
  takeCaptain: { zh: '我来当队长', en: 'Make me captain' },
  passCaptain: { zh: '让别人当队长', en: 'Pass captain on' },
  captainJob: {
    zh: '你是队长：只有你和对方队长看得到词卡的颜色，由你给提示。',
    en: 'You are the captain: only you and the rival captain see the colours. You give the clues.',
  },
  guesserJob: {
    zh: '你来猜：听队长的提示，找出本队的卡。',
    en: 'You guess: listen to your captain’s clue and find your team’s cards together.',
  },
  switchWaits: {
    zh: '对面有人也点「换到对面」，你们就互换。',
    en: 'As soon as someone on the other side also taps “Switch team”, you trade places.',
  },
  autoStart: { zh: '分好队了，都准备好就开始', en: 'Teams are set. We start when everyone is ready' },
  watching: { zh: '等大家准备好', en: 'Waiting for everyone to get ready' },
  tvRules: {
    zh: '队长看得到卡片的颜色，每次说一个词和一个数字。队友找出是哪几张。',
    en: 'Captains see the colours and say one word and a number. Teammates find the cards.',
  },
  tvHeadline: { zh: '看看手机，你在哪一队？', en: 'Look at your phone: which team are you on?' },
};

const TeamList: React.FC<{ pub: CodewordsPublicState; team: CodewordsTeam; room: RoomPublicState; myId?: string }> = ({
  pub,
  team,
  room,
  myId,
}) => {
  const { pick } = useI18n();
  const { seatOf } = useSeats(room);
  const look = OWNER_LOOK[team];
  const { memberIds, captainId } = pub.teams[team];
  return (
    <section className={`min-w-0 rounded-2xl border p-3 ${look.panel}`}>
      <h3 className={`title-display flex items-center gap-1.5 text-lg ${look.text}`}>
        <look.Icon className="h-4 w-4" />
        {pick(look.name)}
      </h3>
      <ul className="mt-2 space-y-2">
        {memberIds.map((id) => (
          <li key={id} className={`flex min-h-9 items-center gap-2 ${id === myId ? 'font-bold text-gold-soft' : ''}`}>
            <Face seat={seatOf(id)} ring={captainRing(id === captainId)} className="h-8 w-8" />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm">{seatOf(id)?.name}</span>
              {id === captainId && (
                <span className="flex items-center gap-1 text-2xs text-gold">
                  <CaptainMark className="h-3 w-3" />
                  {pick(TEXT.captain)}
                </span>
              )}
              {pub.switchIds.includes(id) && (
                <span className="flex items-center gap-1 text-2xs text-slate-300">
                  <ArrowLeftRight className="h-3 w-3 shrink-0" />
                  {pick(TEXT.wantsSwitch)}
                </span>
              )}
            </span>
            {pub.readyIds.includes(id) && <Check aria-label={pick(TEXT.ready)} className="h-4 w-4 shrink-0 text-emerald-400" />}
          </li>
        ))}
      </ul>
    </section>
  );
};

const countReady = (pub: CodewordsPublicState, seats: PlayerSeat[]) => {
  const people = seats.filter((s) => !s.isBot && !s.botTakeover && s.connected);
  return `${people.filter((s) => pub.readyIds.includes(s.id)).length}/${people.length}`;
};

export const PhoneSetup: React.FC<GameViewProps<CodewordsPublicState, { playerId: string }>> = ({
  room,
  pub,
  priv,
  onAction,
}) => {
  const { pick } = useI18n();
  const me = priv?.playerId;
  const myTeam = me && TEAMS.find((team) => pub.teams[team].memberIds.includes(me));
  const send = (action: Record<string, unknown>) => {
    soundEngine.playSfx('buttonTap');
    void onAction(action);
  };

  if (!me || !myTeam) {
    return (
      <PhonePlay prompt={pick(TEXT.watching)} deadline={pub.phaseDeadline} paused={room.status === 'paused'}>
        <div className="grid grid-cols-2 gap-2">
          {TEAMS.map((team) => (
            <TeamList key={team} pub={pub} team={team} room={room} />
          ))}
        </div>
      </PhonePlay>
    );
  }

  const isCaptain = pub.teams[myTeam].captainId === me;
  const isReady = pub.readyIds.includes(me);
  const wantsSwitch = pub.switchIds.includes(me);
  return (
    <PhonePlay
      prompt={pick(isReady ? TEXT.waitReady : TEXT.autoStart)}
      myTurn={!isReady}
      deadline={pub.phaseDeadline}
      paused={room.status === 'paused'}
      controls={
        <div className="space-y-2">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => send({ type: 'switch_team', wish: !wantsSwitch })}
              className="btn-ghost min-h-11 px-2 text-sm"
            >
              {pick(wantsSwitch ? TEXT.cancelSwitch : TEXT.switchTeam)}
            </button>
            <button
              type="button"
              onClick={() => send({ type: isCaptain ? 'pass_captain' : 'take_captain' })}
              className="btn-ghost min-h-11 px-2 text-sm"
            >
              {pick(isCaptain ? TEXT.passCaptain : TEXT.takeCaptain)}
            </button>
          </div>
          <button
            type="button"
            onClick={() => send({ type: 'ready', ready: !isReady })}
            className={`flex min-h-12 w-full items-center justify-center gap-2 ${isReady ? 'btn-ghost' : 'btn-gold'}`}
          >
            <Check className="h-5 w-5" />
            {pick(TEXT.ready)} {countReady(pub, room.seats)}
          </button>
        </div>
      }
    >
      <div className={`rounded-2xl border px-4 py-3 ${OWNER_LOOK[myTeam].panel}`}>
        <p className={`title-display text-2xl ${OWNER_LOOK[myTeam].text}`}>
          {pick({ zh: `你在${OWNER_LOOK[myTeam].name.zh}队`, en: `You are on ${OWNER_LOOK[myTeam].name.en}` })}
        </p>
        <p className="mt-1 text-sm text-ivory">{pick(isCaptain ? TEXT.captainJob : TEXT.guesserJob)}</p>
        {wantsSwitch && <p className="mt-2 text-sm text-gold-soft">{pick(TEXT.switchWaits)}</p>}
      </div>
      <div className="grid grid-cols-2 gap-2">
        {TEAMS.map((team) => (
          <TeamList key={team} pub={pub} team={team} room={room} myId={me} />
        ))}
      </div>
    </PhonePlay>
  );
};

export const TvSetup: React.FC<{ room: RoomPublicState; pub: CodewordsPublicState; title: string }> = ({
  room,
  pub,
  title,
}) => {
  const { pick } = useI18n();
  const { seatOf } = useSeats(room);
  return (
    <TvPlay
      title={title}
      headline={pick(TEXT.tvHeadline)}
      deadline={pub.phaseDeadline}
      paused={room.status === 'paused'}
    >
      <div className="flex h-full flex-col gap-5">
        <div className="grid min-h-0 flex-1 grid-cols-2 gap-8">
          {TEAMS.map((team) => {
            const look = OWNER_LOOK[team];
            const { memberIds, captainId } = pub.teams[team];
            return (
              <section key={team} className={`flex min-h-0 flex-col rounded-3xl border-2 px-8 py-6 ${look.panel}`}>
                <h2 className={`title-display flex items-center gap-4 text-5xl ${look.text}`}>
                  <look.Icon className="h-12 w-12" />
                  {pick(look.name)}
                </h2>
                <ul className="mt-6 grid flex-1 auto-rows-[10.5rem] grid-cols-3 content-center gap-4">
                  {memberIds.map((id) => (
                    <li key={id} className="flex min-w-0 flex-col items-center text-center">
                      <span className="relative">
                        <Face
                          seat={seatOf(id)}
                          ring={captainRing(id === captainId)}
                          className="h-24 w-24"
                        />
                        {pub.readyIds.includes(id) && (
                          <Check
                            aria-label={pick(TEXT.ready)}
                            className="absolute -top-1 -right-2 h-9 w-9 rounded-full bg-ink p-1 text-emerald-400"
                          />
                        )}
                      </span>
                      <span className="mt-1 w-full truncate text-xl">{seatOf(id)?.name}</span>
                      {id === captainId && (
                        <span className="flex items-center gap-1.5 text-base font-bold text-gold">
                          <CaptainMark className="h-5 w-5" />
                          {pick(TEXT.captain)}
                        </span>
                      )}
                      {pub.switchIds.includes(id) && (
                        <span className="text-base text-slate-300">{pick(TEXT.wantsSwitch)}</span>
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
        <p className="text-center text-xl text-slate-200">{pick(TEXT.tvRules)}</p>
      </div>
    </TvPlay>
  );
};
