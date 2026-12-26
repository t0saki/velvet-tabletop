import { dreamsTellerPicture, type DreamsRound } from '../../../shared/types/dreams.js';

/** An earlier round, with the picture its clue was for. */
export interface PastClue {
  round: DreamsRound;
  picture: string;
  finderIds: string[];
}

const toClue = (round: DreamsRound): PastClue | null => {
  const picture = dreamsTellerPicture(round);
  return picture ? { round, picture: picture.id, finderIds: picture.voterIds } : null;
};

export const allClues = (history: DreamsRound[]): PastClue[] =>
  history.map(toClue).filter((clue): clue is PastClue => clue !== null);

/**
 * The finest clues split the table: about half found the picture. At most one for each
 * storyteller, so that the wall belongs to everybody. If no clue did, the last ones will have to do.
 */
export function bestClues(history: DreamsRound[], count: number): PastClue[] {
  const balance = ({ round, finderIds }: PastClue) => {
    const voters = round.pictures.flatMap((p) => p.voterIds).length;
    return Math.abs(finderIds.length - voters / 2) / voters;
  };
  const all = allClues(history);
  const split = all.filter((clue) => clue.round.outcome === 'some').sort((a, b) => balance(a) - balance(b));
  if (split.length === 0) return all.slice(-count);
  const tellers = split.map((clue) => clue.round.tellerId);
  return split.filter((clue, i) => tellers.indexOf(clue.round.tellerId) === i).slice(0, count);
}
