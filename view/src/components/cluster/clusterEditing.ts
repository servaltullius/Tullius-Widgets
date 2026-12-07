import { clusterRowAtViewport, resolveClusterRow } from '../../data/clusterRegistry';
import type { ClusterId, ClusterLayouts, UpdateSettingFn, WidgetSettings } from '../../types/settings';
import { moveClusterRow } from '../../utils/clusterLayoutEditing';
import type { WidgetBounds } from '../../utils/widgetBounds';

export function commitClusterMove(settings: WidgetSettings, id: ClusterId, layouts: ClusterLayouts, update: UpdateSettingFn) {
  const row = layouts[id];
  if (!row || layouts === settings.clusterLayouts) return;
  // A corner edit also updates the preset anchor through the settings bridge.
  update(`clusterLayouts.${id}.corner`, row.corner, { persist: false });
  update(`clusterLayouts.${id}.dx`, row.dx, { persist: false });
  update(`clusterLayouts.${id}.dy`, row.dy);
}

export function measuredClusterPosition(settings: WidgetSettings, id: ClusterId, x: number, y: number, width: number, height: number,
  box: WidgetBounds | null) {
  const old = resolveClusterRow(settings, id);

  if (box) {
    const right = old.corner.endsWith('Right');
    const up = id === 'clusterMain' ? old.corner.startsWith('bottom') : settings.cluster.effectsGrowDirection === 'up';
    const left = Math.max(0, Math.min(width - box.width, right ? x - box.width : x));
    const top = Math.max(0, Math.min(height - box.height, up ? y - box.height : y));
    x = left + (left + box.width / 2 > width / 2 ? box.width : 0);
    y = top + ((id === 'clusterEffects' ? up : top + box.height / 2 > height / 2) ? box.height : 0);
  }
  return { x, y };
}

// A detached list keeps its physical bounds when its growth edge changes. Hidden lists
// have no DOM box, so use one compact row as the fallback.
export function detachedEffectPlacement(settings: WidgetSettings, box: DOMRect | null, attached: boolean,
  nextUp: boolean, width: number, height: number) {
  const row = resolveClusterRow(settings, attached ? 'clusterMain' : 'clusterEffects');
  const point = clusterRowAtViewport(row, width, height);
  const wasUp = attached ? row.corner.startsWith('bottom') : settings.cluster.effectsGrowDirection === 'up';
  const listHeight = box?.height || 19 * point.scale;
  const top = box?.top ?? (point.y - (wasUp ? listHeight : 0));
  const x = box ? (box.left + box.width / 2 > width / 2 ? box.right : box.left) : point.x;
  const moved = moveClusterRow(settings, 'clusterEffects', x, top + (nextUp ? listHeight : 0), width, height);
  return { ...resolveClusterRow(settings, 'clusterEffects'), ...moved.clusterEffects, scale: row.scale };
}
