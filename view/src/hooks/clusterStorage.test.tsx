// @vitest-environment jsdom
import { act, useEffect } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useSettings } from './useSettings';
import { repeatSettingsFile, sendMissingSettings, sendSettingsFile, sendSettingsState } from '../test-fixtures/settingsState';
import { mergeWithDefaults } from './settingsSchema';
import { createSelectedItemLayoutActions } from './useSelectedItemLayoutActions';
import { PresetsTabSections } from '../components/settings/SettingsTabSections';
import { defaultSettings } from '../data/defaultSettings';
import { CLUSTER_IDS, clusterRowAtViewport, defaultClusterRow, getEditableItemRegistryEntry, resolveClusterRow } from '../data/clusterRegistry';
import { COMPACT_BOTTOM_MARGIN, WIDGET_ITEM_IDS, resolveWidgetItemLayouts } from '../data/widgetItemRegistry';
import type { WidgetSettings } from '../types/settings';

function freePlacement(settings: WidgetSettings) {
  const { itemLayouts, positions, layouts, groupScales, general: { compactAnchor, size } } = settings;
  return JSON.stringify({ itemLayouts, positions, layouts, groupScales, compactAnchor, size });
}

describe('cluster storage through the settings bridge', () => {
  let api: ReturnType<typeof useSettings>;
  let root: Root;
  const save = vi.fn<(json: string) => void>();
  let host: HTMLDivElement;
  function Harness({ controls = false }: { controls?: boolean }) {
    const settings = useSettings();
    useEffect(() => { api = settings; });
    return controls ? <PresetsTabSections settings={settings.settings} onUpdate={settings.updateSetting} lang="ko" /> : null;
  }
  function viewport(width: number, height: number) {
    vi.stubGlobal('innerWidth', width);
    vi.stubGlobal('innerHeight', height);
  }
  async function stored() {
    const before = save.mock.calls.length;
    await act(async () => vi.advanceTimersByTimeAsync(250));
    expect(save.mock.calls.length).toBeGreaterThan(before);
    const payload = JSON.parse(save.mock.lastCall![0]);
    expect(payload.schemaVersion).toBe(8);
    return mergeWithDefaults(payload);
  }
  beforeEach(async () => {
    vi.useFakeTimers();
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.stubGlobal('onSettingsChanged', save);
    viewport(1920, 1080);
    save.mockClear();
    host = document.createElement('div');
    root = createRoot(host);
    await act(async () => root.render(<Harness />));
    await act(async () => sendMissingSettings());
  });
  afterEach(async () => {
    await act(async () => root.unmount());
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });
  async function receive(payload: unknown) {
    await act(async () => sendSettingsFile(JSON.stringify(payload)));
  }
  async function click(selector: string) {
    const button = host.querySelector<HTMLButtonElement>(selector);
    expect(button).not.toBeNull();
    await act(async () => button!.click());
  }
  async function loadSlot(index: number) {
    await click(`[data-layout-slot-load="${index}"]`);
    await click(`[data-layout-slot-load="${index}"]`);
  }
  async function openLegacyFile() {
    await receive({ schemaVersion: 7, rev: 30, general: { iconTheme: 'dororong' } });
    await act(async () => window.toggleSettings?.());
  }

  const disk10 = { schemaVersion: 8, rev: 10, general: { compactLayout: 'cluster', opacity: 50 } };
  async function sendOpacity(value: number) {
    await act(async () => api.updateSetting('general.opacity', value));
    await stored();
    return JSON.parse(save.mock.lastCall![0]);
  }
  async function ack(success: boolean, rev?: number) {
    await act(async () => window.onSettingsSyncResult?.(rev!, success ? 'ok' : 'failed'));
  }

  it('sends a manual edit with loadedFile false after the first identified file fails to apply', async () => {
    await act(async () => sendSettingsFile('{"general":'));
    expect(api.settingsFileNotice?.kind).toBe('loadFailed');
    await act(async () => vi.advanceTimersByTimeAsync(300));
    expect(save).not.toHaveBeenCalled();

    const payload = await sendOpacity(67);
    expect(payload).toMatchObject({ rev: 1, loadedFile: false, loadedRev: null, general: { opacity: 67 } });
  });

  it('accepts a revisionless preset after acknowledging a local write', async () => {
    await receive(disk10);
    const latest = await sendOpacity(61);
    await ack(true, latest.rev);
    await act(async () => window.importSettingsFromNative?.(JSON.stringify({ general: { compactLayout: 'cluster', opacity: 74 } })));
    expect(api.settings.general.opacity).toBe(74);
    expect((await stored()).general.opacity).toBe(74);
  });

  it.each(['startup', 'local'])('ignores a rejected %s write after adopting the disk file', async source => {
    if (source === 'local') await receive(disk10);
    const latest = await sendOpacity(61);
    await receive({ ...disk10, rev: 25 });
    await ack(false, latest.rev);
    expect(api.settings.general.opacity).toBe(50);
    expect(api.settingsSyncState).toBe('idle');
    await act(async () => vi.advanceTimersByTimeAsync(500));
    expect(save).toHaveBeenCalledOnce();
  });

  it('clears a failed save warning when a new disk file is adopted', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      await receive(disk10);
      const latest = await sendOpacity(61);
      await ack(false, latest.rev);
      await ack(false, JSON.parse(save.mock.lastCall![0]).rev);
      expect(api.settingsSyncState).toBe('failed');
      await receive({ ...disk10, rev: 20 });
      expect(api.settingsSyncState).toBe('idle');
      expect(api.settings.general.opacity).toBe(50);
    } finally {
      vi.restoreAllMocks();
    }
  });

  it.each([undefined, 'invalid', 'bottomRight'])('uses the main row corner when the file or slot anchor is %s', async anchor => {
    const cluster = { anchor };
    const clusterLayouts = { clusterMain: { corner: 'topRight' } };
    const expected = anchor === 'bottomRight' ? anchor : 'topRight';
    await receive({ ...disk10, cluster, clusterLayouts, layoutSlots: [{ compactLayout: 'cluster', cluster, clusterLayouts }] });
    expect(api.settings.cluster.anchor).toBe(expected);
    expect(api.settings.clusterLayouts.clusterMain?.corner).toBe(expected);
    expect(api.settings.layoutSlots[0]).toMatchObject({ cluster: { anchor: expected }, clusterLayouts: { clusterMain: { corner: expected } } });
  });

  it('keeps the editing session when keeping the same layout or dismissing the notice', async () => {
    await openLegacyFile();
    const session = api.layoutSession;
    await act(async () => api.switchCompactLayout('free'));
    await act(async () => api.handleClusterNotice('dismiss'));
    expect(api.layoutSession).toBe(session);
    expect(api.clusterNoticeVisible).toBe(false);
  });

  it('exports legacy free coordinates and scale from a cluster without changing the source table', async () => {
    const onExport = vi.fn<(json: string) => void>();
    vi.stubGlobal('onExportSettings', onExport);
    await receive({ ...disk10, positions: { playerInfo: { x: 140, y: 235 } },
      layouts: { playerInfo: 'horizontal' }, groupScales: { playerInfo: 1.5 } });
    const expected = resolveWidgetItemLayouts({ settings: api.settings, viewportWidth: 1920, viewportHeight: 1080 });
    await act(async () => root.render(<Harness controls />));
    const button = Array.from(host.querySelectorAll('button')).find(el => el.textContent?.includes('프리셋 내보내기'))!;
    await act(async () => button.click());
    const exported = JSON.parse(onExport.mock.lastCall![0]);
    expect(api.settings.itemLayouts).toEqual({});
    expect(exported.itemLayouts['player.gold']).toMatchObject({ viewportWidth: 3840, viewportHeight: 2160 });
    expect(exported.positions).toBeUndefined();
    await act(async () => window.importSettingsFromNative?.(onExport.mock.lastCall![0]));
    await act(async () => api.switchCompactLayout('free'));
    expect(api.settings.itemLayouts['player.gold']).toEqual(exported.itemLayouts['player.gold']);
    const restored = resolveWidgetItemLayouts({ settings: api.settings, viewportWidth: 1920, viewportHeight: 1080 });
    expect(restored['player.gold']).toEqual(expected['player.gold']);
  });

  it('protects an unsaved local edit carried by an automatic onboarding write', async () => {
    const disk = { schemaVersion: 8, rev: 10, general: { compactLayout: 'cluster' } };
    await receive(disk);
    await act(async () => {
      api.updateSetting('clusterLayouts.clusterMain.dx', 85, { persist: false });
      api.updateSetting('general.onboardingSeen', true);
    });
    await act(async () => repeatSettingsFile(JSON.stringify(disk)));
    expect((await stored()).clusterLayouts.clusterMain?.dx).toBe(85);
    await act(async () => repeatSettingsFile(JSON.stringify(disk)));
    expect(api.settings.clusterLayouts.clusterMain?.dx).toBe(85);
  });

  it('accepts the first real file even after acknowledging a save of startup defaults', async () => {
    await act(async () => api.updateSetting('general.opacity', 66));
    await stored();
    const written = JSON.parse(save.mock.lastCall![0]);
    expect(written.loadedFile).toBe(false);
    await act(async () => window.onSettingsSyncResult?.(written.rev, 'ok'));
    await receive({ schemaVersion: 8, rev: 0, general: { compactLayout: 'cluster', opacity: 74 } });
    expect(api.settings.general.opacity).toBe(74);
  });

  it('accepts a newer external file while a local write awaits its acknowledgement', async () => {
    const disk = { schemaVersion: 8, rev: 10, general: { compactLayout: 'cluster', opacity: 50 } };
    await receive(disk);
    await act(async () => {
      api.updateSetting('general.opacity', 60);
      api.updateSetting('general.opacity', 61);
    });
    await stored();
    const { rev } = JSON.parse(save.mock.lastCall![0]);
    expect(rev).toBeGreaterThan(11);
    await receive({ ...disk, rev: 11 });
    await act(async () => window.onSettingsSyncResult?.(rev, 'ok'));
    expect(api.settingsSyncState).toBe('idle');
    await receive({ ...disk, rev: 11, general: { ...disk.general, opacity: 65 } });
    expect(api.settings.general.opacity).toBe(65);
  });


  it('seeds, stamps and reconciles classic rows when a remembered cluster mode reloads', async () => {
    const row = { visible: true, x: 60, y: 110, scale: 1, locked: false, zIndex: 2 };
    await receive({ schemaVersion: 8, rev: 10, general: { hudStyle: 'classic', compactLayout: 'cluster' },
      itemLayouts: { 'player.level': row }, playerInfo: { level: false } });
    expect(api.settings.playerInfo.level).toBe(true);
    expect(api.settings.itemLayouts['player.level']).toMatchObject({ ...row, viewportWidth: 1920, viewportHeight: 1080 });
    expect(api.settings.itemLayouts['player.gold']).toBeDefined();
    await stored();
    const saved = JSON.parse(save.mock.lastCall![0]);
    await receive(saved);
    expect(api.settings.general).toMatchObject({ hudStyle: 'classic', compactLayout: 'cluster' });
    expect(api.settings.playerInfo.level).toBe(true);
    expect(api.settings.itemLayouts).toEqual(saved.itemLayouts);
    await act(async () => vi.advanceTimersByTimeAsync(300));
    expect(save).toHaveBeenCalledTimes(1);
  });

  // The vanilla bars sit on the 15-unit safe zone of a 720-unit stage. The charge meters above
  // them reach highest: 96.2px from the bottom at 1080p, scaling with the screen height.
  it('keeps every default bottom position above the vanilla bars and charge meters', () => {
    for (const [width, height] of [[1280, 720], [1920, 1080], [2560, 1080], [3840, 2160]]) {
      for (const id of CLUSTER_IDS) {
        for (const corner of ['bottomLeft', 'bottomRight'] as const) {
          for (const size of ['xsmall', 'small', 'medium', 'large'] as const) {
            const { y } = clusterRowAtViewport(defaultClusterRow(id, corner, size), width, height);
            expect(y).toBeLessThan(height * (1 - 96.2 / 1080));
          }
        }
      }
    }
  });

  it('leaves a saved position under the vanilla bars until the player picks a corner again', async () => {
    const row = { corner: 'bottomLeft', dx: 34, dy: 28, scale: 1, locked: false, zIndex: 0 };
    await receive({ ...disk10, clusterLayouts: { clusterMain: row } });
    expect(resolveClusterRow(api.settings, 'clusterMain')).toEqual(row);
    await act(async () => api.updateSetting('cluster.parts.gold', false));
    expect((await stored()).clusterLayouts.clusterMain).toEqual(row);
    await act(async () => api.updateSetting('cluster.anchor', 'bottomLeft'));
    expect((await stored()).clusterLayouts.clusterMain).toEqual({ ...row, dy: COMPACT_BOTTOM_MARGIN });
  });

  it.each(['up', 'down'] as const)('restores detached effects growing %s to their default corner at their current scale', async direction => {
    await receive({ schemaVersion: 8, general: { compactLayout: 'cluster' },
      cluster: { anchor: 'topLeft', size: 'xsmall', effectsGrowDirection: direction, effectsPlacement: 'free' } });
    const position = { corner: direction === 'up' ? 'bottomRight' : 'topRight', dx: 34, dy: direction === 'up' ? COMPACT_BOTTOM_MARGIN : 72 };
    expect(resolveClusterRow(api.settings, 'clusterEffects')).toMatchObject({ ...position, scale: 1 });
    expect(resolveClusterRow(api.settings, 'clusterMain')).toMatchObject({ corner: 'topLeft', dx: 34, dy: 72, scale: 0.78 });
    await receive({ ...api.settings, schemaVersion: 8, clusterLayouts: { clusterEffects: {} } });
    expect(api.settings.clusterLayouts.clusterEffects).toMatchObject({ ...position, scale: 1 });
    await act(async () => {
      api.updateSetting('clusterLayouts.clusterEffects.corner', 'bottomLeft');
      api.updateSetting('clusterLayouts.clusterEffects.dx', 320);
      api.updateSetting('clusterLayouts.clusterEffects.dy', 112);
      api.updateSetting('clusterLayouts.clusterEffects.scale', 1.6);
    });
    const actions = createSelectedItemLayoutActions({ selectedItemId: 'clusterEffects', settings: api.settings,
      itemLayouts: {}, viewportWidth: 1920, viewportHeight: 1080, updateSetting: api.updateSetting });
    await act(async () => { actions.resetSelectedItemPosition(); });
    expect((await stored()).clusterLayouts.clusterEffects).toMatchObject({ ...position, scale: 1.6 });
    expect(api.settings.cluster.anchor).toBe('topLeft');
  });

  it.each(['free', 'unknown'])('keeps the notice dismissed after editing and reloading a future %s file', async compactLayout => {
    await receive({ schemaVersion: 12, rev: 52, general: { compactLayout } });
    await act(async () => api.setSettingsOpen(true));
    expect(api.settings.cluster.noticeState).toBe('dismissed');
    await act(async () => api.updateSetting('general.opacity', 71));
    await stored();
    const saved = JSON.parse(save.mock.lastCall![0]);
    await act(async () => root.unmount());
    root = createRoot(host);
    await act(async () => root.render(<Harness />));
    await receive(saved);
    await act(async () => api.setSettingsOpen(true));
    expect(api.allowAutomaticSave).toBe(true);
    expect(api.clusterNoticeVisible).toBe(false);
    expect(api.settings.general.opacity).toBe(71);
  });

  it('handles card actions against the current open, undo and file state within one render', async () => {
    await receive({ schemaVersion: 7, rev: 10 });
    const handle = api.handleClusterNotice;
    await act(async () => {
      api.setSettingsOpen(true);
      handle('switch');
      handle('undo');
    });
    expect(api.settings.cluster.noticeState).toBe('dismissed');
    await receive({ schemaVersion: 7, rev: 20 });
    await act(async () => {
      handle('switch');
      api.closeSettings();
      handle('undo');
    });
    expect(api.settings.cluster.noticeState).toBe('switched');
    await act(async () => {
      api.setSettingsOpen(true);
      sendSettingsFile(JSON.stringify({ schemaVersion: 12, rev: 30, general: { compactLayout: 'free' }, cluster: { noticeState: 'pending' } }));
      handle('switch');
    });
    expect(api.settings.general.compactLayout).toBe('free');
    expect(api.clusterNoticeVisible).toBe(false);
  });

  it('uses the latest notice on slot load and resolves pending only for a cluster slot', async () => {
    const disk = { schemaVersion: 8, rev: 3, general: { compactLayout: 'free' },
      layoutSlots: [{ compactLayout: 'cluster', cluster: {}, clusterLayouts: {} }, { compactLayout: 'free', itemLayouts: {
        'player.gold': { x: 321, y: 123, scale: 1, visible: true, locked: false, zIndex: 2 },
      } }] };
    await receive(disk);
    await act(async () => api.setSettingsOpen(true));
    await act(async () => root.render(<Harness controls />));
    await loadSlot(1);
    expect(api.settings.general.compactLayout).toBe('free');
    expect(api.settings.itemLayouts['player.gold']).toMatchObject({ x: 321, y: 123 });
    expect(api.settings.cluster.noticeState).toBe('pending');
    await loadSlot(0);
    expect(api.settings.cluster.noticeState).toBe('switched');
    expect(api.canUndoClusterSwitch).toBe(false);
    await receive({ ...disk, rev: 100 });
    await click('[data-layout-slot-load="0"]');
    const confirm = host.querySelector<HTMLButtonElement>('[data-layout-slot-load="0"]')!;
    await act(async () => {
      api.handleClusterNotice('dismiss');
      confirm.click();
    });
    expect(api.settings.general.compactLayout).toBe('cluster');
    expect(api.settings.cluster.noticeState).toBe('dismissed');
  });

  it('aligns the anchor on table replacement and keeps it when the main row is absent', async () => {
    const main = defaultClusterRow('clusterMain', 'topRight', 'small');
    await act(async () => api.updateSetting('clusterLayouts', { clusterMain: main }));
    expect(api.settings.cluster.anchor).toBe('topRight');
    await act(async () => api.updateSetting('clusterLayouts', {}));
    expect(api.settings.cluster.anchor).toBe('topRight');
    expect(api.settings.clusterLayouts).toEqual({});
  });

  it('starts a new edit session when matching a free layout to its theme', async () => {
    await receive({ schemaVersion: 8, general: { compactLayout: 'free', iconTheme: 'dororong', freeLayoutTheme: 'standard' } });
    const before = api.layoutSession;
    await act(async () => api.resolveFreeLayoutTheme('match'));
    expect(api.layoutSession).toBe(before + 1);
    expect(api.freeLayoutThemeMismatch).toBe(false);
  });

  it('starts with the new parts, ignores free edits and captures an empty cluster slot', async () => {
    expect(api.settings.general.compactLayout).toBe('cluster');
    expect(api.settings.equipped.nameDisplay).toBe('onChange');
    expect(api.settings.cluster).toMatchObject({
      anchor: 'bottomLeft', size: 'medium', contextRow: 'auto', switchOnWeaponDrawn: true,
      holdSeconds: 3, foldNeutral: true, effectsPlacement: 'attached', effectsLayout: 'vertical',
      effectsGrowDirection: 'up', noticeState: 'dismissed',
    });
    const off = Object.entries(api.settings.cluster.parts).filter(([, enabled]) => !enabled).map(([key]) => key);
    expect(off.sort()).toEqual(['daysPassed', 'health', 'magicka', 'playtime', 'realTime', 'resistDisease', 'stamina', 'weather'].sort());
    expect(Object.keys(api.settings.cluster.parts)).toHaveLength(26);
    await act(async () => {
      api.updateSetting('itemLayouts.player.gold.x', 92);
      api.updateSetting('playerInfo.gold', false);
      api.updateSetting('general.compactAnchor', 'topRight');
    });
    expect(api.settings.itemLayouts).toEqual({});
    expect(api.settings.general.compactAnchor).toBe('bottomLeft');
    await act(async () => vi.advanceTimersByTimeAsync(500));
    expect(save).not.toHaveBeenCalled();
    await act(async () => root.render(<Harness controls />));
    await click('[data-layout-slot-save="0"]');
    const slot = (await stored()).layoutSlots[0];
    expect(slot).toMatchObject({ compactLayout: 'cluster', clusterLayouts: {}, cluster: { parts: api.settings.cluster.parts } });
    expect(slot).not.toHaveProperty('cluster.noticeState');
    expect(slot).not.toHaveProperty('itemLayouts');
    await act(async () => api.updateSetting('clusterLayouts.clusterMain.dx', 92));
    await click('[data-reset-positions]');
    expect(api.settings.clusterLayouts.clusterMain?.dx).toBe(92);
    await click('[data-reset-positions]');
    expect((await stored()).clusterLayouts).toEqual({});
  });

  it('receives a cluster file without seeding or stamping free rows and commits a horizontal-only drag', async () => {
    viewport(3840, 2160);
    const gold = { visible: true, x: 22, y: 33, scale: 1.5, locked: false, zIndex: 7 };
    const freeRows = { 'player.gold': gold, 'player.level': { ...gold, visible: true } };
    await receive({ schemaVersion: 8, general: { compactLayout: 'cluster' }, itemLayouts: freeRows, playerInfo: { level: false } });
    await act(async () => vi.advanceTimersByTimeAsync(500));
    expect(save).not.toHaveBeenCalled();
    await act(async () => {
      api.updateSetting('clusterLayouts.clusterMain.dx', 65, { persist: false });
      api.updateSetting('clusterLayouts.clusterMain.dy', 28);
    });
    const saved = await stored();
    expect(saved.itemLayouts).toEqual(freeRows);
    expect(saved.playerInfo.level).toBe(false);
    expect(saved.clusterLayouts.clusterMain).toMatchObject({ dx: 65, dy: 28 });
    expect(saved.clusterLayouts.clusterEffects).toBeUndefined();
  });

  it('keeps the local card choice against a duplicate generation and only copies visibility on first activation', async () => {
    await openLegacyFile();
    const seeded = await stored();
    expect(seeded.cluster.noticeState).toBe('pending');
    expect(api.clusterNoticeVisible).toBe(true);
    await act(async () => api.updateSetting('equipped.voice', true));
    await act(async () => api.handleClusterNotice('switch'));
    expect(api.canUndoClusterSwitch).toBe(true);
    expect(api.settings.cluster.parts).toMatchObject({ voice: true, potion: false, realTime: true });
    const written = JSON.parse(save.mock.lastCall![0]);
    await act(async () => sendSettingsState({
      gen: written.baseGen, kind: 'file', external: false, body: JSON.stringify(written), lastCommit: written.rev,
    }));
    expect(api.settings.general.compactLayout).toBe('cluster');
    expect(api.canUndoClusterSwitch).toBe(true);
    expect((await stored()).cluster.noticeState).toBe('switched');
    await act(async () => api.updateSetting('cluster.parts.voice', false));
    await act(async () => api.handleClusterNotice('undo'));
    expect(api.clusterNoticeVisible).toBe(false);
    expect(api.settings.general.compactLayout).toBe('free');
    expect((await stored()).cluster.noticeState).toBe('dismissed');
    await receive(JSON.parse(save.mock.lastCall![0]));
    await act(async () => api.switchCompactLayout('cluster'));
    expect(api.settings.cluster.parts.voice).toBe(false);
    expect(api.settings.itemLayouts['equipped.voice'].visible).toBe(true);
  });

  it.each(['close', 'direct', 'file', 'slot', 'preset'])('ends the card undo session on %s', async end => {
    await openLegacyFile();
    await act(async () => api.handleClusterNotice('switch'));
    expect(api.canUndoClusterSwitch).toBe(true);
    if (end === 'close') {
      await act(async () => window.closeSettings?.());
      await act(async () => window.toggleSettings?.());
    } else if (end === 'direct') {
      await act(async () => api.switchCompactLayout('cluster'));
    } else if (end === 'file') {
      await receive({ schemaVersion: 7, rev: 999 });
    } else if (end === 'slot') {
      await act(async () => root.render(<Harness controls />));
      await click('[data-layout-slot-save="0"]');
      await loadSlot(0);
    } else {
      await act(async () => window.importSettingsFromNative?.(JSON.stringify({ general: { compactLayout: 'cluster' } })));
    }
    expect(api.canUndoClusterSwitch).toBe(false);
    const before = api.settings;
    await act(async () => api.handleClusterNotice('undo'));
    expect(api.settings).toBe(before);
  });

  it('dismisses the card until restart and still copies the current toggles on the first manual switch', async () => {
    await openLegacyFile();
    await act(async () => api.handleClusterNotice('dismiss'));
    expect((await stored()).cluster.noticeState).toBe('dismissed');
    await receive(JSON.parse(save.mock.lastCall![0]));
    expect(api.clusterNoticeVisible).toBe(false);
    await act(async () => api.updateSetting('equipped.potion', true));
    await act(async () => api.switchCompactLayout('cluster'));
    expect(api.settings.cluster.parts.potion).toBe(true);
  });

  it('shows pending again when a failed choice was never written to disk', async () => {
    await openLegacyFile();
    await act(async () => api.handleClusterNotice('switch'));
    await stored();
    const { rev } = JSON.parse(save.mock.lastCall![0]);
    vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      await act(async () => window.onSettingsSyncResult?.(rev, 'failed'));
      await act(async () => vi.advanceTimersByTimeAsync(250));
      await act(async () => window.onSettingsSyncResult?.(JSON.parse(save.mock.lastCall![0]).rev, 'failed'));
      expect(api.settingsSyncState).toBe('failed');
      await receive({ schemaVersion: 7, rev: 30 });
      expect(api.clusterNoticeVisible).toBe(true);
      expect(api.canUndoClusterSwitch).toBe(false);
    } finally {
      vi.restoreAllMocks();
    }
  });

  it('round-trips both slot modes, including the detached row, without crossing ownership', async () => {
    await openLegacyFile();
    await act(async () => root.render(<Harness controls />));
    await click('[data-layout-slot-save="0"]');
    await act(async () => api.switchCompactLayout('cluster'));
    await act(async () => {
      api.updateSetting('cluster.anchor', 'topLeft');
      api.updateSetting('cluster.size', 'large');
      api.updateSetting('cluster.parts.gold', false);
      api.updateSetting('cluster.effectsPlacement', 'free');
      api.updateSetting('cluster.effectsLayout', 'horizontal');
      api.updateSetting('clusterLayouts.clusterEffects.dx', 102);
    });
    await click('[data-layout-slot-save="1"]');
    const snapshot = await stored();
    const slot = snapshot.layoutSlots[1];
    expect(slot).toMatchObject({ compactLayout: 'cluster', clusterLayouts: snapshot.clusterLayouts,
      cluster: { parts: { gold: false }, anchor: 'topLeft', size: 'large', effectsLayout: 'horizontal' } });
    expect(snapshot.layoutSlots[0]).not.toHaveProperty('freeLayoutTheme');
    expect(snapshot.layoutSlots[0]).not.toHaveProperty('effectsLayout');
    await receive(JSON.parse(save.mock.lastCall![0]));
    await act(async () => api.updateSetting('cluster.parts.gold', true));
    await act(async () => api.updateSetting('clusterLayouts.clusterEffects.dx', 333));
    await loadSlot(0);
    expect(api.settings.general.compactLayout).toBe('free');
    expect(api.settings.cluster.parts.gold).toBe(true);
    expect(api.settings.clusterLayouts.clusterEffects?.dx).toBe(333);
    await act(async () => api.updateSetting('itemLayouts.player.gold.x', 456));
    const free = freePlacement(api.settings);
    await loadSlot(1);
    expect(freePlacement(api.settings)).toBe(free);
    expect(api.settings.general.compactLayout).toBe('cluster');
    expect(api.settings.clusterLayouts).toEqual(snapshot.clusterLayouts);
    expect(api.settings.cluster.parts.gold).toBe(false);
    expect(api.settings.cluster.noticeState).toBe('switched');
    await click('[data-reset-positions]');
    await act(async () => api.switchCompactLayout('free'));
    await click('[data-reset-positions]');
    expect(freePlacement(api.settings)).toBe(free);
    await act(async () => api.switchCompactLayout('cluster'));
    await click('[data-reset-positions]');
    await click('[data-reset-positions]');
    expect((await stored()).clusterLayouts).toEqual({});
    expect(freePlacement(api.settings)).toBe(free);
  });

  it.each([
    ['classic', 'cluster'], ['compact', 'free'],
  ])('loads a legacy %s slot with compact layout selection %s', async (hudStyle, compactLayout) => {
    const gold = { visible: true, x: 140, y: 80, scale: 1, locked: false, zIndex: 3 };
    await receive({ schemaVersion: 8, general: { compactLayout: 'cluster' }, cluster: { noticeState: 'dismissed' },
      layoutSlots: [{ hudStyle, itemLayouts: { 'player.gold': gold } }] });
    await act(async () => root.render(<Harness controls />));
    const cluster = api.settings.cluster;
    await loadSlot(0);
    expect(api.settings.general).toMatchObject({ compactLayout, hudStyle });
    expect(api.settings.itemLayouts['player.gold']).toEqual(gold);
    expect(api.settings.cluster).toEqual(cluster);
  });

  it.each(['cluster', 'free'])('exports and imports a %s preset while keeping recipient history, keys and slots', async mode => {
    const onExport = vi.fn<(json: string) => void>();
    vi.stubGlobal('onExportSettings', onExport);
    await receive({ schemaVersion: 8, general: { compactLayout: mode },
      cluster: { noticeState: 'switched', parts: { voice: true } }, clusterLayouts: { clusterEffects: { dx: 310 } },
      itemLayouts: { 'player.health': { visible: true, x: 913, y: 101, scale: 1, locked: true, zIndex: 2 } },
    });
    await act(async () => root.render(<Harness controls />));
    const original = JSON.stringify(api.settings);
    const exportButton = Array.from(host.querySelectorAll('button')).find(button => button.textContent?.includes('프리셋 내보내기'));
    await act(async () => exportButton!.click());
    const exported = JSON.parse(onExport.mock.lastCall![0]);
    expect(exported.general.compactLayout).toBe(mode);
    expect(exported.cluster).not.toHaveProperty('noticeState');
    expect(exported.clusterLayouts.clusterEffects.dx).toBe(310);
    expect(JSON.stringify(api.settings)).toBe(original);
    await receive({ schemaVersion: 8, general: { compactLayout: 'free', settingsHotkey: 0xC7, visibilityHotkey: 0xCF },
      cluster: { noticeState: 'dismissed' }, layoutSlots: [{ compactLayout: 'cluster', clusterLayouts: {} }] });
    const slots = api.settings.layoutSlots;
    await act(async () => window.importSettingsFromNative?.(JSON.stringify({ ...exported, cluster: { ...exported.cluster, noticeState: 'pending' } })));
    const result = await stored();
    expect(result.general).toMatchObject({ compactLayout: mode, settingsHotkey: 0xC7, visibilityHotkey: 0xCF });
    expect(result.cluster).toMatchObject({ parts: { voice: true }, noticeState: 'dismissed' });
    expect(result.clusterLayouts.clusterEffects?.dx).toBe(310);
    expect(result.itemLayouts['player.health'].x).toBe(913);
    expect(result.layoutSlots).toEqual(slots);
    await act(async () => window.importSettingsFromNative?.(JSON.stringify({ general: { hudStyle: 'compact' } })));
    expect(api.settings.general.compactLayout).toBe('free');
    expect(api.settings.clusterLayouts).toEqual({});
    expect(api.settings.cluster.noticeState).toBe('dismissed');
  });

  it('normalizes pending when a partial cluster preset replaces a free HUD regardless of preset revision', async () => {
    await openLegacyFile();
    await act(async () => window.importSettingsFromNative?.(JSON.stringify({ general: { compactLayout: 'cluster' }, rev: 1 })));
    expect(api.settings.general).toMatchObject({ hudStyle: 'compact', compactLayout: 'cluster' });
    expect(api.settings.cluster.noticeState).toBe('switched');
  });

  it('reads known values from a future file with a revision without saving the backfill or showing the card', async () => {
    const warning = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      await receive({ schemaVersion: 17, rev: 123, general: { compactLayout: 'free', opacity: 68 },
        cluster: { noticeState: 'pending' }, clusterLayouts: { futureCluster: {} },
        itemLayouts: { futureItem: { visible: true, x: 3, y: 7, scale: 1 } } });
      await act(async () => window.toggleSettings?.());
      expect(warning).toHaveBeenCalledWith(expect.stringContaining('schemaVersion 17'));
      expect(api.settings.general.opacity).toBe(68);
      expect(api.clusterNoticeVisible).toBe(false);
      expect(api.settings.itemLayouts).not.toHaveProperty('futureItem');
      expect(api.settings.clusterLayouts).toEqual({});
      await act(async () => vi.advanceTimersByTimeAsync(300));
      expect(save).not.toHaveBeenCalled();
      await act(async () => api.updateSetting('general.opacity', 69));
      await stored();
      expect(JSON.parse(save.mock.lastCall![0])).toMatchObject({ loadedFile: true, loadedRev: 123 });
    } finally {
      warning.mockRestore();
    }
  });

  it('stores a move across the screen from the new nearest corner without touching the detached effects', async () => {
    viewport(5120, 2160);
    const actions = createSelectedItemLayoutActions({
      selectedItemId: 'clusterMain', settings: api.settings, itemLayouts: {},
      viewportWidth: 5120, viewportHeight: 2160, updateSetting: api.updateSetting,
    });
    await act(async () => { actions.nudgeSelectedItem(5000, -1840); });
    const next = await stored();
    expect(next.cluster.anchor).toBe('topRight');
    expect(next.clusterLayouts.clusterMain).toMatchObject({ corner: 'topRight', dx: 26, dy: 52 });
    expect(clusterRowAtViewport(next.clusterLayouts.clusterMain!, 5120, 2160)).toMatchObject({ x: 5068, y: 104 });
    expect(next.clusterLayouts.clusterEffects).toBeUndefined();
  });

  it('matches free coordinates to the current theme while preserving visibility and cluster data', async () => {
    await receive({ schemaVersion: 8, general: { compactLayout: 'cluster', iconTheme: 'dororong', freeLayoutTheme: 'standard' },
      clusterLayouts: { clusterEffects: { dx: 234 } }, positions: { defense: { x: 22, y: 34 } },
      itemLayouts: { 'player.gold': { x: 999, y: 123, visible: false, scale: 1.5, locked: true, zIndex: 3 } },
    });
    const cluster = api.settings.clusterLayouts;
    await act(async () => api.switchCompactLayout('free'));
    expect(api.freeLayoutThemeMismatch).toBe(true);
    await act(async () => api.resolveFreeLayoutTheme('match'));
    const saved = await stored();
    expect(saved.itemLayouts['player.gold']).toMatchObject({ visible: false, locked: false, scale: 1 });
    expect(saved.itemLayouts['player.gold'].x).not.toBe(999);
    expect(saved.positions).toEqual({});
    expect(saved.general.freeLayoutTheme).toBe('dororong');
    expect(saved.clusterLayouts).toEqual(cluster);
    expect(api.freeLayoutThemeMismatch).toBe(false);
  });

  it('preserves the 1080p free arrangement through 4K cluster edits, disk reload and return to free', async () => {
    await act(async () => sendSettingsFile(JSON.stringify({
      schemaVersion: 7, rev: 7,
      positions: { defense: { x: 42, y: 76 } }, layouts: { defense: 'horizontal' }, groupScales: { defense: 1.3 },
      general: { compactAnchor: 'bottomRight', size: 'small' },
      itemLayouts: { 'player.gold': { visible: true, x: 321, y: 765, scale: 1.5, locked: true, zIndex: 8, viewportWidth: 1920, viewportHeight: 1080 } },
    })));
    await stored();
    const initial = freePlacement(JSON.parse(save.mock.lastCall![0]));
    const fhdGold = () => resolveWidgetItemLayouts({ settings: api.settings, viewportWidth: 1920, viewportHeight: 1080 })['player.gold'];
    const originalGold = fhdGold();
    expect(originalGold).toMatchObject({ x: 321, y: 765, scale: 1.5 });
    viewport(3840, 2160);
    await act(async () => api.switchCompactLayout('cluster'));
    const actions = (selectedItemId = 'clusterMain') => createSelectedItemLayoutActions({
      selectedItemId, settings: api.settings, itemLayouts: {}, viewportWidth: 3840, viewportHeight: 2160,
      updateSetting: api.updateSetting,
    });
    await act(async () => api.updateSetting('clusterLayouts.clusterEffects.dx', 234));
    await act(async () => api.updateSetting('clusterLayouts.clusterEffects.scale', 2));
    const effects = (await stored()).clusterLayouts.clusterEffects!;
    await act(async () => { expect(actions().nudgeSelectedItem(30, -20)).toBe(true); });
    let result = await stored();
    expect(result.clusterLayouts.clusterMain).toMatchObject({ dx: 49, dy: COMPACT_BOTTOM_MARGIN + 10 });
    expect(result.clusterLayouts.clusterEffects).toEqual(effects);
    await act(async () => { actions().resetSelectedItemPosition(); });
    expect((await stored()).clusterLayouts.clusterMain).toMatchObject({ dx: 34, dy: COMPACT_BOTTOM_MARGIN });
    await act(async () => api.updateSetting('cluster.effectsPlacement', 'free'));
    await act(async () => { actions().bringSelectedItemForward(); });
    result = await stored();
    expect(result.clusterLayouts.clusterMain?.zIndex).toBe(1);
    expect(result.clusterLayouts.clusterEffects).toEqual({ ...effects, zIndex: 0 });
    await act(async () => { actions().setSelectedItemScale(3.2); });
    expect((await stored()).clusterLayouts.clusterMain?.scale).toBe(1.6);
    await act(async () => api.updateSetting('cluster.anchor', 'topRight'));
    expect((await stored()).clusterLayouts.clusterMain).toMatchObject({ corner: 'topRight', dx: 34, dy: 72, scale: 1 });
    await act(async () => api.updateSetting('cluster.size', 'large'));
    expect((await stored()).clusterLayouts.clusterMain?.scale).toBe(1.18);
    await act(async () => api.updateSetting('general.iconTheme', 'dororong'));
    await act(async () => api.updateSetting('cluster.parts.gold', false));
    result = await stored();
    expect(result.general).toMatchObject({ iconTheme: 'dororong', freeLayoutTheme: 'standard' });
    expect(result.cluster.parts.gold).toBe(false);
    expect(freePlacement(result)).toBe(initial);
    const disk = save.mock.lastCall![0];
    expect(freePlacement(JSON.parse(disk))).toBe(initial);
    await act(async () => root.unmount());
    host = document.createElement('div');
    root = createRoot(host);
    await act(async () => root.render(<Harness />));
    await act(async () => sendSettingsFile(disk));
    viewport(1920, 1080);
    await act(async () => api.switchCompactLayout('free'));
    expect(api.freeLayoutThemeMismatch).toBe(true);
    await act(async () => api.resolveFreeLayoutTheme('keep'));
    expect(api.freeLayoutThemeMismatch).toBe(false);
    await stored();
    expect(freePlacement(JSON.parse(save.mock.lastCall![0]))).toBe(initial);
    expect(fhdGold()).toEqual(originalGold);
  });
});

