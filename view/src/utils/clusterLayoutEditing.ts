import { CLUSTER_PART_ITEMS, clusterRowAtViewport, defaultClusterPosition, defaultClusterRow, getEditableItemRegistryEntry, resolveClusterRow, usesCluster } from '../data/clusterRegistry';
import { getWidgetItemRegistryEntry } from '../data/widgetItemRegistry';
import type { ClusterId, ClusterLayoutRow, ClusterLayouts, ClusterPart, ClusterPreferences, ClusterSettings, CompactAnchor, CompactLayout, WidgetSettings, WidgetSize } from '../types/settings';

export function clusterPreferences(cluster: ClusterSettings): ClusterPreferences {
  const prefs: ClusterPreferences & Partial<Pick<ClusterSettings, 'partsInitialized' | 'noticeState'>> = {
    ...cluster, parts: { ...cluster.parts },
  };
  delete prefs.partsInitialized;
  delete prefs.noticeState;
  return prefs;
}

export function setClusterRow(settings: WidgetSettings, id: ClusterId, patch: Partial<ClusterLayoutRow>): ClusterLayouts {
  const row = resolveClusterRow(settings, id);
  if (Object.entries(patch).every(([key, value]) => row[key as keyof ClusterLayoutRow] === value)) {
    return settings.clusterLayouts;
  }
  return { ...settings.clusterLayouts, [id]: { ...row, ...patch } };
}

export function moveClusterRow(settings: WidgetSettings, id: ClusterId, x: number, y: number, width: number, height: number) {
  const right = x > width / 2;
  const bottom = y > height / 2;
  const corner: CompactAnchor = bottom ? (right ? 'bottomRight' : 'bottomLeft') : (right ? 'topRight' : 'topLeft');
  return setClusterRow(settings, id, {
    corner,
    dx: (right ? width - x : x) * 1080 / height,
    dy: (bottom ? height - y : y) * 1080 / height,
  });
}

export function nudgeCluster(settings: WidgetSettings, id: ClusterId, dx: number, dy: number, width: number, height: number) {
  const row = resolveClusterRow(settings, id);
  if (row.locked || (!dx && !dy)) return settings.clusterLayouts;
  const { x, y } = clusterRowAtViewport(row, width, height);
  return moveClusterRow(settings, id, x + dx, y + dy, width, height);
}

export function scaleCluster(settings: WidgetSettings, id: ClusterId, screenScale: number, height: number) {
  const { minScale, maxScale } = getEditableItemRegistryEntry(id);
  const scale = Math.max(minScale, Math.min(maxScale, screenScale * 1080 / height));
  return setClusterRow(settings, id, { scale });
}

export function resetClusterPosition(settings: WidgetSettings, id: ClusterId) {
  const { corner, dx, dy } = defaultClusterPosition(id, settings.cluster);
  return setClusterRow(settings, id, { corner, dx, dy });
}

export function applyClusterPreset(settings: WidgetSettings, anchor: CompactAnchor, size: WidgetSize): WidgetSettings {
  const { corner, dx, dy, scale } = defaultClusterRow('clusterMain', anchor, size);
  const clusterLayouts = setClusterRow(settings, 'clusterMain', { corner, dx, dy, scale });
  if (anchor === settings.cluster.anchor && size === settings.cluster.size && clusterLayouts === settings.clusterLayouts) return settings;
  return { ...settings, cluster: { ...settings.cluster, anchor, size }, clusterLayouts };
}

export function reorderCluster(settings: WidgetSettings, id: ClusterId, forward: boolean) {
  const row = resolveClusterRow(settings, id);
  if (row.locked || settings.cluster.effectsPlacement !== 'free' || !settings.cluster.parts.effects) return settings.clusterLayouts;
  const other = id === 'clusterMain' ? 'clusterEffects' : 'clusterMain';
  const sibling = resolveClusterRow(settings, other);
  const alreadyInFront = row.zIndex === sibling.zIndex ? id === 'clusterEffects' : row.zIndex > sibling.zIndex;
  if (forward === alreadyInFront) return settings.clusterLayouts;
  if (row.zIndex === sibling.zIndex) {
    return setClusterRow(settings, id, { zIndex: sibling.zIndex + (forward ? 1 : -1) });
  }
  return {
    ...settings.clusterLayouts,
    [id]: { ...row, zIndex: sibling.zIndex },
    [other]: { ...sibling, zIndex: row.zIndex },
  };
}

function copyFreeVisibility(settings: WidgetSettings) {
  const parts = { ...settings.cluster.parts };
  for (const key of Object.keys(CLUSTER_PART_ITEMS) as ClusterPart[]) {
    const id = CLUSTER_PART_ITEMS[key];
    const [section, field] = getWidgetItemRegistryEntry(id).visibilityPath.split('.');
    const legacy = settings[section as keyof WidgetSettings] as Record<string, unknown>;
    parts[key] = settings.itemLayouts[id]?.visible ?? (legacy[field] === true);
  }
  return parts;
}

export function changeCompactLayout(settings: WidgetSettings, mode: CompactLayout): WidgetSettings {
  if (settings.general.compactLayout === mode) return settings;
  let cluster = settings.cluster;
  if (mode === 'cluster') {
    cluster = {
      ...cluster,
      parts: cluster.partsInitialized ? cluster.parts : copyFreeVisibility(settings),
      partsInitialized: true,
      noticeState: cluster.noticeState === 'pending' ? 'switched' : cluster.noticeState,
    };
  }
  return { ...settings, general: { ...settings.general, compactLayout: mode }, cluster };
}

export function clusterNoticeAction(settings: WidgetSettings, action: 'switch' | 'dismiss' | 'undo', canUndo: boolean) {
  if (action === 'undo') {
    if (!canUndo || !usesCluster(settings)) return settings;
    const free = changeCompactLayout(settings, 'free');
    return { ...free, cluster: { ...free.cluster, noticeState: 'dismissed' as const } };
  }
  if (settings.general.hudStyle !== 'compact' || usesCluster(settings) || settings.cluster.noticeState !== 'pending') return settings;
  if (action === 'switch') return changeCompactLayout(settings, 'cluster');
  return { ...settings, cluster: { ...settings.cluster, noticeState: 'dismissed' as const } };
}
