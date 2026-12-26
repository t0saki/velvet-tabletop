import React, { useEffect, useRef, useState } from 'react';
import type { Reply } from '../../../shared/protocol.js';
import type { LocalizedText } from '../../../shared/types/common.js';
import {
  onenightIsMiddle,
  type OnenightPlace,
  type OnenightPublicState,
  type OnenightRole,
  type OnenightStory,
  type OnenightTask,
} from '../../../shared/types/onenight.js';
import { useI18n } from '../../i18n/useI18n.js';
import { ConfirmButton } from '../../ui/ConfirmButton.js';
import { Sheet } from '../../ui/Sheet.js';
import type { Seats } from '../../ui/useSeats.js';
import { RoleArt, RoleName, roleColor } from './parts.js';
import { PlaceGrid, togglePlace } from './PlaceGrid.js';
import { ROLES } from './roles.js';
import { claimDetail, placeName } from './storyText.js';
import { T } from './text.js';

const task = (players: number, middle: number): OnenightTask => ({ players, middle, optional: true });

/** The places somebody can bring up when claiming this role. Fewer are fine for the minion only. */
const CLAIM_PLACES: Partial<Record<OnenightRole, OnenightTask>> = {
  werewolf: task(1, 1),
  minion: task(2, 0),
  seer: task(1, 2),
  robber: task(1, 0),
  troublemaker: task(2, 0),
  drunk: task(0, 1),
};

/** Which cards have to be named to finish the story; `me` stands for the own card. */
function cardsToName(role: OnenightRole, places: OnenightPlace[], me: string): OnenightPlace[] {
  if (role === 'insomniac') return [me];
  if (role === 'robber') return places.length > 0 ? [me] : [];
  if (role === 'seer') return places;
  return role === 'werewolf' ? places.filter(onenightIsMiddle) : [];
}

interface Draft {
  role: OnenightRole;
  places: OnenightPlace[];
  /** By place. */
  named: Partial<Record<OnenightPlace, OnenightRole>>;
}

/** Whether another player or card has to be tapped before the story makes sense. */
function needsPlace({ role, places }: Draft): boolean {
  const wanted = CLAIM_PLACES[role];
  if (places.length === 0 || role === 'minion' || !wanted) return false;
  return places.length < (onenightIsMiddle(places[0]) ? wanted.middle : wanted.players);
}

/** The story as it stands, or null while something is missing. Without places it is just the role. */
function storyOf(draft: Draft, me: string): OnenightStory | null {
  const { role, places, named } = draft;
  const asked = cardsToName(role, places, me);
  const seen = asked.flatMap((place) => (named[place] ? [{ place, role: named[place] }] : []));
  if (places.length === 0) return { role, seen };
  if (needsPlace(draft) || seen.length < asked.length) return null;
  switch (role) {
    case 'robber':
    case 'drunk':
      return { role, seen, swapped: [me, places[0]] };
    case 'troublemaker':
      return { role, seen, swapped: [places[0], places[1]] };
    case 'werewolf':
    case 'minion':
      return { role, seen: places.map((place) => ({ place, role: named[place] ?? 'werewolf' })) };
    default:
      return { role, seen };
  }
}

