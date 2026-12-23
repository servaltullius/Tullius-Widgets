import type { TimedEffect } from '../types/stats';

export function formatCompactRemaining(value: number): string {
  const total = Math.max(0, Math.round(value));
  if (total < 60) return `${total}s`;
  const minutes = Math.floor(total / 60);
  if (minutes < 60) return `${minutes}:${String(total % 60).padStart(2, '0')}`;
  return `${Math.floor(minutes / 60)}h ${String(minutes % 60).padStart(2, '0')}m`;
}

/** Harmful fire has a silhouette of its own. */
export function effectIconName(effect: TimedEffect): string {
  return effect.category === 'fire' && effect.isDebuff ? 'effect-fire' : effect.category;
}
