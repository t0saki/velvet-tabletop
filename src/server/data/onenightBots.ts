import {
  ONENIGHT_MIDDLE,
  ONENIGHT_NOBODY,
  onenightKnownRole,
  onenightTeamOf,
  type OnenightPlace,
  type OnenightPrivateState,
  type OnenightPublicState,
  type OnenightRole,
  type OnenightStory,
} from '../../shared/types/onenight.js';
import type { OnenightAction } from '../games/onenight.js';
import { pickOne, randomInt, shuffle } from '../lib/random.js';
import { weighWorlds, type Suspicion } from './onenightWorlds.js';

type Pub = OnenightPublicState;
type Me = OnenightPrivateState;

export interface TalkClock {
  /** Since it was this player's turn to speak up; negative before that. */
  msSinceTurn: number;
  everybodyHasSpoken: boolean;
  /** Only AI players are at the table, so they have to end the discussion themselves. */
  asksForVote: boolean;
}

/** Whoever has something to change about the story listens for this long first, and then again and again. */
const RETHINK_EVERY_MS = 12_000;
/** One honest player in so many holds the truth back at first. Otherwise only liars would change their story. */
const COY_ONE_IN = 12;
/** A liar only gives up a story that has become this much worse than another one. */
const BETTER_STORY = 0.65;
/** Good enough to be believed, but not worked out to the last detail. */
const CARELESSNESS = 1;

const others = (pub: Pub, me: Me) => pub.playerIds.filter((id) => id !== me.playerId);

/** The players whose exposure would lose the match, as far as this one knows. */
function guiltyIds(me: Me): string[] {
  const role = onenightKnownRole(me);
  if (role === 'werewolf') return [me.playerId, ...(me.role === 'werewolf' ? (me.wolfIds ?? []) : [])];
  const wolves = me.wolfIds ?? [];
  return wolves.length > 0 ? wolves : [me.playerId];
}

// ---------------------------------------------------------------- night

function nightChoice(pub: Pub, me: Me): OnenightPlace[] {
  const players = shuffle(others(pub, me));
  const middle = shuffle(ONENIGHT_MIDDLE);
  switch (me.role) {
    case 'seer':
      return randomInt(3) === 0 ? middle.slice(0, 2) : players.slice(0, 1);
    case 'troublemaker':
      return players.slice(0, 2);
    case 'drunk':
      return middle.slice(0, 1);
    case 'werewolf':
      return me.wolfIds?.length ? players.slice(0, 1) : middle.slice(0, 1);
    default:
      return players.slice(0, 1);
  }
}

// ---------------------------------------------------------------- talk

function trueStory(me: Me): OnenightStory {
  const { role, seen, swapped } = me.story ?? { role: me.role, seen: [] };
  return { role, seen, ...(swapped && { swapped }) };
}

/** One story for every innocent card in the set, in random order, for somebody with something to hide. */
function madeUpStories(pub: Pub, me: Me): OnenightStory[] {
  const self = me.playerId;
  const guilty = guiltyIds(me);
  const [id, other] = shuffle(others(pub, me));
  const [left, right] = shuffle(ONENIGHT_MIDDLE);
  const village = [...new Set(pub.deck)].filter((role) => onenightTeamOf(role) === 'village');
  const claimed = pub.playerIds.map((p) => pub.claims[p]?.story?.role);
  const unclaimed = shuffle(pub.deck.filter((role) => !claimed.includes(role)));
  /** The card somebody must have had for the story to match what they say. */
  const told = pub.claims[id]?.story?.role ?? pickOne(village.filter((role) => role !== 'robber' && role !== 'seer'));

  const sights = [[{ place: id, role: told }]];
  if (!guilty.includes(id)) sights.push([{ place: id, role: 'werewolf' }]);
  if (unclaimed.length > 1) sights.push([{ place: left, role: unclaimed[0] }, { place: right, role: unclaimed[1] }]);

  return shuffle(village).map((role): OnenightStory => {
    switch (role) {
      case 'seer':
        return { role, seen: pickOne(sights) };
      case 'robber':
        return { role, seen: [{ place: self, role: told }], swapped: [self, id] };
      case 'troublemaker':
        return { role, seen: [], swapped: [id, other] };
      case 'drunk':
        return { role, seen: [], swapped: [self, left] };
      case 'insomniac':
        return { role, seen: [{ place: self, role }] };
      default:
        return { role, seen: [] };
    }
  });
}

/** How the table sees everybody when this player tells `story`. */
function viewWith(pub: Pub, me: Me, story: OnenightStory): Suspicion {
  const earlier = pub.claims[me.playerId]?.earlier ?? [];
  return weighWorlds({ ...pub, claims: { ...pub.claims, [me.playerId]: { story, earlier } } });
}

/** The chance that somebody who has not spoken yet turns out to hold the card this story needs. */
function contradictionRisk(pub: Pub, me: Me, role: OnenightRole): number {
  if (me.story?.seen.some((s) => s.role === role && ONENIGHT_MIDDLE.includes(s.place))) return 0;
  const silent = others(pub, me).filter((id) => !pub.claims[id]?.story).length;
  const copies = pub.deck.filter((r) => r === role).length;
  return silent / (silent + ONENIGHT_MIDDLE.length) / copies;
}

const highest = (scores: Record<string, number>, ids: string[]) => Math.max(0, ...ids.map((id) => scores[id]));

