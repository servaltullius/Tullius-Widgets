import type { EffectCategory, TimedEffect } from '../types/stats';

export function formatCompactRemaining(value: number): string {
  const total = Math.max(0, Math.round(value));
  if (total < 60) return `${total}s`;
  const minutes = Math.floor(total / 60);
  if (minutes < 60) return `${minutes}:${String(total % 60).padStart(2, '0')}`;
  return `${Math.floor(minutes / 60)}h ${String(minutes % 60).padStart(2, '0')}m`;
}

/**
 * What the list draws an effect as. Health lost to poison is poison: a heart would look like healing.
 * Other values keep their own picture, which tells the effects of one poison apart.
 */
export function listedCategory({ category, element }: TimedEffect): EffectCategory {
  return category === 'health' && element !== 'none' ? element : category;
}

/** Harmful fire has a silhouette of its own. */
export function effectIconName({ category, isDebuff }: Pick<TimedEffect, 'category' | 'isDebuff'>): string {
  return category === 'fire' && isDebuff ? 'effect-fire' : category;
}
