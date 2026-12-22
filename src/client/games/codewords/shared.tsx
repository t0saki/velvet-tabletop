import React from 'react';
import { Bird, Crown, Flower2, Hourglass, Skull, type LucideIcon } from 'lucide-react';
import type { LocalizedText } from '../../../shared/types/common.js';
import type {
  CodewordsClue,
  CodewordsOwner,
  CodewordsPublicState,
  CodewordsTarget,
  CodewordsTeam,
} from '../../../shared/types/codewords.js';
import type { PlayerSeat, RoomPublicState } from '../../../shared/types.js';
import { useI18n } from '../../i18n/useI18n.js';
import { Face } from '../../ui/Face.js';

export const TEAMS: readonly CodewordsTeam[] = ['ruby', 'sapphire'];
export const otherTeam = (team: CodewordsTeam): CodewordsTeam => (team === 'ruby' ? 'sapphire' : 'ruby');

/** Every owner has a colour and a sign, for people who do not see red and blue apart. */
export const OWNER_LOOK: Record<
  CodewordsOwner,
  { name: LocalizedText; Icon: LucideIcon; face: string; text: string; panel: string }
> = {
  ruby: {
    name: { zh: '绯红', en: 'Ruby' },
    Icon: Flower2,
    face: 'bg-[#aa2232] text-ivory border-red-300/70',
    text: 'text-red-300',
    panel: 'border-red-400/60 bg-red-950/80',
  },
  sapphire: {
    name: { zh: '湛蓝', en: 'Sapphire' },
    Icon: Bird,
    face: 'bg-[#1e4771] text-ivory border-blue-300/70',
    text: 'text-blue-300',
    panel: 'border-blue-400/60 bg-blue-950/80',
  },
  bystander: {
    name: { zh: '路人', en: 'Bystander' },
    Icon: Hourglass,
    face: 'bg-[#cdb994] text-ink border-[#faf2e3]/70',
    text: 'text-stone-300',
    panel: 'border-stone-400/60 bg-stone-900/80',
  },
  assassin: {
    name: { zh: '刺客', en: 'Assassin' },
    Icon: Skull,
    face: 'bg-black text-gold-soft border-gold',
    text: 'text-gold-soft',
    panel: 'border-gold bg-black/80',
  },
};

/** The table speaks the room's language, whatever this device is set to: everyone talks about the same words. */
export function useWords(room: RoomPublicState) {
  const { lang } = useI18n();
  return {
    word: (w: LocalizedText) => w[room.language],
    /** The same word in this guest's own language, when that is a different one. */
    translation: (w: LocalizedText) => (lang !== room.language && w.zh !== w.en ? w[lang] : null),
  };
}

export interface Pointer {
  seat: PlayerSeat;
  /** An AI teammate only makes a suggestion while people are guessing. */
  counts: boolean;
}

export function pointersAt(room: RoomPublicState, pub: CodewordsPublicState, target: CodewordsTarget): Pointer[] {
  return pub.pointers
    .filter((p) => p.target === target)
    .flatMap(({ playerId }) => {
      const seat = room.seats.find((s) => s.id === playerId);
      return seat ? [{ seat, counts: pub.voterIds.includes(playerId) }] : [];
    });
}

/** Who would rather stop than turn another card. */
export const StopVotes: React.FC<{ room: RoomPublicState; pub: CodewordsPublicState; large?: boolean }> = ({
  room,
  pub,
  large,
}) => {
  const { pick } = useI18n();
  const voters = pointersAt(room, pub, 'stop');
  if (voters.length === 0) return null;
  return (
    <span className="inline-flex shrink-0 items-center gap-1.5 align-middle">
      {voters.map(({ seat }) => (
        <Face key={seat.id} seat={seat} className={large ? 'h-12 w-12' : 'h-5 w-5'} />
      ))}
      {pick({ zh: '想停', en: voters.length > 1 ? 'want to stop' : 'wants to stop' })}
    </span>
  );
};

export const activeClue = (pub: CodewordsPublicState): CodewordsClue | undefined =>
  pub.phase === 'guess' || pub.phase === 'turning' || pub.phase === 'reveal' ? pub.clues.at(-1) : undefined;

export const captainRing = (isCaptain: boolean) => (isCaptain ? 'border-2 border-gold' : 'border-2 border-white/25');

export const CaptainMark: React.FC<{ className?: string }> = ({ className = '' }) => (
  <Crown aria-hidden className={`shrink-0 text-gold ${className}`} />
);

export function endingText(pub: CodewordsPublicState): { title: LocalizedText; reason: LocalizedText } {
  const { winner, winReason } = pub;
  if (!winner) {
    return {
      title: { zh: '不分胜负', en: 'No winner' },
      reason: { zh: '好几轮没有人翻卡，这局先到这里。', en: 'Nobody turned a card for several turns, so the match ends here.' },
    };
  }
  const won = OWNER_LOOK[winner].name;
  const lost = OWNER_LOOK[otherTeam(winner)].name;
  const reasons: Record<NonNullable<typeof winReason>, LocalizedText> = {
    all_found: { zh: `${won.zh}找齐了自己所有的卡。`, en: `${won.en} found all its cards.` },
    found_by_opponent: {
      zh: `${lost.zh}翻开了${won.zh}的最后一张卡。`,
      en: `${lost.en} turned ${won.en}’s last card.`,
    },
    assassin: { zh: `${lost.zh}翻到了刺客。`, en: `${lost.en} turned the assassin.` },
    idle: { zh: '', en: '' },
  };
  return { title: { zh: `${won.zh}获胜`, en: `${won.en} wins` }, reason: reasons[winReason ?? 'all_found'] };
}

/** What the card on the table turned out to be, and what that means. */
export function revealText(pub: CodewordsPublicState): LocalizedText {
  const turned = pub.lastTurned;
  const owner = turned && pub.cards[turned.card]?.owner;
  if (!turned || !owner) return { zh: '翻开的是……', en: 'And it is…' };
  if (owner === 'assassin') {
    const lost = OWNER_LOOK[turned.team].name;
    return { zh: `是刺客！${lost.zh}输了`, en: `The assassin! ${lost.en} loses` };
  }
  const next = OWNER_LOOK[otherTeam(turned.team)].name;
  if (owner === turned.team) {
    if (pub.remaining[owner] === 0) return { zh: '找齐了！', en: 'That was the last one!' };
    return pub.guessesLeft > 0
      ? { zh: '找对了，可以继续', en: 'Right! Keep going' }
      : { zh: `找对了，次数用完，换${next.zh}`, en: `Right! No guesses left, over to ${next.en}` };
  }
  if (owner === 'bystander') return { zh: `是路人，换${next.zh}`, en: `A bystander. Over to ${next.en}` };
  return { zh: `是${next.zh}的卡，换${next.zh}`, en: `That one is ${next.en}’s. Over to ${next.en}` };
}

const END_REASON: Record<NonNullable<CodewordsPublicState['lastEnd']>['reason'], (team: LocalizedText) => LocalizedText> = {
  clue_timeout: (team) => ({ zh: `${team.zh}队长超时，这轮跳过`, en: `${team.en}’s captain ran out of time` }),
  guess_timeout: (team) => ({ zh: `${team.zh}时间到`, en: `${team.en} ran out of time` }),
  stopped: (team) => ({ zh: `${team.zh}不翻了`, en: `${team.en} stopped` }),
};

export function lastEndText(pub: CodewordsPublicState): LocalizedText | null {
  return pub.lastEnd ? END_REASON[pub.lastEnd.reason](OWNER_LOOK[pub.lastEnd.team].name) : null;
}
