import React, { useState } from 'react';
import { Ban } from 'lucide-react';
import type { WerewolfPrivateState } from '../../../shared/types/werewolf.js';
import { PrivacyPeekCard } from '../../components/PrivacyPeekCard.js';
import { useI18n } from '../../i18n/useI18n.js';
import { ConfirmButton } from '../../ui/ConfirmButton.js';
import { MatchEndActions } from '../../ui/MatchEndActions.js';
import { PhonePlay } from '../../ui/PlayLayout.js';
import { Face } from '../../ui/Face.js';
import { Points } from '../../ui/results.js';
import type { GameViewProps } from '../viewProps.js';
import { BallotList, History, NightTruth } from './History.js';
import { SPOTLIGHT, RoleArt, RolePool, SeatTile, useSetupNotes, useTable } from './table.js';
import { TargetGrid } from './TargetGrid.js';
import {
  ROLES,
  SPEECH_TOPIC,
  WIN_REASON,
  WITCH_WITHOUT_ANTIDOTE,
  bestGuesser,
  headlineOf,
  speechOrder,
  text,
} from './text.js';

type Send = GameViewProps<unknown, unknown>['onAction'];

/** Rows that come out even; five to a row otherwise. */
const SEAT_COLUMNS: Record<number, string> = { 4: 'grid-cols-4', 6: 'grid-cols-3', 7: 'grid-cols-4', 8: 'grid-cols-4' };

/** Everything but the night: the public table, this player's card, and what to do now. */
export const DayPhone: React.FC<{
  priv: WerewolfPrivateState | null;
  paused: boolean;
  isHost: boolean;
  onAction: Send;
  onEmit: GameViewProps<unknown, unknown>['onEmit'];
}> = ({ priv, paused, isHost, onAction, onEmit }) => {
  const { pub, seats, deadline } = useTable();
  const dock = useDock(priv, onAction);
  const card = priv && pub.phase !== 'game_over' && <MyCard priv={priv} onAction={onAction} />;
  return (
    <PhonePlay
      prompt={dock.prompt}
      myTurn={dock.myTurn}
      deadline={deadline}
      paused={paused}
      controls={
        pub.phase === 'game_over' ? <MatchEndActions isHost={isHost} onEmit={onEmit} /> : dock.controls
      }
    >
      {pub.phase === 'role_peek' && card}
      <Stage />
      <div className={`velvet-panel grid gap-x-1 gap-y-2 p-3 ${SEAT_COLUMNS[seats.length] ?? 'grid-cols-5'}`}>
        {seats.map((seat) => (
          <SeatTile key={seat.id} seat={seat} meId={priv?.playerId} />
        ))}
      </div>
      {pub.phase !== 'role_peek' && card}
      <History />
    </PhonePlay>
  );
};

// ---------------------------------------------------------------- what is going on

const Stage: React.FC = () => {
  const { pub, names, revealed, seatOf } = useTable();
  const { pick } = useI18n();
  const notes = useSetupNotes();
  const last = pub.log.at(-1);
  if (pub.phase === 'game_over') return <Ending />;
  if (pub.phase === 'role_peek') {
    return (
      <section className="velvet-panel p-4 text-center">
        <h2 className="title-display mb-3 text-lg text-ivory">{pick(text('这一局有', 'In this match'))}</h2>
        <RolePool />
        {notes.map((note) => (
          <p key={note} className="mt-2 text-sm text-gold-soft">
            {note}
          </p>
        ))}
      </section>
    );
  }
  const spotlight = [pub.speech?.speakerId, pub.hunterId, pub.badgeFromId].find(Boolean);
  return (
    <section className="velvet-panel p-4">
      <p className="text-xs font-bold text-gold">
        {pub.phase.startsWith('night')
          ? pick(text(`第 ${pub.dayNumber} 夜`, `Night ${pub.dayNumber}`))
          : pick(text(`第 ${pub.dayNumber} 天`, `Day ${pub.dayNumber}`))}
        {pub.speech && ` · ${pick(SPEECH_TOPIC[pub.speech.topic])}`}
      </p>
      <div className="mt-1 flex items-center gap-3">
        {spotlight && <Face seat={seatOf(spotlight)} ring={SPOTLIGHT} className="h-12 w-12" />}
        <h2 key={`${pub.phase}${pub.log.length}${revealed}`} className="title-display animate-flip-in text-xl leading-snug text-ivory">
          {pick(headlineOf(pub, names, revealed))}
        </h2>
      </div>
      {pub.speech && (
        <div className="mt-2 space-y-1 text-sm text-slate-300">
          {pub.speech.order && <p>{pick(speechOrder(pub.speech.order, names))}</p>}
          {pub.speech.queue.length > 0 && (
            <p>{pick(text(`接下来：${names(pub.speech.queue)}`, `Next: ${names(pub.speech.queue)}`))}</p>
          )}
          {pub.speech.order && <AiNote />}
        </div>
      )}
      {pub.phase === 'vote_result' && last?.kind === 'vote' && (
        <div className="mt-3">
          <BallotList record={last.record} />
        </div>
      )}
    </section>
  );
};

