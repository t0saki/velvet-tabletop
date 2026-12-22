import {
  isEvilRole,
  type AvalonAction,
  type AvalonPrivateState,
  type AvalonPublicState,
  type AvalonVoteEntry,
} from '../../shared/types/avalon.js';
import { pickOne, randomInt, shuffle } from '../lib/random.js';

/**
 * How AI players think. They get exactly what a person in that seat has: the TV and their own
 * phone. Good players weigh every possible group of evil players against the quests and votes
 * so far; evil players run the same reasoning to see how suspicious they look from outside.
 */
export function decideForSeat(pub: AvalonPublicState, me: AvalonPrivateState): AvalonAction | null {
  switch (pub.phase) {
    case 'role_peek':
      return { type: 'peek_ready' };
    case 'team_propose': {
      const size = pub.quests[pub.questIndex].teamSize;
      return pub.draftTeamIds.length === size
        ? { type: 'propose_team', teamIds: pub.draftTeamIds }
        : { type: 'draft_team', teamIds: chooseTeam(pub, me, size) };
    }
    case 'team_vote':
      return { type: 'cast_vote', vote: wantsTeam(pub, me) ? 'approve' : 'reject' };
    case 'quest_execute':
      return { type: 'submit_quest', card: wantsFail(pub, me) ? 'fail' : 'success' };
    case 'lady_peek':
      return { type: 'lady_inspect', targetId: chooseInspection(pub, me) };
    case 'lady_result':
      return { type: 'lady_done' };
    case 'assassin_shot':
      return { type: 'assassinate', targetId: guessMerlin(pub, me) };
    default:
      return null;
  }
}

const chance = (percent: number) => randomInt(100) < percent;
const failedQuests = (pub: AvalonPublicState) => pub.quests.filter((q) => q.status === 'fail').length;
const wonQuests = (pub: AvalonPublicState) => pub.quests.filter((q) => q.status === 'success').length;
const isLastProposal = (pub: AvalonPublicState) => pub.rejectTrack === 4;

// ---------------------------------------------------------------- suspicion

interface Theory {
  evil: Set<string>;
  /** Relative likelihood given everything seen so far. */
  weight: number;
}

/** Things a seat knows for certain. */
interface Facts {
  evil: string[];
  good: string[];
  /** Exactly one of these two is evil (Percival's pair). */
  oneOf?: string[];
}

const NO_FACTS: Facts = { evil: [], good: [] };

function ownFacts(pub: AvalonPublicState, me: AvalonPrivateState): Facts {
  const seen = (as: AvalonPrivateState['sees'][number]['as']) =>
    me.sees.filter((s) => s.as === as).map((s) => s.playerId);
  const found = (faction: 'good' | 'evil') =>
    me.ladyFindings.filter((f) => f.faction === faction).map((f) => f.targetId);
  const pair = seen('merlin_or_morgana');
  return {
    evil: [...seen('evil'), ...seen('ally'), ...found('evil'), ...(me.faction === 'evil' ? [me.playerId] : [])],
    good: [...found('good'), ...(me.faction === 'good' ? [me.playerId] : [])],
    oneOf: pair.length === 2 && pub.roleDeck.includes('morgana') ? pair : undefined,
  };
}

/** What a knight without any special knowledge is sure of. */
const ordinaryFacts = (me: AvalonPrivateState): Facts => ({ evil: [], good: [me.playerId] });

function combinations(ids: string[], size: number): string[][] {
  if (size === 0) return [[]];
  if (ids.length < size) return [];
  const [first, ...rest] = ids;
  return [...combinations(rest, size - 1).map((c) => [first, ...c]), ...combinations(rest, size)];
}

const evilOn = (team: string[], evil: Set<string>) => team.filter((id) => evil.has(id)).length;

/** How often evil players put in a fail when they can. */
const FAIL_RATE = 0.65;

function questLikelihood(evilCount: number, fails: number): number {
  if (fails > evilCount) return 0;
  let ways = 1;
  for (let i = 0; i < fails; i++) ways = (ways * (evilCount - i)) / (i + 1);
  return ways * FAIL_RATE ** fails * (1 - FAIL_RATE) ** (evilCount - fails);
}