/** Puts together what a player tells the table. It starts empty: a suggestion would be the truth. */
export const ClaimSheet: React.FC<{
  open: boolean;
  onClose: () => void;
  pub: OnenightPublicState;
  me: string;
  seats: Seats;
  onClaim: (story: OnenightStory | null) => Promise<Reply<object>>;
}> = ({ open, onClose, pub, me, seats, onClaim }) => {
  const { pick } = useI18n();
  const [draft, setDraft] = useState<Draft | null>(null);
  const story = draft && storyOf(draft, me);
  const detail = story && claimDetail(story, seats.nameOf);
  const inDeck = [...new Set(pub.deck)];
  const places = draft ? CLAIM_PLACES[draft.role] : undefined;
  const asked = draft ? cardsToName(draft.role, draft.places, me) : [];
  const unnamed = draft && asked.find((place) => !draft.named[place]);
  const questionAbout = (place: OnenightPlace): LocalizedText =>
    (place === me && draft && OWN_CARD_QUESTION[draft.role]) || T.whatWasIt(placeName(place, seats.nameOf));

  // The next question comes up below what fits on the screen.
  const nextQuestion = useRef<HTMLDivElement>(null);
  const stage = draft && `${draft.role} ${unnamed}`;
  useEffect(() => {
    if (stage) nextQuestion.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [stage]);

  const publish = async (next: OnenightStory | null) => {
    // Refused, for example during a pause: the draft stays for another try.
    if (!(await onClaim(next)).ok) return;
    setDraft(null);
    onClose();
  };

  const label = (): LocalizedText => {
    if (draft && needsPlace(draft)) return T.claimMore;
    if (!story && unnamed) return questionAbout(unnamed);
    return story && !detail && (places || story.role === 'insomniac') ? T.claimOnlyRole : T.claimPublish;
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={pick(T.claimTitle)}
      footer={
        <div className="flex gap-3">
          {pub.claims[me]?.story && (
            <ConfirmButton
              onConfirm={() => void publish(null)}
              prompt={pick(T.withdrawSure)}
              className="btn-ghost min-h-13 w-28 px-2 text-sm"
            >
              {pick(T.claimWithdraw)}
            </ConfirmButton>
          )}
          <button
            type="button"
            disabled={!story}
            onClick={() => void publish(story)}
            className="btn-gold min-h-13 min-w-0 flex-1 px-3 py-1.5 text-base leading-tight"
          >
            {pick(label())}
            {detail && <span className="line-clamp-2 text-xs font-semibold">{pick(detail)}</span>}
          </button>
        </div>
      }
    >
      <p className="mb-3 text-xs text-slate-300">{pick(T.claimHint)}</p>
      <div className="grid grid-cols-3 gap-2 max-[340px]:grid-cols-2">
        {inDeck.map((role) => (
          <button
            key={role}
            type="button"
            aria-pressed={draft?.role === role}
            onClick={() => setDraft({ role, places: [], named: {} })}
            className={`flex min-h-14 min-w-0 items-center gap-2 rounded-xl border p-1.5 text-left max-[340px]:min-h-11 max-[340px]:px-3 ${
              draft?.role === role ? 'border-gold bg-gold/25' : 'border-white/12 bg-white/5'
            }`}
          >
            <RoleArt role={role} className="h-11 max-[340px]:hidden" />
            <span className={`min-w-0 text-xs leading-tight font-bold break-words ${roleColor(role)}`}>
              {pick(ROLES[role].name)}
            </span>
          </button>
        ))}
      </div>
      {draft && (
        <div className="mt-4 space-y-3 pb-3">
          {places && (
            <div ref={asked.length > 0 ? undefined : nextQuestion} className="space-y-2">
              <p className="text-sm font-bold text-ivory">{pick(CLAIM_QUESTION[draft.role] ?? T.claimMore)}</p>
              <PlaceGrid
                compact
                playerIds={pub.playerIds.filter((id) => id !== me)}
                task={places}
                picked={draft.places}
                onToggle={(place) => setDraft({ ...draft, places: togglePlace(places, draft.places, place) })}
                seats={seats}
              />
            </div>
          )}
          {asked.map((place) => (
            <div key={place} ref={place === unnamed ? nextQuestion : undefined}>
              <p className="mb-1.5 text-sm font-bold text-ivory">{pick(questionAbout(place))}</p>
              <div className="flex flex-wrap gap-2">
                {inDeck.map((role) => (
                  <button
                    key={role}
                    type="button"
                    aria-pressed={draft.named[place] === role}
                    onClick={() => setDraft({ ...draft, named: { ...draft.named, [place]: role } })}
                    className={`min-h-11 rounded-xl border px-3 text-sm font-bold ${
                      draft.named[place] === role ? 'border-gold bg-gold/25' : 'border-white/12 bg-white/5'
                    }`}
                  >
                    <RoleName role={role} />
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </Sheet>
  );
};

const CLAIM_QUESTION: Partial<Record<OnenightRole, LocalizedText>> = {
  werewolf: { zh: '同伴是谁？或者看了中间哪张？', en: 'Who is the other one? Or which middle card did you see?' },
  minion: { zh: '狼人是谁？', en: 'Who are the werewolves?' },
  seer: { zh: '看了谁？或者看了中间哪两张？', en: 'Whose card did you see? Or which two in the middle?' },
  robber: { zh: '和谁换了牌？', en: 'Whom did you swap with?' },
  troublemaker: { zh: '换了哪两个人的牌？', en: 'Which two players did you swap?' },
  drunk: { zh: '拿了中间哪张？', en: 'Which middle card did you take?' },
};

const OWN_CARD_QUESTION: Partial<Record<OnenightRole, LocalizedText>> = {
  robber: { zh: '换到了什么？', en: 'What did you get?' },
  insomniac: { zh: '天亮时你的牌是什么？', en: 'What was your card at dawn?' },
};
