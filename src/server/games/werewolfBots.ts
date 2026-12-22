import type { WerewolfPrivateState, WerewolfPublicState } from '../../shared/types/werewolf.js';
import { pickOne, randomInt } from '../lib/random.js';
import type { WerewolfAction } from './werewolf.js';

type Pub = WerewolfPublicState;
type Me = WerewolfPrivateState;

/** Weight of a pack in which one member voted for another. */
const VOTED_FOR_PACKMATE = 0.35;
/** Weight of a pack for each ballot against it from someone who then died at night. */
const REMOVED_AN_ACCUSER = 1.5;
/** The witch uses her poison only when she is more sure than this. */
const POISON_SUSPICION = 0.5;

/**
 * Sorts the night deaths as far as this player can tell who did it: whoever the pack removed was
 * no wolf, and of two deaths in one night one was poisoned, so at most one of them was a wolf.
 */
function readNightDeaths(pub: Pub, me: Me): { removedByPack: Set<string>; pairs: string[][] } {
  const removedByPack = new Set<string>();
  const pairs: string[][] = [];
  for (const entry of pub.log) {
    if (entry.kind !== 'night') continue;
    const unexplained = entry.deaths.filter((id) => id !== me.potions?.poisonedId);
    if (unexplained.length === 1) removedByPack.add(unexplained[0]);
    if (unexplained.length === 2) pairs.push(unexplained);
  }
  return { removedByPack, pairs };
}

/**
 * How likely each other living player is to be a wolf, from 0 to 1, as far as this player can
 * tell. It weighs every possible pack against what everybody has seen: wolves rarely vote for
 * each other, people the pack removed at night were innocent, and they were often removed for
 * having voted against it.
 */
export function suspicionOf(pub: Pub, me: Me): Record<string, number> {
  const everyone = [...pub.aliveIds, ...pub.deaths.map((d) => d.playerId)];
  const { removedByPack, pairs } = readNightDeaths(pub, me);
  const innocent = new Set(removedByPack);
  for (const entry of pub.log) if (entry.kind === 'shot') innocent.add(entry.hunterId);
  if (me.role !== 'werewolf') innocent.add(me.playerId);
  if (me.potions?.healedId) innocent.add(me.potions.healedId);
  const guilty = new Set<string>();
  for (const check of me.seerChecks ?? []) (check.isWolf ? guilty : innocent).add(check.targetId);
  for (const id of guilty) innocent.delete(id);

  const ballots = pub.log.flatMap((e) =>
    e.kind === 'vote' && e.record.topic === 'exile' ? Object.entries(e.record.ballots) : [],
  );

  const living = new Set(pub.aliveIds);
  const weightOf = (pack: string[]) => {
    const alive = pack.filter((id) => living.has(id)).length;
    const matchIsOver = alive === 0 || (alive * 2 >= living.size && pub.phase !== 'hunter');
    if (matchIsOver || pairs.some((pair) => pair.every((id) => pack.includes(id)))) return 0;
    let weight = 1;
    for (const [voter, target] of ballots) {
      if (!pack.includes(target)) continue;
      if (pack.includes(voter)) weight *= VOTED_FOR_PACKMATE;
      if (removedByPack.has(voter)) weight *= REMOVED_AN_ACCUSER;
    }
    return weight;
  };

  const unknown = everyone.filter((id) => !innocent.has(id) && !guilty.has(id));
  const share = new Map<string, number>();
  let total = 0;
  for (const rest of combinations(unknown, pub.rolePool.werewolf - guilty.size)) {
    const pack = [...guilty, ...rest];
    const weight = weightOf(pack);
    total += weight;
    for (const id of pack) share.set(id, (share.get(id) ?? 0) + weight);
  }
  return Object.fromEntries(
    pub.aliveIds
      .filter((id) => id !== me.playerId)
      // Two people with the same evidence do not always point at the same player.
      .map((id) => [id, (share.get(id) ?? 0) / (total || 1) + randomInt(100) / 1_000]),
  );
}

function combinations(items: string[], size: number): string[][] {
  if (size <= 0) return [[]];
  return items.flatMap((item, i) =>
    combinations(items.slice(i + 1), size - 1).map((rest) => [item, ...rest]),
  );
}

function mostSuspect(score: Record<string, number>, among: string[]): string | null {
  const known = among.filter((id) => id in score);
  if (known.length === 0) return null;
  return known.reduce((a, b) => (score[b] > score[a] ? b : a));
}

