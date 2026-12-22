import React, { useState } from 'react';
import { Check, ThumbsDown, ThumbsUp } from 'lucide-react';
import type {
  AvalonAction,
  AvalonPrivateState,
  AvalonPublicState,
  AvalonVote,
} from '../../../shared/types/avalon.js';
import { soundEngine } from '../../audio/soundEngine.js';
import { useI18n } from '../../i18n/useI18n.js';
import { ConfirmButton } from '../../ui/ConfirmButton.js';
import { Face } from '../../ui/Face.js';
import type { SeatOf } from '../../ui/useSeats.js';
import { QuestHand } from './QuestHand.js';
import { TEXT, type NameOf } from './text.js';

interface ControlProps {
  pub: AvalonPublicState;
  priv: AvalonPrivateState;
  seatOf: SeatOf;
  nameOf: NameOf;
  send: (action: AvalonAction) => void;
}

/** What this player can do right now, or null when it is not up to them. */
export function phoneControls(props: ControlProps): React.ReactNode {
  const { pub, priv, seatOf, send } = props;
  const me = priv.playerId;
  const asked = pub.waitingIds.includes(me);
  switch (pub.phase) {
    case 'role_peek':
      return (
        asked && (
          <button type="button" className="btn-gold min-h-12 w-full text-base" onClick={() => send({ type: 'peek_ready' })}>
            <Label text={TEXT.seenRole} />
          </button>
        )
      );
    case 'team_propose':
      return asked && <TeamPicker key={`${pub.questIndex}-${pub.rejectTrack}`} {...props} />;
    case 'team_vote':
      return <VoteButtons vote={priv.myVote} onVote={(vote) => send({ type: 'cast_vote', vote })} />;
    case 'quest_execute':
      return asked && <QuestHand faction={priv.faction} onPlay={(card) => send({ type: 'submit_quest', card })} />;
    case 'lady_peek':
      return (
        asked && (
          <PickOne
            ids={pub.playerIds.filter((id) => !pub.lady?.testedIds.includes(id))}
            seatOf={seatOf}
            idle={{ zh: '选一个人来查', en: 'Pick a player to check' }}
            label={(name) => ({ zh: `查 ${name}`, en: `Check ${name}` })}
            onPick={(targetId) => send({ type: 'lady_inspect', targetId })}
          />
        )
      );
    case 'lady_result':
      return (
        asked && (
          <button type="button" className="btn-ghost min-h-12 w-full text-base" onClick={() => send({ type: 'lady_done' })}>
            <Label text={TEXT.readLadyDone} />
          </button>
        )
      );
    case 'assassin_shot': {
      const known = priv.sees.map((s) => s.playerId);
      return (
        asked && (
          <PickOne
            ids={pub.playerIds.filter((id) => id !== me && !known.includes(id))}
            seatOf={seatOf}
            idle={{ zh: '选出你认定的梅林', en: 'Pick the player you think is Merlin' }}
            label={(name) => ({ zh: `梅林就是 ${name}`, en: `Merlin is ${name}` })}
            onPick={(targetId) => send({ type: 'assassinate', targetId })}
          />
        )
      );
    }
    default:
      return null;
  }
}

const Label: React.FC<{ text: { zh: string; en: string } }> = ({ text }) => <>{useI18n().pick(text)}</>;

