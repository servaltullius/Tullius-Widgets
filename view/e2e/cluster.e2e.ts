import { expect, test, type Page, type TestInfo } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { boxOf, makeEffects, overlaps, savedSettings, sendSettings, sendStats, widget } from './hud';
import { clusterFile, newInstall, peaceful } from './newInstall';
import { category, openClusterSettings, pickSelect, reloadHud, waitForSave } from './clusterSettings';
import { t } from '../src/i18n/translations';
import { defaultSettings } from '../src/data/defaultSettings';
import { COMPACT_BOTTOM_MARGIN } from '../src/data/widgetItemRegistry';

// Vanilla bars with the enchantment charge meter above them, at 1920×1080.
const VANILLA_BARS = {
  bottomLeft: { left: 91, top: 983, right: 531, bottom: 1035 },
  bottomRight: { left: 1389, top: 983, right: 1829, bottom: 1035 },
};

test('fresh install fits the cross and the hand-only band', async ({ page }) => {
  await newInstall(page);
  const root = widget(page, 'clusterMain');
  const band = page.locator('.cluster-band');
  await expect(band.locator(':scope > *')).toHaveCount(2);
  expect((await boxOf(page.locator('.cluster-level'))).right).toBeLessThan((await boxOf(page.locator('.cluster-equipment'))).left);
  expect((await root.boundingBox())!.height).toBeLessThanOrEqual(190);
  await expect(page.locator('[data-part=realTime]')).toHaveCount(0);
  await sendSettings(page, clusterFile({ parts: { voice: false, potion: false } }));
  await expect(page.locator('[data-cross=false]')).toBeVisible();
  expect((await root.boundingBox())!.height).toBeLessThanOrEqual(110);
  await sendSettings(page, clusterFile({ parts: { health: true } }));
  const level = await boxOf(page.locator('.cluster-level')), resources = await boxOf(page.locator('.cluster-resources'));
  expect(level.right).toBeLessThan(resources.left);
  expect(resources.right).toBeLessThan((await boxOf(page.locator('.cluster-equipment'))).left);
});

test('a new install and both bottom corners clear the vanilla bars', async ({ page }) => {
  await newInstall(page);
  const root = widget(page, 'clusterMain');
  expect(overlaps(await boxOf(root), VANILLA_BARS.bottomLeft)).toBe(false);
  for (const corner of ['bottomLeft', 'bottomRight'] as const) {
    for (const size of ['xsmall', 'large'] as const) {
      await sendSettings(page, clusterFile({ anchor: corner, size }));
      await expect.poll(async () => (await boxOf(root))[corner === 'bottomLeft' ? 'left' : 'right'])
        .toBeCloseTo(corner === 'bottomLeft' ? 34 : 1920 - 34);
      expect(overlaps(await boxOf(root), VANILLA_BARS[corner])).toBe(false);
    }
  }
});

test('the shade behind the cluster fades out without a hard edge', async ({ page }) => {
  await newInstall(page);
  await page.addStyleTag({ content: 'html, body { background: #fff !important; }' });
  for (const corner of ['bottomLeft', 'topRight'] as const) {
    await sendSettings(page, clusterFile({ anchor: corner }));
    const root = widget(page, 'clusterMain');
    await expect.poll(async () => (await boxOf(root))[corner === 'bottomLeft' ? 'left' : 'right'])
      .toBeCloseTo(corner === 'bottomLeft' ? 34 : 1920 - 34);
    const box = await boxOf(root);
    const x = Math.round((box.left + box.right) / 2), y = Math.round((box.top + box.bottom) / 2);
    // One-pixel lines from the cluster's edge toward the middle and the nearest top or bottom of the screen.
    const side = { x: corner === 'bottomLeft' ? Math.ceil(box.right) + 2 : Math.floor(box.left) - 152, y, width: 150, height: 1 };
    const end = { x, y: corner === 'bottomLeft' ? Math.ceil(box.bottom) + 2 : 0, width: 1, height: 0 };
    end.height = corner === 'bottomLeft' ? 1080 - end.y : Math.floor(box.top) - 2;
    for (const clip of [side, end]) {
      const png = (await page.screenshot({ clip })).toString('base64');
      const step = await page.evaluate(async (data) => {
        const image = new Image();
        image.src = 'data:image/png;base64,' + data;
        await image.decode();
        const canvas = new OffscreenCanvas(image.width, image.height), context = canvas.getContext('2d')!;
        context.drawImage(image, 0, 0);
        const { data: rgba } = context.getImageData(0, 0, image.width, image.height);
        let largest = 0;
        for (let i = 4; i < rgba.length; i += 4) largest = Math.max(largest, Math.abs(rgba[i] - rgba[i - 4]));
        return largest;
      }, png);
      expect(step, `${corner} ${clip === side ? 'side' : 'end'}`).toBeLessThanOrEqual(3);
    }
  }
});

