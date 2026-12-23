import { useLayoutEffect, useRef, useState } from 'react';
import { t } from '../../i18n/translations';
import type { EquipNameDisplay, Language } from '../../types/settings';
import type { CombatStats } from '../../types/stats';
import { changedSlotNames, type SlotPart } from '../../utils/clusterPresentation';
import { getHandItemName, isLeftHandHeldByTwoHanded } from '../../utils/hudPresentation';

/** Names of what the slots hold, and which of them to label now: on a change, for three seconds. */
export function useEquipmentNames(slots: SlotPart[], stats: CombatStats, lang: Language, mode: EquipNameDisplay) {
  const names: Partial<Record<SlotPart, string>> = {};
  const identities: Partial<Record<SlotPart, string>> = {};
  const eq = stats.equipped;
  for (const slot of slots) {
    const held = slot === 'leftHand' && isLeftHandHeldByTwoHanded(stats);
    const name = slot === 'potion' ? (eq.potionCount === null ? '' : eq.potionName)
      : slot === 'voice' ? eq.voice : getHandItemName(stats, slot, lang);
    identities[slot] = JSON.stringify([held, name]);
    names[slot] = held ? t(lang, 'clusterTwoHanded') : name || t(lang, 'equippedEmpty');
  }
  const previous = useRef(identities);
  const timers = useRef(new Map<SlotPart, number>());
  const [flashing, setFlashing] = useState<SlotPart[]>([]);
  useLayoutEffect(() => {
    const changed = mode === 'onChange' ? changedSlotNames(previous.current, identities) : [];
    const removed = mode === 'onChange' ? Object.keys(previous.current).filter(slot => !(slot in names))
      : [...timers.current.keys()];
    for (const slot of removed as SlotPart[]) {
      window.clearTimeout(timers.current.get(slot));
      timers.current.delete(slot);
    }
    previous.current = identities;
    for (const slot of changed) {
      window.clearTimeout(timers.current.get(slot));
      timers.current.set(slot, window.setTimeout(() => {
        timers.current.delete(slot);
        setFlashing(current => current.filter(s => s !== slot));
      }, 3000));
    }
    if (changed.length || removed.length) {
      queueMicrotask(() => setFlashing(current => [...new Set([...current.filter(s => !removed.includes(s)), ...changed])]));
    }
  });
  useLayoutEffect(() => {
    const running = timers.current;
    return () => { for (const timer of running.values()) window.clearTimeout(timer); };
  }, []);
  const labelled = mode === 'always' ? slots : mode === 'onChange' ? slots.filter(slot => flashing.includes(slot)) : [];
  return { names, labelled };
}