/** Says why some seats are never asked to speak. */
export const AiNote: React.FC = () => {
  const { pub, isAi } = useTable();
  const { pick } = useI18n();
  if (!pub.aliveIds.some(isAi)) return null;
  return <p>{pick(text('AI 不发言，只投票。', 'AI players do not speak, they only vote.'))}</p>;
};

const Ending: React.FC = () => {
  const { pub, seats, names } = useTable();
  const { pick } = useI18n();
  if (!pub.winner || !pub.truth) return null;
  const { roles, nights } = pub.truth;
  return (
    <section className="velvet-panel p-4 text-center">
      <h2 className="title-display animate-flip-in text-2xl text-balance text-gold-soft">
        {pick(headlineOf(pub, names, true))}
      </h2>
      <p className="mt-1 text-sm text-slate-300">{pick(WIN_REASON[pub.winner])}</p>
      {pub.sharpestEye && (
        <p className="mt-2 text-sm text-ivory">
          {pick(bestGuesser(pub.sharpestEye, names))}
        </p>
      )}
      <div className="mt-4 grid grid-cols-4 gap-2">
        {seats.map((seat) => (
          <div key={seat.id} className="min-w-0">
            <RoleArt
              role={roles[seat.id]}
              className={`w-full ${roles[seat.id] === 'werewolf' ? 'ring-2 ring-rose-500' : ''}`}
            />
            <p className="mt-1 truncate text-2xs font-bold text-ivory">{seat.name}</p>
            <p className={`text-2xs ${roles[seat.id] === 'werewolf' ? 'text-rose-300' : 'text-slate-400'}`}>
              {pick(ROLES[roles[seat.id]].name)}
            </p>
            <Points value={pub.points?.[seat.id]} className="block text-xs" />
          </div>
        ))}
      </div>
      <div className="mt-4 text-left text-xs text-slate-300">
        <NightTruth nights={nights} />
      </div>
    </section>
  );
};

// ---------------------------------------------------------------- the private card

const MyCard: React.FC<{ priv: WerewolfPrivateState; onAction: Send }> = ({ priv, onAction }) => {
  const { pub, names, seats, revealed } = useTable();
  const { pick } = useI18n();
  const role = ROLES[priv.role];
  const mates = priv.packIds?.filter((id) => id !== priv.playerId);
  return (
    <div>
      <PrivacyPeekCard
        title={pick(text('你的身份', 'Your role'))}
        subtitle={pick(text('你的身份，只给自己看', 'Your role, for your eyes only'))}
      >
        <div className="flex gap-3">
          <RoleArt role={priv.role} className="w-24 shrink-0 self-start" />
          <div className="min-w-0 flex-1 space-y-1.5 text-sm text-slate-200">
            <h3 className="title-display text-xl text-ivory">{pick(role.name)}</h3>
            <p>{pick(priv.role === 'witch' && pub.witchHasNoAntidote ? WITCH_WITHOUT_ANTIDOTE : role.about)}</p>
            {mates &&
              (mates.length > 0 ? (
                <p className="font-bold text-gold-soft">
                  {pick(text(`你的同伴：${names(mates)}`, `Your pack: ${names(mates)}`))}
                </p>
              ) : (
                <p className="font-bold text-gold-soft">{pick(text('你是唯一的狼人', 'You are the only wolf'))}</p>
              ))}
            {priv.seerChecks?.map((c) => (
              <p key={c.night} className={c.isWolf ? 'font-bold text-rose-300' : 'text-emerald-300'}>
                {pick(
                  c.isWolf
                    ? text(`第 ${c.night} 夜：${names([c.targetId])} 是狼人`, `Night ${c.night}: ${names([c.targetId])} is a werewolf`)
                    : text(`第 ${c.night} 夜：${names([c.targetId])} 是好人`, `Night ${c.night}: ${names([c.targetId])} is innocent`),
                )}
              </p>
            ))}
            {priv.potions?.healedId && (
              <p>{pick(text(`解药救了 ${names([priv.potions.healedId])}`, `Antidote saved ${names([priv.potions.healedId])}`))}</p>
            )}
            {priv.potions?.poisonedId && (
              <p>{pick(text(`毒药给了 ${names([priv.potions.poisonedId])}`, `Poison went to ${names([priv.potions.poisonedId])}`))}</p>
            )}
            {priv.lastGuardedId && (
              <p>{pick(text(`昨晚保护了 ${names([priv.lastGuardedId])}`, `Last night you protected ${names([priv.lastGuardedId])}`))}</p>
            )}
          </div>
        </div>
        {priv.truth && (
          <div className="mt-3 space-y-2 border-t border-white/10 pt-3 text-xs text-slate-200">
            <div className="grid grid-cols-2 gap-x-3 gap-y-1">
              {seats.map((s) => (
                <p key={s.id} className="truncate">
                  {s.name}{' '}
                  <span className={priv.truth?.roles[s.id] === 'werewolf' ? 'text-rose-300' : 'text-gold-soft'}>
                    {pick(ROLES[priv.truth!.roles[s.id]].name)}
                  </span>
                </p>
              ))}
            </div>
            <NightTruth nights={priv.truth.nights} />
          </div>
        )}
      </PrivacyPeekCard>
      {revealed && priv.canSeeTruth && !priv.truth && (
        <ConfirmButton
          onConfirm={() => void onAction({ type: 'see_truth' })}
          prompt={pick(text('看了就别说出去。再点一次', 'Then keep it to yourself. Tap again'))}
          className="btn-ghost min-h-12 w-full px-4 text-sm"
        >
          {pick(text('你已出局：想看所有人的身份吗？', 'You are out. See everyone’s role?'))}
        </ConfirmButton>
      )}
    </div>
  );
};

