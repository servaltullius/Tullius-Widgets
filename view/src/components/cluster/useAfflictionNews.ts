import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { Affliction, CombatStats } from '../../types/stats';

const NAMED_MS = 5000;
/** One that is back this soon is no news, such as a weakness to sunlight after a step into the shade. */
const FORGOTTEN_MS = 60_000;
/** The plugin sends stats at least twice a second, and none while a menu of the game hides the HUD. */
const LONGEST_GAP_MS = 1000;

interface Sighting {
  shownMs: number;
  leftAt: number | null;
}

/**
 * The afflictions to tell the player the names of: new ones, until they were on screen for five seconds.
 * Those that a save brings along count as new, as their mark means nothing to a player who comes back to it.
 * @param shown False while the marks of afflictions are not on screen.
 */
export function useAfflictionNews(stats: CombatStats, shown: boolean): readonly Affliction[] {
  const { afflictions } = stats.conditions;
  const sightings = useRef(new Map<number, Sighting>());
  const lastAt = useRef<number | null>(null);
  const [news, setNews] = useState('');
  useLayoutEffect(() => {
    const now = Date.now(), current = new Set(afflictions.map(({ formId }) => formId));
    // Nothing tells the page that a menu hides it, so the time without stats does not count.
    const passed = lastAt.current === null ? 0 : Math.min(now - lastAt.current, LONGEST_GAP_MS);
    lastAt.current = now;
    for (const [formId, sighting] of sightings.current) if (!current.has(formId)) sighting.leftAt ??= now;
    const untold = [...current].filter(formId => {
      const known = sightings.current.get(formId);
      if (!known || (known.leftAt !== null && now - known.leftAt >= FORGOTTEN_MS)) {
        sightings.current.set(formId, { shownMs: 0, leftAt: null });
        return true;
      }
      if (shown && known.leftAt === null) known.shownMs += passed;
      known.leftAt = null;
      return known.shownMs < NAMED_MS;
    }).join();
    queueMicrotask(() => setNews(untold));
  }, [stats, afflictions, shown]);
  return useMemo(() => {
    const untold = new Set(news.split(',').map(Number));
    return shown ? afflictions.filter(({ formId }) => untold.has(formId)) : [];
  }, [afflictions, news, shown]);
}