/** One player's votes hang together, so a list of them says a little less than it seems. */
function voteLikelihood(entry: AvalonVoteEntry, evil: Set<string>): number {
  if (entry.attempt === 5) return 1;
  const tainted = evilOn(entry.teamIds, evil) > 0;
  let product = 1;
  for (const [id, vote] of Object.entries(entry.votes)) {
    if (vote === 'none') continue;
    const approves = evil.has(id) ? (tainted ? 0.7 : 0.4) : tainted ? 0.45 : 0.65;
    product *= vote === 'approve' ? approves : 1 - approves;
  }
  return product ** 0.9;
}

function theories(pub: AvalonPublicState, facts: Facts): Theory[] {
  const evilTotal = pub.roleDeck.filter(isEvilRole).length;
  const open = pub.playerIds.filter((id) => !facts.evil.includes(id) && !facts.good.includes(id));
  const knownEvil = [...new Set(facts.evil)];
  return combinations(open, evilTotal - knownEvil.length)
    .map((rest) => new Set([...knownEvil, ...rest]))
    .filter((evil) => !facts.oneOf || evilOn(facts.oneOf, evil) === 1)
    .map((evil) => {
      let weight = 1;
      for (const q of pub.quests) {
        if (q.teamIds.length > 0) weight *= questLikelihood(evilOn(q.teamIds, evil), q.failCount);
      }
      for (const entry of pub.voteHistory) weight *= voteLikelihood(entry, evil);
      return { evil, weight };
    });
}

/** Chance that a statement about the evil group is true. */
function likelihood(list: Theory[], holds: (evil: Set<string>) => boolean): number {
  let yes = 0;
  let total = 0;
  for (const { evil, weight } of list) {
    total += weight;
    if (holds(evil)) yes += weight;
  }
  return total > 0 ? yes / total : 0.5;
}

const suspicion = (list: Theory[], id: string) => likelihood(list, (evil) => evil.has(id));

const failRisk = (pub: AvalonPublicState, list: Theory[], team: string[]) =>
  likelihood(list, (evil) => evilOn(team, evil) >= pub.quests[pub.questIndex].requiredFails);

/** The least suspicious players first, with some doubt so that nobody plays like a machine. */
function bySuspicion(list: Theory[], ids: string[]): string[] {
  const score = new Map(ids.map((id) => [id, suspicion(list, id) + randomInt(100) / 3_000]));
  return shuffle(ids).sort((a, b) => (score.get(a) as number) - (score.get(b) as number));
}

// ---------------------------------------------------------------- teams

const others = (pub: AvalonPublicState, me: AvalonPrivateState) =>
  pub.playerIds.filter((id) => id !== me.playerId);

function chooseTeam(pub: AvalonPublicState, me: AvalonPrivateState, size: number): string[] {
  if (me.faction === 'evil') return chooseEvilTeam(pub, me, size);
  // Merlin sometimes leads the first quest like someone who knows nothing.
  const pretends = me.role === 'merlin' && pub.questIndex === 0 && chance(35);
  const facts = pretends ? ordinaryFacts(me) : ownFacts(pub, me);
  return [me.playerId, ...bySuspicion(theories(pub, facts), others(pub, me))].slice(0, size);
}

/** Just enough evil to spoil the quest, hidden among the most trusted good players. */
function chooseEvilTeam(pub: AvalonPublicState, me: AvalonPrivateState, size: number): string[] {
  const outside = theories(pub, NO_FACTS);
  const gang = [me.playerId, ...me.sees.map((s) => s.playerId)];
  const evil = [...new Set([me.playerId, ...bySuspicion(outside, gang)])];
  const good = bySuspicion(outside, pub.playerIds.filter((id) => !gang.includes(id)));
  const needed = Math.min(pub.quests[pub.questIndex].requiredFails, evil.length);
  return [...evil.slice(0, needed), ...good, ...evil.slice(needed)].slice(0, size);
}

