import React, { useEffect, useState } from 'react';
import { Ban, Eye, EyeOff, FlaskConical, Moon } from 'lucide-react';
import type { LocalizedText } from '../../../shared/types/common.js';
import type { WerewolfNightView, WerewolfPrivateState } from '../../../shared/types/werewolf.js';
import { useI18n } from '../../i18n/useI18n.js';
import { PhonePlay } from '../../ui/PlayLayout.js';
import type { GameViewProps } from '../viewProps.js';
import { RoleArt, useTable, type Table } from './table.js';
import { Press, TargetGrid, type Extra } from './TargetGrid.js';
import { ROLES, isCalmNight, text } from './text.js';

const AUTO_COVER_MS = 30_000;
const NOBODY = 'nobody';
const HEAL = 'heal';

interface Task {
  question: LocalizedText;
  hint: LocalizedText;
  /** The button once somebody, or nobody, is picked. */
  confirm: (choice: string, name: string) => LocalizedText;
  blockedIds: string[];
}

const suspect: Task['confirm'] = (choice, name) =>
  choice === NOBODY ? text('不确定', 'Not sure') : text(`怀疑 ${name}`, `Suspect ${name}`);

function wolfTask(
  priv: WerewolfPrivateState,
  aliveIds: string[],
  calm: boolean,
  { names, isAi }: Pick<Table, 'names' | 'isAi'>,
): Task {
  const mates = (priv.packIds ?? []).filter((id) => id !== priv.playerId && aliveIds.includes(id));
  // The last wolf cannot attack himself.
  const blockedIds = mates.length > 0 ? [] : [priv.playerId];
  let pack = text('现在只有你一个狼人。', 'You are the only wolf left.');
  if (mates.length > 0) {
    pack = mates.every(isAi)
      ? text(`同伴：${names(mates)}。你说了算。`, `Your pack: ${names(mates)}. They follow your choice.`)
      : text(`同伴：${names(mates)}。意见不同时，票多的算。`, `Your pack: ${names(mates)}. If you disagree, most votes count.`);
  }
  if (!calm) {
    return {
      question: text('今晚袭击谁？', 'Who do you attack tonight?'),
      hint: pack,
      confirm: (choice, name) =>
        choice === NOBODY ? text('今晚不袭击', 'Attack nobody') : text(`袭击 ${name}`, `Attack ${name}`),
      blockedIds,
    };
  }
  return {
    question: text('第一晚不能袭击', 'No attack on the first night'),
    hint: mates.length > 0
      ? text(`同伴：${names(mates)}。随便选一个，点确定。`, `Your pack: ${names(mates)}. Pick anyone and confirm.`)
      : text('只有你一个狼人。随便选一个，点确定。', 'You are the only wolf. Pick anyone and confirm.'),
    confirm: () => text('确定', 'Confirm'),
    blockedIds,
  };
}

function witchTask(priv: WerewolfPrivateState, calm: boolean, names: Table['names']): Task {
  const { attackedId } = priv.night ?? {};
  let poison = text('想下毒就选一个人。', 'To use the poison, pick a player.');
  if (calm) poison = text('第一晚不能下毒，选“不选”就行。', 'No poison on the first night. Just pick “Nobody”.');
  else if (!priv.potions?.poison) poison = text('毒药用完了。', 'The poison is gone.');
  let question = text('你不知道今晚谁被袭击', 'You are not told who was attacked');
  if (attackedId) question = text(`${names([attackedId])} 今晚被袭击了`, `${names([attackedId])} was attacked tonight`);
  else if (attackedId === null) question = text('今晚没有人被袭击', 'Nobody was attacked tonight');
  return {
    question,
    hint: poison,
    confirm: (choice, name) => {
      if (choice === HEAL) return text(`救 ${names([attackedId ?? ''])}`, `Save ${names([attackedId ?? ''])}`);
      return choice === NOBODY ? text('不用药', 'Use nothing') : text(`给 ${name} 下毒`, `Poison ${name}`);
    },
    blockedIds: [priv.playerId],
  };
}

