// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useEffect } from 'react';
import { act } from 'react-dom/test-utils';
import { createRoot, type Root } from 'react-dom/client';
import { defaultSettings } from '../data/defaultSettings';
import { buildItemLayoutsFromLegacySettings, resolveWidgetItemLayouts } from '../data/widgetItemRegistry';
import { useSettings } from './useSettings';
import type { SettingsSyncState } from './useSettingsSync';
import { sendMissingSettings, sendSettingsFile } from '../test-fixtures/settingsState';
import type { UpdateSettingFn, WidgetSettings } from '../types/settings';
import type { SettingsFileNotice } from '../types/settingsFileNotice';

function Harness({ onSettings }: { onSettings: (settings: WidgetSettings) => void }) {
  const { settings } = useSettings();
  useEffect(() => {
    onSettings(settings);
  }, [onSettings, settings]);
  return null;
}

function SyncResultHarness({ onSync }: { onSync: (result: SettingsSyncState) => void }) {
  const { settingsReady, settingsSyncState, updateSetting } = useSettings();
  useEffect(() => { if (settingsReady) updateSetting('general.opacity', 72); }, [settingsReady, updateSetting]);
  useEffect(() => { onSync(settingsSyncState); }, [settingsSyncState, onSync]);
  return null;
}

function UpdateSettingHarness({ onReady }: { onReady: (updateSetting: UpdateSettingFn) => void }) {
  const { updateSetting } = useSettings();
  useEffect(() => {
    onReady(updateSetting);
  }, [onReady, updateSetting]);
  return null;
}

function SettingsAndUpdateHarness({
  onSettings,
  onReady,
}: {
  onSettings: (settings: WidgetSettings) => void;
  onReady: (updateSetting: UpdateSettingFn) => void;
}) {
  const { settings, updateSetting } = useSettings();
  useEffect(() => {
    onSettings(settings);
  }, [onSettings, settings]);
  useEffect(() => {
    onReady(updateSetting);
  }, [onReady, updateSetting]);
  return null;
}

