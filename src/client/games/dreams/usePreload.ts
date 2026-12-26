import { useEffect } from 'react';
import { DREAMS_PICTURE_IDS } from '../../../shared/types/dreams.js';
import { pictureUrl } from './Picture.js';

const REST_AFTER_MS = 2_500;
const loading = new Map<string, Promise<void>>();

function load(id: string): Promise<void> {
  const known = loading.get(id);
  if (known) return known;
  const done = new Promise<void>((resolve) => {
    const image = new Image();
    image.onload = () => resolve();
    image.onerror = () => {
      loading.delete(id);
      resolve();
    };
    image.src = pictureUrl(id);
  });
  loading.set(id, done);
  return done;
}

/** Loads the pictures needed now, and later all others one by one, so that none appears late. */
export function usePreload(needed: string[]): void {
  const key = needed.join();
  useEffect(() => {
    for (const id of key.split(',').filter(Boolean)) void load(id);
  }, [key]);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(async () => {
      for (const id of DREAMS_PICTURE_IDS) {
        if (!active) return;
        await load(id);
      }
    }, REST_AFTER_MS);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, []);
}
