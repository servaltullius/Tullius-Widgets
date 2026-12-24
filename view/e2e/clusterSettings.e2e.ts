import { expect, test } from '@playwright/test';
import { defaultSettings } from '../src/data/defaultSettings';
import { resolveWidgetItemLayouts } from '../src/data/widgetItemRegistry';
import { t } from '../src/i18n/translations';
import { boxOf, openHud, openSettings, savedSettings, sendSettings, sendStats, widget } from './hud';
import { clusterFile, newInstall, peaceful } from './newInstall';
import { category, openClusterSettings, pickSelect, reloadHud, waitForSave } from './clusterSettings';

declare global {
  interface Window {
    __gameBars?: string[];
  }
}

const viewport = { viewportWidth: 1920, viewportHeight: 1080 };
const freeGeneral = { hudStyle: 'compact', compactLayout: 'free', language: 'ko', onboardingSeen: true } as const;
const initialFreeTable = Object.fromEntries(Object.entries(resolveWidgetItemLayouts({
  settings: { ...defaultSettings, general: { ...defaultSettings.general, ...freeGeneral } },
  ...viewport,
})).map(([id, layout]) => [id, { ...layout, ...viewport }]));
initialFreeTable['player.gold'] = { ...initialFreeTable['player.gold'], x: 750, y: 470, scale: 1.5 };

const migrationFile = {
  schemaVersion: 7,
  rev: 10,
  general: { hudStyle: 'compact', language: 'ko', onboardingSeen: true },
  itemLayouts: initialFreeTable,
};

test('v7 notice is pinned, switches, undoes, and stays gone after switching again and reloading', async ({ page }) => {
  await newInstall(page);
  await sendSettings(page, migrationFile);
  const gold = widget(page, 'player.gold');
  const original = await boxOf(gold);
  await openClusterSettings(page, 'hotkeys');
  const notice = page.getByTestId('cluster-notice');
  await expect(notice).toBeVisible();
  await category(page, 'effects');
  const before = await boxOf(notice);
  await page.locator('[data-settings-panel-body]').evaluate(body => { body.scrollTop = body.scrollHeight; });
  expect(await boxOf(notice)).toEqual(before);
  // Let the settings debounce expire to catch any save caused by displaying the card.
  await page.waitForTimeout(300);
  expect(await savedSettings(page)).toEqual([]);

  let saveCount = (await savedSettings(page)).length;
  await notice.getByTestId('cluster-notice-switch').click();
  await expect(widget(page, 'clusterMain')).toBeVisible();
  await waitForSave(page, saveCount, { general: { compactLayout: 'cluster' }, cluster: { noticeState: 'switched' } });
  saveCount = (await savedSettings(page)).length;
  await notice.getByTestId('cluster-notice-undo').click();
  await expect(notice).toHaveCount(0);
  await expect(gold).toBeVisible();
  expect(await boxOf(gold)).toEqual(original);
  await waitForSave(page, saveCount, { general: { compactLayout: 'free' }, cluster: { noticeState: 'dismissed' } });

  await category(page, 'display');
  saveCount = (await savedSettings(page)).length;
  await page.getByTestId('compact-layout-select-option-cluster').click();
  const saved = await waitForSave(page, saveCount, { general: { compactLayout: 'cluster' } });
  expect(saved.itemLayouts).toEqual(initialFreeTable);
  await reloadHud(page, saved);
  await openClusterSettings(page, 'display');
  await expect(page.getByTestId('compact-layout-select-option-cluster')).toBeChecked();
  await expect(notice).toHaveCount(0);
});

test('keeping the v7 layout persists dismissal and never changes its positions', async ({ page }) => {
  await newInstall(page);
  await sendSettings(page, migrationFile);
  const original = await boxOf(widget(page, 'player.gold'));
  await openClusterSettings(page, 'layout');
  const saveCount = (await savedSettings(page)).length;
  await page.getByTestId('cluster-notice-dismiss').click();
  await expect(page.getByTestId('cluster-notice')).toHaveCount(0);
  const saved = await waitForSave(page, saveCount, { general: { compactLayout: 'free' }, cluster: { noticeState: 'dismissed' } });
  expect(saved.itemLayouts).toEqual(initialFreeTable);
  await reloadHud(page, saved);
  await openClusterSettings(page, 'layout');
  expect(await boxOf(widget(page, 'player.gold'))).toEqual(original);
  await expect(page.getByTestId('cluster-notice')).toHaveCount(0);
});

