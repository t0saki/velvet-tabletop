import React from 'react';
import type { LocalizedText } from '../../../shared/types/common.js';
import type { WerewolfLogEntry, WerewolfTruth, WerewolfVoteRecord } from '../../../shared/types/werewolf.js';
import { useI18n } from '../../i18n/useI18n.js';
import { Face } from '../../ui/Face.js';
import { useTally, useTable } from './table.js';
import { text } from './text.js';

/** Who voted for whom, most votes first. */
export const BallotList: React.FC<{ record: WerewolfVoteRecord }> = ({ record }) => {
  const { names, seatOf } = useTable();
  const { pick } = useI18n();
  const { rows, abstained, missing } = useTally(record);
  return (
    <div className="space-y-1.5 text-sm">
      {rows.map(({ targetId, voters, votes }) => (
        <div key={targetId} className="flex items-center gap-2">
          <Face seat={seatOf(targetId)} className="h-7 w-7" />
          <span className="w-20 shrink-0 truncate font-bold text-ivory">{names([targetId])}</span>
          <span className="w-7 shrink-0 text-center font-black text-gold-soft tabular-nums">{votes}</span>
          <span className="min-w-0 flex-1 text-xs text-slate-300">{names(voters)}</span>
        </div>
      ))}
      {abstained.length > 0 && (
        <p className="text-xs text-slate-400">
          {pick(text(`弃票：${names(abstained)}`, `Abstained: ${names(abstained)}`))}
        </p>
      )}
      {missing.length > 0 && (
        <p className="text-xs text-slate-400">
          {pick(text(`没来得及投：${names(missing)}`, `Ran out of time: ${names(missing)}`))}
        </p>
      )}
      {record.sheriffId && record.ballots[record.sheriffId] && (
        <p className="text-xs text-slate-400">
          {pick(text(`警长 ${names([record.sheriffId])} 的一票算 1.5 票`, `The sheriff, ${names([record.sheriffId])}, counts 1.5 votes`))}
        </p>
      )}
    </div>
  );
};

const LogLine: React.FC<{ entry: WerewolfLogEntry }> = ({ entry }) => {
  const { names } = useTable();
  const { pick } = useI18n();
  switch (entry.kind) {
    case 'night':
      return (
        <p>
          {pick(
            entry.deaths.length > 0
              ? text(`第 ${entry.day} 夜：${names(entry.deaths)} 出局`, `Night ${entry.day}: ${names(entry.deaths)} died`)
              : text(`第 ${entry.day} 夜：没有人出局`, `Night ${entry.day}: nobody died`),
          )}
        </p>
      );
    case 'shot':
      return (
        <p>
          {pick(
            entry.targetId
              ? text(`猎人 ${names([entry.hunterId])} 带走了 ${names([entry.targetId])}`, `The hunter, ${names([entry.hunterId])}, shot ${names([entry.targetId])}`)
              : text(`猎人 ${names([entry.hunterId])} 没有开枪`, `The hunter, ${names([entry.hunterId])}, did not shoot`),
          )}
        </p>
      );
    case 'badge':
      return (
        <p>
          {pick(
            entry.toId
              ? text(`${names([entry.fromId])} 把警徽交给 ${names([entry.toId])}`, `${names([entry.fromId])} passed the badge to ${names([entry.toId])}`)
              : text(`${names([entry.fromId])} 没有交出警徽`, `${names([entry.fromId])} passed the badge to nobody`),
          )}
        </p>
      );
    case 'sheriff':
      return (
        <p>
          {pick(
            entry.playerId
              ? text(`${names([entry.playerId])} 当警长`, `${names([entry.playerId])} became sheriff`)
              : text('没有人竞选警长', 'Nobody ran for sheriff'),
          )}
        </p>
      );
    case 'vote':
      return (
        <div>
          <p className="mb-1">
            {entry.record.topic === 'sheriff'
              ? pick(text('选警长', 'Sheriff vote'))
              : entry.record.revote
                ? pick(text(`第 ${entry.day} 天再投`, `Day ${entry.day}, second vote`))
                : pick(text(`第 ${entry.day} 天投票`, `Day ${entry.day} vote`))}
          </p>
          <BallotList record={entry.record} />
        </div>
      );
  }
};

export const History: React.FC = () => {
  const { pub, revealed } = useTable();
  const { pick } = useI18n();
  const entries = revealed ? pub.log : pub.log.slice(0, -1);
  if (entries.length === 0) return null;
  return (
    <details className="velvet-panel px-4 text-sm text-slate-200">
      <summary className="flex min-h-12 cursor-pointer items-center font-bold text-gold-soft">
        {pick(text('前面发生了什么', 'What happened so far'))}
      </summary>
      <div className="space-y-3 pb-4">
        {entries.toReversed().map((entry, i) => (
          <LogLine key={entries.length - i} entry={entry} />
        ))}
      </div>
    </details>
  );
};

/** What really happened each night. */
export const NightTruth: React.FC<{ nights: WerewolfTruth['nights'] }> = ({ nights }) => {
  const { names } = useTable();
  const { pick } = useI18n();
  return (
    <div className="space-y-1.5">
      {nights.map((n) => {
        const facts: Array<LocalizedText | null | false | ''> = [
          n.attackedId
            ? text(`狼人袭击 ${names([n.attackedId])}`, `wolves attacked ${names([n.attackedId])}`)
            : text('狼人没有袭击', 'wolves attacked nobody'),
          n.guardedId && text(`守卫保护 ${names([n.guardedId])}`, `guard protected ${names([n.guardedId])}`),
          n.healed && text('女巫用了解药', 'witch used the antidote'),
          n.poisonedId && text(`女巫毒 ${names([n.poisonedId])}`, `witch poisoned ${names([n.poisonedId])}`),
          n.check &&
            text(
              `预言家查 ${names([n.check.targetId])}：${n.check.isWolf ? '狼人' : '好人'}`,
              `seer checked ${names([n.check.targetId])}: ${n.check.isWolf ? 'werewolf' : 'innocent'}`,
            ),
        ];
        return (
          <p key={n.night}>
            <span className="font-bold text-gold-soft">
              {pick(text(`第 ${n.night} 夜`, `Night ${n.night}`))}
            </span>{' '}
            {facts.flatMap((f) => (f ? [pick(f)] : [])).join(pick(text('；', '; ')))}
          </p>
        );
      })}
    </div>
  );
};
