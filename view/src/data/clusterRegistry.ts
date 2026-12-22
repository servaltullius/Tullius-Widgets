import type { ClusterId, ClusterLayoutRow, ClusterPart, ClusterPreferences, CompactAnchor, WidgetSettings, WidgetSize } from '../types/settings';
import { readNumber, readBoolean } from '../utils/normalize';
import { COMPACT_BOTTOM_MARGIN, COMPACT_TOP_MARGIN, getWidgetItemRegistryEntry } from './widgetItemRegistry';

export const CLUSTER_IDS = ['clusterMain', 'clusterEffects'] as const;

const entries = {
  clusterMain: { id: 'clusterMain', labelKey: 'hudStyleCompact', minScale: 0.7, maxScale: 2.4, zIndex: 0 },
  clusterEffects: { id: 'clusterEffects', labelKey: 'timedEffects', minScale: 0.7, maxScale: 2.4, zIndex: 1 },
} as const;

export const CLUSTER_PART_ITEMS = {
  health: 'player.health', magicka: 'player.magicka', stamina: 'player.stamina', level: 'experience.progress',
  rightHand: 'equipped.rightHand', leftHand: 'equipped.leftHand', voice: 'equipped.voice', potion: 'equipped.potion',
  gold: 'player.gold', carryWeight: 'player.carryWeight', gameTime: 'time.game', realTime: 'time.real',
  weather: 'time.weather', playtime: 'time.playtime', daysPassed: 'time.daysPassed',
  armorRating: 'defense.armorRating', damageReduction: 'defense.damageReduction',
  resistMagic: 'resistance.magic', resistFire: 'resistance.fire', resistFrost: 'resistance.frost',
  resistShock: 'resistance.shock', resistPoison: 'resistance.poison', resistDisease: 'resistance.disease',
  crit: 'offense.critChance', speed: 'movement.speedMult', effects: 'timedEffects.list',
} as const satisfies Record<ClusterPart, string>;

export function isClusterId(id: string): id is ClusterId {
  return id === 'clusterMain' || id === 'clusterEffects';
}

export function usesCluster(settings: WidgetSettings): boolean {
  return settings.general.hudStyle === 'compact' && settings.general.compactLayout === 'cluster';
}

export function getEditableItemRegistryEntry(id: string) {
  return isClusterId(id) ? entries[id] : getWidgetItemRegistryEntry(id);
}

const sizeScales: Record<WidgetSize, number> = { xsmall: 0.78, small: 0.9, medium: 1, large: 1.18 };

export function isClusterSize(value: unknown): value is WidgetSize {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(sizeScales, value);
}

export function isClusterCorner(value: unknown): value is CompactAnchor {
  return value === 'bottomLeft' || value === 'bottomRight' || value === 'topLeft' || value === 'topRight';
}

export function defaultClusterRow(id: ClusterId, corner: CompactAnchor, size: WidgetSize): ClusterLayoutRow {
  const scale = sizeScales[size];
  return {
    corner,
    dx: 34,
    dy: corner.startsWith('top') ? COMPACT_TOP_MARGIN : COMPACT_BOTTOM_MARGIN,
    scale,
    locked: false,
    zIndex: entries[id].zIndex,
  };
}

export function defaultClusterPosition(id: ClusterId, prefs: ClusterPreferences): ClusterLayoutRow {
  if (id === 'clusterMain') return defaultClusterRow(id, prefs.anchor, prefs.size);
  const corner = prefs.effectsGrowDirection === 'up' ? 'bottomRight' : 'topRight';
  return defaultClusterRow(id, corner, 'medium');
}

export function resolveClusterRow(settings: WidgetSettings, id: ClusterId): ClusterLayoutRow {
  return settings.clusterLayouts[id] ?? defaultClusterPosition(id, settings.cluster);
}

export function readClusterRow(id: ClusterId, raw: Record<string, unknown>, fallback: ClusterLayoutRow): ClusterLayoutRow {
  const { minScale, maxScale } = entries[id];
  const { corner } = raw;
  return {
    corner: isClusterCorner(corner) ? corner : fallback.corner,
    dx: readNumber(raw.dx, fallback.dx),
    dy: readNumber(raw.dy, fallback.dy),
    scale: readNumber(raw.scale, fallback.scale, minScale, maxScale),
    locked: readBoolean(raw.locked, fallback.locked),
    zIndex: Math.trunc(readNumber(raw.zIndex, fallback.zIndex)),
  };
}

export function clusterRowAtViewport(row: ClusterLayoutRow, width: number, height: number) {
  const ratio = height / 1080;
  return {
    x: row.corner.endsWith('Right') ? width - row.dx * ratio : row.dx * ratio,
    y: row.corner.startsWith('bottom') ? height - row.dy * ratio : row.dy * ratio,
    scale: row.scale * ratio,
  };
}
