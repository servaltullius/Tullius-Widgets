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

type HarmfulIcon = 'effect-wound' | 'effect-tired';

/** Harmful effects whose category's picture would say the opposite: healing, or full of stamina. */
const HARMFUL_ICONS: Partial<Record<EffectCategory, HarmfulIcon>> = { health: 'effect-wound', stamina: 'effect-tired' };

/** The name of an effect's picture in an icon pack. */
export type EffectPackName = EffectCategory | HarmfulIcon;

type Drawn = Pick<TimedEffect, 'category' | 'isDebuff' | 'element'>;

/** Takes the `category` as listed. */
export function effectPackName({ category, isDebuff }: Drawn): EffectPackName {
  return isDebuff && HARMFUL_ICONS[category] || category;
}

/** The cluster's own picture. Fire that burns has a special one; a curse on the resistance to fire keeps the plain flame. */
export function effectIconName(effect: Drawn): string {
  return effect.isDebuff && effect.category === 'fire' && effect.element === 'fire' ? 'effect-fire' : effectPackName(effect);
}
