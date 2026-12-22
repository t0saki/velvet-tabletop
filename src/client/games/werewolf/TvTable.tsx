import React from 'react';
import { ArrowRight, Moon, Star } from 'lucide-react';
import type { WerewolfVoteRecord } from '../../../shared/types/werewolf.js';
import { useI18n } from '../../i18n/useI18n.js';
import { MatchEndActions } from '../../ui/MatchEndActions.js';
import { TvPlay } from '../../ui/PlayLayout.js';
import { Face } from '../../ui/Face.js';
import { Points } from '../../ui/results.js';
import type { GameViewProps } from '../viewProps.js';
import { AiNote } from './DayPhone.js';
import { NightTruth } from './History.js';
import { OUT, SPOTLIGHT, RoleArt, RolePool, SeatTile, useTally, useSetupNotes, useTable } from './table.js';
import { ROLES, SPEECH_TOPIC, WIN_REASON, bestGuesser, headlineOf, isCalmNight, speechOrder, text } from './text.js';

export const TvTable: React.FC<{
  paused: boolean;
  isHost: boolean;
  onEmit: GameViewProps<unknown, unknown>['onEmit'];
}> = ({ paused, isHost, onEmit }) => {
  const { pub, names, revealed, deadline } = useTable();
  const { pick } = useI18n();
  const night = pub.phase === 'night_act' || pub.phase === 'night_witch';
  const chapter = night
    ? text(`第 ${pub.dayNumber} 夜`, `Night ${pub.dayNumber}`)
    : pub.dayNumber > 0
      ? text(`第 ${pub.dayNumber} 天`, `Day ${pub.dayNumber}`)
      : text('发身份牌', 'Dealing the roles');
  return (
    <>
      {night && <NightSky />}
      <div className="relative h-full">
        <TvPlay
          title={
            <>
              {pick(chapter)}
              {pub.speech && ` · ${pick(SPEECH_TOPIC[pub.speech.topic])}`}
            </>
          }
          headline={
            pub.phase === 'game_over'
              ? pick(text('每个人的身份', 'Who was who'))
              : pick(headlineOf(pub, names, revealed && pub.phase !== 'vote_result'))
          }
          deadline={deadline}
          paused={paused}
        >
          <div className="flex h-full min-h-0 flex-col gap-4">
            <div className="flex min-h-0 flex-1 flex-col items-center justify-center text-center">
              <Scene isHost={isHost} onEmit={onEmit} />
            </div>
            {pub.phase !== 'game_over' && <SeatRow />}
          </div>
        </TvPlay>
      </div>
    </>
  );
};

/** Only the TV plays the night video. It covers the usual backdrop, below the header. */
const NightSky: React.FC = () => (
  <div aria-hidden className="absolute inset-0 overflow-hidden bg-ink">
    <video
      autoPlay
      loop
      muted
      playsInline
      poster="/images/stage-werewolf.webp"
      src="/videos/night-gothic.mp4"
      className="h-full w-full object-cover opacity-60"
    />
    <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/40 to-ink/60" />
  </div>
);

const SeatRow: React.FC = () => {
  const { seats } = useTable();
  return (
    <div className="flex shrink-0 justify-center gap-2">
      {seats.map((seat) => (
        <div key={seat.id} className="w-[7.2rem]">
          <SeatTile seat={seat} faceClass="h-18 w-18" nameClass="text-base" noteClass="text-base" />
        </div>
      ))}
    </div>
  );
};

const Person: React.FC<{ id: string; ring?: boolean; out?: boolean; label?: string }> = ({
  id,
  ring,
  out,
  label,
}) => {
  const { names, seatOf } = useTable();
  return (
    <div className="flex max-w-md min-w-0 flex-col items-center gap-3">
      <Face seat={seatOf(id)} ring={ring ? SPOTLIGHT : undefined} className={`h-36 w-36 ${out ? OUT : ''}`} />
      <span className="title-display max-w-full truncate text-4xl leading-normal text-ivory">{names([id])}</span>
      {label && <span className="text-lg text-slate-300">{label}</span>}
    </div>
  );
};

