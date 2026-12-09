import { useCallback, useLayoutEffect, useMemo, useRef } from 'react';
import { useLayoutHistory } from '../../hooks/useLayoutHistory';
import type { ClusterLayouts, CompactAnchor, UpdateSettingFn, WidgetItemLayout, WidgetSettings } from '../../types/settings';
import { usesCluster } from '../../data/clusterRegistry';

type Layouts = Record<string, WidgetItemLayout>;
interface ClusterSnapshot { rows: ClusterLayouts; anchor: CompactAnchor }

// Keep the exact saved rows alongside the edit history. Undo must restore missing rows as
// missing and must not convert screen coordinates back into storage after a viewport change.
export function useHudLayoutHistory(settings: WidgetSettings, enabled: boolean, session: string, update: UpdateSettingFn) {
  const clustered = usesCluster(settings);
  const rows = settings.clusterLayouts;
  const anchor = settings.cluster.anchor;
  const snapshot = useMemo(() => {
    const table: Layouts = {};
    for (const [id, row] of Object.entries(rows)) {
      table[id] = { x: row.dx, y: row.dy, scale: row.scale, zIndex: row.zIndex, locked: row.locked, visible: true };
    }
    return { table, rows, anchor };
  }, [rows, anchor]);
  const sources = useRef(new WeakMap<Layouts, ClusterSnapshot>());
  useLayoutEffect(() => {
    if (clustered) sources.current.set(snapshot.table, snapshot);
  }, [clustered, snapshot]);
  const restore = useCallback((table: Layouts) => {
    if (!clustered) return update('itemLayouts', table);
    const source = sources.current.get(table);
    if (source) {
      if (source.anchor !== anchor) update('cluster.anchor', source.anchor, { persist: false });
      update('clusterLayouts', source.rows);
    }
  }, [clustered, update, anchor]);
  const preset = clustered ? [settings.cluster.size, settings.cluster.effectsGrowDirection, settings.cluster.effectsLayout].join(':') : [settings.general.compactAnchor, settings.general.size, settings.timedEffects.growDirection].join(':');
  const history = useLayoutHistory({
    enabled, itemLayouts: clustered ? snapshot.table : settings.itemLayouts, onRestore: restore,
    resetKey: [session, settings.general.hudStyle, preset].join(':'),
  });
  const { checkpoint } = history;
  useLayoutEffect(() => { checkpoint(); }, [checkpoint, session, enabled, preset]);
  return history;
}
