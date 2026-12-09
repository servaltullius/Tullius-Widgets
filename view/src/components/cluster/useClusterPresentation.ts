import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { WidgetSettings } from '../../types/settings';
import type { CombatStats } from '../../types/stats';
import { clusterPresentation, contextRows } from '../../utils/clusterPresentation';

export function useClusterPresentation(enabled: boolean, settings: WidgetSettings, stats: CombatStats, editing: boolean) {
  const auto = enabled && settings.cluster.contextRow === 'auto';
  const active = auto && (stats.isInCombat || (settings.cluster.switchOnWeaponDrawn && stats.weaponDrawn));
  const previous = useRef({ active, auto, releasedAt: null as number | null });
  const [sample, setSample] = useState({ active, held: false });
  const holdMs = settings.cluster.holdSeconds * 1000;
  useLayoutEffect(() => {
    const now = Date.now();
    const before = previous.current;
    const releasedAt = !auto || !before.auto || active ? null : before.active ? now : before.releasedAt;
    const deadline = releasedAt === null ? 0 : releasedAt + holdMs;
    const held = deadline > now;
    previous.current = { active, auto, releasedAt: held ? releasedAt : null };
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      setSample(old => old.active === active && old.held === held ? old : { active, held });
    });
    const timer = held ? window.setTimeout(() => {
      previous.current.releasedAt = null;
      setSample({ active, held: false });
    }, deadline - now) : undefined;
    return () => { cancelled = true; window.clearTimeout(timer); };
  }, [active, auto, holdMs]);
  // The release packet itself is still in the combat row, before the hold timer is armed.
  const releasing = sample.active && !active && holdMs > 0;
  const { life, combat, expiresAt } = contextRows(settings.cluster, auto && (active || sample.held || releasing), null, 0, editing);
  return useMemo(() => enabled ? clusterPresentation(stats, settings, { life, combat, expiresAt }, editing) : undefined,
    [enabled, stats, settings, life, combat, expiresAt, editing]);
}
