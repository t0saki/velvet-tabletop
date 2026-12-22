import React from 'react';
import type { LocalizedText } from '../../shared/types/common.js';
import { useI18n } from '../i18n/useI18n.js';

export const ordinal = (n: number): string => ['1st', '2nd', '3rd'][n - 1] ?? `${n}th`;

export const youFinished = (place: number): LocalizedText => ({
  zh: `你是第 ${place} 名`,
  en: `You finished ${ordinal(place)}`,
});

export const pointsText = (n: number): LocalizedText => ({
  zh: `+${n} 分`,
  en: n === 1 ? '+1 point' : `+${n} points`,
});

/** For a whole team at once. */
export const pointsEach = (n: number): LocalizedText => ({
  zh: `每人 ${pointsText(n).zh}`,
  en: `${pointsText(n).en} each`,
});

/** What a player takes from this match into the evening's score. Says nothing when that is nothing. */
export const Points: React.FC<{ value: number | undefined; className: string }> = ({ value, className }) => {
  const { pick } = useI18n();
  if (!value) return null;
  return <span className={`font-bold whitespace-nowrap text-gold-soft ${className}`}>{pick(pointsText(value))}</span>;
};