const FaceGrid: React.FC<{
  ids: string[];
  picked: string[];
  /** Nobody else can be added until someone is taken off. */
  full?: boolean;
  seatOf: SeatOf;
  onToggle: (id: string) => void;
}> = ({ ids, picked, full, seatOf, onToggle }) => {
  const columns = ids.length > 8 || ids.length === 5 ? 5 : ids.length === 6 ? 3 : 4;
  return (
    <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
      {ids.map((id) => {
        const on = picked.includes(id);
        return (
          <button
            key={id}
            type="button"
            aria-pressed={on}
            disabled={full && !on}
            onClick={() => onToggle(id)}
            className={`relative flex min-h-16 flex-col items-center justify-center gap-1 rounded-xl border px-1 py-1.5 transition disabled:opacity-40 ${
              on ? 'border-gold bg-gold/20' : 'border-white/12 bg-white/5'
            }`}
          >
            <Face seat={seatOf(id)} className="h-9 w-9" />
            <span className="w-full truncate text-center text-xs font-bold text-ivory">{seatOf(id)?.name}</span>
            {on && (
              <span className="absolute top-1 right-1 flex h-4.5 w-4.5 items-center justify-center rounded-full bg-gold text-ink">
                <Check className="h-3 w-3" strokeWidth={4} />
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
};

/** Every tap goes to the server, so the table sees the team take shape on the TV. */
const TeamPicker: React.FC<ControlProps> = ({ pub, seatOf, send }) => {
  const { pick } = useI18n();
  const size = pub.quests[pub.questIndex].teamSize;
  const [picked, setPicked] = useState(pub.draftTeamIds);
  const missing = size - picked.length;

  const toggle = (id: string) => {
    const teamIds = picked.includes(id) ? picked.filter((x) => x !== id) : [...picked, id];
    soundEngine.haptic();
    setPicked(teamIds);
    send({ type: 'draft_team', teamIds });
  };

  return (
    <div>
      <FaceGrid ids={pub.playerIds} picked={picked} full={missing === 0} seatOf={seatOf} onToggle={toggle} />
      <ConfirmButton
        // Another team has to be confirmed anew
        key={picked.join()}
        disabled={missing > 0}
        onConfirm={() => send({ type: 'propose_team', teamIds: picked })}
        prompt={pick(TEXT.submitTeamSure)}
        className="btn-gold mt-3 min-h-12 w-full px-3 text-sm"
        armedClassName="btn-gold mt-3 min-h-12 w-full px-3 text-sm ring-2 ring-ivory"
      >
        {missing > 0
          ? pick({ zh: `还差 ${missing} 个人`, en: `Pick ${missing} more` })
          : pick(TEXT.submitTeam)}
      </ConfirmButton>
    </div>
  );
};

const PickOne: React.FC<{
  ids: string[];
  seatOf: SeatOf;
  idle: { zh: string; en: string };
  label: (name: string) => { zh: string; en: string };
  onPick: (id: string) => void;
}> = ({ ids, seatOf, idle, label, onPick }) => {
  const { pick } = useI18n();
  const [picked, setPicked] = useState<string | null>(null);
  return (
    <div>
      <FaceGrid ids={ids} picked={picked ? [picked] : []} seatOf={seatOf} onToggle={setPicked} />
      <ConfirmButton
        key={picked}
        disabled={!picked}
        onConfirm={() => picked && onPick(picked)}
        className="btn-gold mt-3 min-h-12 w-full truncate px-3 text-sm"
        prompt={pick({ zh: '确定？再点一次', en: 'Sure? Tap again' })}
      >
        {pick(picked ? label(seatOf(picked)?.name ?? '') : idle)}
      </ConfirmButton>
    </div>
  );
};

const VoteButtons: React.FC<{ vote?: AvalonVote; onVote: (vote: AvalonVote) => void }> = ({ vote, onVote }) => {
  const { pick } = useI18n();
  const button = (value: AvalonVote, Icon: typeof ThumbsUp) => (
    <button
      type="button"
      aria-pressed={vote === value}
      onClick={() => onVote(value)}
      className={`btn-ghost inline-flex min-h-14 items-center justify-center gap-2 text-base ${
        vote === value ? '!border-gold !bg-gold/25 !text-gold-soft' : ''
      }`}
    >
      <Icon className="h-5 w-5" />
      {pick(TEXT[value])}
    </button>
  );
  return (
    <div className="grid grid-cols-2 gap-3">
      {button('approve', ThumbsUp)}
      {button('reject', ThumbsDown)}
    </div>
  );
};
