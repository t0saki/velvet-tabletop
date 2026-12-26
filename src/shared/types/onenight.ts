export type OnenightRoleSet = 'simple' | 'standard' | 'wild';

export interface OnenightOptions {
  roleSet: OnenightRoleSet;
  /** 0 means: decided by the number of players. */
  talkSeconds: number;
}

export type OnenightRole =
  | 'werewolf'
  | 'minion'
  | 'seer'
  | 'robber'
  | 'troublemaker'
  | 'drunk'
  | 'insomniac'
  | 'tanner'
  | 'hunter'
  | 'villager';

/** The order the set is shown in. Whoever does something at night comes first, in night order. */
export const ONENIGHT_ROLES: readonly OnenightRole[] = [
  'werewolf',
  'minion',
  'seer',
  'robber',
  'troublemaker',
  'drunk',
  'insomniac',
  'tanner',
  'hunter',
  'villager',
];

/** These wake up in this order; the others sleep through the night. */
export const ONENIGHT_NIGHT_ORDER: readonly OnenightRole[] = ONENIGHT_ROLES.slice(0, 7);

/** Where a card lies: in front of a player (the player's id) or in the middle. */
export type OnenightPlace = string;
export const ONENIGHT_MIDDLE: readonly OnenightPlace[] = ['middle-1', 'middle-2', 'middle-3'];
export const onenightIsMiddle = (place: OnenightPlace): boolean => ONENIGHT_MIDDLE.includes(place);

/** A vote for this means: nobody should go out. */
export const ONENIGHT_NOBODY = 'nobody';

export type OnenightTeam = 'village' | 'wolves' | 'tanner';

export function onenightTeamOf(role: OnenightRole): OnenightTeam {
  if (role === 'werewolf' || role === 'minion') return 'wolves';
  return role === 'tanner' ? 'tanner' : 'village';
}

/** What a player may pick at night: either so many players, or so many middle cards. */
export interface OnenightTask {
  players: number;
  middle: number;
  /** Picking nothing is allowed as well. */
  optional: boolean;
}

/** `alone`: the only werewolf among the players. Whoever has nothing to do names a suspect. */
export function onenightTask(role: OnenightRole, alone: boolean): OnenightTask {
  switch (role) {
    case 'seer':
      return { players: 1, middle: 2, optional: true };
    case 'troublemaker':
      return { players: 2, middle: 0, optional: true };
    case 'drunk':
      return { players: 0, middle: 1, optional: false };
    case 'werewolf':
      return alone ? { players: 0, middle: 1, optional: true } : { players: 1, middle: 0, optional: true };
    default:
      return { players: 1, middle: 0, optional: true };
  }
}

/** Whether these places, all different and none of them the player's own, complete the task. */
export function onenightFulfils(task: OnenightTask, places: readonly OnenightPlace[]): boolean {
  if (places.length === 0) return task.optional;
  const middle = places.filter(onenightIsMiddle).length;
  if (middle === 0) return places.length === task.players;
  return middle === places.length && middle === task.middle;
}

export interface OnenightSight {
  place: OnenightPlace;
  role: OnenightRole;
}

/** What somebody did and saw at night. The truth has this shape, and so has every claim. */
export interface OnenightStory {
  role: OnenightRole;
  /** For the robber and the insomniac: the own card, after the swap or at dawn. */
  seen: OnenightSight[];
  swapped?: [OnenightPlace, OnenightPlace];
}

export interface OnenightNightStep extends OnenightStory {
  /** Two werewolves share one step. */
  actorIds: string[];
  /** Did not choose in time, so nothing was looked at or swapped. */
  timedOut?: boolean;
}

export interface OnenightClaim {
  /** null after it was taken back. */
  story: OnenightStory | null;
  /** Roles this player claimed before and gave up, oldest first. */
  earlier: OnenightRole[];
}

export type OnenightPhase =
  | 'role_peek'
  | 'night'
  | 'dawn'
  | 'discussion'
  | 'vote'
  | 'vote_reveal'
  /** The cards of everybody who is out are turned over. Left out when nobody is. */
  | 'cards'
  | 'winner'
  | 'replay'
  | 'game_over';

