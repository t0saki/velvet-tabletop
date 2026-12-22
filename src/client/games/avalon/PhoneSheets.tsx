import React, { useState } from 'react';
import { Check, X } from 'lucide-react';
import type { AvalonPublicState, AvalonVoteEntry } from '../../../shared/types/avalon.js';
import { useI18n } from '../../i18n/useI18n.js';
import { Sheet } from '../../ui/Sheet.js';
import type { SeatOf } from '../../ui/useSeats.js';
import { NameTag, QuestMedal } from './parts.js';
import { TEXT, failCountText, ladyCheck, list, questName, type NameOf } from './text.js';

export const HistorySheet: React.FC<{
  open: boolean;
  onClose: () => void;
  pub: AvalonPublicState;
  seatOf: SeatOf;
  nameOf: NameOf;
}> = ({ open, onClose, pub, seatOf, nameOf }) => {
  const { pick } = useI18n();
  const quests = pub.quests
    .map((quest) => ({ quest, votes: pub.voteHistory.filter((v) => v.questIndex === quest.questIndex) }))
    .filter(({ votes }) => votes.length > 0)
    .reverse();
  const checks = pub.secrets?.ladyFindings ?? pub.lady?.history ?? [];
  return (
    <Sheet open={open} onClose={onClose} title={pick(TEXT.history)}>
      {quests.length === 0 && <p className="py-6 text-center text-sm text-slate-400">{pick(TEXT.noHistory)}</p>}
      <div className="space-y-5 pb-2">
        {checks.length > 0 && (
          <section className="text-xs text-slate-200">
            <h3 className="mb-1 text-sm font-bold text-ivory">{pick(TEXT.lady)}</h3>
            {checks.map((c) => (
              <p key={c.targetId}>{pick(ladyCheck(c, nameOf))}</p>
            ))}
          </section>
        )}
        {quests.map(({ quest, votes }) => (
          <section key={quest.questIndex}>
            <h3 className="flex items-center gap-2 text-sm font-bold text-ivory">
              <QuestMedal quest={quest} className="h-7 w-7 text-sm" />
              {pick(questName(quest.questIndex))}
              {quest.teamIds.length > 0 && (
                <span className="font-normal text-slate-300">{pick(failCountText(quest.failCount))}</span>
              )}
            </h3>
            {[...votes].reverse().map((v) => (
              <VoteEntry key={v.attempt} entry={v} seatOf={seatOf} />
            ))}
          </section>
        ))}
      </div>
    </Sheet>
  );
};

const VoteEntry: React.FC<{ entry: AvalonVoteEntry; seatOf: SeatOf }> = ({ entry, seatOf }) => {
  const { pick } = useI18n();
  const who = (vote: 'approve' | 'reject' | 'none') =>
    Object.keys(entry.votes)
      .filter((id) => entry.votes[id] === vote)
      .map((id) => seatOf(id)?.name ?? '');
  return (
    <div className="mt-2 rounded-xl border border-white/10 bg-black/25 p-2.5">
      <div className="flex flex-wrap items-center gap-1.5 text-xs">
        {entry.approved ? (
          <Check className="h-4 w-4 text-gold" strokeWidth={3} />
        ) : (
          <X className="h-4 w-4 text-rose-300" strokeWidth={3} />
        )}
        {entry.teamIds.map((id) => (
          <NameTag key={id} seat={seatOf(id)} leader={id === entry.leaderId} />
        ))}
      </div>
      <dl className="mt-2 space-y-0.5 text-xs text-slate-300">
        {!entry.teamIds.includes(entry.leaderId) && (
          <Line label={pick(TEXT.leader)} text={seatOf(entry.leaderId)?.name ?? ''} />
        )}
        {(['approve', 'reject', 'none'] as const).map((vote) => {
          const names = who(vote);
          const label = vote === 'none' ? TEXT.noVote : TEXT[vote];
          return names.length > 0 && <Line key={vote} label={pick(label)} text={pick(list(names))} />;
        })}
      </dl>
    </div>
  );
};

const Line: React.FC<{ label: string; text: string }> = ({ label, text }) => (
  <div className="flex gap-2">
    <dt className="w-14 shrink-0 text-slate-400">{label}</dt>
    <dd className="min-w-0 flex-1 text-slate-200">{text}</dd>
  </div>
);

type Mark = 'unsure' | 'looksGood' | 'looksEvil';
const NEXT_MARK: Record<Mark, Mark> = { unsure: 'looksGood', looksGood: 'looksEvil', looksEvil: 'unsure' };
const MARK_LOOK: Record<Mark, string> = {
  unsure: 'border-white/15 text-slate-300',
  looksGood: 'border-sky-300/60 bg-sky-400/15 text-sky-100',
  looksEvil: 'border-rose-400/60 bg-rose-500/20 text-rose-100',
};

function loadNotes(key: string): Record<string, Mark> {
  try {
    return JSON.parse(sessionStorage.getItem(key) ?? '{}');
  } catch {
    return {};
  }
}

/** Behind a button, because a page full of suspicions is worth hiding from the neighbours too. */
export const NotesSheet: React.FC<{
  open: boolean;
  onClose: () => void;
  ids: string[];
  seatOf: SeatOf;
  storageKey: string;
}> = ({ open, onClose, ids, seatOf, storageKey }) => {
  const { pick } = useI18n();
  const [notes, setNotes] = useState(() => loadNotes(storageKey));
  const cycle = (id: string) => {
    const next = { ...notes, [id]: NEXT_MARK[notes[id] ?? 'unsure'] };
    setNotes(next);
    try {
      sessionStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      // Kept until the page is closed
    }
  };
  return (
    <Sheet open={open} onClose={onClose} title={pick(TEXT.notes)}>
      <p className="mb-3 text-xs text-slate-400">{pick(TEXT.notesHint)}</p>
      <ul className="space-y-2 pb-2">
        {ids.map((id) => {
          const mark = notes[id] ?? 'unsure';
          return (
            <li key={id} className="flex items-center justify-between gap-3 text-sm">
              <NameTag seat={seatOf(id)} />
              <button
                type="button"
                onClick={() => cycle(id)}
                className={`min-h-11 w-28 shrink-0 rounded-xl border text-sm font-bold ${MARK_LOOK[mark]}`}
              >
                {pick(TEXT[mark])}
              </button>
            </li>
          );
        })}
      </ul>
    </Sheet>
  );
};
