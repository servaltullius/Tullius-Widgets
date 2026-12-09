import {
  DEFAULT_ITEM_LAYOUT_BASELINE_VIEWPORT,
  NORDIC_DEFAULT_BASELINE_VIEWPORT,
  hasLegacyWidgetPlacementOverrides,
  resolveWidgetItemLayouts,
} from '../data/widgetItemRegistry';
import type { WidgetSettings } from '../types/settings';

function stampMissingItemLayoutViewportMetadata(settings: WidgetSettings): WidgetSettings {
  const viewportWidth = window.innerWidth;
  const viewportHeight = window.innerHeight;
  let changed = false;
  const nextItemLayouts: WidgetSettings['itemLayouts'] = {};

  for (const [itemId, layout] of Object.entries(settings.itemLayouts)) {
    if (layout.viewportWidth !== undefined && layout.viewportHeight !== undefined) {
      nextItemLayouts[itemId] = layout;
      continue;
    }

    changed = true;
    nextItemLayouts[itemId] = {
      ...layout,
      viewportWidth,
      viewportHeight,
    };
  }

  if (!changed) {
    return settings;
  }

  return {
    ...settings,
    itemLayouts: nextItemLayouts,
  };
}

function resolveCanonicalViewportBaseline(settings: WidgetSettings): { width: number; height: number } {
  const counts = new Map<string, { width: number; height: number; count: number }>();

  for (const layout of Object.values(settings.itemLayouts)) {
    if (
      layout.viewportWidth === undefined
      || layout.viewportHeight === undefined
      || layout.viewportWidth <= 0
      || layout.viewportHeight <= 0
    ) {
      continue;
    }

    const key = `${layout.viewportWidth}x${layout.viewportHeight}`;
    const current = counts.get(key);
    if (current) {
      current.count += 1;
      continue;
    }

    counts.set(key, {
      width: layout.viewportWidth,
      height: layout.viewportHeight,
      count: 1,
    });
  }

  let best: { width: number; height: number; count: number } | null = null;
  for (const candidate of counts.values()) {
    if (!best || candidate.count > best.count) {
      best = candidate;
    }
  }

  if (best) {
    return { width: best.width, height: best.height };
  }

  return {
    width: DEFAULT_ITEM_LAYOUT_BASELINE_VIEWPORT.width,
    height: DEFAULT_ITEM_LAYOUT_BASELINE_VIEWPORT.height,
  };
}

function seedVisibleLegacyItemLayouts(settings: WidgetSettings): WidgetSettings {
  const baseline = Object.keys(settings.itemLayouts).length === 0
    && !hasLegacyWidgetPlacementOverrides(settings)
    ? NORDIC_DEFAULT_BASELINE_VIEWPORT
    : resolveCanonicalViewportBaseline(settings);
  const fallbackLayouts = resolveWidgetItemLayouts({
    settings,
    viewportWidth: baseline.width,
    viewportHeight: baseline.height,
  });
  let changed = false;
  const nextItemLayouts: WidgetSettings['itemLayouts'] = { ...settings.itemLayouts };

  for (const [itemId, layout] of Object.entries(fallbackLayouts)) {
    if (settings.itemLayouts[itemId] || !layout.visible) {
      continue;
    }

    changed = true;
    nextItemLayouts[itemId] = {
      ...layout,
      viewportWidth: baseline.width,
      viewportHeight: baseline.height,
    };
  }

  if (!changed) {
    return settings;
  }

  return {
    ...settings,
    itemLayouts: nextItemLayouts,
  };
}

export function prepareFreeLayout(settings: WidgetSettings): WidgetSettings {
  return stampMissingItemLayoutViewportMetadata(seedVisibleLegacyItemLayouts(settings));
}
