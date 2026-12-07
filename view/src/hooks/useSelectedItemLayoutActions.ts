import { CLUSTER_IDS, isClusterId, resolveClusterRow, usesCluster } from '../data/clusterRegistry';
import { nudgeCluster, reorderCluster, resetClusterPosition, scaleCluster, setClusterRow } from '../utils/clusterLayoutEditing';
import type { ClusterId, ClusterLayouts, ClusterLayoutRow } from '../types/settings';
import {
  sortItemIdsByZIndex,
  bringVisibleItemForward,
  nudgeItemLayout,
  resetItemToDefaultPlacement,
  sendVisibleItemBackward,
} from '../utils/itemLayoutEditing';
import type {
  UpdateSettingFn,
  WidgetItemLayout,
  WidgetSettings,
} from '../types/settings';

export interface SelectedItemLayoutActionsParams {
  selectedItemId: string | null;
  itemLayouts: Record<string, WidgetItemLayout>;
  settings: WidgetSettings;
  viewportWidth: number;
  viewportHeight: number;
  updateSetting: UpdateSettingFn;
}

export interface SelectedItemLayoutActions {
  canBringForward?: boolean;
  canSendBackward?: boolean;
  setSelectedItemVisible: (nextVisible: boolean) => boolean;
  setSelectedItemScale: (nextScale: number) => boolean;
  setSelectedItemLocked: (nextLocked: boolean) => boolean;
  resetSelectedItemPosition: () => boolean;
  nudgeSelectedItem: (deltaX: number, deltaY: number) => boolean;
  bringSelectedItemForward: () => boolean;
  sendSelectedItemBackward: () => boolean;
}

function commitCanonicalItemLayouts(
  updateSetting: UpdateSettingFn,
  currentLayouts: Record<string, WidgetItemLayout>,
  nextLayouts: Record<string, WidgetItemLayout>,
): boolean {
  if (nextLayouts === currentLayouts) {
    return false;
  }

  updateSetting('itemLayouts', nextLayouts);
  return true;
}

function clusterSelectionActions(
  id: ClusterId | null,
  { settings, viewportWidth, viewportHeight, updateSetting }: SelectedItemLayoutActionsParams,
): SelectedItemLayoutActions {
  function edit(change: (id: ClusterId) => ClusterLayouts): boolean {
    if (!id) return false;
    const layouts = change(id);
    const edits: Array<[string, ClusterLayoutRow[keyof ClusterLayoutRow]]> = [];
    for (const target of CLUSTER_IDS) {
      const next = layouts[target];
      if (!next || next === settings.clusterLayouts[target]) continue;
      const current = resolveClusterRow(settings, target);
      for (const field of Object.keys(next) as Array<keyof ClusterLayoutRow>) {
        if (next[field] !== current[field]) edits.push([`clusterLayouts.${target}.${field}`, next[field]]);
      }
    }
    edits.forEach(([path, value], index) => updateSetting(path, value, { persist: index === edits.length - 1 }));
    return edits.length > 0;
  }
  return {
    canBringForward: !!id && reorderCluster(settings, id, true) !== settings.clusterLayouts,
    canSendBackward: !!id && reorderCluster(settings, id, false) !== settings.clusterLayouts,
    setSelectedItemVisible: () => false,
    setSelectedItemLocked: locked => edit(target => setClusterRow(settings, target, { locked })),
    setSelectedItemScale: scale => edit(target => scaleCluster(settings, target, scale, viewportHeight)),
    resetSelectedItemPosition: () => edit(target => resetClusterPosition(settings, target)),
    nudgeSelectedItem: (dx, dy) => edit(target => nudgeCluster(settings, target, dx, dy, viewportWidth, viewportHeight)),
    bringSelectedItemForward: () => edit(target => reorderCluster(settings, target, true)),
    sendSelectedItemBackward: () => edit(target => reorderCluster(settings, target, false)),
  };
}

export function createSelectedItemLayoutActions(params: SelectedItemLayoutActionsParams): SelectedItemLayoutActions {
  if (usesCluster(params.settings)) {
    const id = params.selectedItemId;
    return clusterSelectionActions(id && isClusterId(id) ? id : null, params);
  }
  const {
    selectedItemId,
    itemLayouts,
    settings,
    viewportWidth,
    viewportHeight,
    updateSetting,
  } = params;
  const selectedLayout = selectedItemId ? itemLayouts[selectedItemId] : null;

  const commitSelectedItemLeaf = (
    leafKey: keyof Pick<WidgetItemLayout, 'visible' | 'scale' | 'locked'>,
    nextValue: boolean | number,
  ): boolean => {
    if (!selectedItemId || !selectedLayout || Object.is(selectedLayout[leafKey], nextValue)) {
      return false;
    }

    updateSetting(`itemLayouts.${selectedItemId}.${leafKey}`, nextValue);
    return true;
  };

  const visibleIds = selectedLayout?.visible ? sortItemIdsByZIndex(itemLayouts).filter(id => itemLayouts[id]?.visible) : [];
  const selectedIndex = selectedItemId ? visibleIds.indexOf(selectedItemId) : -1;
  return {
    canBringForward: selectedIndex >= 0 && selectedIndex < visibleIds.length - 1,
    canSendBackward: selectedIndex > 0,
    setSelectedItemVisible(nextVisible: boolean): boolean {
      return commitSelectedItemLeaf('visible', nextVisible);
    },
    setSelectedItemScale(nextScale: number): boolean {
      return commitSelectedItemLeaf('scale', nextScale);
    },
    setSelectedItemLocked(nextLocked: boolean): boolean {
      return commitSelectedItemLeaf('locked', nextLocked);
    },
    resetSelectedItemPosition(): boolean {
      if (!selectedItemId || !selectedLayout) {
        return false;
      }

      return commitCanonicalItemLayouts(
        updateSetting,
        itemLayouts,
        resetItemToDefaultPlacement({
          itemId: selectedItemId,
          itemLayouts,
          settings,
          viewportWidth,
          viewportHeight,
        }),
      );
    },
    nudgeSelectedItem(deltaX: number, deltaY: number): boolean {
      if (!selectedItemId || !selectedLayout) {
        return false;
      }

      return commitCanonicalItemLayouts(
        updateSetting,
        itemLayouts,
        nudgeItemLayout(itemLayouts, selectedItemId, deltaX, deltaY, viewportWidth, viewportHeight),
      );
    },
    bringSelectedItemForward(): boolean {
      if (!selectedItemId || !selectedLayout || !selectedLayout.visible || selectedLayout.locked) {
        return false;
      }

      return commitCanonicalItemLayouts(
        updateSetting,
        itemLayouts,
        bringVisibleItemForward(itemLayouts, selectedItemId),
      );
    },
    sendSelectedItemBackward(): boolean {
      if (!selectedItemId || !selectedLayout || !selectedLayout.visible || selectedLayout.locked) {
        return false;
      }

      return commitCanonicalItemLayouts(
        updateSetting,
        itemLayouts,
        sendVisibleItemBackward(itemLayouts, selectedItemId),
      );
    },
  };
}