function wantsTeam(pub: AvalonPublicState, me: AvalonPrivateState): boolean {
  if (me.faction === 'evil') return evilWantsTeam(pub, me);
  if (isLastProposal(pub)) return true;
  // Voting perfectly gets Merlin killed: while little is at stake, vote like an ordinary knight.
  const pretends = me.role === 'merlin' && failedQuests(pub) < 2 && chance(45);
  return looksFine(pub, me, theories(pub, pretends ? ordinaryFacts(me) : ownFacts(pub, me)));
}

/**
 * Compare the team with the best one this player could imagine without being on it. The margins
 * here, in FAIL_RATE and in the percentages below were tuned together over thousands of all-AI
 * matches, so that evil wins half to two thirds of them at every table size.
 */
function looksFine(pub: AvalonPublicState, me: AvalonPrivateState, list: Theory[]): boolean {
  const best = bySuspicion(list, others(pub, me)).slice(0, pub.teamIds.length);
  const margin = 0.03 * pub.rejectTrack + randomInt(100) / 3_000;
  return failRisk(pub, list, pub.teamIds) <= failRisk(pub, list, best) + margin;
}

function evilWantsTeam(pub: AvalonPublicState, me: AvalonPrivateState): boolean {
  const gang = new Set([me.playerId, ...me.sees.map((s) => s.playerId)]);
  if (evilOn(pub.teamIds, gang) >= pub.quests[pub.questIndex].requiredFails) {
    // Approving a team the whole table distrusts would give the game away.
    const distrusted = !looksFine(pub, me, theories(pub, NO_FACTS));
    return isLastProposal(pub) || !distrusted || chance(55);
  }
  // One more rejection wins the match.
  return !isLastProposal(pub) && chance(wonQuests(pub) === 2 ? 30 : 55);
}

// ---------------------------------------------------------------- quests

function wantsFail(pub: AvalonPublicState, me: AvalonPrivateState): boolean {
  if (me.faction === 'good') return false;
  const gang = [me.playerId, ...me.sees.map((s) => s.playerId)];
  const present = pub.teamIds.filter((id) => gang.includes(id));
  const needed = pub.quests[pub.questIndex].requiredFails;
  if (present.length < needed) return false;
  // Two fails would expose two players, so the ones seated first do it and the others lie low.
  if (present.indexOf(me.playerId) >= needed) return false;
  if (failedQuests(pub) === 2 || wonQuests(pub) === 2) return true;
  return chance(pub.questIndex === 0 ? 30 : 65);
}

// ---------------------------------------------------------------- lady and assassin

function chooseInspection(pub: AvalonPublicState, me: AvalonPrivateState): string {
  const allowed = pub.playerIds.filter((id) => !pub.lady?.testedIds.includes(id));
  const known = new Set(me.sees.map((s) => s.playerId));
  const unknown = allowed.filter((id) => !known.has(id));
  if (unknown.length === 0) return pickOne(allowed);
  if (me.faction === 'evil') return pickOne(unknown);
  return bySuspicion(theories(pub, ownFacts(pub, me)), unknown).at(-1) as string;
}

/** Merlin is the good player whose votes and teams knew more than they should have. */
function guessMerlin(pub: AvalonPublicState, me: AvalonPrivateState): string {
  const gang = new Set(ownFacts(pub, me).evil);
  const suspects = pub.playerIds.filter((id) => !gang.has(id));
  const insight = new Map(suspects.map((id) => [id, randomInt(100) / 5]));
  const credit = (id: string, points: number) => {
    if (insight.has(id)) insight.set(id, (insight.get(id) as number) + points);
  };
  for (const entry of pub.voteHistory) {
    if (entry.attempt === 5) continue;
    const tainted = evilOn(entry.teamIds, gang) > 0;
    for (const [id, vote] of Object.entries(entry.votes)) {
      if (vote !== 'none') credit(id, (vote === 'reject') === tainted ? 1 : -1);
    }
    credit(entry.leaderId, tainted ? -1.5 : 1.5);
  }
  return suspects.reduce((a, b) => ((insight.get(b) as number) > (insight.get(a) as number) ? b : a));
}