test('a pending migration card appears above the free theme question', async ({ page }) => {
  await newInstall(page);
  const file = clusterFile();
  await sendSettings(page, {
    ...file,
    general: { ...freeGeneral, iconTheme: 'dororong', freeLayoutTheme: 'standard' },
    itemLayouts: initialFreeTable,
    cluster: { ...file.cluster, noticeState: 'pending' },
  });
  await openClusterSettings(page, 'hotkeys');
  const migration = await boxOf(page.getByTestId('cluster-notice'));
  const theme = await boxOf(page.getByTestId('free-theme-notice'));
  expect(migration.bottom).toBeLessThan(theme.top);
  await page.getByTestId('cluster-notice-dismiss').click();
  await expect(page.getByTestId('cluster-notice')).toHaveCount(0);
  await expect(page.getByTestId('free-theme-notice')).toBeVisible();
});

test('a duplicate disk read during a notice choice keeps the UI current and failed saves use the sync warning', async ({ page }) => {
  await newInstall(page);
  await sendSettings(page, migrationFile);
  await openClusterSettings(page, 'hotkeys');
  const saveCount = (await savedSettings(page)).length;
  await page.getByTestId('cluster-notice-switch').click();
  await sendSettings(page, migrationFile, true);
  await expect(page.getByTestId('cluster-notice-undo')).toBeVisible();
  const saved = await waitForSave(page, saveCount, { general: { compactLayout: 'cluster' }, cluster: { noticeState: 'switched' } }, false);
  const rev = saved.rev as number;
  const failSave = (revision: number) => page.evaluate(value => window.onSettingsSyncResult?.(value, 'failed'), revision);
  await failSave(rev);
  await expect(page.getByText(t('ko', 'settingsSyncRetrying'))).toBeVisible();
  await sendSettings(page, migrationFile, true);
  await expect(widget(page, 'clusterMain')).toBeVisible();
  await expect.poll(async () => (await savedSettings(page)).filter(save => save.rev === rev + 1).length).toBe(1);
  await failSave(rev + 1);
  await expect(page.getByText(t('ko', 'settingsSyncFailed'))).toBeVisible();
  await expect(page.getByTestId('cluster-notice-undo')).toBeVisible();
  await reloadHud(page, migrationFile);
  await openClusterSettings(page, 'hotkeys');
  await expect(page.getByTestId('cluster-notice-switch')).toBeVisible();
});

test('saving cluster parts round-trips and the free visibility switch remains independent', async ({ page }) => {
  await newInstall(page);
  await sendSettings(page, clusterFile({}, { itemLayouts: initialFreeTable }));
  await openClusterSettings(page, 'progression');
  const health = page.getByRole('switch', { name: t('ko', 'health'), exact: true });
  await expect(health).not.toBeChecked();
  let saveCount = (await savedSettings(page)).length;
  await health.check();
  await expect(page.locator('[data-part="health"]')).toBeVisible();
  const saved = await waitForSave(page, saveCount, { cluster: { parts: { health: true } } });
  expect(saved.itemLayouts).toEqual(initialFreeTable);
  await reloadHud(page, saved);
  await openClusterSettings(page, 'progression');
  await expect(health).toBeChecked();
  await category(page, 'display');
  saveCount = (await savedSettings(page)).length;
  await page.getByTestId('compact-layout-select-option-free').click();
  await waitForSave(page, saveCount, { general: { compactLayout: 'free' } });
  await category(page, 'progression');
  await expect(health).not.toBeChecked();
  await expect(widget(page, 'player.health')).toHaveCount(0);
  saveCount = (await savedSettings(page)).length;
  await health.check();
  await waitForSave(page, saveCount, { itemLayouts: { 'player.health': { visible: true } }, cluster: { parts: { health: true } } });
  await expect(widget(page, 'player.health')).toBeVisible();
  saveCount = (await savedSettings(page)).length;
  await health.uncheck();
  await waitForSave(page, saveCount, { itemLayouts: { 'player.health': { visible: false } }, cluster: { parts: { health: true } } });
});

for (const choice of ['keep', 'match'] as const) {
  test(`returning to free layout offers to ${choice} its coordinates after a cluster theme change`, async ({ page }) => {
    await newInstall(page);
    await sendSettings(page, clusterFile({}, { itemLayouts: initialFreeTable }));
    await openClusterSettings(page, 'display');
    let saveCount = (await savedSettings(page)).length;
    await pickSelect(page, 'icon-theme-select', 'dororong');
    const changedTheme = await waitForSave(page, saveCount, { general: { iconTheme: 'dororong', freeLayoutTheme: 'standard' } });
    expect(changedTheme.itemLayouts).toEqual(initialFreeTable);
    await expect(page.getByTestId('free-theme-notice')).toHaveCount(0);
    saveCount = (await savedSettings(page)).length;
    await page.getByTestId('compact-layout-select-option-free').click();
    await expect(page.getByTestId('free-theme-notice')).toBeVisible();
    await waitForSave(page, saveCount, { general: { compactLayout: 'free', freeLayoutTheme: 'standard' } });
    saveCount = (await savedSettings(page)).length;
    await page.getByTestId(`free-theme-${choice}`).click();
    const resolved = await waitForSave(page, saveCount, { general: { compactLayout: 'free', freeLayoutTheme: 'dororong' } });
    const rows = resolved.itemLayouts as typeof initialFreeTable;
    if (choice === 'keep') {
      expect(rows).toEqual(initialFreeTable);
    } else {
      expect(rows['player.gold']).toMatchObject({ visible: true, x: 34 });
      expect(rows['player.health'].visible).toBe(false);
    }
    await reloadHud(page, resolved);
    await openClusterSettings(page, 'slots');
    await expect(page.getByTestId('free-theme-notice')).toHaveCount(0);
    const gold = await boxOf(widget(page, 'player.gold'));
    expect(gold.left).toBeCloseTo(rows['player.gold'].x);
    expect(gold.top).toBeCloseTo(rows['player.gold'].y);
  });
}