describe('cluster file inputs and registry', () => {
  it.each([
    [{}, 'classic', 'free', 'dismissed'],
    [{ general: { hudStyle: 'compact' } }, 'compact', 'free', 'pending'],
    [{ schemaVersion: 6, general: { hudStyle: 'compact' } }, 'compact', 'free', 'pending'],
    [{ schemaVersion: 7, general: { opacity: 55 } }, 'compact', 'free', 'pending'],
    [{ schemaVersion: 7, general: { hudStyle: 'classic' } }, 'classic', 'free', 'dismissed'],
    [{ schemaVersion: 8, general: { compactLayout: 'free' } }, 'compact', 'free', 'pending'],
    [{ schemaVersion: 8, general: { compactLayout: 'cluster' } }, 'compact', 'cluster', 'dismissed'],
    [{ schemaVersion: 8 }, 'compact', 'free', 'pending'],
    [{ schemaVersion: 8, general: { compactLayout: 'invalid' }, cluster: { noticeState: 'switched' } }, 'compact', 'free', 'pending'],
  ] as const)('migrates %j to the correct style, mode and card state', (file, hudStyle, compactLayout, noticeState) => {
    const parsed = mergeWithDefaults(file);
    expect(parsed.general).toMatchObject({ hudStyle, compactLayout, freeLayoutTheme: parsed.general.iconTheme });
    expect(parsed.cluster.noticeState).toBe(noticeState);
    expect(parsed.time.realDateTime).toBe(true);
    expect(parsed.equipped).toMatchObject({ voice: false, potion: false, nameDisplay: compactLayout === 'cluster' ? 'onChange' : 'always' });
  });

  it('keeps the cluster registry independent and scales its corners and bounds at 4K', () => {
    for (const id of CLUSTER_IDS) {
      expect(WIDGET_ITEM_IDS).not.toContain(id);
      const { minScale, maxScale, labelKey } = getEditableItemRegistryEntry(id);
      expect(labelKey).toBeTruthy();
      for (const size of ['xsmall', 'small', 'medium', 'large'] as const) {
        const free = structuredClone(defaultSettings);
        free.general.size = size;
        free.general.compactLayout = 'free';
        const baseline = resolveWidgetItemLayouts({ settings: free, viewportWidth: 1920, viewportHeight: 1080 });
        const row = defaultClusterRow(id, 'topRight', size);
        expect(row.scale).toBe(baseline['experience.progress'].scale);
        expect(clusterRowAtViewport(row, 5120, 2160)).toEqual({ x: 5120 - row.dx * 2, y: row.dy * 2, scale: row.scale * 2 });
      }
      for (const [scale, expected, hold, seconds] of [[-10, minScale, -1, 0], [999, maxScale, 12, 10]]) {
        const file = mergeWithDefaults({ schemaVersion: 8, general: { compactLayout: 'cluster' },
          cluster: { holdSeconds: hold }, clusterLayouts: { [id]: { scale }, unregistered: {} } });
        expect(file.clusterLayouts[id]?.scale).toBe(expected);
        expect(Object.keys(file.clusterLayouts)).toEqual([id]);
        expect(file.cluster.holdSeconds).toBe(seconds);
      }
    }
  });
});
