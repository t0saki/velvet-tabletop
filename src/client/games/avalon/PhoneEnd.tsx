import React from 'react';
import { Crosshair } from 'lucide-react';
import { isEvilRole, type AvalonPublicState } from '../../../shared/types/avalon.js';
import { useI18n } from '../../i18n/useI18n.js';
import { Face } from '../../ui/Face.js';
import { Points } from '../../ui/results.js';
import type { SeatOf } from '../../ui/useSeats.js';
import { CardMark, QuestMedal, RoleArt, RoleName, winnersFirst } from './parts.js';
import { TEXT } from './text.js';

export const PhoneEnd: React.FC<{ pub: AvalonPublicState; seatOf: SeatOf; me?: string }> = ({
  pub,
  seatOf,
  me,
}) => {
  const { pick } = useI18n();
  const secrets = pub.secrets;
  if (!secrets) return null;
  const evil = (id: string) => isEvilRole(secrets.roles[id]);
  const ids = winnersFirst(pub);
  const quests = pub.quests.filter((q) => q.teamIds.length > 0);
  return (
    <section className="velvet-panel p-3">
      <h2 className="title-display text-center text-2xl text-balance text-gold-soft">
        {pick(pub.winner === 'good' ? TEXT.goodWins : TEXT.evilWins)}
      </h2>
      <div className="mt-2 flex justify-end gap-1 pr-2">
        {quests.map((q) => (
          <QuestMedal key={q.questIndex} quest={q} className="h-5.5 w-5.5 text-2xs" />
        ))}
      </div>
      <ul className="mt-1.5 space-y-1.5">
        {ids.map((id) => {
          const role = secrets.roles[id];
          return (
            <li
              key={id}
              className={`flex items-center gap-2.5 rounded-xl border p-1.5 pr-2 ${
                id === me ? 'border-gold/70' : 'border-transparent'
              } ${role === 'merlin' ? 'bg-gold/20' : evil(id) ? 'bg-rose-950/60' : 'bg-white/5'}`}
            >
              <RoleArt role={role} className="h-12 w-10 rounded-md" />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <Face seat={seatOf(id)} className="h-6 w-6" />
                  <span className="truncate text-sm font-bold text-ivory">{seatOf(id)?.name}</span>
                  {pub.assassinTargetId === id && (
                    <span className="ml-auto flex shrink-0 items-center gap-1 text-xs text-rose-200">
                      <Crosshair className="h-3.5 w-3.5" />
                      {pick(TEXT.target)}
                    </span>
                  )}
                  <Points value={pub.points?.[id]} className={`text-xs ${pub.assassinTargetId === id ? '' : 'ml-auto'}`} />
                </div>
                <div className="mt-1 flex items-center justify-between gap-1.5">
                  <RoleName role={role} className="text-xs font-bold whitespace-nowrap" />
                  <span className="flex gap-1">
                    {quests.map((q) => (
                      <span key={q.questIndex} className="flex h-5.5 w-5.5 items-center justify-center">
                        <CardMark card={secrets.questCards[q.questIndex]?.[id]} className="text-[0.8rem]" />
                      </span>
                    ))}
                  </span>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
};
