import React, { useEffect, useRef, useState } from 'react';
import { Check, Send } from 'lucide-react';
import {
  MAX_CLUE_WIDTH,
  clueWidth,
  discussionIds,
  majorityOf,
} from '../../../shared/types/undercover.js';
import { useSecondsLeft } from '../../components/CountdownPill.js';
import { useI18n } from '../../i18n/useI18n.js';
import { ConfirmButton } from '../../ui/ConfirmButton.js';
import type { UndercoverProps } from '../UndercoverView.js';
import { Face } from '../../ui/Face.js';
import type { Seats } from '../../ui/useSeats.js';
import { T } from './text.js';

const INPUT =
  'min-h-12 w-full min-w-0 flex-1 rounded-xl border border-white/20 bg-black/40 px-3 text-base text-ivory placeholder:text-slate-500 focus:border-gold';

/** What is already typed counts, rather than being lost when the clock runs out. */
function useLastMoment(deadline: number | undefined, running: boolean, ready: boolean, send: () => Promise<void>) {
  const secondsLeft = useSecondsLeft(deadline);
  const sent = useRef(false);
  const due = running && ready && secondsLeft !== null && secondsLeft <= 1;
  useEffect(() => {
    if (!due || sent.current) return;
    sent.current = true;
    void send();
  });
}

/** Mounted for one turn only, so nothing typed can end up in a later one. */
export const ClueForm: React.FC<UndercoverProps> = ({ pub, room, onAction }) => {
  const { pick } = useI18n();
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const turn = useRef(pub.clues.length).current;
  const tooLong = clueWidth(text.trim()) > MAX_CLUE_WIDTH;
  const ready = Boolean(text.trim()) && !tooLong && !sending;

  const send = async () => {
    setSending(true);
    await onAction({ type: 'submit_clue', turn, clue: text });
    setSending(false);
  };

  useLastMoment(pub.phaseDeadline, room.status === 'playing', ready, send);

  return (
    <form
      className="space-y-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (ready) void send();
      }}
    >
      <div className="flex gap-2">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={pick(T.cluePlaceholder)}
          aria-label={pick(T.cluePlaceholder)}
          enterKeyHint="send"
          autoComplete="off"
          maxLength={80}
          className={INPUT}
        />
        <button type="submit" disabled={!ready} className="btn-gold inline-flex min-h-12 shrink-0 items-center gap-1.5 px-4 text-sm">
          <Send aria-hidden className="h-4 w-4" />
          {pick(T.sendClue)}
        </button>
      </div>
      {tooLong && <p className="text-xs text-rose-300">{pick(T.tooLong)}</p>}
      <ConfirmButton
        onConfirm={() => void onAction({ type: 'spoken_clue', turn })}
        prompt={pick(T.confirmSpoken)}
        className="btn-ghost min-h-11 w-full text-sm"
        armedClassName="btn-gold min-h-11 w-full text-sm"
      >
        {pick(T.spokenClue)}
      </ConfirmButton>
    </form>
  );
};

export const DiscussControls: React.FC<UndercoverProps> = ({ pub, priv, room, isHost, onAction }) => {
  const { pick } = useI18n();
  const counting = discussionIds(pub.aliveIds, room.seats);
  const agreed = counting.filter((id) => pub.readyToVoteIds.includes(id)).length;
  const count = <span className="opacity-70">{pick(T.readyCount(agreed, majorityOf(counting.length)))}</span>;
  if (isHost) {
    return (
      <ConfirmButton
        onConfirm={() => void onAction({ type: 'start_vote' })}
        prompt={pick(T.confirmStart)}
        className="btn-ghost min-h-12 w-full text-sm"
        armedClassName="btn-gold min-h-12 w-full text-sm"
      >
        {pick(T.startVote)} · {count}
      </ConfirmButton>
    );
  }
  if (!priv || !pub.aliveIds.includes(priv.playerId)) return null;
  const ready = pub.readyToVoteIds.includes(priv.playerId);
  return (
    <button
      type="button"
      aria-pressed={ready}
      onClick={() => void onAction({ type: 'ready_to_vote', ready: !ready })}
      className={`min-h-12 w-full text-sm ${ready ? 'btn-gold' : 'btn-ghost'}`}
    >
      {ready && <Check aria-hidden className="mr-1.5 inline h-4 w-4" />}
      {pick(T.readyToVote)} · {count}
    </button>
  );
};

export const VoteGrid: React.FC<UndercoverProps & { seats: Seats }> = ({ pub, priv, seats, onAction }) => {
  const { pick } = useI18n();
  const targets = pub.candidateIds.filter((id) => id !== priv?.playerId);
  const cast = (targetId: string | null) =>
    void onAction({ type: 'cast_vote', ballot: pub.ballots.length, targetId });
  const perRow = targets.length > 4 ? 3 : 2;
  const look = (chosen: boolean) =>
    `flex min-h-12 min-w-0 items-center gap-1.5 rounded-xl border px-2 text-sm font-bold ${
      chosen ? 'border-gold bg-gold/25 text-gold-soft' : 'border-white/15 bg-white/5 text-ivory'
    }`;
  return (
    <div className={`grid gap-2 ${perRow === 3 ? 'grid-cols-3' : 'grid-cols-2'}`}>
      {targets.map((id) => {
        const chosen = priv?.myVote === id;
        return (
          <button key={id} type="button" aria-pressed={chosen} onClick={() => cast(id)} className={look(chosen)}>
            {chosen ? (
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gold text-ink">
                <Check aria-hidden className="h-4 w-4" />
              </span>
            ) : (
              <Face seat={seats.seatOf(id)} className="h-7 w-7 max-[359px]:hidden" />
            )}
            <span
              className={`line-clamp-2 min-w-0 text-left break-words ${perRow === 3 ? 'text-xs leading-tight' : ''}`}
            >
              {seats.nameOf(id)}
            </span>
          </button>
        );
      })}
      <button
        type="button"
        aria-pressed={priv?.myVote === 'abstain'}
        onClick={() => cast(null)}
        // Fills the row it starts in, so the last row has no hole.
        style={{ gridColumn: `span ${perRow - (targets.length % perRow)}` }}
        className={`${look(priv?.myVote === 'abstain')} justify-center`}
      >
        {pick(T.abstain)}
      </button>
    </div>
  );
};

export const GuessForm: React.FC<UndercoverProps> = ({ pub, room, onAction }) => {
  const { pick } = useI18n();
  const [text, setText] = useState('');
  const send = async () => {
    await onAction({ type: 'guess_word', guess: text });
  };
  useLastMoment(pub.phaseDeadline, room.status === 'playing', Boolean(text.trim()), send);
  return (
    <form className="flex gap-2" onSubmit={(e) => e.preventDefault()}>
      <input
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={pick(T.guessPlaceholder)}
        aria-label={pick(T.guessPlaceholder)}
        autoComplete="off"
        maxLength={40}
        className={INPUT}
      />
      <ConfirmButton
        onConfirm={() => void send()}
        disabled={!text.trim()}
        prompt={pick(T.confirmGuess)}
        className="btn-gold min-h-12 shrink-0 px-4 text-sm"
      >
        {pick(T.guess)}
      </ConfirmButton>
    </form>
  );
};
