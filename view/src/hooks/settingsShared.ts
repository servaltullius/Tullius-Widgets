import type { WidgetItemLayout, WidgetSettings } from '../types/settings';
import { getWidgetItemDefaultZIndex } from '../data/widgetItemRegistry';
import { isClusterCorner, isClusterId, readClusterRow, resolveClusterRow } from '../data/clusterRegistry';
import { setClusterRow } from '../utils/clusterLayoutEditing';
import { isPlainObject } from '../utils/normalize';

export const SETTINGS_SCHEMA_VERSION = 8;
const MAX_SETTINGS_REVISION = 0xffffffff;

export function isSettingsRevision(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= MAX_SETTINGS_REVISION;
}

export function nextSettingsRevision(revision: number): number {
  return (revision + 1) >>> 0;
}

export function isNewerSettingsRevision(candidate: number, reference: number): boolean {
  const distance = (candidate - reference) >>> 0;
  return distance !== 0 && distance < 0x80000000;
}

const DEFAULT_ITEM_LAYOUT: WidgetItemLayout = {
  visible: true,
  x: 0,
  y: 0,
  scale: 1,
  locked: false,
  zIndex: 0,
};

function getDefaultItemLayout(itemId: string): WidgetItemLayout {
  return {
    ...DEFAULT_ITEM_LAYOUT,
    zIndex: getWidgetItemDefaultZIndex(itemId),
  };
}

export function readRevision(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  const revision = Math.trunc(value);
  if (revision < 0) return null;
  return revision;
}

/**
 * The saved settings file this view applied in the current generation: every save carries it, so the
 * plugin can tell a save that follows on from the file on disk from one that would replace a file
 * the view never read (see src/SettingsBackups.h).
 */
export interface LoadedSettingsFile {
  taken: boolean;
  /** That file's revision; null when it had none (saved before revisions were recorded). */
  rev: number | null;
}

export const NO_LOADED_SETTINGS_FILE: LoadedSettingsFile = { taken: false, rev: null };

export function serializeSettingsPayload(
  settings: WidgetSettings,
  revision: number,
  loaded: LoadedSettingsFile = NO_LOADED_SETTINGS_FILE,
  baseGen = 0,
): string {
  return JSON.stringify({
    ...settings,
    schemaVersion: SETTINGS_SCHEMA_VERSION,
    rev: revision,
    baseGen,
    loadedFile: loaded.taken,
    loadedRev: loaded.rev,
  });
}

const ITEM_SHOW_WHEN_LEAF_VALUES = new Set(['always', 'combat', 'change', 'combatOrChange']);

function isItemShowWhen(value: unknown): boolean {
  return typeof value === 'string' && ITEM_SHOW_WHEN_LEAF_VALUES.has(value);
}

export function updateValueByPath(current: WidgetSettings, path: string, value: unknown): WidgetSettings {
  if (path === 'clusterLayouts' && isPlainObject(value)) {
    const main = value.clusterMain;
    const cluster = isPlainObject(main) && isClusterCorner(main.corner) && current.cluster.anchor !== main.corner
      ? { ...current.cluster, anchor: main.corner }
      : current.cluster;
    if (value === current.clusterLayouts && cluster === current.cluster) return current;
    return { ...current, cluster, clusterLayouts: value };
  }
  if (path.startsWith('clusterLayouts.')) {
    const keys = path.split('.');
    const [, id, field] = keys;
    if (keys.length !== 3 || !isClusterId(id)) return current;
    const row = resolveClusterRow(current, id);
    if (!Object.prototype.hasOwnProperty.call(row, field)) return current;
    const validated = readClusterRow(id, { [field]: value }, row);
    const clusterLayouts = setClusterRow(current, id, validated);
    if (clusterLayouts === current.clusterLayouts) return current;
    const cluster = id === 'clusterMain' && field === 'corner'
      ? { ...current.cluster, anchor: clusterLayouts[id]!.corner }
      : current.cluster;
    return { ...current, cluster, clusterLayouts };
  }
  if (path.startsWith('itemLayouts.')) {
    const keys = path.split('.');
    if (keys.length >= 3) {
      const itemId = keys.slice(1, -1).join('.');
      const leafKey = keys[keys.length - 1] as keyof WidgetItemLayout;
      if (
        leafKey === 'visible'
        || leafKey === 'x'
        || leafKey === 'y'
        || leafKey === 'scale'
        || leafKey === 'locked'
        || leafKey === 'zIndex'
        || (leafKey === 'showWhen' && isItemShowWhen(value))
      ) {
        const currentItem = current.itemLayouts[itemId] ?? getDefaultItemLayout(itemId);
        if (Object.is(currentItem[leafKey], value)) {
          return current;
        }

        return {
          ...current,
          itemLayouts: {
            ...current.itemLayouts,
            [itemId]: {
              ...currentItem,
              [leafKey]: value,
            },
          },
        };
      }
    }
  }

  const keys = path.split('.');
  if (keys.length === 0) return current;

  const parentChain: Array<{ parent: Record<string, unknown>; key: string }> = [];
  let cursor: unknown = current as unknown as Record<string, unknown>;
  for (let i = 0; i < keys.length - 1; i++) {
    if (!isPlainObject(cursor)) return current;
    const parent = cursor as Record<string, unknown>;
    const key = keys[i];
    const next = parent[key];
    if (!isPlainObject(next)) return current;
    parentChain.push({ parent, key });
    cursor = next;
  }

  if (!isPlainObject(cursor)) return current;

  const leafParent = cursor as Record<string, unknown>;
  const leafKey = keys[keys.length - 1];
  if (Object.is(leafParent[leafKey], value)) return current;

  let updatedNode: Record<string, unknown> = {
    ...leafParent,
    [leafKey]: value,
  };
  for (let i = parentChain.length - 1; i >= 0; i--) {
    const { parent, key } = parentChain[i];
    updatedNode = {
      ...parent,
      [key]: updatedNode,
    };
  }

  return updatedNode as unknown as WidgetSettings;
}
