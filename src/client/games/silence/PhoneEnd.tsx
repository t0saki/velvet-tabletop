import React from 'react';
import type { SilencePublicState } from '../../../shared/types/silence.js';
import { useI18n } from '../../i18n/useI18n.js';
import { pointsEach } from '../../ui/results.js';
import type { Seats } from '../../ui/useSeats.js';
import { HandsLeft, LevelsDone, Moments, Team } from './moments.js';
import { T } from './text.js';

export const PhoneEnd: React.FC<{ pub: SilencePublicState; seats: Seats }> = ({ pub, seats }) => {
  const { pick } = useI18n();
  const { won, levelsDone, points } = pub.result!;
  return (
    <>
      <section className="velvet-panel px-4 py-5 text-center">
        <LevelsDone done={levelsDone} of={pub.levels} className="text-7xl" />
        <p className="mt-1 text-sm text-slate-300">{pick(T.levelsDone)}</p>
        <p className="mt-2 text-base font-bold text-gold-soft">{pick(pointsEach(points))}</p>
      </section>
      {won && <Team pub={pub} seats={seats} />}
      <Moments pub={pub} seats={seats} />
      <HandsLeft pub={pub} seats={seats} />
    </>
  );
};
