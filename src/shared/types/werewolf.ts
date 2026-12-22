export type WerewolfRole = 'werewolf' | 'villager' | 'seer' | 'witch' | 'hunter' | 'guard';

export interface WerewolfOptions {
  speechSeconds: number;
  enableSheriff: boolean;
  sameGuardHealDies: boolean;
  /** Who joins the seer at a table of five. The draw is announced before anyone acts. */
  fifthRole: 'random' | 'witch' | 'guard';
}

export type WerewolfPhase =
  | 'role_peek'
  /** Guard, wolves and seer choose; everyone else names a suspect. */
  | 'night_act'
  /** The witch chooses; everyone else names a suspect again. Runs whether or not she is alive. */
  | 'night_witch'
  | 'dawn'
  | 'hunter'
  | 'shot_result'
  | 'badge'
  | 'badge_result'
  | 'sheriff_signup'
  | 'speech'
  | 'vote'
  | 'vote_result'
  | 'game_over';

export type WerewolfSpeechTopic = 'last_words' | 'campaign' | 'discussion' | 'tie';
export type WerewolfVoteTopic = 'exile' | 'sheriff';
export type WerewolfBallot = string | 'abstain';

/** 'night' covers wolves and poison alike until the match is over. */
export type WerewolfDeathCause = 'night' | 'poison' | 'exile' | 'shot';

export interface WerewolfDeath {
  playerId: string;
  cause: WerewolfDeathCause;
  day: number;
}

export interface WerewolfVoteRecord {
  topic: WerewolfVoteTopic;
  day: number;
  revote: boolean;
  /** Only ballots that were cast; `missing` ran out of time. */
  ballots: Record<string, WerewolfBallot>;
  missing: string[];
  /** Whose exile ballot counted 1.5 times. */
  sheriffId: string | null;
  outcome: 'chosen' | 'tie' | 'none';
  chosenId: string | null;
  tiedIds: string[];
}

export type WerewolfLogEntry =
  | { kind: 'night'; day: number; deaths: string[] }
  | { kind: 'shot'; day: number; hunterId: string; targetId: string | null; timedOut: boolean }
  | { kind: 'badge'; day: number; fromId: string; toId: string | null; timedOut: boolean }
  | { kind: 'sheriff'; day: number; playerId: string | null; unopposed: boolean }
  | { kind: 'vote'; day: number; record: WerewolfVoteRecord };

export interface WerewolfNightRecord {
  night: number;
  attackedId: string | null;
  guardedId: string | null;
  healed: boolean;
  poisonedId: string | null;
  check: { targetId: string; isWolf: boolean } | null;
}

export interface WerewolfSpeech {
  topic: WerewolfSpeechTopic;
  speakerId: string;
  queue: string[];
  /** Set for the discussion: who opens it and which way it goes round. */
  order?: { firstId: string; reverse: boolean };
}

/** Everything that was hidden: for the end of the match, and for the dead who ask to see it. */
export interface WerewolfTruth {
  roles: Record<string, WerewolfRole>;
  nights: WerewolfNightRecord[];
}

export interface WerewolfPublicState {
  phase: WerewolfPhase;
  dayNumber: number;
  aliveIds: string[];
  deaths: WerewolfDeath[];
  rolePool: Record<WerewolfRole, number>;
  /** Small tables start with a night on which nobody can die. */
  calmFirstNight: boolean;
  /** At a table of five the witch only has poison. */
  witchHasNoAntidote: boolean;
  readyIds: string[];
  sheriffId: string | null;
  /** Who has answered the sheriff question; what they answered shows once everybody has. */
  answeredIds: string[];
  speech?: WerewolfSpeech;
  vote?: {
    topic: WerewolfVoteTopic;
    revote: boolean;
    candidateIds: string[];
    voterIds: string[];
    votedIds: string[];
  };
  hunterId?: string;
  badgeFromId?: string;
  log: WerewolfLogEntry[];
  winner?: 'villagers' | 'werewolves';
  /** What each player takes into the evening's score, once the match is over. */
  points?: Record<string, number>;
  truth?: WerewolfTruth;
  /** Whose suspicions at night were right most often. */
  sharpestEye?: { playerId: string; hits: number; guesses: number };
  phaseDeadline?: number;
}

export interface WerewolfNightView {
  done: boolean;
  targetId: string | null;
  heal: boolean;
  /** Wolves only: what the pack is choosing. */
  packPicks?: Record<string, string | null>;
  /** Witch only, while the antidote is left. */
  attackedId?: string | null;
  /** Seer only, after choosing. */
  result?: { targetId: string; isWolf: boolean };
}

export interface WerewolfPrivateState {
  playerId: string;
  role: WerewolfRole;
  alive: boolean;
  /** The whole pack, including this player and the dead. */
  packIds?: string[];
  night?: WerewolfNightView;
  seerChecks?: Array<{ targetId: string; isWolf: boolean; night: number }>;
  potions?: { antidote: boolean; poison: boolean; healedId: string | null; poisonedId: string | null };
  lastGuardedId?: string | null;
  myBallot?: WerewolfBallot;
  mySignup?: boolean;
  /** Out of the match with nothing left to say: may look at everything. */
  canSeeTruth: boolean;
  truth?: WerewolfTruth;
}