// ---------------------------------------------------------------- the dock

interface Dock {
  prompt: string;
  myTurn?: boolean;
  controls?: React.ReactNode;
}

function useDock(priv: WerewolfPrivateState | null, onAction: Send): Dock {
  const { pub, names, revealed, seats } = useTable();
  const { pick } = useI18n();
  const say = (zh: string, en: string) => pick(text(zh, en));
  const me = priv?.playerId ?? '';
  const waitFor = (ids: string[]) =>
    ids.length > 3
      ? say(`还差 ${ids.length} 个人`, `Waiting for ${ids.length} players`)
      : say(`等 ${names(ids)}`, `Waiting for ${names(ids)}`);
  const key = `${pub.dayNumber}${pub.phase}${pub.log.length}`;

  switch (pub.phase) {
    case 'role_peek': {
      const missing = seats.map((s) => s.id).filter((id) => !pub.readyIds.includes(id));
      if (!priv || !missing.includes(me)) return { prompt: waitFor(missing) };
      return {
        prompt: say('按住上面的卡片，看清身份', 'Hold the card above to see your role'),
        myTurn: true,
        controls: (
          <button
            type="button"
            className="btn-gold min-h-12 w-full text-base"
            onClick={() => void onAction({ type: 'ready' })}
          >
            {say('我看清了', 'Got it')}
          </button>
        ),
      };
    }
    case 'speech': {
      const speaker = pub.speech?.speakerId ?? '';
      if (speaker !== me) return { prompt: say(`听 ${names([speaker])} 说`, `Listen to ${names([speaker])}`) };
      return {
        prompt:
          pub.speech?.topic === 'last_words'
            ? say('说说你的遗言', 'Your last words')
            : say('轮到你发言', 'It is your turn to speak'),
        myTurn: true,
        controls: (
          <ConfirmButton
            key={key}
            onConfirm={() => void onAction({ type: 'end_speech' })}
            prompt={say('再点一次，结束发言', 'Tap again to finish')}
            className="btn-gold min-h-12 w-full text-base"
            armedClassName="btn-gold min-h-12 w-full text-base"
          >
            {say('我说完了', 'I’m done')}
          </ConfirmButton>
        ),
      };
    }
    case 'sheriff_signup': {
      const missing = pub.aliveIds.filter((id) => !pub.answeredIds.includes(id));
      if (!priv?.alive) return { prompt: waitFor(missing) };
      const option = (run: boolean, label: string) => (
        <button
          type="button"
          aria-pressed={priv.mySignup === run}
          onClick={() => void onAction({ type: 'sheriff_signup', run })}
          className={`btn-ghost min-h-12 flex-1 text-base ${priv.mySignup === run ? '!border-gold !bg-gold/20 !text-gold-soft' : ''}`}
        >
          {label}
        </button>
      );
      return {
        prompt:
          priv.mySignup === undefined
            ? say('你要竞选警长吗？警长投票算 1.5 票', 'Run for sheriff? The sheriff’s vote counts 1.5')
            : waitFor(missing),
        myTurn: priv.mySignup === undefined,
        controls: (
          <div className="flex gap-2">
            {option(false, say('不竞选', 'No'))}
            {option(true, say('我竞选', 'I’ll run'))}
          </div>
        ),
      };
    }
    case 'vote': {
      const vote = pub.vote;
      if (!vote) return { prompt: '' };
      const missing = vote.voterIds.filter((id) => !vote.votedIds.includes(id));
      if (!vote.voterIds.includes(me)) {
        const why = priv?.alive
          ? say('你是候选人，这轮不投票。', 'You are a candidate and do not vote. ')
          : '';
        return { prompt: why + waitFor(missing) };
      }
      const voted = priv?.myBallot;
      return {
        prompt:
          voted === undefined
            ? vote.topic === 'exile'
              ? say('你觉得谁是狼人？选一个投票', 'Who is a werewolf? Cast your vote')
              : say('你选谁当警长？', 'Who should be sheriff?')
            : say(`已投，还能改。${waitFor(missing)}`, `Voted; you can still change it. ${waitFor(missing)}`),
        myTurn: voted === undefined,
        controls: (
          <Choice
            key={key}
            ids={vote.candidateIds.filter((id) => id !== me || vote.topic === 'sheriff')}
            sent={voted}
            pass={{ id: 'abstain', label: say('弃票', 'Abstain') }}
            confirm={(name) => say(`投给 ${name}`, `Vote for ${name}`)}
            onSend={(id) => void onAction({ type: 'cast_vote', targetId: id })}
          />
        ),
      };
    }
    case 'hunter':
      if (pub.hunterId !== me) {
        return { prompt: say(`等猎人 ${names([pub.hunterId ?? ''])} 决定`, `Waiting for the hunter, ${names([pub.hunterId ?? ''])}`) };
      }
      return {
        prompt: say('要带走一个人吗？', 'Take someone with you?'),
        myTurn: true,
        controls: (
          <Choice
            key={key}
            ids={pub.aliveIds}
            pass={{ id: 'pass', label: say('不开枪', 'Hold fire') }}
            confirm={(name) => say(`开枪带走 ${name}`, `Shoot ${name}`)}
            onSend={(id) => void onAction({ type: 'hunter_shoot', targetId: id === 'pass' ? null : id })}
          />
        ),
      };
    case 'badge':
      if (pub.badgeFromId !== me) {
        return { prompt: say(`等 ${names([pub.badgeFromId ?? ''])} 交出警徽`, `Waiting for ${names([pub.badgeFromId ?? ''])} to pass the badge`) };
      }
      return {
        prompt: say('把警徽交给谁？', 'Who gets the badge?'),
        myTurn: true,
        controls: (
          <Choice
            key={key}
            ids={pub.aliveIds}
            pass={{ id: 'pass', label: say('谁也不给', 'Nobody') }}
            confirm={(name) => say(`交给 ${name}`, `Give it to ${name}`)}
            onSend={(id) => void onAction({ type: 'pass_badge', targetId: id === 'pass' ? null : id })}
          />
        ),
      };
    case 'night_act':
    case 'night_witch':
      return { prompt: say('天黑了，大家在手机上行动', 'It is night. Everyone acts on their phone') };
    case 'game_over':
      return { prompt: pick(headlineOf(pub, names, true)) };
    default:
      return {
        prompt: revealed
          ? pick(headlineOf(pub, names, true))
          : pub.phase === 'dawn'
            ? say('昨晚发生了什么…', 'What happened last night…')
            : say('看看票数', 'Here are the votes'),
      };
  }
}

/** Pick somebody, then say so with the button: two different places, so no slip decides a match. */
const Choice: React.FC<{
  ids: string[];
  sent?: string;
  pass: { id: string; label: string };
  confirm: (name: string) => string;
  onSend: (id: string) => void;
}> = ({ ids, sent, pass, confirm, onSend }) => {
  const { names } = useTable();
  const { pick } = useI18n();
  const [picked, setPicked] = useState<string>();
  const selected = picked ?? sent;
  const label =
    selected === undefined
      ? pick(text('先选一个', 'Pick one first'))
      : selected === sent
        ? pick(text('已选好', 'Chosen'))
        : selected === pass.id
          ? pass.label
          : confirm(names([selected]));
  return (
    <div className="space-y-2">
      <TargetGrid
        ids={ids}
        selected={selected}
        onSelect={setPicked}
        extras={[{ id: pass.id, label: pass.label, icon: <Ban className="h-4 w-4" /> }]}
      />
      <button
        type="button"
        disabled={!selected || selected === sent}
        onClick={() => selected && onSend(selected)}
        className="btn-gold min-h-12 w-full truncate px-3 text-base"
      >
        {label}
      </button>
    </div>
  );
};
