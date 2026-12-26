import { useState } from 'react';

const SLOT = 'vt_dreams_notes';

interface Notes {
  match: string;
  /** By picture. */
  texts: Record<string, string>;
}

function load(match: string): Notes {
  try {
    const saved = JSON.parse(sessionStorage.getItem(SLOT) ?? 'null') as Notes | null;
    if (saved?.match === match) return saved;
  } catch {
    // Nothing usable is stored.
  }
  return { match, texts: {} };
}

function save(notes: Notes): Notes {
  try {
    sessionStorage.setItem(SLOT, JSON.stringify(notes));
  } catch {
    // Storage is full or blocked: the notes are still on the screen.
  }
  return notes;
}

/** Forgets the pictures that have left the hand: should one come back, its clue is known by then. */
function loadFor(match: string, hand: string[] | undefined): Notes {
  const { texts } = load(match);
  if (!hand) return { match, texts };
  return save({ match, texts: Object.fromEntries(Object.entries(texts).filter(([picture]) => hand.includes(picture))) });
}

/**
 * What this player has written for each picture in the hand, so that waiting for others is time
 * to prepare. Kept in the tab: a reload loses nothing.
 */
export function useNotes(match: string, hand: string[] | undefined) {
  const [notes, setNotes] = useState(() => loadFor(match, hand));
  return {
    noteOf: (picture: string) => notes.texts[picture] ?? '',
    setNote: (picture: string, text: string) =>
      setNotes(save({ match, texts: { ...notes.texts, [picture]: text } })),
  };
}
