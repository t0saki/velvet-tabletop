/**
 * Unfinished work, kept in the tab so that a reload or a dropped connection loses nothing.
 * There is one slot for the drawing and one for the sentence; the key says which round it is.
 */
export type DraftKind = 'drawing' | 'sentence';

const slot = (kind: DraftKind) => `vt_sketch_${kind}`;

export function saveDraft(kind: DraftKind, key: string, value: string): void {
  try {
    if (value) sessionStorage.setItem(slot(kind), JSON.stringify({ key, value }));
    else sessionStorage.removeItem(slot(kind));
  } catch {
    // Storage is full or blocked: the work is still on the screen.
  }
}

export function loadDraft(kind: DraftKind, key: string): string {
  try {
    const saved = JSON.parse(sessionStorage.getItem(slot(kind)) ?? 'null') as { key: string; value: string } | null;
    return saved?.key === key ? saved.value : '';
  } catch {
    return '';
  }
}