/** For a liar, how well a story shifts the blame; the tanner wants to look as guilty as possible. */
function appealOf(pub: Pub, me: Me, story: OnenightStory): number {
  const { wolf } = viewWith(pub, me, story);
  if (onenightKnownRole(me) === 'tanner') return wolf[me.playerId];
  const guilty = guiltyIds(me);
  const innocent = pub.playerIds.filter((id) => !guilty.includes(id));
  return highest(wolf, innocent) - highest(wolf, guilty) - 0.5 * contradictionRisk(pub, me, story.role);
}

/** Some say the first thing that comes to mind, others weigh a second story. The tanner never does. */
function pickLie(pub: Pub, me: Me): OnenightStory {
  const considered = onenightKnownRole(me) === 'tanner' ? 1 : 1 + randomInt(2);
  return madeUpStories(pub, me)
    .slice(0, considered)
    .map((story) => ({ story, appeal: appealOf(pub, me, story) + (CARELESSNESS * randomInt(100)) / 100 }))
    .reduce((a, b) => (b.appeal > a.appeal ? b : a)).story;
}

/** Too many say to be the same, or somebody claims to have seen another card here. */
function isChallenged(pub: Pub, me: Me, role: OnenightRole): boolean {
  const told = others(pub, me).flatMap((id) => pub.claims[id]?.story ?? []);
  const rivals = told.filter((story) => story.role === role).length;
  const copies = pub.deck.filter((card) => card === role).length;
  const sawAnother = ({ role: teller, seen, swapped }: OnenightStory) =>
    teller === 'robber'
      ? swapped?.[1] === me.playerId && seen[0].role !== role
      : seen.some((sight) => sight.place === me.playerId && sight.role !== role);
  return rivals >= copies || told.some(sawAnother);
}

/** "Just a villager", for a start. */
function coyStory(pub: Pub, me: Me): OnenightStory | null {
  const isCoy = me.role !== 'villager' && pub.deck.includes('villager') && randomInt(COY_ONE_IN) === 0;
  return isCoy ? { role: 'villager', seen: [] } : null;
}

function speak(pub: Pub, me: Me, { msSinceTurn }: TalkClock): OnenightAction | null {
  if (msSinceTurn < 0) return null;
  const hides = onenightTeamOf(onenightKnownRole(me)) !== 'village';
  const mine = pub.claims[me.playerId];
  if (!mine?.story) {
    return { type: 'claim', story: hides ? pickLie(pub, me) : (coyStory(pub, me) ?? trueStory(me)) };
  }
  if (msSinceTurn <= RETHINK_EVERY_MS || msSinceTurn % RETHINK_EVERY_MS >= 1_000) return null;
  if (!hides) return mine.story.role === me.role ? null : { type: 'claim', story: trueStory(me) };
  if (mine.earlier.length > 0 || !isChallenged(pub, me, mine.story.role)) return null;
  const story = pickLie(pub, me);
  if (story.role === mine.story.role) return null;
  return appealOf(pub, me, story) > appealOf(pub, me, mine.story) + BETTER_STORY ? { type: 'claim', story } : null;
}

// ---------------------------------------------------------------- vote

/** The highest score, give or take: two people with the same evidence do not always agree. */
function topOf(ids: string[], scoreOf: (id: string) => number): { id: string; score: number } {
  const scored = ids.map((id) => ({ id, score: scoreOf(id) + randomInt(100) / 2_500 }));
  return scored.reduce((a, b) => (b.score > a.score ? b : a));
}

function ballot(pub: Pub, me: Me): string {
  const targets = others(pub, me);
  const role = onenightKnownRole(me);
  if (role === 'tanner') return pickOne(targets);
  const blameSomeone = (guilty: string[]) => {
    const innocent = targets.filter((id) => !guilty.includes(id));
    const { wolf } = weighWorlds(pub);
    return topOf(innocent.length > 0 ? innocent : targets, (id) => wolf[id]).id;
  };
  if (onenightTeamOf(role) === 'wolves') return blameSomeone(guiltyIds(me));

  const { wolf, tanner, noWolf } = weighWorlds({ ...pub, self: { id: me.playerId, story: trueStory(me) } });
  // Somebody seems to have slipped this player a werewolf's card.
  if (wolf[me.playerId] > 0.5) return blameSomeone([me.playerId]);
  const top = topOf(targets, (id) => wolf[id] - tanner[id]);
  return noWolf > wolf[top.id] ? ONENIGHT_NOBODY : top.id;
}

/** Decides from what this seat may know, never from the full state. */
export function chooseOnenightAction(pub: Pub, me: Me, clock: TalkClock): OnenightAction | null {
  switch (pub.phase) {
    case 'role_peek':
      return pub.readyIds.includes(me.playerId) ? null : { type: 'ready' };
    case 'night':
      return me.choice ? null : { type: 'night_choice', places: nightChoice(pub, me) };
    case 'discussion': {
      const said = speak(pub, me, clock);
      if (said) return said;
      const isDone = clock.everybodyHasSpoken && clock.asksForVote && !pub.readyIds.includes(me.playerId);
      return isDone ? { type: 'ready_to_vote', ready: true } : null;
    }
    case 'vote':
      return me.vote ? null : { type: 'cast_vote', targetId: ballot(pub, me) };
    default:
      return null;
  }
}
