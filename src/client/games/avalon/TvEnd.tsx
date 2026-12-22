import React from 'react';
import { Crosshair } from 'lucide-react';
import { isEvilRole, type AvalonPublicState } from '../../../shared/types/avalon.js';
import { useI18n } from '../../i18n/useI18n.js';
import { Face } from '../../ui/Face.js';
import { MatchEndActions } from '../../ui/MatchEndActions.js';
import { Points } from '../../ui/results.js';
import type { SeatOf } from '../../ui/useSeats.js';
import type { GameViewProps } from '../viewProps.js';
import { CardMark, QuestMedal, RoleArt, RoleName, VoteMark, winnersFirst } from './parts.js';
import { TEXT, ladyCheck, type NameOf } from './text.js';

/** Everything that was secret, one line per player: role, quest cards and every vote. */
export const TvEnd: React.FC<{
  pub: AvalonPublicState;
  seatOf: SeatOf;
  nameOf: NameOf;
  isHost: boolean;
  onEmit: GameViewProps<unknown, unknown>['onEmit'];
}> = ({
  pub,
  seatOf,
  nameOf,
  isHost,
  onEmit,
}) => {
  const { pick } = useI18n();
  const secrets = pub.secrets;
  if (!secrets) return null;
  const evil = (id: string) => isEvilRole(secrets.roles[id]);
  const ids = winnersFirst(pub);
  const portrait = ids.length > 6 ? 'h-10 w-10' : 'h-20 w-16';
  // An evening of endless rejections still has to fit on one line.
  const voteSize = `${Math.min(1, 15 / Math.max(1, pub.voteHistory.length))}rem`;
  const quests = pub.quests.filter((q) => q.teamIds.length > 0);

  return (
    <div className="flex h-full flex-col gap-2">
      <table className="min-h-0 w-full flex-1 border-separate border-spacing-y-1 text-base">
        <thead>
          <tr className="text-left text-slate-400">
            <th className="w-[15rem] pl-4 font-normal">{pick(TEXT.player)}</th>
            <th className="w-[17rem] font-normal">{pick(TEXT.role)}</th>
            <th className="w-[7rem]" />
            {quests.map((q) => (
              <th key={q.questIndex} className="w-13">
                <QuestMedal quest={q} className="mx-auto h-8 w-8 text-base" />
              </th>
            ))}
            <th className="pl-6 font-normal">{pick(TEXT.votes)}</th>
          </tr>
        </thead>
        <tbody>
          {ids.map((id) => {
            const role = secrets.roles[id];
            const hit = pub.assassinTargetId === id;
            const look = role === 'merlin' ? 'bg-gold/20' : evil(id) ? 'bg-rose-950/60' : 'bg-panel/85';
            return (
              <tr key={id} className={look}>
                <td className="rounded-l-xl pl-4">
                  <span className="flex items-center gap-3">
                    <Face seat={seatOf(id)} className="h-10 w-10" />
                    <span className="max-w-[10rem] truncate text-xl font-bold text-ivory">{seatOf(id)?.name}</span>
                  </span>
                </td>
                <td>
                  <span className="flex items-center gap-3">
                    <RoleArt role={role} className={`${portrait} rounded-lg`} />
                    <RoleName role={role} className="title-display text-xl whitespace-nowrap" />
                    {hit && (
                      <span className="flex items-center gap-1 whitespace-nowrap text-rose-200">
                        <Crosshair className="h-5 w-5 shrink-0" />
                        {pick(TEXT.target)}
                      </span>
                    )}
                  </span>
                </td>
                <td>
                  <Points value={pub.points?.[id]} className="text-lg" />
                </td>
                {quests.map((q) => (
                  <td key={q.questIndex} className="text-center">
                    <CardMark card={secrets.questCards[q.questIndex]?.[id]} className="text-xl" />
                  </td>
                ))}
                <td className="rounded-r-xl pr-4 pl-6">
                  <span className="flex gap-x-3" style={{ fontSize: voteSize }}>
                    {pub.quests.map((q) => {
                      const votes = pub.voteHistory.filter((v) => v.questIndex === q.questIndex);
                      return (
                        votes.length > 0 && (
                          <span key={q.questIndex} className="flex gap-1">
                            {votes.map((v) => (
                              <VoteMark key={v.attempt} vote={v.votes[id]} onTeam={v.teamIds.includes(id)} />
                            ))}
                          </span>
                        )
                      );
                    })}
                  </span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {secrets.ladyFindings.length > 0 && (
        <p className="flex gap-6 pl-4 whitespace-nowrap text-base text-slate-200">
          <span className="text-slate-400">{pick(TEXT.lady)}</span>
          {secrets.ladyFindings.map((f) => (
            <span key={f.targetId} className="truncate">{pick(ladyCheck(f, nameOf))}</span>
          ))}
        </p>
      )}
      <MatchEndActions isHost={isHost} onEmit={onEmit} />
    </div>
  );
};