const Scene: React.FC<{
  isHost: boolean;
  onEmit: GameViewProps<unknown, unknown>['onEmit'];
}> = ({ isHost, onEmit }) => {
  const { pub, revealed } = useTable();
  const { pick } = useI18n();
  const last = pub.log.at(-1);
  switch (pub.phase) {
    case 'role_peek':
      return <Cast />;
    case 'night_act':
    case 'night_witch':
      return <NightCall />;
    case 'dawn':
      if (!revealed || last?.kind !== 'night') return <Suspense />;
      return last.deaths.length === 0 ? (
        <p key={`dawn${pub.dayNumber}`} className="title-display animate-flip-in text-6xl text-gold-soft">
          {pick(text('平安夜', 'A quiet night'))}
        </p>
      ) : (
        <div key={`dawn${pub.dayNumber}`} className="animate-flip-in flex gap-16">
          {last.deaths.map((id) => (
            <Person key={id} id={id} out />
          ))}
        </div>
      );
    case 'speech':
      return <Speaker />;
    case 'vote':
      return <Voting />;
    case 'vote_result':
      return last?.kind === 'vote' ? <Ballots record={last.record} /> : null;
    case 'sheriff_signup':
      return (
        <div className="space-y-4">
          <Star className="mx-auto h-20 w-20 fill-gold text-gold" strokeWidth={1} />
          <p className="text-2xl text-ivory">
            {pick(text('警长投票算 1.5 票，发言时最后一个说。', 'The sheriff’s vote counts 1.5 and the sheriff speaks last.'))}
          </p>
          <p className="text-xl text-slate-300">
            {pick(text(`已回答 ${pub.answeredIds.length} / ${pub.aliveIds.length}`, `${pub.answeredIds.length} of ${pub.aliveIds.length} have answered`))}
          </p>
        </div>
      );
    case 'hunter':
      return (
        <div className="flex items-center gap-12">
          <RoleArt role="hunter" className="h-80 shadow-2xl" />
          <Person id={pub.hunterId ?? ''} ring label={pick(text('正在决定要不要开枪', 'Deciding whether to shoot'))} />
        </div>
      );
    case 'shot_result':
      if (last?.kind !== 'shot') return null;
      return (
        <div key={`shot${pub.log.length}`} className="animate-flip-in flex items-center gap-12">
          <Person id={last.hunterId} out />
          {last.targetId && (
            <>
              <ArrowRight className="h-20 w-20 text-rose-400" strokeWidth={1.5} />
              <Person id={last.targetId} out />
            </>
          )}
        </div>
      );
    case 'badge':
      return <Person id={pub.badgeFromId ?? ''} ring label={pick(text('警徽交给谁？也可以不给', 'Who gets the badge? Nobody is an answer too'))} />;
    case 'badge_result': {
      const to = last?.kind === 'badge' ? last.toId : last?.kind === 'sheriff' ? last.playerId : null;
      return to ? (
        <div className="animate-flip-in"><Person id={to} ring label={pick(text('警长', 'Sheriff'))} /></div>
      ) : (
        <Star className="h-32 w-32 text-slate-500" strokeWidth={1} />
      );
    }
    case 'game_over':
      return (
        <>
          <Finale />
          <div className="mt-4 shrink-0">
            <MatchEndActions isHost={isHost} onEmit={onEmit} />
          </div>
        </>
      );
  }
};

const Cast: React.FC = () => {
  const { pub, seats, names } = useTable();
  const { pick } = useI18n();
  const notes = useSetupNotes();
  const missing = seats.filter((s) => !pub.readyIds.includes(s.id)).map((s) => s.id);
  return (
    <div className="space-y-5">
      <RolePool large />
      {notes.length > 0 && <p className="text-xl text-gold-soft">{notes.join(' ')}</p>}
      <p className="text-xl text-slate-300">
        {pick(text(`还没看身份：${names(missing)}`, `Still to check: ${names(missing)}`))}
      </p>
    </div>
  );
};

const NightCall: React.FC = () => {
  const { pub } = useTable();
  const { pick } = useI18n();
  const witch = pub.phase === 'night_witch';
  return (
    <div className="space-y-5">
      <Moon className="mx-auto h-24 w-24 text-gold/80" strokeWidth={1} />
      <p className="title-display text-6xl text-ivory">
        {witch
          ? pick(text('女巫', 'The witch'))
          : pick(text(`第 ${pub.dayNumber} 夜`, `Night ${pub.dayNumber}`))}
      </p>
      <p className="text-2xl text-slate-200">
        {witch
          ? pick(text('女巫决定用不用药，其他人再选一次最像狼人的人。', 'The witch decides about her potions. Everyone else names a suspect again.'))
          : pick(text('所有人按住手机，选一个人。出局的人也一样。', 'Everyone: hold your phone and pick a player. Even if you are out.'))}
      </p>
      {!witch && isCalmNight(pub) && (
        <p className="text-2xl text-gold-soft">{pick(text('今晚没有人会出局。', 'Nobody can die tonight.'))}</p>
      )}
    </div>
  );
};

const Suspense: React.FC = () => {
  const { pick } = useI18n();
  return (
    <p className="title-display animate-pulse text-6xl text-slate-300">
      {pick(text('昨晚…', 'Last night…'))}
    </p>
  );
};

const Speaker: React.FC = () => {
  const { pub, names, seatOf } = useTable();
  const { pick } = useI18n();
  if (!pub.speech) return null;
  const { speakerId, queue, order } = pub.speech;
  return (
    <div className="flex flex-col items-center gap-4">
      <Face seat={seatOf(speakerId)} ring={SPOTLIGHT} className="h-52 w-52" />
      <p key={speakerId} className="title-display animate-flip-in text-6xl text-ivory">
        {names([speakerId])}
      </p>
      <div className="space-y-1 text-xl text-slate-300">
        {queue.length > 0 && <p>{pick(text(`接下来：${names(queue)}`, `Next: ${names(queue)}`))}</p>}
        {order && <p>{pick(speechOrder(order, names))}</p>}
        {order && <AiNote />}
      </div>
    </div>
  );
};