function taskOf(
  priv: WerewolfPrivateState,
  aliveIds: string[],
  step: 'night_act' | 'night_witch',
  calm: boolean,
  table: Pick<Table, 'names' | 'isAi'>,
): Task {
  if (priv.alive && step === 'night_witch' && priv.role === 'witch') return witchTask(priv, calm, table.names);
  if (priv.alive && step === 'night_act') {
    if (priv.role === 'werewolf') return wolfTask(priv, aliveIds, calm, table);
    if (priv.role === 'seer') {
      return {
        question: text('今晚查谁？', 'Who do you check tonight?'),
        hint: text('确定后马上告诉你，不能改。', 'You get the answer at once, and it is final.'),
        confirm: (choice, name) =>
          choice === NOBODY ? text('今晚不查', 'Check nobody') : text(`查 ${name}`, `Check ${name}`),
        blockedIds: [priv.playerId],
      };
    }
    if (priv.role === 'guard') {
      return {
        question: text('今晚保护谁？', 'Who do you protect tonight?'),
        hint: text('不能和昨晚是同一个人。', 'Not the same player as last night.'),
        confirm: (choice, name) =>
          choice === NOBODY ? text('谁也不保护', 'Protect nobody') : text(`保护 ${name}`, `Protect ${name}`),
        blockedIds: priv.lastGuardedId ? [priv.lastGuardedId] : [],
      };
    }
  }
  return {
    question: text('你觉得谁是狼人？', 'Who do you think is a wolf?'),
    hint: text('只有你看得到。结束时会公布谁猜得最准。', 'Only you can see this. The best guesser is named at the end.'),
    confirm: suspect,
    blockedIds: [priv.playerId],
  };
}

/**
 * The night on a phone. Closed, it is the same picture for every player at the table, dead or
 * alive; open, everybody finds the same grid and does the same three things with it.
 */
export const NightPhone: React.FC<{
  priv: WerewolfPrivateState;
  paused: boolean;
  onAction: GameViewProps<unknown, unknown>['onAction'];
}> = ({ priv, paused, onAction }) => {
  const { pub, deadline } = useTable();
  const { lang } = useI18n();
  const [holding, setHolding] = useState(false);
  const [keptOpen, setKeptOpen] = useState(false);
  const night = priv.night;
  const sent = night?.done ? (night.heal ? HEAL : (night.targetId ?? NOBODY)) : undefined;
  const [picked, setPicked] = useState<string>();
  const open = (holding || keptOpen) && !paused;

  useEffect(() => {
    const cover = () => {
      setHolding(false);
      setKeptOpen(false);
    };
    const onHide = () => document.visibilityState === 'hidden' && cover();
    document.addEventListener('visibilitychange', onHide);
    const timer = keptOpen ? setTimeout(cover, AUTO_COVER_MS) : undefined;
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      clearTimeout(timer);
    };
  }, [keptOpen]);

  // Buttons do not work during a pause, so nobody could cover an open card.
  useEffect(() => {
    if (!paused) return;
    setHolding(false);
    setKeptOpen(false);
  }, [paused]);

  const release = () => setHolding(false);
  const say = (zh: string, en: string) => (lang === 'zh' ? zh : en);

  return (
    <PhonePlay
      prompt={
        night?.done
          ? say('选好了，等其他人选完', 'Done. Waiting for the others')
          : say('天黑了，每个人都要选一个', 'Night has fallen. Everyone picks someone')
      }
      deadline={deadline}
      paused={paused}
      controls={
        <div className="flex gap-2">
          <button
            type="button"
            aria-pressed={holding}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              setHolding(true);
            }}
            onPointerUp={release}
            onPointerCancel={release}
            onLostPointerCapture={release}
            onContextMenu={(e) => e.preventDefault()}
            onKeyDown={(e) => (e.key === ' ' || e.key === 'Enter') && setHolding(true)}
            onKeyUp={release}
            className="btn-ghost min-h-14 flex-1 touch-none text-base select-none"
            style={{ WebkitTouchCallout: 'none' }}
          >
            {say('按住翻开', 'Hold to open')}
          </button>
          <button
            type="button"
            onClick={() => setKeptOpen(!keptOpen)}
            className="btn-ghost flex min-h-14 w-20 flex-col items-center justify-center gap-0.5 text-2xs"
          >
            {keptOpen ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            {keptOpen ? say('盖上', 'Cover') : say('保持翻开', 'Keep open')}
          </button>
        </div>
      }
    >
      <div className="velvet-panel p-3">
        {open && night ? (
          <OpenNight
            priv={priv}
            night={night}
            sent={sent}
            selected={picked ?? sent}
            onSelect={setPicked}
            onAction={onAction}
          />
        ) : (
          <div className="flex min-h-[min(22.5rem,calc(100dvh-15rem))] flex-col items-center justify-center text-center">
            <Moon className="h-12 w-12 text-gold/70" strokeWidth={1.25} />
            <h2 className="title-display mt-4 text-3xl text-ivory">
              {say(`第 ${pub.dayNumber} 夜`, `Night ${pub.dayNumber}`)}
            </h2>
            <p className="mt-2 max-w-72 text-sm text-balance text-slate-300">
              {pub.phase === 'night_witch'
                ? say('女巫用药的时间，其他人再选一次', 'The witch’s turn. Everyone else picks again')
                : say('大家同时选，谁也看不出谁在行动', 'Everyone chooses at once, so nobody stands out')}
            </p>
            <p className="mt-6 max-w-72 text-sm text-balance text-slate-400">
              {say('一只手按住下面的按钮，另一只手选。松手就盖上。', 'Hold the button below with one hand and choose with the other. Let go to cover.')}
            </p>
            {pub.phase === 'night_act' && isCalmNight(pub) && (
              <p className="mt-2 text-sm text-gold-soft">
                {say('今晚没有人会出局', 'Nobody can die tonight')}
              </p>
            )}
          </div>
        )}
      </div>
    </PhonePlay>
  );
};

