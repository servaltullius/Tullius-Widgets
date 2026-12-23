import { clusterRowAtViewport, resolveClusterRow } from '../../data/clusterRegistry';
import type { ClusterId, ClusterLayouts, UpdateSettingFn, WidgetSettings } from '../../types/settings';
import { moveClusterRow } from '../../utils/clusterLayoutEditing';
import { effectListHeight } from '../../utils/clusterPresentation';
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

type ListBox = Pick<DOMRect, 'left' | 'right' | 'top' | 'width' | 'height'>;

/** Between the shield and a detached list, so that the equipment name label fits. */
const SHIELD_LIST_GAP = 34;

// The shield draws attached effects on its axis, so there is no list to keep the place of. A list
// as long as the settings allow goes past the shield, on the side the cluster grows toward.
export function besideShield(settings: WidgetSettings, shield: DOMRect, width: number, height: number): ListBox {
  const row = resolveClusterRow(settings, 'clusterMain');
  const { scale } = clusterRowAtViewport(row, width, height);
  const up = row.corner.startsWith('bottom');
  const edge = up ? shield.top - SHIELD_LIST_GAP * scale : shield.bottom + SHIELD_LIST_GAP * scale;
  const longest = effectListHeight(settings.timedEffects.maxVisible) * scale;
  const listHeight = Math.max(0, Math.min(longest, up ? edge : height - edge));
  return { left: shield.left, right: shield.right, width: shield.width, top: up ? edge - listHeight : edge, height: listHeight };
}

// A detached list keeps its physical bounds when its growth edge changes. Hidden lists
// have no DOM box, so use one compact row as the fallback.
export function detachedEffectPlacement(settings: WidgetSettings, box: ListBox | null, attached: boolean,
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