const Voting: React.FC = () => {
  const { pub, names } = useTable();
  const { pick } = useI18n();
  const { vote } = pub;
  if (!vote) return null;
  const missing = vote.voterIds.filter((id) => !vote.votedIds.includes(id));
  const few = vote.candidateIds.length <= 4 && (vote.revote || vote.topic === 'sheriff');
  return (
    <div className="space-y-6">
      {few ? (
        <div className="flex justify-center gap-12">
          {vote.candidateIds.map((id) => (
            <Person key={id} id={id} />
          ))}
        </div>
      ) : (
        <p className="title-display text-7xl text-ivory tabular-nums">
          {vote.votedIds.length} / {vote.voterIds.length}
        </p>
      )}
      <p className="text-2xl text-slate-200">
        {pick(text(`还没投：${names(missing)}`, `Still to vote: ${names(missing)}`))}
      </p>
    </div>
  );
};

const Ballots: React.FC<{ record: WerewolfVoteRecord }> = ({ record }) => {
  const { pub, names, revealed, seatOf } = useTable();
  const { pick } = useI18n();
  const { rows, abstained, missing } = useTally(record);
  const quiet = [
    abstained.length > 0 && pick(text(`弃票：${names(abstained)}`, `Abstained: ${names(abstained)}`)),
    missing.length > 0 && pick(text(`没来得及投：${names(missing)}`, `Ran out of time: ${names(missing)}`)),
    record.sheriffId &&
      record.ballots[record.sheriffId] &&
      pick(text(`警长 ${names([record.sheriffId])} 算 1.5 票`, `The sheriff, ${names([record.sheriffId])}, counts 1.5`)),
  ].filter(Boolean);
  return (
    <div className="flex w-full flex-col items-center gap-5">
      <p
        key={`${pub.log.length}${revealed}`}
        className={`title-display animate-flip-in h-[1.3em] max-w-full truncate text-6xl ${revealed ? 'text-gold-soft' : 'text-slate-500'}`}
      >
        {revealed ? pick(headlineOf(pub, names, true)) : '…'}
      </p>
      <div className="flex w-full items-start justify-center gap-3">
        {rows.map(({ targetId, voters, votes }) => {
          const leads = record.chosenId === targetId || record.tiedIds.includes(targetId);
          return (
            <div
              key={targetId}
              className={`velvet-panel flex max-w-xs min-w-0 flex-1 flex-col items-center gap-1 p-3 transition-opacity duration-700 ${
                revealed && !leads ? 'opacity-40' : ''
              } ${revealed && leads ? '!border-gold' : ''}`}
            >
              <Face seat={seatOf(targetId)} ring={revealed && leads ? SPOTLIGHT : undefined} className="h-16 w-16" />
              <span className="w-full truncate text-lg font-bold text-ivory">{names([targetId])}</span>
              <span className="title-display text-4xl text-gold-soft tabular-nums">{votes}</span>
              <span className="text-base leading-snug text-slate-300">{names(voters)}</span>
            </div>
          );
        })}
      </div>
      {quiet.length > 0 && <p className="text-lg text-slate-300">{quiet.join('　')}</p>}
    </div>
  );
};

const Finale: React.FC = () => {
  const { pub, seats, names } = useTable();
  const { pick } = useI18n();
  if (!pub.winner || !pub.truth) return null;
  const { roles, nights } = pub.truth;
  return (
    <div className="flex min-h-0 w-full flex-col items-center gap-4">
      <p className="title-display animate-flip-in text-6xl text-gold-soft">
        {pick(headlineOf(pub, names, true))}
      </p>
      <div className="flex gap-10 text-xl text-slate-200">
        <p>{pick(WIN_REASON[pub.winner])}</p>
        {pub.sharpestEye && (
          <p className="text-gold-soft">
            {pick(bestGuesser(pub.sharpestEye, names))}
          </p>
        )}
      </div>
      <div className="flex justify-center gap-3">
        {seats.map((seat, i) => {
          const wolf = roles[seat.id] === 'werewolf';
          return (
            <div
              key={seat.id}
              className="animate-flip-in w-[7rem] min-w-0"
              style={{ animationDelay: `${i * 150}ms` }}
            >
              <RoleArt role={roles[seat.id]} className={`w-full ${wolf ? 'ring-3 ring-rose-500' : ''}`} />
              <p className="mt-2 truncate text-lg font-bold text-ivory">{seat.name}</p>
              <p className={`text-base ${wolf ? 'text-rose-300' : 'text-slate-300'}`}>
                {pick(ROLES[roles[seat.id]].name)}
              </p>
              <Points value={pub.points?.[seat.id]} className="text-lg" />
            </div>
          );
        })}
      </div>
      <div className={`min-h-0 overflow-hidden text-left text-base text-slate-300 ${nights.length > 3 ? 'columns-2 gap-10' : ''}`}>
        <NightTruth nights={nights} />
      </div>
    </div>
  );
};