for (const corner of ['bottomLeft', 'bottomRight', 'topLeft', 'topRight'] as const) {
  test('keeps the band fixed at ' + corner, async ({ page }) => {
    await newInstall(page);
    await sendSettings(page, clusterFile({ anchor: corner }));
    const band = page.locator('.cluster-band');
    const before = await boxOf(band);
    await sendSettings(page, clusterFile({ anchor: corner, parts: { voice: false, potion: false, health: true } }));
    await expect(page.locator('[data-cross=false]')).toBeVisible();
    const after = await boxOf(band);
    const x = corner.endsWith('Right') ? 'right' : 'left', y = corner.startsWith('bottom') ? 'bottom' : 'top';
    expect(after[x]).toBeCloseTo(before[x], 1);
    expect(after[y]).toBeCloseTo(before[y], 1);
    await page.evaluate(() => window.toggleSettings?.());
    await expect(page.locator('[data-dock]').first()).toHaveAttribute('data-dock', corner.endsWith('Right') ? 'left' : 'right');
  });
}

for (const [width, height] of [[3840, 2160], [2560, 1080]]) {
  test(`scales at ${width}×${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await newInstall(page);
    await sendSettings(page, clusterFile({ anchor: 'topRight' }));
    const slot = await page.locator('[data-slot=rightHand]').boundingBox();
    expect(slot!.width).toBeCloseTo(42 * height / 1080);
    expect((await boxOf(page.locator('.cluster-band'))).right).toBeCloseTo(width - 34 * height / 1080);
  });
}

test('vitals mask removes every wrapper when no resource is enabled', async ({ page }) => {
  await newInstall(page);
  for (const count of [0, 1, 3]) {
    await sendSettings(page, clusterFile({ effectsPlacement: 'free', parts: { health: count > 0, magicka: count > 1, stamina: count > 1 } },
      { general: { compactLayout: 'cluster', freeCameraDisplay: 'vitals', onboardingSeen: true } }));
    await sendStats(page, { freeCamera: true, timedEffects: makeEffects(1) });
    await expect(page.locator('[data-part]')).toHaveCount(count);
    await expect(page.locator('[data-widget-item-id]')).toHaveCount(count ? 1 : 0);
  }
});

test('fitting attached effects releases space and restores clipped rows', async ({ page }) => {
  await newInstall(page);
  await sendStats(page, { timedEffects: makeEffects(8) });
  const list = page.locator('.cluster-effects');
  await expect(list.locator('.tw-ceffect-row').first()).toBeVisible();
  const bottom = (await boxOf(list)).bottom;
  // Leave exactly 16px below the compass, then 8px, then room for all rows.
  for (const room of [16, 8, 260]) {
    const dy = COMPACT_BOTTOM_MARGIN + bottom - (72 + room);
    await sendSettings(page, clusterFile({}, { clusterLayouts: { clusterMain: { corner: 'bottomLeft', dx: 34, dy, scale: 1 } } }));
    if (room < 19) {
      await expect(list.locator('.tw-ceffect-row')).toHaveCount(0);
      await expect(list.locator('.tw-ceffect-more')).toHaveCount(room > 12 ? 1 : 0);
      if (room > 12) await expect(list).toHaveText('+8');
    } else {
      await expect(list.locator('.tw-ceffect-row').first()).toBeVisible();
      expect((await boxOf(list)).top).toBeGreaterThanOrEqual(72);
    }
  }
});

test('an effects-only cluster with no room can still be selected for editing', async ({ page }) => {
  await newInstall(page);
  const parts = { ...defaultSettings.cluster.parts };
  for (const part of Object.keys(parts) as (keyof typeof parts)[]) parts[part] = part === 'effects';
  await sendStats(page, { timedEffects: makeEffects(8) });
  await sendSettings(page, clusterFile({ parts }, {
    clusterLayouts: { clusterMain: { corner: 'bottomLeft', dx: 34, dy: 1000, scale: 1 } },
  }));
  const root = widget(page, 'clusterMain');
  await expect(root).toHaveCount(0);
  await page.evaluate(() => window.toggleSettings?.());
  const fallback = root.locator('.cluster-main[data-empty=true]');
  await expect(fallback).toBeVisible();
  expect((await fallback.boundingBox())?.height).toBeGreaterThanOrEqual(40);
  await fallback.click();
  await expect(page.locator('[data-selected-widget-quick-edit-card]')).toBeVisible();
});

test('names fit the upper right corner and slot readouts occupy separate rectangles', async ({ page }) => {
  await newInstall(page);
  await sendSettings(page, clusterFile({ anchor: 'topRight' }));
  await sendStats(page, { equipped: { ...peaceful.equipped, rightHand: '마법부여된 아주 긴 이름의 드워븐 쇠뇌 '.repeat(4),
    leftHand: '긴 이름의 방패 '.repeat(5), rightHandKind: 'crossbow', rightHandChargePct: 14, rightHandPoisonCount: 8, ammoCount: 23,
    voiceCooldownSec: 21 } });
  const tag = page.locator('.cluster-name');
  await expect(tag.locator('div')).toHaveCount(2);
  const box = await boxOf(tag);
  expect(box.right).toBeLessThanOrEqual(1920);
  expect(box.top).toBeGreaterThanOrEqual(0);
  expect(box.right - box.left).toBeLessThanOrEqual(220);
  for (const slot of await page.locator('.cluster-slot').all()) {
    const children = await slot.locator('.cluster-icon, .cluster-slot-values > *, .cluster-words, .cluster-ammo, .cluster-charge').all();
    const boxes = await Promise.all(children.map(boxOf));
    for (const [i, a] of boxes.entries()) for (const b of boxes.slice(i + 1)) expect(overlaps(a, b)).toBe(false);
  }
});

test('drag, resize, undo, redo and locked nudge preserve free layouts', async ({ page }) => {
  await newInstall(page);
  await page.evaluate(() => window.toggleSettings?.());
  const root = widget(page, 'clusterMain');
  const start = await boxOf(root);
  await root.click({ position: { x: 15, y: 15 } });
  await page.mouse.move(start.left + 15, start.top + 15);
  await page.mouse.down();
  await page.mouse.move(start.left + 130, start.top - 42, { steps: 8 });
  await page.mouse.up();
  await expect.poll(async () => (await boxOf(root)).left).toBeGreaterThan(start.left + 80);
  await page.waitForTimeout(450);
  const handle = page.locator('[data-resize-handle=clusterMain]');
  const h = await boxOf(handle);
  await page.mouse.move(h.left + 6, h.top + 6);
  await page.mouse.down();
  await page.mouse.move(h.left + 60, h.top - 50, { steps: 5 });
  await page.mouse.up();
  const level = page.locator('.cluster-level');
  await expect.poll(async () => (await level.boundingBox())!.width).toBeGreaterThan(54);
  await page.keyboard.press('Control+z');
  await expect.poll(async () => (await level.boundingBox())!.width).toBeCloseTo(52);
  await page.keyboard.press('Control+z');
  await expect.poll(async () => (await boxOf(root)).left).toBeCloseTo(start.left);
  await page.keyboard.press('Control+y');
  await expect.poll(async () => (await boxOf(root)).left).toBeGreaterThan(start.left + 80);
  await expect(page.locator('[data-quick-edit-visibility-toggle]')).toHaveCount(0);
  await page.locator('[data-quick-edit-lock-toggle]').check();
  const locked = await boxOf(root);
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('[data-quick-edit-nudge-x="+1"]')).toBeDisabled();
  await expect(page.locator('[data-quick-edit-bring-forward]')).toBeDisabled();
  expect(await boxOf(root)).toEqual(locked);
  await expect.poll(async () => (await savedSettings(page)).at(-1)?.itemLayouts).toEqual({});
});

test.describe('visual verification', () => {
  test.use({ deviceScaleFactor: 2 });
  const openScene = async (page: Page, info: TestInfo) => {
    const bg = readFileSync('../docs/design/qa-scene-1080p.jpg').toString('base64');
    await newInstall(page);
    // Opening the settings once ends the first-run guide.
    await page.evaluate(() => window.toggleSettings?.());
    await expect(page.getByTestId('onboarding')).toHaveCount(0);
    await page.evaluate(() => window.closeSettings?.());
    await page.addStyleTag({ content: `body {background: url(data:image/jpeg;base64,${bg}) center / cover no-repeat !important; min-height: 100vh;}` });
    return async (state: string) => {
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({ path: info.outputPath(state + '.png') });
    };
  };

  test('seven HUD states on the QA scene', async ({ page }, info) => {
    // Seven full-page captures plus the combat hold run past the default 30 s on a loaded machine.
    test.setTimeout(60_000);
    const capture = await openScene(page, info);
    await capture('peaceful');
    await sendStats(page, { ...peaceful, weaponDrawn: true });
    await expect(page.locator('[data-row=combat]')).toBeVisible();
    await capture('drawn');
    await sendStats(page, { ...peaceful, isInCombat: true, equipped: { ...peaceful.equipped, voiceCooldownSec: 21 },
      resistances: { ...peaceful.resistances, fire: -15 }, calcMeta: { rawResistances: { ...peaceful.resistances, fire: -15 } },
      timedEffects: makeEffects(3).map((e, i) => ({ ...e, sourceName: ['화염 약화', '석갑옷', '궁술 강화'][i], category: ['fire', 'armor', 'skill'][i], magnitude: i ? 10 : 15 })) });
    await capture('combat');
    await sendStats(page, { equipped: { ...peaceful.equipped, rightHand: '냉기 마법부여 강철 검' } });
    await expect(page.locator('.cluster-name')).toBeVisible();
    await capture('swap');
    await page.evaluate(() => window.toggleSettings?.());
    await capture('settings');
    await page.evaluate(() => window.toggleSettings?.());
    await sendSettings(page, clusterFile({ parts: { health: true, magicka: true, stamina: true } }));
    await sendStats(page, peaceful);
    await expect(page.locator('[data-row=life]')).toBeVisible();
    await capture('resources');
    await sendSettings(page, clusterFile({}, { general: { compactLayout: 'cluster', iconTheme: 'dororong', onboardingSeen: true } }));
    await capture('dororong');
  });

  test('the shield on the QA scene, in a fight and at rest', async ({ page }, info) => {
    test.setTimeout(60_000);
    const capture = await openScene(page, info);
    await sendSettings(page, clusterFile({ shape: 'shield' }));
    const afflictions = [{ formId: 1, name: '약화된 영혼' }];
    const effects = [
      { isDebuff: true, category: 'health', element: 'none', remainingSec: 4 },
      { isDebuff: true, category: 'fire', element: 'fire', remainingSec: 9 },
      { isDebuff: true, category: 'frost', element: 'frost', remainingSec: 24 },
      { isDebuff: false, category: 'armor', element: 'none', remainingSec: 24 },
      { isDebuff: true, category: 'poison', element: 'poison', remainingSec: 41 },
      { isDebuff: false, category: 'health', element: 'none', remainingSec: 52 },
    ];
    await sendStats(page, { ...peaceful, isInCombat: true, weaponDrawn: true, alertData: { healthPct: 60, magickaPct: 70, staminaPct: 50 },
      playerInfo: { ...peaceful.playerInfo, magicka: 80, stamina: 116 }, equipped: { ...peaceful.equipped, voiceCooldownSec: 21 },
      conditions: { burning: true, chilled: true, poisoned: true, diseases: 0, vampireStage: 0, afflictions },
      timedEffects: makeEffects(6).map((effect, i) => ({ ...effect, ...effects[i] })) });
    await expect(page.locator('.cluster-shield-ailment canvas')).toBeVisible();
    await expect(page.locator('.cluster-shield-coin')).toHaveCount(6);
    await expect(page.locator('[data-row=news]')).toBeVisible();
    await capture('shield');
    // The name leaves after five seconds of packets, and the badge stays.
    for (let sent = 0; sent < 7; sent++) {
      await sendStats(page, { ...peaceful, conditions: { afflictions }, alertData: { healthPct: 100, magickaPct: 100, staminaPct: 100 } });
      await page.waitForTimeout(900);
    }
    await expect(page.locator('[data-row=news]')).toHaveCount(0);
    await expect(page.locator('.cluster-shield')).toHaveAttribute('data-resting', 'true');
    await capture('shield-rest');
  });
});


test('the level number is painted over its ring', async ({ page }) => {
  await newInstall(page);
  await page.addStyleTag({ content: '.cluster-level * { pointer-events: auto !important; }' });
  // A hit test finds what is painted last.
  const top = await page.locator('.cluster-level b').evaluate(number => {
    const { left, top, width, height } = number.getBoundingClientRect();
    return document.elementFromPoint(left + width / 2, top + height / 2)?.tagName;
  });
  expect(top).toBe('B');
});

for (const anchor of ['bottomLeft', 'topRight'] as const) {
  test(`marks for lasting trouble leave the other rows in place (${anchor})`, async ({ page }) => {
    await newInstall(page);
    await sendSettings(page, clusterFile({ anchor }));
    await sendStats(page, { ...peaceful, conditions: {} });
    const others = page.locator('[data-row=life], .cluster-band');
    await expect(others).toHaveCount(2);
    const places = () => others.evaluateAll(rows => rows.map(row => row.getBoundingClientRect().toJSON()));
    const before = await places();
    await sendStats(page, { conditions: { diseases: 2, vampireStage: 4, afflictions: [{ formId: 1, name: '스텐다르의 저주' }] } });
    await expect(page.locator('[data-row=conditions] .cluster-chip')).toHaveCount(3);
    expect(await places()).toEqual(before);
  });
}

test('top anchored effects grow down to the lower protected zone', async ({ page }) => {
  await newInstall(page);
  await sendSettings(page, clusterFile({ anchor: 'topRight' }));
  await sendStats(page, { ...peaceful, timedEffects: makeEffects(8) });
  const list = page.locator('.cluster-effects');
  const offset = (await boxOf(list)).top - 72;
  const dy = 1080 * 0.91 - offset - 16;
  await sendSettings(page, clusterFile({ anchor: 'topRight' }, {
    clusterLayouts: { clusterMain: { corner: 'topRight', dx: 34, dy, scale: 1 } },
  }));
  await expect(list).toHaveText('+8');
  expect((await boxOf(list)).bottom).toBeLessThanOrEqual(1080 * 0.91);
});

test('a saved free layout survives 4K wheel, nudge, reset and layer edits', async ({ page }) => {
  await newInstall(page);
  const id = 'player.gold';
  const free = { [id]: { visible: true, x: 229, y: 440, scale: 1.5, locked: false, zIndex: 4, viewportWidth: 1920, viewportHeight: 1080 } };
  const detached = { corner: 'topLeft', dx: 34, dy: 300, scale: 1.55, locked: false, zIndex: 1 };
  await sendSettings(page, clusterFile({ effectsPlacement: 'free' }, {
    general: { hudStyle: 'compact', compactLayout: 'free', language: 'ko', onboardingSeen: true },
    itemLayouts: free,
    clusterLayouts: { clusterEffects: detached },
  }));
  await openClusterSettings(page, 'display');
  await widget(page, id).click();
  let saveCount = (await savedSettings(page)).length;
  await page.locator('[data-quick-edit-nudge-x="+1"]').click();
  const initialSave = await waitForSave(page, saveCount, { itemLayouts: { [id]: { x: 230, y: 440, scale: 1.5 } } });
  await page.locator('[data-panel-close]').click();
  const original = await boxOf(widget(page, id));
  await page.setViewportSize({ width: 3840, height: 2160 });
  await openClusterSettings(page, 'display');
  saveCount = (await savedSettings(page)).length;
  await page.getByTestId('compact-layout-select-option-cluster').click();
  await waitForSave(page, saveCount, { general: { compactLayout: 'cluster' } });
  const root = widget(page, 'clusterMain');
  await root.hover();
  await page.mouse.wheel(0, -120);
  await expect.poll(async () => (await page.locator('.cluster-level').boundingBox())!.width).toBeCloseTo(109.2, 1);
  const starting = await boxOf(root);
  await page.keyboard.press('ArrowRight');
  await expect.poll(async () => (await boxOf(root)).left).toBeCloseTo(starting.left + 1);
  await page.locator('[data-quick-edit-nudge-x="+1"]').click();
  await expect.poll(async () => (await boxOf(root)).left).toBeCloseTo(starting.left + 2);
  await page.locator('[data-quick-edit-reset]').click();
  await expect.poll(async () => (await boxOf(root)).left).toBeCloseTo(starting.left);
  await page.locator('[data-quick-edit-bring-forward]').click();
  await expect(root).toHaveCSS('z-index', '1');
  saveCount = (await savedSettings(page)).length;
  await page.locator('[data-quick-edit-send-backward]').click();
  await expect(root).toHaveCSS('z-index', '0');
  const beforeDrag = await waitForSave(page, saveCount, {
    clusterLayouts: { clusterMain: { dx: 34, dy: COMPACT_BOTTOM_MARGIN, scale: 1.05, zIndex: 0 }, clusterEffects: detached },
  });
  expect(beforeDrag.itemLayouts).toEqual(initialSave.itemLayouts);

  await category(page, 'effects');
  saveCount = (await savedSettings(page)).length;
  await page.getByRole('switch', { name: t('ko', 'timedEffectsEnabled'), exact: true }).uncheck();
  await expect(widget(page, 'clusterEffects')).toHaveCount(0);
  await waitForSave(page, saveCount, { cluster: { parts: { effects: false } } });
  const before = await boxOf(root);
  await page.mouse.move(before.left + 15, before.top + 15);
  saveCount = (await savedSettings(page)).length;
  await page.mouse.down();
  await page.mouse.move(before.left + 175, before.top - 65, { steps: 8 });
  await page.mouse.up();
  await expect.poll(async () => (await boxOf(root)).left).toBeGreaterThan(before.left + 100);
  const movedDx = (await boxOf(root)).left / 2;
  const dragged = await waitForSave(page, saveCount, {
    clusterLayouts: { clusterMain: { dx: expect.closeTo(movedDx, 0) }, clusterEffects: detached },
  });
  expect(dragged.itemLayouts).toEqual(initialSave.itemLayouts);

  await category(page, 'layout');
  saveCount = (await savedSettings(page)).length;
  await pickSelect(page, 'compact-size-select', 'large');
  await waitForSave(page, saveCount, { cluster: { size: 'large' }, clusterLayouts: { clusterMain: { scale: 1.18 } } });
  saveCount = (await savedSettings(page)).length;
  await pickSelect(page, 'compact-anchor-select', 'topRight');
  await waitForSave(page, saveCount, { cluster: { anchor: 'topRight' }, clusterLayouts: { clusterMain: { corner: 'topRight', dx: 34, dy: 72 } } });
  await category(page, 'display');
  saveCount = (await savedSettings(page)).length;
  await pickSelect(page, 'icon-theme-select', 'dororong');
  await waitForSave(page, saveCount, { general: { iconTheme: 'dororong', freeLayoutTheme: 'standard' } });
  await category(page, 'progression');
  saveCount = (await savedSettings(page)).length;
  await page.getByRole('switch', { name: t('ko', 'health'), exact: true }).check();
  const saved = await waitForSave(page, saveCount, {
    cluster: { parts: { health: true, effects: false } },
    clusterLayouts: { clusterEffects: detached },
  });
  expect(saved.itemLayouts).toEqual(initialSave.itemLayouts);
  await reloadHud(page, saved);
  await expect.poll(async () => (await page.locator('.cluster-level').boundingBox())!.width).toBeCloseTo(52 * 2 * 1.18, 1);
  await expect(page.locator('[data-part="health"]')).toBeVisible();
  await expect(widget(page, 'clusterEffects')).toHaveCount(0);
  expect((await boxOf(page.locator('.cluster-band'))).right).toBeCloseTo(3840 - 68);
  await page.setViewportSize({ width: 1920, height: 1080 });
  await openClusterSettings(page, 'display');
  await page.getByTestId('compact-layout-select-option-free').click();
  saveCount = (await savedSettings(page)).length;
  await page.getByTestId('free-theme-keep').click();
  const restored = await waitForSave(page, saveCount, { general: { compactLayout: 'free', freeLayoutTheme: 'dororong' } });
  expect(restored.itemLayouts).toEqual(initialSave.itemLayouts);
  expect(restored.clusterLayouts).toEqual(saved.clusterLayouts);
  const withNewIcons = await boxOf(widget(page, id));
  expect(withNewIcons.left).toEqual(original.left);
  expect(withNewIcons.top).toEqual(original.top);

  // Compare the whole widget box with the original icon style, which uses smaller icons.
  await page.getByTestId('compact-layout-select-option-cluster').click();
  saveCount = (await savedSettings(page)).length;
  await pickSelect(page, 'icon-theme-select', 'standard');
  await waitForSave(page, saveCount, { general: { compactLayout: 'cluster', iconTheme: 'standard' } });
  await page.getByTestId('compact-layout-select-option-free').click();
  saveCount = (await savedSettings(page)).length;
  await page.getByTestId('free-theme-keep').click();
  const originalTheme = await waitForSave(page, saveCount, { general: { compactLayout: 'free', freeLayoutTheme: 'standard' } });
  expect(originalTheme.itemLayouts).toEqual(initialSave.itemLayouts);
  await page.locator('[data-panel-close]').click();
  expect(await boxOf(widget(page, id))).toEqual(original);
});

test('the context row holds after combat ends without another stats packet', async ({ page }) => {
  await newInstall(page);
  await sendSettings(page, clusterFile({ holdSeconds: 1 }));
  await sendStats(page, { ...peaceful, weaponDrawn: true });
  await expect(page.locator('[data-row=combat]')).toBeVisible();
  await sendStats(page, { ...peaceful, isInCombat: true });
  await sendStats(page, peaceful);
  await expect(page.locator('[data-row=combat]')).toBeVisible();
  await expect(page.locator('[data-row=life]')).toBeVisible({ timeout: 2000 });
});

test('visibility hotkey and Esc cancel respect the active cluster edit session', async ({ page }) => {
  await newInstall(page);
  const root = widget(page, 'clusterMain');
  await page.evaluate(() => window.toggleWidgetsVisibility?.());
  await expect(root).toHaveCount(0);
  await page.evaluate(() => window.toggleWidgetsVisibility?.());
  await expect(root).toBeVisible();
  await page.evaluate(() => window.toggleSettings?.());
  await page.locator('[data-layout-mode-start]').click();
  const before = await boxOf(root);
  await root.click({ position: { x: 10, y: 10 } });
  await page.keyboard.press('Shift+ArrowRight');
  await expect.poll(async () => (await boxOf(root)).left).toBeCloseTo(before.left + 10);
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await expect.poll(async () => (await boxOf(root)).left).toBeCloseTo(before.left);
  await expect(page.locator('[data-panel-mode=settings]')).toBeVisible();
});

test('a file reload during a drag clears selection, preview, undo and the Esc snapshot', async ({ page }) => {
  await newInstall(page);
  await sendSettings(page, clusterFile({}, { rev: 10 }));
  await page.evaluate(() => window.toggleSettings?.());
  await page.locator('[data-layout-mode-start]').click();
  const root = widget(page, 'clusterMain');
  const start = await boxOf(root);
  await root.click({ position: { x: 12, y: 12 } });
  await page.keyboard.press('Shift+ArrowRight');
  await expect.poll(async () => (await boxOf(root)).left).toBeCloseTo(start.left + 10);

  const edited = await boxOf(root);
  await page.mouse.move(edited.left + 12, edited.top + 12);
  await page.mouse.down();
  await page.mouse.move(edited.left + 140, edited.top - 40, { steps: 5 });
  await expect.poll(async () => (await boxOf(root)).left).toBeGreaterThan(edited.left + 90);

  const dx = 240;
  await sendSettings(page, clusterFile({}, {
    rev: 30, clusterLayouts: { clusterMain: { corner: 'bottomLeft', dx, dy: 100, scale: 1 } },
  }));
  const panel = page.locator('[data-panel-mode]');
  await expect(panel).not.toHaveAttribute('data-selected-item-id');
  await expect.poll(async () => (await boxOf(root)).left).toBeCloseTo(dx);
  await page.mouse.up();
  await page.keyboard.press('Control+z');
  await page.keyboard.press('Control+y');
  await page.keyboard.press('Escape');
  await expect(page.locator('[data-panel-mode=settings]')).toBeVisible();
  expect((await boxOf(root)).left).toBeCloseTo(dx);

  // Wheel selection after release must not reactivate the previous session's pointer gesture.
  await root.hover();
  await page.mouse.wheel(0, -120);
  await expect(panel).toHaveAttribute('data-selected-item-id', 'clusterMain');
  const scaled = await boxOf(root);
  await page.mouse.move(scaled.left + 80, scaled.top + 35);
  await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
  expect((await boxOf(root)).left).toBeCloseTo(dx);
});

test('detached effects reset to the right edge for each growth direction without resizing', async ({ page }) => {
  await newInstall(page);
  await sendStats(page, { timedEffects: makeEffects(2) });
  await page.evaluate(() => window.toggleSettings?.());
  for (const [index, direction] of (['up', 'down'] as const).entries()) {
    await sendSettings(page, clusterFile({ anchor: 'bottomLeft', size: 'xsmall', effectsPlacement: 'free', effectsGrowDirection: direction }, {
      rev: 50 + index * 10, clusterLayouts: { clusterEffects: { corner: 'topLeft', dx: 420, dy: 420, scale: 1.3 } },
    }));
    const effects = widget(page, 'clusterEffects');
    await effects.click({ position: { x: 6, y: 6 } });
    await page.locator('[data-quick-edit-reset]').click();
    const rect = await boxOf(effects);
    expect(rect.right).toBeCloseTo(1920 - 34);
    if (direction === 'up') expect(rect.bottom).toBeCloseTo(1080 - COMPACT_BOTTOM_MARGIN);
    else expect(rect.top).toBeCloseTo(72);
    await expect.poll(async () => (await savedSettings(page)).at(-1)).toMatchObject({
      cluster: { anchor: 'bottomLeft', effectsGrowDirection: direction },
      clusterLayouts: { clusterEffects: { corner: direction === 'up' ? 'bottomRight' : 'topRight', scale: 1.3 } },
    });
  }
});

test('cancel restores edits to the arrangement adopted while the layout toolbar was open', async ({ page }) => {
  await newInstall(page);
  await sendSettings(page, clusterFile({}, { rev: 10 }));
  await page.evaluate(() => window.toggleSettings?.());
  await page.locator('[data-layout-mode-start]').click();
  await sendSettings(page, clusterFile({}, { rev: 30, clusterLayouts: { clusterMain: { dx: 240 } } }));
  const main = widget(page, 'clusterMain');
  await main.click({ position: { x: 10, y: 10 } });
  await page.keyboard.press('Shift+ArrowRight');
  await expect.poll(async () => (await boxOf(main)).left).toBeCloseTo(250);
  await page.locator('[data-layout-mode-cancel]').click();
  await expect.poll(async () => (await boxOf(main)).left).toBeCloseTo(240);
});

test('detached format changes preserve the fixed edge and clamp the wider list to the viewport', async ({ page }) => {
  await newInstall(page);
  await sendStats(page, { timedEffects: makeEffects(3) });
  await sendSettings(page, clusterFile({ effectsPlacement: 'free' }, {
    clusterLayouts: { clusterEffects: { corner: 'bottomLeft', dx: 1450, dy: 200 } },
  }));
  await openClusterSettings(page, 'effects');
  const list = widget(page, 'clusterEffects');
  const before = await boxOf(list);
  await page.getByTestId('cluster-effects-layout-select-option-horizontal').click();
  const after = await boxOf(list);
  expect(after.right).toBeCloseTo(1920);
  expect(after.bottom).toBeCloseTo(before.bottom);
  await page.getByTestId('cluster-effects-layout-select-option-vertical').click();
  expect((await boxOf(list)).left).toBeCloseTo(after.left);
  expect((await boxOf(list)).bottom).toBeCloseTo(after.bottom);
});

test('hiding selected detached effects clears quick edit and prevents keyboard moves and ordering', async ({ page }) => {
  await newInstall(page);
  await sendSettings(page, clusterFile({ effectsPlacement: 'free' }, {
    clusterLayouts: { clusterEffects: { corner: 'topLeft', dx: 250, dy: 230 } },
  }));
  await openClusterSettings(page, 'effects');
  await widget(page, 'clusterEffects').click();
  const card = page.locator('[data-selected-widget-quick-edit-card]');
  await expect(card).toBeVisible();
  await page.getByRole('switch', { name: t('ko', 'timedEffectsEnabled'), exact: true }).uncheck();
  await expect(card).toHaveCount(0);
  await page.keyboard.press('Shift+ArrowRight');
  await widget(page, 'clusterMain').click({ position: { x: 8, y: 8 } });
  await expect(page.locator('[data-quick-edit-bring-forward]')).toBeDisabled();
  await expect(page.locator('[data-quick-edit-send-backward]')).toBeDisabled();
  await expect.poll(async () => (await savedSettings(page)).at(-1)).toMatchObject({ clusterLayouts: { clusterEffects: { dx: 250, dy: 230 } } });
});

test('large ammo and potion counts fit every child inside the slot', async ({ page }) => {
  await newInstall(page);
  await sendStats(page, { equipped: { ...peaceful.equipped, rightHandKind: 'bow', ammoCount: 12345678, potionCount: 12345678 } });
  for (const slot of ['rightHand', 'potion']) {
    const cell = page.locator('[data-slot="' + slot + '"]');
    await expect(cell).toContainText('999+');
    const bounds = await boxOf(cell);
    const children = await cell.locator('.cluster-art, .cluster-ammo, .cluster-slot-values > *, .cluster-charge').all();
    for (const child of children) {
      const box = await boxOf(child);
      expect(box.left).toBeGreaterThanOrEqual(bounds.left);
      expect(box.right).toBeLessThanOrEqual(bounds.right);
      expect(box.top).toBeGreaterThanOrEqual(bounds.top);
      expect(box.bottom).toBeLessThanOrEqual(bounds.bottom);
    }
  }
});

for (const rightHand of [false, true]) {
  test('left-hand label uses the changed slot and avoids the equipment cross with right hand ' + rightHand, async ({ page }) => {
    await newInstall(page);
    await sendSettings(page, clusterFile({ parts: { rightHand, health: true } }));
    await sendStats(page, { equipped: { ...peaceful.equipped, leftHand: rightHand ? 'A very long replacement sword' : '검' } });
    const tag = page.locator('.cluster-name');
    await expect(tag).toBeVisible();
    const label = await boxOf(tag);
    if (!rightHand) expect(label.left).toBeCloseTo((await boxOf(page.locator('[data-slot=leftHand]'))).right + 6);
    for (const obstacle of await page.locator('.cluster-slot, .cluster-level, .cluster-resources, .cluster-context').all()) {
      expect(overlaps(label, await boxOf(obstacle))).toBe(false);
    }
  });
}

test('folded combat resistance wakes the HUD, fades to zero and wakes again', async ({ page }) => {
  await newInstall(page);
  const file = clusterFile({ contextRow: 'both' });
  await sendSettings(page, { ...file, general: { ...file.general, changeDisplaySeconds: 1,
    autoHide: { enabled: true, showOnChange: true, hideDelaySeconds: 0, showInCombat: false,
      showWeaponDrawn: false, showResourcesNotFull: false, showSneaking: false } } });
  const hud = page.locator('.tw-hud-font-root');
  await expect(hud).toHaveCSS('opacity', '0');
  const resist = (fire: number) => sendStats(page, { ...peaceful, resistances: { ...peaceful.resistances, fire },
    calcMeta: { ...peaceful.calcMeta, rawResistances: { ...peaceful.calcMeta.rawResistances, fire } } });
  await resist(25);
  await expect(hud).toHaveCSS('opacity', '1');
  await expect(page.locator('[data-part=resistFire]')).toContainText('25');
  await expect(hud).toHaveCSS('opacity', '0');
  await resist(50);
  await expect(hud).toHaveCSS('opacity', '1');
});

test('effects that cannot fit even an overflow count do not wake the HUD', async ({ page }) => {
  await newInstall(page);
  const file = clusterFile();
  await sendStats(page, { ...peaceful, timedEffects: makeEffects(2) });
  const bottom = (await boxOf(page.locator('.cluster-effects'))).bottom;
  await sendSettings(page, { ...file, clusterLayouts: { clusterMain: { dx: 34, dy: COMPACT_BOTTOM_MARGIN + bottom - 80 } },
    general: { ...file.general, changeDisplaySeconds: 1, autoHide: { enabled: true, showOnChange: true,
      hideDelaySeconds: 0, showInCombat: false, showWeaponDrawn: false, showResourcesNotFull: false, showSneaking: false } } });
  const hud = page.locator('.tw-hud-font-root');
  await expect(hud).toHaveCSS('opacity', '0');
  await sendStats(page, { ...peaceful, timedEffects: makeEffects(3) });
  await expect(page.locator('.cluster-effects')).toBeEmpty();
  expect(await hud.evaluate(element => (element as HTMLElement).style.opacity)).toBe('0');
});