describe('useSettings', () => {
  let container: HTMLDivElement;
  let root: Root | null = null;
  let latest: WidgetSettings | null = null;

  beforeEach(() => {
    latest = null;
    container = document.createElement('div');
    document.body.appendChild(container);
    vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });

  afterEach(async () => {
    await act(async () => {
      root?.unmount();
    });
    root = null;
    container.remove();
    vi.useRealTimers();
    vi.restoreAllMocks();
    delete window.updateSettings;
    delete window.updateRuntimeStatus;
    delete window.importSettingsFromNative;
    delete window.toggleSettings;
    delete window.toggleWidgetsVisibility;
    delete window.closeSettings;
    delete window.setHUDColor;
    delete window.onSettingsSyncResult;
    delete window.onImportResult;
    delete window.onSettingsVisibilityChanged;
    delete window.onSettingsLoadFailed;
    delete window.showSettingsBackupNotice;
    delete window.showSettingsLoadFailure;
    delete window.TulliusWidgetsBridge;
  });

  it('accepts xsmall size from updateSettings payload', async () => {
    await act(async () => {
      root = createRoot(container);
      root.render(<Harness onSettings={settings => { latest = settings; }} />);
    });

    expect(typeof window.updateSettings).toBe('function');

    await act(async () => {
      window.updateSettings?.(JSON.stringify({
        general: { size: 'xsmall' },
      }));
    });

    expect(latest).not.toBeNull();
    expect(latest!.general.size).toBe('xsmall');
  });

  it('persists legacy auto-hide migration on the next settings edit', async () => {
    vi.useFakeTimers();
    const onSettingsChanged = vi.fn<(json: string) => void>();
    vi.stubGlobal('onSettingsChanged', onSettingsChanged);
    let updateSetting: UpdateSettingFn | null = null;
    try {
      await act(async () => {
        root = createRoot(container);
        root.render(<SettingsAndUpdateHarness onSettings={settings => { latest = settings; }} onReady={value => { updateSetting = value; }} />);
      });
      // Supply saved layouts so the existing layout backfill does not independently persist them.
      const itemLayouts = resolveWidgetItemLayouts({ settings: defaultSettings, viewportWidth: 1920, viewportHeight: 1080 });
      await act(async () => sendSettingsFile(JSON.stringify({ schemaVersion: 7, general: { combatOnly: true }, itemLayouts })));
      await act(async () => vi.advanceTimersByTimeAsync(250));
      expect(latest!.general.autoHide).toMatchObject({ enabled: true, showInCombat: true, hideDelaySeconds: 0 });
      expect(onSettingsChanged).not.toHaveBeenCalled();

      await act(async () => updateSetting?.('general.opacity', 80));
      await act(async () => vi.advanceTimersByTimeAsync(250));
      expect(onSettingsChanged).toHaveBeenCalledTimes(1);
      expect(JSON.parse(onSettingsChanged.mock.calls[0][0])).toMatchObject({
        schemaVersion: 8,
        general: { opacity: 80, combatOnly: false, showOnChangeOnly: false, autoHide: latest!.general.autoHide },
      });
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('starts with the standalone level widget hidden in fresh stage 2 defaults', async () => {
    await act(async () => {
      root = createRoot(container);
      root.render(<Harness onSettings={settings => { latest = settings; }} />);
    });

    expect(latest).not.toBeNull();
    expect(latest!.playerInfo.level).toBe(false);
  });

  it('accepts updateSettings from namespaced bridge handler', async () => {
    await act(async () => {
      root = createRoot(container);
      root.render(<Harness onSettings={settings => { latest = settings; }} />);
    });

    expect(typeof window.TulliusWidgetsBridge?.v1?.updateSettings).toBe('function');

    await act(async () => {
      window.TulliusWidgetsBridge?.v1?.updateSettings?.(JSON.stringify({
        general: { opacity: 55 },
      }));
    });

    expect(latest).not.toBeNull();
    expect(latest!.general.opacity).toBe(55);
  });

  it('stamps imported canonical item layouts with the current viewport metadata when missing', async () => {
    await act(async () => {
      root = createRoot(container);
      root.render(<Harness onSettings={settings => { latest = settings; }} />);
    });

    await act(async () => {
      sendSettingsFile(JSON.stringify({
        schemaVersion: 5,
        itemLayouts: {
          'resistance.fire': {
            visible: true,
            x: 2880,
            y: 240,
            scale: 1.3,
            locked: false,
            zIndex: 8,
          },
        },
      }));
    });

    expect(latest?.itemLayouts['resistance.fire']).toEqual({
      visible: true,
      x: 2880,
      y: 240,
      scale: 1.3,
      locked: false,
      zIndex: 8,
      viewportWidth: window.innerWidth,
      viewportHeight: window.innerHeight,
    });
  });

  it('persists viewport metadata when updateSettings loads canonical item layouts without it', async () => {
    vi.useFakeTimers();
    const onSettingsChanged = vi.fn();
    window.onSettingsChanged = onSettingsChanged;

    await act(async () => {
      root = createRoot(container);
      root.render(<Harness onSettings={settings => { latest = settings; }} />);
    });

    await act(async () => {
      sendSettingsFile(JSON.stringify({
        schemaVersion: 5,
        rev: 117,
        itemLayouts: {
          'experience.progress': {
            visible: true,
            x: 51.1875,
            y: 1295.3275146484375,
            scale: 1.68,
            locked: false,
            zIndex: 0,
          },
        },
      }));
      vi.advanceTimersByTime(250);
    });

    expect(onSettingsChanged).toHaveBeenCalledTimes(1);
    expect(JSON.parse(onSettingsChanged.mock.calls[0]?.[0] as string)).toMatchObject({
      itemLayouts: {
        'experience.progress': {
          visible: true,
          x: 51.1875,
          y: 1295.3275146484375,
          scale: 1.68,
          locked: false,
          zIndex: 0,
          viewportWidth: window.innerWidth,
          viewportHeight: window.innerHeight,
        },
      },
      rev: 118,
    });

    vi.useRealTimers();
  });

  it('migrates visible legacy fallback widgets into canonical itemLayouts using the established viewport baseline', async () => {
    vi.useFakeTimers();
    const onSettingsChanged = vi.fn();
    window.onSettingsChanged = onSettingsChanged;

    await act(async () => {
      root = createRoot(container);
      root.render(<Harness onSettings={settings => { latest = settings; }} />);
    });

    await act(async () => {
      sendSettingsFile(JSON.stringify({
        schemaVersion: 5,
        rev: 118,
        general: {
          size: 'medium',
        },
        playerInfo: {
          carryWeight: true,
        },
        positions: {
          playerInfo: {
            x: 60,
            y: 1780,
          },
        },
        itemLayouts: {
          'experience.progress': {
            visible: true,
            x: 51.1875,
            y: 1295.3275146484375,
            scale: 1.68,
            locked: false,
            zIndex: 0,
            viewportWidth: 3840,
            viewportHeight: 2160,
          },
        },
      }));
      vi.advanceTimersByTime(250);
    });

    expect(onSettingsChanged).toHaveBeenCalledTimes(1);
    const persistedPayload = JSON.parse(onSettingsChanged.mock.calls[0]?.[0] as string) as WidgetSettings & { rev: number };
    const expectedLegacyLayout = buildItemLayoutsFromLegacySettings(
      persistedPayload,
      3840,
      2160,
    )['player.carryWeight'];

    expect(persistedPayload.itemLayouts['player.carryWeight']).toEqual({
      ...expectedLegacyLayout,
      viewportWidth: 3840,
      viewportHeight: 2160,
    });
    expect(persistedPayload.rev).toBe(119);

    vi.useRealTimers();
  });

  it('uses the Nordic FHD baseline when seeding fresh layouts without canonical metadata', async () => {
    vi.useFakeTimers();
    const onSettingsChanged = vi.fn();
    window.onSettingsChanged = onSettingsChanged;
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1920 });
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: 1080 });

    await act(async () => {
      root = createRoot(container);
      root.render(<Harness onSettings={settings => { latest = settings; }} />);
    });

    await act(async () => {
      sendSettingsFile(JSON.stringify({
        schemaVersion: 5,
        rev: 121,
        itemLayouts: {},
      }));
      vi.advanceTimersByTime(250);
    });

    expect(latest?.itemLayouts['player.carryWeight']).toMatchObject({
      x: 1620,
      y: 145,
      viewportWidth: 1920,
      viewportHeight: 1080,
      scale: 1,
    });
    expect(onSettingsChanged).toHaveBeenCalledTimes(1);
    expect(JSON.parse(onSettingsChanged.mock.calls[0]?.[0] as string).itemLayouts['player.carryWeight']).toMatchObject({
      x: 1620,
      y: 145,
      viewportWidth: 1920,
      viewportHeight: 1080,
      scale: 1,
    });
    vi.useRealTimers();
  });

  it('keeps the player\'s layout slots when a preset is imported', async () => {
    let latest: WidgetSettings | null = null;
    let updateSetting: UpdateSettingFn | null = null;
    window.onSettingsChanged = vi.fn();
    window.onImportResult = vi.fn();
    await act(async () => {
      root = createRoot(container);
      root.render(<SettingsAndUpdateHarness onSettings={settings => { latest = settings; }} onReady={value => { updateSetting = value; }} />);
    });
    await act(async () => sendMissingSettings());
    const mine = { savedAt: 1, hudStyle: 'compact' as const, compactAnchor: 'bottomLeft' as const, itemLayouts: { 'player.gold': { visible: true, x: 1, y: 2, scale: 1, locked: false, zIndex: 1 } } };
    await act(async () => {
      updateSetting?.('layoutSlots', [mine, null, null]);
    });
    await act(async () => {
      window.importSettingsFromNative?.(JSON.stringify({
        schemaVersion: 7,
        layoutSlots: [null, { ...mine, savedAt: 99 }, null],
      }));
    });
    expect(latest!.layoutSlots[0]).toMatchObject({ savedAt: 1 });
    expect(latest!.layoutSlots[1]).toBeNull();
  });

  it('preserves imported group scales from native import when serializing later settings updates', async () => {
    const onSettingsChanged = vi.fn();
    const onImportResult = vi.fn();
    let updateSetting: UpdateSettingFn | null = null;
    vi.useFakeTimers();
    window.onSettingsChanged = onSettingsChanged;
    window.onImportResult = onImportResult;

    await act(async () => {
      root = createRoot(container);
      root.render(<SettingsAndUpdateHarness onSettings={settings => { latest = settings; }} onReady={value => { updateSetting = value; }} />);
    });
    await act(async () => sendMissingSettings());

    expect(typeof window.importSettingsFromNative).toBe('function');

    await act(async () => {
      window.importSettingsFromNative?.(JSON.stringify({
        groupScales: {
          playerInfo: 1.4,
          unknownGroup: 2.1,
          invalid: 0,
        },
      }));
    });

    await act(async () => {
      await Promise.resolve();
    });

    expect(onImportResult).toHaveBeenCalledWith(true);
    expect(latest).not.toBeNull();
    expect(latest!.groupScales).toEqual({
      playerInfo: 1.4,
      unknownGroup: 2.1,
    });

    await act(async () => {
      vi.advanceTimersByTime(250);
    });

    expect(onSettingsChanged).toHaveBeenCalledTimes(1);
    expect(JSON.parse(onSettingsChanged.mock.calls[0]?.[0] as string).groupScales).toEqual({
      playerInfo: 1.4,
      unknownGroup: 2.1,
    });

    await act(async () => {
      updateSetting?.('general.opacity', 75);
    });

    await act(async () => {
      vi.advanceTimersByTime(250);
    });

    expect(onSettingsChanged).toHaveBeenCalledTimes(2);
    expect(JSON.parse(onSettingsChanged.mock.calls[1]?.[0] as string).groupScales).toEqual({
      playerInfo: 1.4,
      unknownGroup: 2.1,
    });
  });

  it('rejects a late generation and adopts external content even with a lower revision', async () => {
    await act(async () => {
      root = createRoot(container);
      root.render(<Harness onSettings={settings => { latest = settings; }} />);
    });
    await act(async () => sendSettingsFile(JSON.stringify({ rev: 5, general: { opacity: 77 } }), 9000));
    await act(async () => sendSettingsFile(JSON.stringify({ rev: 7, general: { opacity: 22 } }), 8999));
    expect(latest!.general.opacity).toBe(77);
    await act(async () => sendSettingsFile(JSON.stringify({ rev: 1, general: { opacity: 33 } }), 9001));
    expect(latest!.general.opacity).toBe(33);
  });

  it('exposes native settings sync result callback', async () => {
    vi.useFakeTimers();
    const save = vi.fn();
    vi.stubGlobal('onSettingsChanged', save);
    let syncResult: SettingsSyncState = 'idle';

    await act(async () => {
      root = createRoot(container);
      root.render(<SyncResultHarness onSync={result => { syncResult = result; }} />);
    });

    await act(async () => sendMissingSettings());
    await act(async () => vi.advanceTimersByTimeAsync(250));
    expect(save).toHaveBeenCalledOnce();
    expect(typeof window.onSettingsSyncResult).toBe('function');

    await act(async () => {
      window.onSettingsSyncResult?.(JSON.parse(save.mock.lastCall![0]).rev, 'failed');
    });

    expect(syncResult).toBe('retrying');
    vi.unstubAllGlobals();
  });

  it('saves a change made without saving when the saving update that follows changes nothing', async () => {
    vi.useFakeTimers();
    const onSettingsChanged = vi.fn();
    let updateSetting: UpdateSettingFn | null = null;
    window.onSettingsChanged = onSettingsChanged;

    await act(async () => {
      root = createRoot(container);
      root.render(<UpdateSettingHarness onReady={value => { updateSetting = value; }} />);
    });
    await act(async () => sendSettingsFile(JSON.stringify({ schemaVersion: 7, general: { hudStyle: 'compact' } })));

    // A sideways drag: X changes without saving, Y is written again with the value it had.
    await act(async () => {
      updateSetting?.('general.opacity', 61, { persist: false });
      updateSetting?.('general.size', defaultSettings.general.size);
    });
    await act(async () => {
      vi.advanceTimersByTime(200);
    });

    expect(onSettingsChanged).toHaveBeenCalledTimes(1);
    const payload = JSON.parse(onSettingsChanged.mock.calls[0]?.[0] as string) as WidgetSettings;
    expect(payload.general.opacity).toBe(61);

    // Nothing is waiting any more, so the same no-op update does not save again.
    await act(async () => {
      updateSetting?.('general.size', defaultSettings.general.size);
    });
    await act(async () => {
      vi.advanceTimersByTime(200);
    });
    expect(onSettingsChanged).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });

  it('retries the last settings payload once after native sync failure', async () => {
    vi.useFakeTimers();
    const onSettingsChanged = vi.fn();
    let updateSetting: UpdateSettingFn | null = null;
    window.onSettingsChanged = onSettingsChanged;

    await act(async () => {
      root = createRoot(container);
      root.render(<UpdateSettingHarness onReady={value => { updateSetting = value; }} />);
    });
    await act(async () => sendMissingSettings());

    await act(async () => {
      updateSetting?.('general.opacity', 77);
      vi.advanceTimersByTime(200);
    });

    expect(onSettingsChanged).toHaveBeenCalledTimes(1);
    const firstRevision = (JSON.parse(onSettingsChanged.mock.calls[0]?.[0] as string) as { rev?: number }).rev;

    await act(async () => {
      window.onSettingsSyncResult?.(firstRevision!, 'failed');
      vi.advanceTimersByTime(200);
    });

    expect(onSettingsChanged).toHaveBeenCalledTimes(2);
    const first = JSON.parse(onSettingsChanged.mock.calls[0]![0]);
    const retry = JSON.parse(onSettingsChanged.mock.calls[1]![0]);
    expect(retry).toEqual({ ...first, rev: first.rev + 1 });
    vi.useRealTimers();
  });

  it('allows retrying the same setting value again after repeated native sync failures', async () => {
    vi.useFakeTimers();
    const onSettingsChanged = vi.fn();
    let updateSetting: UpdateSettingFn | null = null;
    window.onSettingsChanged = onSettingsChanged;

    await act(async () => {
      root = createRoot(container);
      root.render(<UpdateSettingHarness onReady={value => { updateSetting = value; }} />);
    });
    await act(async () => sendMissingSettings());

    await act(async () => {
      updateSetting?.('general.opacity', 77);
      vi.advanceTimersByTime(200);
    });

    const firstRevision = (JSON.parse(onSettingsChanged.mock.calls[0]?.[0] as string) as { rev?: number }).rev;

    await act(async () => {
      window.onSettingsSyncResult?.(firstRevision!, 'failed');
      vi.advanceTimersByTime(200);
    });

    await act(async () => {
      window.onSettingsSyncResult?.(JSON.parse(onSettingsChanged.mock.lastCall![0]).rev, 'failed');
      updateSetting?.('general.opacity', 77);
      vi.advanceTimersByTime(200);
    });

    expect(onSettingsChanged).toHaveBeenCalledTimes(3);
    const retriedPayload = JSON.parse(onSettingsChanged.mock.calls[2]?.[0] as string) as WidgetSettings & { rev?: number };
    const originalPayload = JSON.parse(onSettingsChanged.mock.calls[0]?.[0] as string) as WidgetSettings & { rev?: number };
    expect(retriedPayload.general.opacity).toBe(77);
    expect(retriedPayload.rev).toBeGreaterThan(originalPayload.rev ?? 0);
    vi.useRealTimers();
  });

  it('allows retrying the same canonical item visibility value again after repeated native sync failures', async () => {
    vi.useFakeTimers();
    const onSettingsChanged = vi.fn();
    let updateSetting: UpdateSettingFn | null = null;
    window.onSettingsChanged = onSettingsChanged;

    await act(async () => {
      root = createRoot(container);
      root.render(<UpdateSettingHarness onReady={value => { updateSetting = value; }} />);
    });
    await act(async () => sendSettingsFile(JSON.stringify({ schemaVersion: 7, general: { hudStyle: 'compact' } })));

    await act(async () => {
      updateSetting?.('general.opacity', 77);
      vi.advanceTimersByTime(200);
    });

    const firstRevision = (JSON.parse(onSettingsChanged.mock.calls[0]?.[0] as string) as { rev?: number }).rev;

    await act(async () => {
      window.onSettingsSyncResult?.(firstRevision!, 'failed');
      vi.advanceTimersByTime(200);
    });

    await act(async () => {
      window.onSettingsSyncResult?.(JSON.parse(onSettingsChanged.mock.lastCall![0]).rev, 'failed');
      updateSetting?.('itemLayouts.player.health.visible', false);
      vi.advanceTimersByTime(200);
    });

    expect(onSettingsChanged).toHaveBeenCalledTimes(3);
    const retriedPayload = JSON.parse(onSettingsChanged.mock.calls[2]?.[0] as string) as WidgetSettings & { rev?: number };
    expect(retriedPayload.general.opacity).toBe(77);
    expect(retriedPayload.itemLayouts['player.health']).toBeUndefined();
    expect(retriedPayload.rev).toBeGreaterThan(firstRevision ?? 0);
    vi.useRealTimers();
  });

  it('returns import failure for invalid non-object payload', async () => {
    const onImportResult = vi.fn();
    window.onImportResult = onImportResult;

    await act(async () => {
      root = createRoot(container);
      root.render(<Harness onSettings={settings => { latest = settings; }} />);
    });
    await act(async () => sendMissingSettings());

    await act(async () => {
      window.importSettingsFromNative?.('[]');
    });

    expect(onImportResult).toHaveBeenCalledWith(false);
  });

  it.each([
    ['broken JSON', '{"general":{"iconTheme":"doro', /^JSON parse error: /],
    ['a non-object payload', '[]', /^payload is not an object/],
  ])('tells the plugin why the saved settings could not be read (%s) and keeps the defaults', async (_label, payload, reason) => {
    const onSettingsLoadFailed = vi.fn();
    window.onSettingsLoadFailed = onSettingsLoadFailed;

    await act(async () => {
      root = createRoot(container);
      root.render(<Harness onSettings={settings => { latest = settings; }} />);
    });
    await act(async () => {
      sendSettingsFile(payload);
    });

    expect(onSettingsLoadFailed).toHaveBeenCalledTimes(1);
    expect(onSettingsLoadFailed.mock.calls[0]?.[0]).toEqual(expect.any(String));
    expect(JSON.parse(onSettingsLoadFailed.mock.calls[0]?.[0]).reason).toMatch(reason);
    expect(onSettingsLoadFailed.mock.calls[0]?.[0]).toContain(`(${payload.length} chars)`);
    expect(latest!.general.iconTheme).toBe(defaultSettings.general.iconTheme);
  });

  // Prisma UI adds the plugin's functions when the page has finished loading. The settings can arrive before that.
  it.each([0, 90, 1_700, 60_000])('still tells the plugin once about each file it could not read when it can listen %i ms later', async late => {
    vi.useFakeTimers();
    await act(async () => {
      root = createRoot(container);
      root.render(<Harness onSettings={settings => { latest = settings; }} />);
    });
    await act(async () => window.settingsState?.(JSON.stringify({ gen: 1, kind: 'file', body: '{"general":', external: false })));
    await act(async () => window.settingsState?.(JSON.stringify({ gen: 2, kind: 'notSendable', external: true })));
    await act(async () => vi.advanceTimersByTimeAsync(late));

    const onSettingsLoadFailed = vi.fn();
    window.onSettingsLoadFailed = onSettingsLoadFailed;
    await act(async () => vi.advanceTimersByTimeAsync(5_000));
    expect(onSettingsLoadFailed.mock.calls.map(([failure]) => JSON.parse(failure))).toEqual([
      { gen: 1, reason: expect.stringMatching(/^JSON parse error: /) },
      { gen: 2, reason: 'notSendable' },
    ]);
  });

  it('does not report a failed preset import as a saved-settings load failure', async () => {
    const onSettingsLoadFailed = vi.fn();
    window.onSettingsLoadFailed = onSettingsLoadFailed;
    window.onImportResult = vi.fn();

    await act(async () => {
      root = createRoot(container);
      root.render(<Harness onSettings={settings => { latest = settings; }} />);
    });
    await act(async () => sendMissingSettings());
    await act(async () => {
      window.importSettingsFromNative?.('[]');
    });

    expect(onSettingsLoadFailed).not.toHaveBeenCalled();
  });

  it('tells the player at once when the saved settings could not be read, then names the kept backup', async () => {
    let notice: SettingsFileNotice | null | undefined;
    let dismiss: (() => void) | null = null;
    function NoticeHarness() {
      const { settingsFileNotice, dismissSettingsFileNotice } = useSettings();
      useEffect(() => {
        notice = settingsFileNotice;
        dismiss = dismissSettingsFileNotice;
      }, [settingsFileNotice, dismissSettingsFileNotice]);
      return null;
    }

    await act(async () => {
      root = createRoot(container);
      root.render(<NoticeHarness />);
    });
    expect(notice).toBeNull();

    await act(async () => {
      sendSettingsFile('{"general":{"iconTheme":"doro');
    });
    expect(notice).toEqual({ kind: 'loadFailed' });

    await act(async () => {
      window.showSettingsBackupNotice?.('  ');
    });
    expect(notice).toEqual({ kind: 'loadFailed' });

    await act(async () => {
      window.showSettingsBackupNotice?.('TulliusWidgets.json.unloaded-20261125-133800.bak');
    });
    expect(notice).toEqual({ kind: 'backup', fileName: 'TulliusWidgets.json.unloaded-20261125-133800.bak' });

    // A later copy of the file that reads fine does not hide news of a kept backup.
    await act(async () => {
      sendSettingsFile(JSON.stringify({ general: { iconTheme: 'dororong' }, rev: 3 }));
    });
    expect(notice).toEqual({ kind: 'backup', fileName: 'TulliusWidgets.json.unloaded-20261125-133800.bak' });

    await act(async () => {
      dismiss?.();
    });
    expect(notice).toBeNull();
  });

  it('drops the load failure notice when a later copy of the saved settings reads fine', async () => {
    let notice: SettingsFileNotice | null | undefined;
    function NoticeHarness() {
      const { settingsFileNotice } = useSettings();
      useEffect(() => {
        notice = settingsFileNotice;
      }, [settingsFileNotice]);
      return null;
    }

    await act(async () => {
      root = createRoot(container);
      root.render(<NoticeHarness />);
    });
    await act(async () => {
      sendSettingsFile('[]');
    });
    expect(notice).toEqual({ kind: 'loadFailed' });

    await act(async () => {
      sendSettingsFile(JSON.stringify({ general: { iconTheme: 'dororong' }, rev: 3 }));
    });
    expect(notice).toBeNull();
  });

  it('tells the plugin with every save which saved file it took in', async () => {
    vi.useFakeTimers();
    const onSettingsChanged = vi.fn();
    window.onSettingsChanged = onSettingsChanged;
    let updateSetting: UpdateSettingFn | null = null;

    await act(async () => {
      root = createRoot(container);
      root.render(<UpdateSettingHarness onReady={fn => { updateSetting = fn; }} />);
    });
    await act(async () => sendMissingSettings());
    await act(async () => {
      updateSetting?.('general.opacity', 61);
    });
    await act(async () => {
      vi.advanceTimersByTime(250);
    });
    const beforeLoad = JSON.parse(onSettingsChanged.mock.calls[onSettingsChanged.mock.calls.length - 1]?.[0] as string) as Record<string, unknown>;
    expect(beforeLoad.loadedFile).toBe(false);
    expect(beforeLoad.loadedRev).toBeNull();

    await act(async () => {
      sendSettingsFile(JSON.stringify({ general: { opacity: 50 }, rev: 40 }));
    });
    await act(async () => {
      updateSetting?.('general.opacity', 62);
    });
    await act(async () => {
      vi.advanceTimersByTime(250);
    });
    const afterLoad = JSON.parse(onSettingsChanged.mock.calls[onSettingsChanged.mock.calls.length - 1]?.[0] as string) as Record<string, unknown>;
    expect(afterLoad.loadedFile).toBe(true);
    expect(afterLoad.loadedRev).toBe(40);
    delete window.onSettingsChanged;
  });

  it('drops a save still waiting to go out when the saved file arrives, so it cannot overwrite it', async () => {
    vi.useFakeTimers();
    const onSettingsChanged = vi.fn();
    window.onSettingsChanged = onSettingsChanged;
    let updateSetting: UpdateSettingFn | null = null;

    await act(async () => {
      root = createRoot(container);
      root.render(<UpdateSettingHarness onReady={fn => { updateSetting = fn; }} />);
    });
    await act(async () => sendMissingSettings());
    await act(async () => {
      updateSetting?.('general.opacity', 61);
    });
    // The file arrives inside the 200 ms the change waits before it is sent.
    await act(async () => {
      sendSettingsFile(JSON.stringify({ general: { opacity: 50 }, rev: 40 }));
    });
    await act(async () => {
      vi.advanceTimersByTime(500);
    });

    for (const [payload] of onSettingsChanged.mock.calls) {
      const sent = JSON.parse(payload as string) as WidgetSettings & { loadedRev?: number | null };
      expect(sent.general.opacity).not.toBe(61);
      expect(sent.loadedRev).toBe(40);
    }
    delete window.onSettingsChanged;
  });

  it('keeps the legacy read failure notice off before the first observation and after applying a file', async () => {
    let notice: SettingsFileNotice | null | undefined;
    function NoticeHarness() {
      const { settingsFileNotice } = useSettings();
      useEffect(() => {
        notice = settingsFileNotice;
      }, [settingsFileNotice]);
      return null;
    }

    await act(async () => {
      root = createRoot(container);
      root.render(<NoticeHarness />);
    });
    await act(async () => {
      window.showSettingsLoadFailure?.();
    });
    expect(notice).toBeNull();

    await act(async () => {
      sendSettingsFile(JSON.stringify({ general: { opacity: 50 }, rev: 40 }));
    });
    expect(notice).toBeNull();

    // With the file in use, a failed copy later (a game load resending it) is not news.
    await act(async () => {
      window.showSettingsLoadFailure?.();
      window.updateSettings?.('{"general":');
    });
    expect(notice).toBeNull();
  });

  it('reports settings panel visibility changes to native bridge listeners', async () => {
    const onSettingsVisibilityChanged = vi.fn();
    window.onSettingsVisibilityChanged = onSettingsVisibilityChanged;

    await act(async () => {
      root = createRoot(container);
      root.render(<Harness onSettings={settings => { latest = settings; }} />);
    });

    expect(onSettingsVisibilityChanged).toHaveBeenNthCalledWith(1, 'closed');

    await act(async () => {
      window.toggleSettings?.();
    });

    expect(onSettingsVisibilityChanged).toHaveBeenNthCalledWith(2, 'open');

    await act(async () => {
      window.closeSettings?.();
    });

    expect(onSettingsVisibilityChanged).toHaveBeenNthCalledWith(3, 'closed');
  });

  it('updates itemLayouts entries addressed by dotted item ids', async () => {
    let updateSetting: UpdateSettingFn | null = null;

    await act(async () => {
      root = createRoot(container);
      root.render(
        <SettingsAndUpdateHarness
          onSettings={settings => { latest = settings; }}
          onReady={value => { updateSetting = value; }}
        />,
      );
    });
    await act(async () => sendSettingsFile(JSON.stringify({ schemaVersion: 7, general: { hudStyle: 'compact' } })));

    await act(async () => {
      updateSetting?.('itemLayouts.player.level.visible', false);
      updateSetting?.('itemLayouts.player.level.x', 42);
      updateSetting?.('itemLayouts.player.level.y', 84);
      updateSetting?.('itemLayouts.player.level.scale', 1.5);
    });

    expect(latest?.itemLayouts['player.level']).toEqual({
      visible: false,
      x: 42,
      y: 84,
      scale: 1.5,
      locked: false,
      zIndex: 1,
      viewportWidth: window.innerWidth,
      viewportHeight: window.innerHeight,
    });
  });

  it('updates canonical resistance itemLayouts entries addressed by dotted item ids', async () => {
    let updateSetting: UpdateSettingFn | null = null;

    await act(async () => {
      root = createRoot(container);
      root.render(
        <SettingsAndUpdateHarness
          onSettings={settings => { latest = settings; }}
          onReady={value => { updateSetting = value; }}
        />,
      );
    });
    await act(async () => sendSettingsFile(JSON.stringify({ schemaVersion: 7, general: { hudStyle: 'compact' } })));

    await act(async () => {
      updateSetting?.('itemLayouts.player.health.visible', true);
    });

    const fallbackLayout = resolveWidgetItemLayouts({
      settings: structuredClone(defaultSettings),
      viewportWidth: window.innerWidth,
      viewportHeight: window.innerHeight,
    })['player.health'];

    expect(fallbackLayout).toBeTruthy();
    expect(latest?.itemLayouts['player.health']).toEqual({
      ...fallbackLayout,
      visible: true,
      viewportWidth: window.innerWidth,
      viewportHeight: window.innerHeight,
    });
  });

  it('rewrites legacy visibility toggles to canonical itemLayouts entries', async () => {
    const onSettingsChanged = vi.fn();
    let updateSetting: UpdateSettingFn | null = null;
    vi.useFakeTimers();
    window.onSettingsChanged = onSettingsChanged;

    await act(async () => {
      root = createRoot(container);
      root.render(
        <SettingsAndUpdateHarness
          onSettings={settings => { latest = settings; }}
          onReady={value => { updateSetting = value; }}
        />,
      );
    });
    await act(async () => sendMissingSettings());

    await act(async () => {
      window.importSettingsFromNative?.(JSON.stringify({
        itemLayouts: {
          'player.level': {
            visible: true,
            x: 64,
            y: 96,
            scale: 1.1,
            locked: true,
            zIndex: 11,
          },
        },
      }));
      await Promise.resolve();
    });

    expect(latest?.playerInfo.level).toBe(true);
    expect(latest?.itemLayouts['player.level']).toEqual({
      visible: true,
      x: 64,
      y: 96,
      scale: 1.1,
      locked: true,
      zIndex: 11,
      viewportWidth: window.innerWidth,
      viewportHeight: window.innerHeight,
    });

    await act(async () => {
      updateSetting?.('playerInfo.level', false);
    });

    expect(latest?.itemLayouts['player.level']).toEqual({
      visible: false,
      x: 64,
      y: 96,
      scale: 1.1,
      locked: true,
      zIndex: 11,
      viewportWidth: window.innerWidth,
      viewportHeight: window.innerHeight,
    });
    expect(latest?.playerInfo.level).toBe(true);

    await act(async () => {
      vi.advanceTimersByTime(250);
    });

    expect(JSON.parse(onSettingsChanged.mock.calls[onSettingsChanged.mock.calls.length - 1]?.[0] as string).itemLayouts['player.level']).toEqual({
      visible: false,
      x: 64,
      y: 96,
      scale: 1.1,
      locked: true,
      zIndex: 11,
      viewportWidth: window.innerWidth,
      viewportHeight: window.innerHeight,
    });
    vi.useRealTimers();
  });

  it('imports canonical itemLayouts payloads without requiring legacy layout fields', async () => {
    await act(async () => {
      root = createRoot(container);
      root.render(<Harness onSettings={settings => { latest = settings; }} />);
    });
    await act(async () => sendMissingSettings());

    await act(async () => {
      window.importSettingsFromNative?.(JSON.stringify({
        itemLayouts: {
          'time.game': { visible: false, x: 320, y: 120, scale: 1.2, locked: false, zIndex: 20 },
          'player.level': { visible: true, x: 64, y: 96, scale: 1.1, locked: true, zIndex: 1 },
        },
      }));
    });

    expect(latest?.itemLayouts['time.game']).toEqual({
      visible: false,
      x: 320,
      y: 120,
      scale: 1.2,
      locked: false,
      zIndex: 20,
      viewportWidth: window.innerWidth,
      viewportHeight: window.innerHeight,
    });
    expect(latest?.itemLayouts['player.level']).toEqual({
      visible: true,
      x: 64,
      y: 96,
      scale: 1.1,
      locked: true,
      zIndex: 1,
      viewportWidth: window.innerWidth,
      viewportHeight: window.innerHeight,
    });
  });

  it('preserves standalone level visibility for legacy imports without explicit level fields', async () => {
    await act(async () => {
      root = createRoot(container);
      root.render(<Harness onSettings={settings => { latest = settings; }} />);
    });
    await act(async () => sendMissingSettings());

    await act(async () => {
      window.importSettingsFromNative?.(JSON.stringify({
        schemaVersion: 3,
        playerInfo: {
          gold: 777,
        },
      }));
    });

    expect(latest?.playerInfo.level).toBe(true);
  });

  it('preserves standalone level visibility for schema-less legacy imports on the import path', async () => {
    await act(async () => {
      root = createRoot(container);
      root.render(<Harness onSettings={settings => { latest = settings; }} />);
    });
    await act(async () => sendMissingSettings());

    await act(async () => {
      window.importSettingsFromNative?.(JSON.stringify({
        playerInfo: {
          gold: false,
        },
      }));
    });

    expect(latest?.playerInfo.level).toBe(true);
  });

  it('does not re-enable standalone level for schema-less partial runtime updates', async () => {
    await act(async () => {
      root = createRoot(container);
      root.render(<Harness onSettings={settings => { latest = settings; }} />);
    });

    await act(async () => {
      sendSettingsFile(JSON.stringify({
        playerInfo: {
          gold: 777,
        },
      }));
    });

    expect(latest?.playerInfo.level).toBe(false);
    expect(latest?.playerInfo.gold).toBe(true);
  });

  it('keeps standalone level hidden for legacy imports that explicitly disable it', async () => {
    await act(async () => {
      root = createRoot(container);
      root.render(<Harness onSettings={settings => { latest = settings; }} />);
    });
    await act(async () => sendMissingSettings());

    await act(async () => {
      window.importSettingsFromNative?.(JSON.stringify({
        schemaVersion: 3,
        playerInfo: {
          level: false,
          gold: 777,
        },
      }));
    });

    expect(latest?.playerInfo.level).toBe(false);
  });

  it('prefers canonical itemLayouts visibility when legacy player level import fields conflict', async () => {
    await act(async () => {
      root = createRoot(container);
      root.render(<Harness onSettings={settings => { latest = settings; }} />);
    });
    await act(async () => sendMissingSettings());

    await act(async () => {
      window.importSettingsFromNative?.(JSON.stringify({
        schemaVersion: 3,
        playerInfo: {
          level: true,
        },
        itemLayouts: {
          'player.level': { visible: false, x: 64, y: 96, scale: 1.1 },
        },
      }));
    });

    expect(latest?.playerInfo.level).toBe(false);
    expect(latest?.itemLayouts['player.level']).toMatchObject({
      visible: false,
    });
  });

  it('persists new display-mode settings with the current schema version', async () => {
    const onSettingsChanged = vi.fn();
    let updateSetting: UpdateSettingFn | null = null;
    vi.useFakeTimers();
    window.onSettingsChanged = onSettingsChanged;

    await act(async () => {
      root = createRoot(container);
      root.render(
        <SettingsAndUpdateHarness
          onSettings={settings => { latest = settings; }}
          onReady={value => { updateSetting = value; }}
        />,
      );
    });
    await act(async () => sendSettingsFile(JSON.stringify({ schemaVersion: 7, general: { hudStyle: 'compact' } })));

    await act(async () => {
      updateSetting?.('playerInfo.carryWeightDisplay', 'meterOnly');
      updateSetting?.('resistances.displayMode', 'rawOnly');
      updateSetting?.('time.gameDisplay', 'timeOnly');
      updateSetting?.('time.realDisplay', 'timeOnly');
      updateSetting?.('timedEffects.listLayout', 'horizontal');
    });

    expect(latest?.playerInfo.carryWeightDisplay).toBe('meterOnly');
    expect(latest?.resistances.displayMode).toBe('rawOnly');
    expect(latest?.time.gameDisplay).toBe('timeOnly');
    expect(latest?.time.realDisplay).toBe('timeOnly');
    expect(latest?.timedEffects.listLayout).toBe('horizontal');

    await act(async () => {
      vi.advanceTimersByTime(250);
    });

    expect(onSettingsChanged).toHaveBeenCalledTimes(1);
    const payload = JSON.parse(onSettingsChanged.mock.calls[0]?.[0] as string) as WidgetSettings & { schemaVersion?: number };

    expect(payload.schemaVersion).toBe(8);
    expect(payload.playerInfo.carryWeightDisplay).toBe('meterOnly');
    expect(payload.resistances.displayMode).toBe('rawOnly');
    expect(payload.time.gameDisplay).toBe('timeOnly');
    expect(payload.time.realDisplay).toBe('timeOnly');
    expect(payload.timedEffects.listLayout).toBe('horizontal');
    vi.useRealTimers();
  });
});