test('mode-specific controls, slot labels, and the classic confirmation follow the active layout', async ({ page }) => {
  await newInstall(page);
  await sendSettings(page, clusterFile({}, { itemLayouts: initialFreeTable }));
  await openClusterSettings(page, 'combat');
  const damage = page.getByRole('switch', { name: t('ko', 'rightHandDamage'), exact: true });
  await expect(damage).toHaveCount(0);
  const hold = page.getByTestId('cluster-hold-seconds');
  await expect(hold).toBeEnabled();
  await hold.fill('7');
  await page.getByTestId('cluster-context-row-select-option-both').click();
  await expect(hold).toBeDisabled();
  await expect(page.getByText(t('ko', 'clusterHoldDisabled'))).toBeVisible();
  await page.getByRole('switch', { name: t('ko', 'clusterSwitchOnWeaponDrawn'), exact: true }).uncheck();
  let saveCount = (await savedSettings(page)).length;
  await page.getByRole('switch', { name: new RegExp(t('ko', 'clusterFoldNeutral')) }).uncheck();
  await waitForSave(page, saveCount, { cluster: { contextRow: 'both', holdSeconds: 7, switchOnWeaponDrawn: false, foldNeutral: false } });
  await category(page, 'equipment');
  saveCount = (await savedSettings(page)).length;
  await page.getByTestId('equip-name-display-select-option-never').click();
  await waitForSave(page, saveCount, { equipped: { nameDisplay: 'never' } });
  await category(page, 'effects');
  await expect(page.getByTestId('timed-effects-grow-select')).toHaveCount(0);
  await expect(page.getByTestId('timed-effects-layout-select')).toHaveCount(0);
  const horizontal = page.getByTestId('cluster-effects-layout-select-option-horizontal');
  await expect(horizontal).toBeDisabled();
  await expect(page.getByText(t('ko', 'clusterAttachedLayoutHint'))).toBeVisible();
  await page.getByTestId('cluster-effects-placement-select-option-free').click();
  await expect(horizontal).toBeEnabled();
  await horizontal.click();
  saveCount = (await savedSettings(page)).length;
  await page.getByTestId('cluster-effects-grow-select-option-down').click();
  await waitForSave(page, saveCount, { cluster: { effectsPlacement: 'free', effectsLayout: 'horizontal', effectsGrowDirection: 'down' } });
  await widget(page, 'clusterMain').click({ position: { x: 10, y: 10 } });
  await expect(page.locator('[data-selected-widget-quick-edit-card]')).toBeVisible();
  await expect(page.getByTestId('selected-widget-show-when')).toHaveCount(0);
  await page.locator('[data-quick-edit-close]').click();
  await category(page, 'layout');
  await expect(page.locator('[data-reset-positions]')).toHaveText(t('ko', 'resetLayoutMode').replace('{mode}', t('ko', 'compactLayoutCluster')));

  await category(page, 'slots');
  saveCount = (await savedSettings(page)).length;
  await page.locator('[data-layout-slot-save="0"]').click();
  await expect(page.locator('[data-layout-slot="0"]')).toContainText(t('ko', 'compactLayoutCluster'));
  await waitForSave(page, saveCount, { layoutSlots: [expect.objectContaining({ compactLayout: 'cluster' }), null, null] });
  await category(page, 'display');
  saveCount = (await savedSettings(page)).length;
  await page.getByTestId('compact-layout-select-option-free').click();
  await waitForSave(page, saveCount, { general: { compactLayout: 'free' } });
  await category(page, 'combat');
  await expect(damage).toBeVisible();
  await category(page, 'effects');
  await expect(page.getByTestId('timed-effects-grow-select')).toBeVisible();
  await expect(page.getByTestId('cluster-effects-placement-select')).toHaveCount(0);
  await widget(page, 'player.gold').click();
  await expect(page.getByTestId('selected-widget-show-when')).toBeVisible();
  await page.locator('[data-quick-edit-close]').click();
  await category(page, 'slots');
  saveCount = (await savedSettings(page)).length;
  await page.locator('[data-layout-slot-save="1"]').click();
  await expect(page.locator('[data-layout-slot="1"]')).toContainText(t('ko', 'compactLayoutFree'));
  const saved = await waitForSave(page, saveCount, { layoutSlots: [expect.anything(), expect.objectContaining({ compactLayout: 'free' }), null] });
  await reloadHud(page, saved);
  await openClusterSettings(page, 'slots');
  await expect(page.locator('[data-layout-slot="0"]')).toContainText(t('ko', 'compactLayoutCluster'));
  await expect(page.locator('[data-layout-slot="1"]')).toContainText(t('ko', 'compactLayoutFree'));
  saveCount = (await savedSettings(page)).length;
  await page.locator('[data-layout-slot-load="0"]').dblclick();
  await waitForSave(page, saveCount, { general: { compactLayout: 'cluster' }, cluster: { holdSeconds: 7, effectsLayout: 'horizontal' } });

  await category(page, 'display');
  await page.getByTestId('hud-style-select-option-classic').click();
  await expect(page.getByText(t('ko', 'clusterClassicConfirm'))).toBeVisible();
  await expect(widget(page, 'clusterMain')).toBeVisible();
  saveCount = (await savedSettings(page)).length;
  await page.getByTestId('cluster-confirm-classic').click();
  const classic = await waitForSave(page, saveCount, { general: { hudStyle: 'classic' } });
  expect(classic.itemLayouts).not.toEqual(initialFreeTable);
  await expect(page.getByTestId('compact-layout-select')).toHaveCount(0);
});

