import { CLUSTER_PART_ITEMS, usesCluster } from '../data/clusterRegistry';
import type { UpdateSettingFn, WidgetSettings } from '../types/settings';
import { clusterResources, RESOURCE_PARTS, type ResourcePart } from './clusterPresentation';

/** The health, magicka and stamina bars of this mod that are switched on in the layout in use. */
export function ownBars(settings: WidgetSettings): ResourcePart[] {
  if (usesCluster(settings)) return clusterResources(settings.cluster);
  return RESOURCE_PARTS.filter(bar => settings.itemLayouts[CLUSTER_PART_ITEMS[bar]]?.visible ?? settings.playerInfo[bar]);
}

/** The settings that switch all of them on. */
export function ownBarPaths(settings: WidgetSettings): string[] {
  if (!usesCluster(settings)) return RESOURCE_PARTS.map(bar => `itemLayouts.${CLUSTER_PART_ITEMS[bar]}.visible`);
  return settings.cluster.shape === 'shield' ? ['cluster.shieldResources'] : RESOURCE_PARTS.map(bar => `cluster.parts.${bar}`);
}

/** Hiding the game's bars with none of this mod's on would leave no bar at all, so that turns them on. */
export function changeHideGameBars(settings: WidgetSettings, hide: boolean, onUpdate: UpdateSettingFn): void {
  if (hide && ownBars(settings).length === 0) {
    for (const path of ownBarPaths(settings)) onUpdate(path, true, { persist: false });
  }
  onUpdate('general.hideGameBars', hide);
}

/**
 * The game's bars the plugin should hide, as it reads them ('health,stamina'): those this mod draws
 * itself. Auto-hide does not count as off: resolveHudVisibility shows the widgets as long as such a
 * bar is not full, and the game would show its own at that same moment, so each hit would flash both.
 */
export function replacedGameBars(settings: WidgetSettings, widgetsOn: boolean): string {
  return settings.general.hideGameBars && widgetsOn ? ownBars(settings).join(',') : '';
}
