import type { LocalizedText } from './common.js';

export type AvalonRole =
  | 'merlin'
  | 'percival'
  | 'loyal'
  | 'morgana'
  | 'assassin'
  | 'mordred'
  | 'oberon'
  | 'minion';

export type AvalonFaction = 'good' | 'evil';
export type AvalonVote = 'approve' | 'reject';
export type AvalonCard = 'success' | 'fail';

export type AvalonPhase =
  | 'role_peek'
  | 'team_propose'
  | 'team_vote'
  | 'vote_reveal'
  | 'quest_execute'
  | 'quest_reveal'
  | 'quest_result'
  | 'lady_peek'
  | 'lady_result'
  | 'assassin_shot'
  | 'assassin_reveal'
  | 'game_over';

export interface AvalonOptions {
  includePercivalMorgana: boolean;
  includeMordred: boolean;
  includeOberon: boolean;
  includeLadyOfTheLake: boolean;
  /** How long each leader has to talk with the table and name a team. */
  discussionSec: number;
}

export type AvalonAction =
  | { type: 'peek_ready' }
  | { type: 'draft_team'; teamIds: string[] }
  | { type: 'propose_team'; teamIds: string[] }
  | { type: 'cast_vote'; vote: AvalonVote }
  | { type: 'submit_quest'; card: AvalonCard }
  | { type: 'lady_inspect'; targetId: string }
  | { type: 'lady_done' }
  | { type: 'assassinate'; targetId: string };

export function isEvilRole(role: AvalonRole): boolean {
  return role !== 'merlin' && role !== 'percival' && role !== 'loyal';
}

/** The screens work out how much to show from the time left, so a reload never restarts a reveal. */
export const VOTE_REVEAL = { totalMs: 5_500, flipMs: 1_000, verdictMs: 1_900 } as const;
export const QUEST_REVEAL = { firstCardMs: 1_800, nextCardMs: 1_300, tailMs: 1_600 } as const;

export function questRevealMs(cards: number): number {
  return QUEST_REVEAL.firstCardMs + (cards - 1) * QUEST_REVEAL.nextCardMs + QUEST_REVEAL.tailMs;
}

export function revealedCardCount(cards: number, remainingMs: number): number {
  const sinceFirst = questRevealMs(cards) - remainingMs - QUEST_REVEAL.firstCardMs;
  if (sinceFirst < 0) return 0;
  return Math.min(cards, Math.floor(sinceFirst / QUEST_REVEAL.nextCardMs) + 1);
}

export interface AvalonQuestRecord {
  questIndex: number;
  teamSize: number;
  requiredFails: number;
  status: 'pending' | 'active' | 'success' | 'fail';
  teamIds: string[];
  failCount: number;
}

export interface AvalonVoteEntry {
  questIndex: number;
  /** 1 to 5. */
  attempt: number;
  leaderId: string;
  teamIds: string[];
  /** 'none': the clock ran out before this player voted. */
  votes: Record<string, AvalonVote | 'none'>;
  approved: boolean;
}

export interface AvalonLadyInspection {
  questIndex: number;
  holderId: string;
  targetId: string;
}

export interface AvalonPublicState {
  phase: AvalonPhase;
  phaseDeadline?: number;
  /** Everyone in the match, in seat order; the lead moves down this list. */
  playerIds: string[];
  /** Everyone the table is waiting for right now, in seat order. */
  waitingIds: string[];

  roleDeck: AvalonRole[];
  /** Chosen by the host, but there were not enough evil seats for them. */
  leftOutRoles: AvalonRole[];

  questIndex: number;
  quests: AvalonQuestRecord[];
  leaderId: string;
  /** The next four leaders: whoever is not reached by rejections leads after the quest. */
  nextLeaderIds: string[];
  rejectTrack: number;

  /** What the leader has picked so far. */
  draftTeamIds: string[];
  /** The team on the table, from the proposal until the quest is over. */
  teamIds: string[];
  /** 'clock': the leader's unfinished pick went ahead; 'random': nobody had led for a full circle. */
  proposedBy: 'leader' | 'clock' | 'random';
  /** Something was skipped because time ran out. */
  notice?: { kind: 'lead_passed' | 'lady_unused'; playerId: string };

  voteHistory: AvalonVoteEntry[];
  /** The vote being turned over; it joins `voteHistory` when the reveal is done. */
  voteResult?: AvalonVoteEntry;
  /** Shuffled quest cards, from the reveal until the next proposal. */
  questCards?: AvalonCard[];

  lady?: { holderId: string; testedIds: string[]; history: AvalonLadyInspection[] };
  assassinId?: string;
  assassinTargetId?: string;

  winner?: AvalonFaction;
  winReason?: LocalizedText;
  /** What each player takes into the evening's score, once the match is over. */
  points?: Record<string, number>;
  /** Everything that was secret, once the match is over. */
  secrets?: {
    roles: Record<string, AvalonRole>;
    /** Per quest: the card each member put in, or 'none' when the clock played for them. */
    questCards: Array<Record<string, AvalonCard | 'none'>>;
    ladyFindings: Array<AvalonLadyInspection & { faction: AvalonFaction }>;
  };
}

export interface AvalonPrivateState {
  playerId: string;
  role: AvalonRole;
  faction: AvalonFaction;
  /** What this role was told at the start. */
  sees: Array<{ playerId: string; as: 'evil' | 'ally' | 'merlin_or_morgana' }>;
  myVote?: AvalonVote;
  ladyFindings: Array<{ targetId: string; faction: AvalonFaction; questIndex: number }>;
}