export interface OnenightOut {
  playerId: string;
  /** The card at the end of the night. */
  role: OnenightRole;
  /** Taken along by the hunter. */
  shotBy?: string;
}

/**
 * Who goes out by the votes: whoever has the most, all of them if they are level. Nobody does when
 * no player has two votes, or when more votes than that say so.
 */
export function onenightVotedOut(playerIds: readonly string[], votes: Record<string, string>): string[] {
  const votesFor = (target: string) => Object.values(votes).filter((v) => v === target).length;
  const most = Math.max(...playerIds.map(votesFor));
  if (most < 2 || votesFor(ONENIGHT_NOBODY) > most) return [];
  return playerIds.filter((id) => votesFor(id) === most);
}

export type OnenightReason =
  | 'wolf_out'
  | 'wolves_hidden'
  | 'tanner_out'
  /** No werewolf among the players from here on. */
  | 'nobody_out'
  | 'minion_out'
  | 'minion_hidden'
  | 'innocent_out';

export interface OnenightResult {
  reason: OnenightReason;
  /** Empty when everybody lost. The tanner can win together with the village. */
  winners: OnenightTeam[];
  winnerIds: string[];
  points: Record<string, number>;
  /** Werewolves among the players at the end of the night. */
  wolfIds: string[];
}

/** Everything that was hidden. */
export interface OnenightTruth {
  dealt: Record<OnenightPlace, OnenightRole>;
  final: Record<OnenightPlace, OnenightRole>;
  night: OnenightNightStep[];
  /** Named a werewolf before knowing anything. */
  hunchIds: string[];
}

export interface OnenightPublicState {
  phase: OnenightPhase;
  phaseDeadline?: number;
  playerIds: string[];
  /** All cards of this match in display order: three more than players. */
  deck: OnenightRole[];
  /** Has seen the card, or wants to vote. */
  readyIds: string[];
  claims: Record<string, OnenightClaim>;
  votedIds: string[];
  /** Player id or ONENIGHT_NOBODY; whoever is missing did not vote in time. Only once all are opened. */
  votes: Record<string, string> | null;
  outs: OnenightOut[] | null;
  result: OnenightResult | null;
  truth: OnenightTruth | null;
}

export interface OnenightPrivateState {
  playerId: string;
  /** The card this player was dealt. It may lie somewhere else by now. */
  role: OnenightRole;
  /** For werewolves the other one, for the minion all of them. */
  wolfIds?: string[];
  /** This player's pick tonight. */
  choice?: OnenightPlace[];
  /** What the night brought, from dawn on. Null for whoever slept through it. */
  story: OnenightNightStep | null;
  vote?: string;
}

/** The card this player believes to hold: the robber and the insomniac have seen it again. */
export function onenightKnownRole({ role, story, playerId }: OnenightPrivateState): OnenightRole {
  return story?.seen.find((s) => s.place === playerId)?.role ?? role;
}

/** The staging of the reveals, shared so that the clock and every screen agree on it. */
export interface OnenightTimeline {
  leadMs: number;
  stepMs: number;
  totalMs: number;
}

const timeline = (leadMs: number, stepMs: number, steps: number, tailMs: number): OnenightTimeline => ({
  leadMs,
  stepMs,
  totalMs: leadMs + stepMs * steps + tailMs,
});

const between = (min: number, value: number, max: number) => Math.round(Math.min(max, Math.max(min, value)));

export const onenightVoteTimeline = (players: number): OnenightTimeline =>
  timeline(1_000, between(380, 3_600 / players, 700), players, 2_600);

/** Each card lies there for a moment before it turns: everything depends on it. */
export const ONENIGHT_FLIP_MS = 1_600;
export const onenightCardsTimeline = (cards: number): OnenightTimeline => timeline(700, 3_000, cards, 900);

export const onenightReplayTimeline = (steps: number): OnenightTimeline =>
  timeline(2_000, between(2_600, 20_000 / Math.max(1, steps), 3_600), steps, 1_200);
