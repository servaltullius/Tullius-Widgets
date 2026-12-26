import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { WidgetSettings } from '../../types/settings';
import type { CombatStats } from '../../types/stats';
import { clusterPresentation, contextRows, isClusterEngaged } from '../../utils/clusterPresentation';

/** @param gameLoad The game the stats belong to: a fight in another game holds no row in this one. */
export function useClusterPresentation(enabled: boolean, settings: WidgetSettings, stats: CombatStats, editing: boolean,
  gameLoad: number | null = null) {
  const auto = enabled && settings.cluster.contextRow === 'auto';
  const active = auto && isClusterEngaged(stats, settings.cluster);
  const previous = useRef({ active, auto, releasedAt: null as number | null, gameLoad });
  const [lastSample, setSample] = useState({ active, held: false, gameLoad });
  const sample = lastSample.gameLoad === gameLoad ? lastSample : { active, held: false };
  const holdMs = settings.cluster.holdSeconds * 1000;
  useLayoutEffect(() => {
    const now = Date.now();
    const before = previous.current.gameLoad === gameLoad ? previous.current : { active, auto, releasedAt: null };
    const releasedAt = !auto || !before.auto || active ? null : before.active ? now : before.releasedAt;
    const deadline = releasedAt === null ? 0 : releasedAt + holdMs;
    const held = deadline > now;
    previous.current = { active, auto, releasedAt: held ? releasedAt : null, gameLoad };
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      setSample(old => old.active === active && old.held === held && old.gameLoad === gameLoad ? old : { active, held, gameLoad });
    });
    const timer = held ? window.setTimeout(() => {
      previous.current.releasedAt = null;
      setSample({ active, held: false, gameLoad });
    }, deadline - now) : undefined;
    return () => { cancelled = true; window.clearTimeout(timer); };
  }, [active, auto, holdMs, gameLoad]);
  // The release packet itself is still in the combat row, before the hold timer is armed.
  const releasing = sample.active && !active && holdMs > 0;
  const { life, combat, expiresAt } = contextRows(settings.cluster, auto && (active || sample.held || releasing), null, 0, editing);
  return useMemo(() => enabled ? clusterPresentation(stats, settings, { life, combat, expiresAt }, editing) : undefined,
    [enabled, stats, settings, life, combat, expiresAt, editing]);
}