const OpenNight: React.FC<{
  priv: WerewolfPrivateState;
  night: WerewolfNightView;
  sent: string | undefined;
  selected: string | undefined;
  onSelect: (id: string) => void;
  onAction: GameViewProps<unknown, unknown>['onAction'];
}> = ({ priv, night, sent, selected, onSelect, onAction }) => {
  const table = useTable();
  const { pub, names } = table;
  const { pick } = useI18n();
  const step = pub.phase === 'night_witch' ? 'night_witch' : 'night_act';
  const calm = isCalmNight(pub);
  const task = taskOf(priv, pub.aliveIds, step, calm, table);
  const final = Boolean(night.result);
  const isWitchStep = priv.alive && priv.role === 'witch' && step === 'night_witch';

  const extras: Extra[] = [
    { id: NOBODY, label: pick(text('不选', 'Nobody')), icon: <Ban className="h-4 w-4" /> },
  ];
  if (isWitchStep && night.attackedId) {
    extras.unshift({
      id: HEAL,
      label: pick(text('用解药', 'Antidote')),
      icon: <FlaskConical className="h-4 w-4" />,
    });
  }
  const noPoison = isWitchStep && (calm || !priv.potions?.poison);
  const blockedIds = final || noPoison ? pub.aliveIds : task.blockedIds;

  const noteOf = (id: string) => {
    if (id === priv.lastGuardedId && step === 'night_act') return pick(text('昨晚保护过', 'Last night'));
    const pickedBy = Object.entries(night.packPicks ?? {})
      .filter(([wolf, target]) => wolf !== priv.playerId && target === id)
      .map(([wolf]) => wolf);
    if (pickedBy.length > 0) return pick(text(`${names(pickedBy)}选他`, `by ${names(pickedBy)}`));
    return id !== priv.playerId && priv.packIds?.includes(id) ? pick(text('同伴', 'Pack')) : undefined;
  };

  const send = () => {
    if (!selected) return;
    const targetId = selected === NOBODY || selected === HEAL ? null : selected;
    void onAction({ type: 'night_choice', targetId, heal: selected === HEAL });
  };

  return (
    <div className="flex min-h-[min(22.5rem,calc(100dvh-15rem))] flex-col">
      <div className="flex items-start gap-3">
        <RoleArt role={priv.role} className="w-12 shrink-0" />
        <div className="min-w-0 flex-1">
          <p className="text-xs text-slate-400">
            {pick(ROLES[priv.role].name)}
            {!priv.alive && pick(text(' · 你已出局', ' · you are out'))}
          </p>
          <p className="text-base leading-tight font-bold text-ivory">
            {night.result
              ? pick(
                  night.result.isWolf
                    ? text(`${names([night.result.targetId])} 是狼人`, `${names([night.result.targetId])} is a werewolf`)
                    : text(`${names([night.result.targetId])} 是好人`, `${names([night.result.targetId])} is innocent`),
                )
              : pick(task.question)}
          </p>
          <p className="mt-0.5 text-xs text-slate-300">
            {pick(final ? text('记住它，也可以白天再翻身份牌看。', 'Remember it, or look at your role card later.') : task.hint)}
          </p>
        </div>
      </div>
      <div className="my-3">
        <TargetGrid
          ids={pub.aliveIds}
          selected={selected}
          onSelect={onSelect}
          blockedIds={blockedIds}
          noteOf={noteOf}
          extras={extras}
        />
      </div>
      <Press
        onPress={send}
        disabled={!selected || selected === sent || final}
        className="btn-gold mt-auto min-h-12 w-full px-3 text-base"
      >
        {selected === undefined
          ? pick(text('先选一个', 'Pick one first'))
          : selected === sent
            ? pick(text('已选好', 'Chosen'))
            : pick(task.confirm(selected, names([selected])))}
      </Press>
    </div>
  );
};