test('preset results remain visible in the settings window across an import session change', async ({ page }) => {
  await newInstall(page);
  await sendSettings(page, clusterFile());
  await openClusterSettings(page, 'slots');
  await page.evaluate(() => window.importSettingsFromNative?.('{"general":{"compactLayout":"cluster","language":"ko"}}'));
  await expect(page.getByRole('status')).toHaveText(t('ko', 'importDone'));
  await page.evaluate(() => window.importSettingsFromNative?.('invalid'));
  await expect(page.getByRole('status')).toHaveText(t('ko', 'importFail'));
});

test('cluster to classic to compact rebuilds the free table with compact defaults', async ({ page }) => {
  await newInstall(page);
  await sendSettings(page, clusterFile({}, { itemLayouts: initialFreeTable }));
  await openClusterSettings(page, 'display');
  await page.getByTestId('hud-style-select-option-classic').click();
  await page.getByTestId('cluster-confirm-classic').click();
  const before = (await savedSettings(page)).length;
  await page.getByTestId('hud-style-select-option-compact').click();
  await page.getByTestId('compact-layout-select-option-free').click();
  const saved = await waitForSave(page, before, { general: { hudStyle: 'compact', compactLayout: 'free' } });
  expect(saved.itemLayouts).toMatchObject({ 'player.gold': { visible: true, x: 34 }, 'experience.progress': { x: 34, y: 898 } });
});

test("the game's bar stays until this mod can draw its own", async ({ page }) => {
  await page.addInitScript(() => {
    // Without this the page takes itself for a preview and makes values up.
    Object.defineProperty(window, 'sendDataToSKSE', { value: () => undefined });
    window.__gameBars = [];
    window.onGameBarsReplaced = bars => window.__gameBars?.push(bars);
  });
  const calls = () => page.evaluate(() => window.__gameBars);
  await openHud(page, clusterFile({ parts: { health: true } }, { general: { ...clusterFile().general, hideGameBars: true } }));
  expect(await calls()).toContain('');
  expect(await calls()).not.toContain('health');
  await sendStats(page, peaceful);
  await expect.poll(calls).toContain('health');
});

test("the game's bars go once ours are up, from the first settings visit or the switch", async ({ page }) => {
  await page.addInitScript(() => {
    window.__gameBars = [];
    window.onGameBarsReplaced = bars => window.__gameBars?.push(bars);
  });
  const replaced = () => page.evaluate(() => window.__gameBars?.at(-1));

  await newInstall(page);
  expect(await replaced()).toBe('');
  await expect(page.locator('.cluster-bar')).toHaveCount(0);
  await openSettings(page, /성장|Progression/);
  await page.getByTestId('game-bars-replace').click();
  await expect(page.getByTestId('game-bars-replace')).toHaveCount(0);
  await expect(page.locator('.cluster-bar')).toHaveCount(3);
  expect(await replaced()).toBe('health,magicka,stamina');

  await page.locator('.tw-p-toggle-row', { hasText: /게임 기본 바 숨기기|Hide the game's bars/ }).click();
  expect(await replaced()).toBe('');
  await expect(page.locator('.cluster-bar')).toHaveCount(3);
});
