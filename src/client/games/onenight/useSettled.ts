import { useEffect, useState } from 'react';

const SETTLE_MS = 600;

/**
 * False for a moment after the buttons were exchanged for others. A tap that was meant for the old
 * ones, or the second half of a double tap, must not hit whatever took their place.
 */
export function useSettled(scene: string): boolean {
  const [settled, setSettled] = useState(scene);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(scene), SETTLE_MS);
    return () => clearTimeout(timer);
  }, [scene]);
  return settled === scene;
}