function nightChoice(pub: Pub, me: Me, isPerson: (id: string) => boolean): WerewolfAction | null {
  const choose = (targetId: string | null, heal = false): WerewolfAction => ({
    type: 'night_choice',
    targetId,
    heal,
  });
  const others = pub.aliveIds.filter((id) => id !== me.playerId);
  const night = me.night;
  if (!night) return null;

  if (me.alive && me.role === 'werewolf' && pub.phase === 'night_act') {
    const lead = Object.entries(night.packPicks ?? {}).find(([id]) => isPerson(id));
    if (lead) return night.done && night.targetId === lead[1] ? null : choose(lead[1]);
    if (night.done) return null;
    const agreed = Object.values(night.packPicks ?? {})[0];
    if (agreed) return choose(agreed);
    return choose(wolfVictim(pub, me));
  }
  if (night.done) return null;

  const suspicion = suspicionOf(pub, me);
  if (me.alive && pub.phase === 'night_act' && me.role === 'seer') {
    const checked = new Set(me.seerChecks?.map((c) => c.targetId));
    return choose(mostSuspect(suspicion, others.filter((id) => !checked.has(id))));
  }
  if (me.alive && pub.phase === 'night_act' && me.role === 'guard') {
    const allowed = pub.aliveIds.filter((id) => id !== me.lastGuardedId);
    const { sheriffId } = pub;
    if (sheriffId && allowed.includes(sheriffId) && randomInt(2) === 0) return choose(sheriffId);
    return choose(allowed.length > 0 ? pickOne(allowed) : null);
  }
  if (me.alive && pub.phase === 'night_witch' && me.role === 'witch') {
    if (night.attackedId) return choose(null, true);
    const canPoison = me.potions?.poison && !(pub.calmFirstNight && pub.dayNumber === 1);
    const target = mostSuspect(suspicion, others);
    const reason = target !== null && suspicion[target] > POISON_SUSPICION;
    return choose(canPoison && reason ? target : null);
  }
  const pack = me.packIds ?? [];
  return choose(mostSuspect(suspicion, others.filter((id) => !pack.includes(id))));
}

function wolfVictim(pub: Pub, me: Me): string {
  const pack = me.packIds ?? [];
  const prey = pub.aliveIds.filter((id) => !pack.includes(id));
  const dangerous = prey.filter((id) =>
    pub.log.some((e) => e.kind === 'vote' && pack.includes(e.record.ballots[id])),
  );
  if (pub.sheriffId && prey.includes(pub.sheriffId)) dangerous.push(pub.sheriffId);
  return pickOne(dangerous.length > 0 && randomInt(4) === 0 ? dangerous : prey);
}

function ballotFor(pub: Pub, me: Me): WerewolfAction {
  const vote = (targetId: string | null): WerewolfAction => ({
    type: 'cast_vote',
    targetId: targetId ?? 'abstain',
  });
  const candidates = pub.vote?.candidateIds.filter((id) => id !== me.playerId) ?? [];
  const suspicion = suspicionOf(pub, me);
  const pack = me.packIds ?? [];
  if (pub.vote?.topic === 'sheriff') {
    const mate = candidates.find((id) => pack.includes(id));
    if (mate && randomInt(2) === 0) return vote(mate);
    const trusted = [...candidates].sort((a, b) => suspicion[a] - suspicion[b]);
    return vote(trusted[0] ?? null);
  }
  return vote(mostSuspect(suspicion, candidates.filter((id) => !pack.includes(id))));
}

export function chooseBotAction(
  pub: Pub,
  me: Me,
  isPerson: (id: string) => boolean,
): WerewolfAction | null {
  const id = me.playerId;
  switch (pub.phase) {
    case 'role_peek':
      return pub.readyIds.includes(id) ? null : { type: 'ready' };
    case 'night_act':
    case 'night_witch':
      return nightChoice(pub, me, isPerson);
    case 'sheriff_signup':
      if (!me.alive || me.mySignup !== undefined) return null;
      return { type: 'sheriff_signup', run: me.role === 'seer' || randomInt(10) < 3 };
    case 'speech':
      return pub.speech?.speakerId === id ? { type: 'end_speech' } : null;
    case 'vote':
      if (!pub.vote?.voterIds.includes(id) || me.myBallot !== undefined) return null;
      return ballotFor(pub, me);
    case 'hunter': {
      if (pub.hunterId !== id) return null;
      return { type: 'hunter_shoot', targetId: mostSuspect(suspicionOf(pub, me), pub.aliveIds) };
    }
    case 'badge': {
      if (pub.badgeFromId !== id) return null;
      const mate = me.packIds?.find((wolf) => pub.aliveIds.includes(wolf));
      const suspicion = suspicionOf(pub, me);
      const trusted = [...pub.aliveIds].sort((a, b) => suspicion[a] - suspicion[b]);
      return { type: 'pass_badge', targetId: mate ?? trusted[0] ?? null };
    }
    default:
      return null;
  }
}
