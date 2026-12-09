import { describe, expect, it } from 'vitest';
import { defaultSettings } from '../data/defaultSettings';
import { resolveWidgetItemLayouts } from '../hooks/useWidgetItemLayouts';
import type { WidgetSettings } from '../types/settings';
import {
  bringVisibleItemForward,
  buildItemLayoutsForHudStyle,
  captureLayoutSlot,
  effectListYForGrowDirection,
  estimateEffectListBounds,
  normalizeItemLayoutZIndices,
  pinItemLayoutsForGrowSwitch,
  nudgeItemLayout,
  resetItemToDefaultPlacement,
  shiftEffectListForLayout,
} from './itemLayoutEditing';

function cloneSettings(): WidgetSettings {
  return structuredClone(defaultSettings);
}

describe('itemLayoutEditing', () => {
  it('moves items to the target style defaults while keeping the chosen visibility', () => {
    const settings = cloneSettings();
    settings.general.compactLayout = 'free';
    settings.general.hudStyle = 'classic';
    settings.positions = { playerInfo: { x: 10, y: 10 } };
    settings.itemLayouts = {
      'player.gold': { visible: false, x: 5, y: 5, scale: 1, locked: false, zIndex: 3, viewportWidth: 1920, viewportHeight: 1080 },
    };

    const compact = buildItemLayoutsForHudStyle(settings, 'compact');
    expect(compact['player.gold']).toMatchObject({ visible: false, x: 34, y: 858 });
    expect(compact['experience.progress']).toMatchObject({ x: 34, y: 898, viewportWidth: 1920, viewportHeight: 1080 });

    const classic = buildItemLayoutsForHudStyle({ ...settings, general: { ...settings.general, hudStyle: 'compact' }, itemLayouts: compact }, 'classic');
    expect(classic['player.gold'].visible).toBe(false);
    expect(classic['experience.progress']).toMatchObject({ x: 1530, y: 60 });
  });

  it('captures a layout slot at the current screen so it round-trips on non-16:9 screens', () => {
    const original = cloneSettings();
    const settings = { ...original, general: { ...original.general, compactLayout: 'free' as const } };
    settings.itemLayouts = {
      'player.gold': { visible: true, x: 900, y: 300, scale: 1.2, locked: false, zIndex: 3, viewportWidth: 2560, viewportHeight: 1080 },
    };
    const slot = captureLayoutSlot(settings, 1, { width: 2560, height: 1080 });
    const restored = resolveWidgetItemLayouts({
      settings: { ...settings, itemLayouts: slot.itemLayouts },
      viewportWidth: 2560,
      viewportHeight: 1080,
    });
    expect(restored['player.gold']).toMatchObject({ x: 900, y: 300, scale: 1.2 });
  });

  it('stores the effect list direction with a layout slot', () => {
    const settings = cloneSettings();
    settings.general.compactLayout = 'free';
    settings.timedEffects.growDirection = 'up';
    expect(captureLayoutSlot(settings, 1, { width: 1920, height: 1080 }).effectsGrowDirection).toBe('up');
  });

  it('keeps the effect list in place when it changes direction by moving its y to the new anchored edge', () => {
    const bounds = { top: 700, bottom: 820 };
    expect(effectListYForGrowDirection('up', bounds)).toBe(820);
    expect(effectListYForGrowDirection('down', bounds)).toBe(700);
  });

  it('estimates a switched-off list as its empty line at its saved spot, on the side it grows from', () => {
    const settings = cloneSettings();
    settings.itemLayouts['timedEffects.list'] = { visible: false, x: 576, y: 790, scale: 1, locked: false, zIndex: 1, viewportWidth: 1920, viewportHeight: 1080 };
    expect(estimateEffectListBounds(settings, { width: 1920, height: 1080 })).toEqual({ top: 790, bottom: 805 });
    settings.timedEffects.growDirection = 'up';
    expect(estimateEffectListBounds(settings, { width: 1920, height: 1080 })).toEqual({ top: 775, bottom: 790 });
  });

  it('saves the widgets where they are when the list changes direction in a right-hand corner', () => {
    // The right-hand corner cluster is placed by its right edge, which the grow-up list moves.
    for (const iconTheme of ['standard', 'dororong'] as const) {
      const settings = cloneSettings();
      settings.general.hudStyle = 'compact';
      settings.general.iconTheme = iconTheme;
      settings.general.compactAnchor = 'bottomRight';
      settings.itemLayouts = {};
      const viewport = { width: 1920, height: 1080 };
      const before = resolveWidgetItemLayouts({ settings, viewportWidth: viewport.width, viewportHeight: viewport.height });

      const pinned = pinItemLayoutsForGrowSwitch(settings, viewport, 975);
      const after = resolveWidgetItemLayouts({
        settings: { ...settings, timedEffects: { ...settings.timedEffects, growDirection: 'up' }, itemLayouts: pinned },
        viewportWidth: viewport.width,
        viewportHeight: viewport.height,
      });
      for (const itemId of Object.keys(before)) {
        if (itemId === 'timedEffects.list') continue;
        expect(after[itemId], itemId).toMatchObject({ x: before[itemId].x, y: before[itemId].y, visible: before[itemId].visible });
      }
      expect(after['timedEffects.list']).toMatchObject({ x: before['timedEffects.list'].x, y: 975 });
    }
  });

  it('saves the widgets where they are on a 4K screen, with the shown ones saved at 1080p as on loading', () => {
    const settings = cloneSettings();
    settings.general.hudStyle = 'compact';
    settings.general.compactAnchor = 'bottomRight';
    settings.itemLayouts = {};
    // Loading saves the shown widgets at the 1080p baseline and leaves the hidden ones to the defaults.
    const seeded = resolveWidgetItemLayouts({ settings, viewportWidth: 1920, viewportHeight: 1080 });
    settings.itemLayouts = Object.fromEntries(
      Object.entries(seeded)
        .filter(([, layout]) => layout.visible)
        .map(([itemId, layout]) => [itemId, { ...layout, viewportWidth: 1920, viewportHeight: 1080 }]),
    );
    const viewport = { width: 3840, height: 2160 };
    const before = resolveWidgetItemLayouts({ settings, viewportWidth: viewport.width, viewportHeight: viewport.height });

    const pinned = pinItemLayoutsForGrowSwitch(settings, viewport, 1950);
    const after = resolveWidgetItemLayouts({
      settings: { ...settings, timedEffects: { ...settings.timedEffects, growDirection: 'up' }, itemLayouts: pinned },
      viewportWidth: viewport.width,
      viewportHeight: viewport.height,
    });
    for (const itemId of Object.keys(before)) {
      if (itemId === 'timedEffects.list') continue;
      expect(after[itemId].x, itemId).toBeCloseTo(before[itemId].x, 1);
      expect(after[itemId].y, itemId).toBeCloseTo(before[itemId].y, 1);
    }
    expect(after['timedEffects.list'].x).toBeCloseTo(before['timedEffects.list'].x, 1);
    expect(after['timedEffects.list'].y).toBeCloseTo(1950, 1);
  });

  it('keeps saved widgets as they are and leaves the list y alone when it could not be placed', () => {
    const settings = cloneSettings();
    const saved = { visible: true, x: 10, y: 20, scale: 1.5, locked: true, zIndex: 3, viewportWidth: 2560, viewportHeight: 1440 };
    settings.itemLayouts = { 'player.level': saved };
    const pinned = pinItemLayoutsForGrowSwitch(settings, { width: 1920, height: 1080 }, null);
    expect(pinned['player.level']).toBe(saved);
    const shown = resolveWidgetItemLayouts({ settings, viewportWidth: 1920, viewportHeight: 1080 });
    expect(pinned['timedEffects.list']).toMatchObject({ y: shown['timedEffects.list'].y, viewportWidth: 1920, viewportHeight: 1080 });
  });

  it('normalizes zIndex into contiguous order while preserving hidden item relative order', () => {
    const settings = cloneSettings();
    const itemLayouts = resolveWidgetItemLayouts({
      settings,
      viewportWidth: 1920,
      viewportHeight: 1080,
    });

    itemLayouts['player.level'] = { ...itemLayouts['player.level'], visible: true, zIndex: 20 };
    itemLayouts['player.gold'] = { ...itemLayouts['player.gold'], visible: false, zIndex: 7 };
    itemLayouts['player.carryWeight'] = { ...itemLayouts['player.carryWeight'], visible: false, zIndex: 11 };
    itemLayouts['time.game'] = { ...itemLayouts['time.game'], visible: true, zIndex: 30 };

    const normalized = normalizeItemLayoutZIndices(itemLayouts);

    expect(normalized['player.gold'].zIndex).toBeLessThan(normalized['player.carryWeight'].zIndex);
    expect(normalized['player.level'].zIndex).toBeLessThan(normalized['time.game'].zIndex);
    expect(new Set(Object.values(normalized).map(layout => layout.zIndex)).size).toBe(
      Object.keys(normalized).length,
    );
  });

  it('reorders only against the nearest visible item and skips hidden swap targets', () => {
    const settings = cloneSettings();
    const itemLayouts = resolveWidgetItemLayouts({
      settings,
      viewportWidth: 1920,
      viewportHeight: 1080,
    });

    for (const [index, itemId] of Object.keys(itemLayouts).entries()) {
      itemLayouts[itemId] = { ...itemLayouts[itemId], visible: false, zIndex: index + 100 };
    }
    itemLayouts['player.level'] = { ...itemLayouts['player.level'], visible: true, zIndex: 0 };
    itemLayouts['player.gold'] = { ...itemLayouts['player.gold'], visible: false, zIndex: 1 };
    itemLayouts['player.carryWeight'] = { ...itemLayouts['player.carryWeight'], visible: true, zIndex: 2 };

    const reordered = bringVisibleItemForward(itemLayouts, 'player.level');

    expect(reordered['player.carryWeight'].zIndex).toBe(0);
    expect(reordered['player.gold'].zIndex).toBe(1);
    expect(reordered['player.level'].zIndex).toBe(2);
  });

  it('resets only the selected item position for the current viewport', () => {
    const settings = cloneSettings();
    const baseLayouts = resolveWidgetItemLayouts({
      settings,
      viewportWidth: 1366,
      viewportHeight: 768,
    });
    const original = baseLayouts['time.real'];
    const modified = {
      ...baseLayouts,
      'time.real': {
        ...original,
        x: original.x + 240,
        y: original.y + 180,
        scale: 1.95,
        locked: true,
        zIndex: 99,
      },
    };

    const reset = resetItemToDefaultPlacement({
      itemId: 'time.real',
      itemLayouts: modified,
      settings,
      viewportWidth: 1366,
      viewportHeight: 768,
    });

    expect(reset['time.real']).toEqual({
      ...modified['time.real'],
      x: original.x,
      y: original.y,
      viewportWidth: 1366,
      viewportHeight: 768,
    });
  });

  it('nudges only x and y while preserving sibling item layout fields', () => {
    const settings = cloneSettings();
    const itemLayouts = resolveWidgetItemLayouts({
      settings,
      viewportWidth: 1920,
      viewportHeight: 1080,
    });
    const original = itemLayouts['player.level'];

    const nudged = nudgeItemLayout(itemLayouts, 'player.level', 3, -2, 1920, 1080);

    expect(nudged['player.level']).toEqual({
      ...original,
      x: original.x + 3,
      y: original.y - 2,
      viewportWidth: 1920,
      viewportHeight: 1080,
    });
  });

  it('resets an item to the current viewport default placement on both FHD and UHD', () => {
    const settings = cloneSettings();
    const itemId = 'player.gold';
    const fhdBaseLayouts = resolveWidgetItemLayouts({
      settings,
      viewportWidth: 1920,
      viewportHeight: 1080,
    });
    const uhdBaseLayouts = resolveWidgetItemLayouts({
      settings,
      viewportWidth: 3840,
      viewportHeight: 2160,
    });

    const fhdModified = {
      ...fhdBaseLayouts,
      [itemId]: {
        ...fhdBaseLayouts[itemId],
        x: fhdBaseLayouts[itemId].x + 220,
        y: fhdBaseLayouts[itemId].y + 140,
        scale: 1.4,
        locked: true,
      },
    };
    const uhdModified = {
      ...uhdBaseLayouts,
      [itemId]: {
        ...uhdBaseLayouts[itemId],
        x: uhdBaseLayouts[itemId].x + 340,
        y: uhdBaseLayouts[itemId].y + 260,
        scale: 1.6,
        locked: true,
      },
    };

    const resetOnFhd = resetItemToDefaultPlacement({
      itemId,
      itemLayouts: fhdModified,
      settings,
      viewportWidth: 1920,
      viewportHeight: 1080,
    });
    const resetOnUhd = resetItemToDefaultPlacement({
      itemId,
      itemLayouts: uhdModified,
      settings,
      viewportWidth: 3840,
      viewportHeight: 2160,
    });

    expect(resetOnFhd[itemId]).toEqual({
      ...fhdModified[itemId],
      x: fhdBaseLayouts[itemId].x,
      y: fhdBaseLayouts[itemId].y,
      viewportWidth: 1920,
      viewportHeight: 1080,
    });
    expect(resetOnUhd[itemId]).toEqual({
      ...uhdModified[itemId],
      x: uhdBaseLayouts[itemId].x,
      y: uhdBaseLayouts[itemId].y,
      viewportWidth: 3840,
      viewportHeight: 2160,
    });
  });

  it('resets keep the same relative screen anchor across FHD and UHD', () => {
    const settings = cloneSettings();
    const itemId = 'player.gold';
    const fhdBaseLayouts = resolveWidgetItemLayouts({
      settings,
      viewportWidth: 1920,
      viewportHeight: 1080,
    });
    const uhdBaseLayouts = resolveWidgetItemLayouts({
      settings,
      viewportWidth: 3840,
      viewportHeight: 2160,
    });

    const resetOnFhd = resetItemToDefaultPlacement({
      itemId,
      itemLayouts: {
        ...fhdBaseLayouts,
        [itemId]: {
          ...fhdBaseLayouts[itemId],
          x: fhdBaseLayouts[itemId].x + 200,
          y: fhdBaseLayouts[itemId].y + 100,
        },
      },
      settings,
      viewportWidth: 1920,
      viewportHeight: 1080,
    });
    const resetOnUhd = resetItemToDefaultPlacement({
      itemId,
      itemLayouts: {
        ...uhdBaseLayouts,
        [itemId]: {
          ...uhdBaseLayouts[itemId],
          x: uhdBaseLayouts[itemId].x + 400,
          y: uhdBaseLayouts[itemId].y + 200,
        },
      },
      settings,
      viewportWidth: 3840,
      viewportHeight: 2160,
    });

    expect(resetOnFhd[itemId].x / 1920).toBeCloseTo(resetOnUhd[itemId].x / 3840, 2);
    expect(resetOnFhd[itemId].y / 1080).toBeCloseTo(resetOnUhd[itemId].y / 2160, 2);
  });

  it('keeps the effect list right edge in place when its layout changes in a right corner', () => {
    const settings = structuredClone(defaultSettings);
    settings.general.compactLayout = 'free';
    settings.general.compactAnchor = 'bottomRight';
    settings.itemLayouts = buildItemLayoutsForHudStyle(settings, 'compact');
    const before = settings.itemLayouts['timedEffects.list'];
    const shifted = shiftEffectListForLayout(settings, 'horizontal');
    expect(shifted?.['timedEffects.list'].x).toBeCloseTo(before.x - 282 * before.scale, 3);
    expect(shifted!['timedEffects.list'].x + 532 * before.scale).toBeLessThanOrEqual(1920);
    // The whole cluster moves with it, so the row never lands on the resistances.
    for (const itemId of ['resistance.disease', 'player.gold', 'equipped.potion']) {
      expect(shifted![itemId].x - settings.itemLayouts[itemId].x, itemId).toBeCloseTo(-282 * before.scale, 3);
    }

    // Widgets dragged away from the cluster stay put, and a round trip is exact.
    settings.itemLayouts = { ...settings.itemLayouts, 'player.gold': { ...settings.itemLayouts['player.gold'], x: 40, y: 30 } };
    const there = shiftEffectListForLayout(settings, 'horizontal')!;
    expect(there['player.gold'].x).toBe(40);
    const back = shiftEffectListForLayout({ ...settings, itemLayouts: there, timedEffects: { ...settings.timedEffects, listLayout: 'horizontal' } }, 'vertical')!;
    expect(back['timedEffects.list'].x).toBeCloseTo(settings.itemLayouts['timedEffects.list'].x, 3);
    expect(back['player.gold'].x).toBe(40);

    settings.general.compactAnchor = 'bottomLeft';
    expect(shiftEffectListForLayout(settings, 'horizontal')).toBeNull();
  });
});
