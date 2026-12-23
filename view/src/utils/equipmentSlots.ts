import type { CombatStats } from '../types/stats';
import type { SlotPart } from './clusterPresentation';
import { isLeftHandHeldByTwoHanded } from './hudPresentation';

export interface EquipmentSlotReading {
  empty: boolean;
  /** The left hand while a two-handed weapon in the right one occupies it. */
  held: boolean;
  icon: string;
  damage: number;
  /** Enchantment charge in percent, or null without one. */
  charge: number | null;
  poison: number;
  /** For bows and crossbows; count is null with no ammo equipped. */
  ammo: { count: number | null } | null;
  words: { known: number; unlocked: number } | null;
  /** Potions left; null for the other slots and before the first potion. */
  count: number | null;
}

export function readEquipmentSlot(slot: SlotPart, stats: CombatStats): EquipmentSlotReading {
  const eq = stats.equipped;
  const reading: EquipmentSlotReading = { empty: true, held: false, icon: 'empty', damage: 0, charge: null, poison: 0, ammo: null, words: null, count: null };
  if (slot === 'potion') {
    return { ...reading, empty: eq.potionCount === null, icon: `potion-${eq.potionKind}`, count: eq.potionCount };
  }
  if (slot === 'voice') {
    const words = eq.voice && eq.voiceType === 'shout' && eq.voiceWordsKnown > 0
      ? { known: eq.voiceWordsKnown, unlocked: eq.voiceWordsUnlocked } : null;
    return { ...reading, empty: !eq.voice, icon: 'voice', words };
  }
  const kind = eq[`${slot}Kind`];
  const empty = !eq[slot] || kind === 'empty';
  const held = slot === 'leftHand' && isLeftHandHeldByTwoHanded(stats);
  if (empty) return { ...reading, held };
  if (held) return { ...reading, empty, held, icon: kind };
  return {
    ...reading, empty, icon: kind,
    damage: Math.round(stats.offense[`${slot}Damage`]),
    charge: eq[`${slot}ChargePct`],
    poison: eq[`${slot}PoisonCount`],
    ammo: kind === 'bow' || kind === 'crossbow' ? { count: eq.ammoCount } : null,
  };
}

export function formatSlotCount(count: number) {
  return count >= 1000 ? '999+' : String(count);
}
