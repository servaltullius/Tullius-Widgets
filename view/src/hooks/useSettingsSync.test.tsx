// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useEffect, useRef } from 'react';
import { act } from 'react-dom/test-utils';
import { createRoot, type Root } from 'react-dom/client';
import { defaultSettings } from '../data/defaultSettings';
import type { WidgetSettings } from '../types/settings';
import { useSettingsSync } from './useSettingsSync';
import { NO_LOADED_SETTINGS_FILE, type LoadedSettingsFile } from './settingsShared';

type SyncHarnessValue = ReturnType<typeof useSettingsSync>;

function readRevisionFromPayload(payload: unknown): number {
  const parsed = JSON.parse(String(payload)) as { rev?: number };
  return parsed.rev ?? -1;
}

function SyncHarness({ onReady }: { onReady: (value: SyncHarnessValue) => void }) {
  const settingsRevisionRef = useRef(0);
  const loadedSettingsFileRef = useRef<LoadedSettingsFile>(NO_LOADED_SETTINGS_FILE);
  const settingsRef = useRef(defaultSettings);
  const sync = useSettingsSync({ settingsRef, settingsRevisionRef, loadedSettingsFileRef });

  useEffect(() => {
    onReady(sync);
  }, [onReady, sync]);

  return null;
}

describe('useSettingsSync', () => {
  let container: HTMLDivElement;
  let root: Root | null = null;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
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
    delete window.onSettingsChanged;
  });

  async function mountSync() {
    vi.useFakeTimers();
    let api: SyncHarnessValue;
    await act(async () => {
      root = createRoot(container);
      root.render(<SyncHarness onReady={value => { api = value; }} />);
    });
    // Read the current hook result after each render.
    return () => api;
  }

  it('ignores a revisionless result without an outstanding dispatch', async () => {
    const api = await mountSync();
    await act(async () => api().handleSettingsSyncResult(false));
    expect(api().lastSettingsSyncOk).toBeNull();
    expect(api().settingsSyncState).toBe('idle');
  });

  it('releases the pending save silently if no native bridge is installed', async () => {
    const api = await mountSync();
    await act(async () => {
      api().notifySettingsChanged(defaultSettings);
      vi.advanceTimersByTime(200);
    });
    expect(api().hasPendingLocalSave()).toBe(false);
    expect(api().lastSettingsSyncOk).toBeNull();
    expect(api().settingsSyncState).toBe('idle');
  });

  it('keeps the latest echo pending until its acknowledgement and clears replaced revisions', async () => {
    const api = await mountSync();
    const save = vi.fn<(json: string) => void>();
    window.onSettingsChanged = save;
    for (const revision of [1, 2]) {
      await act(async () => {
        api().notifySettingsChanged(defaultSettings, revision);
        vi.advanceTimersByTime(200);
      });
    }
    const latest = save.mock.lastCall![0];
    expect(api().isOwnWrite(2, latest)).toBe(true);
    api().noteRejectedFile(latest);
    expect(api().hasPendingLocalSave()).toBe(true);
    await act(async () => api().handleSettingsSyncResult(true));
    expect(api().isOwnWrite(1, save.mock.calls[0][0])).toBe(false);
    expect(api().hasPendingLocalSave()).toBe(false);
    expect(api().settingsSyncState).toBe('saved');
    await act(async () => vi.advanceTimersByTimeAsync(400));
    expect(save).toHaveBeenCalledTimes(2);
  });

  it('can queue the same revision and payload manually after an automatic save is cancelled', async () => {
    vi.useFakeTimers();
    const save = vi.fn();
    window.onSettingsChanged = save;
    let api: SyncHarnessValue;
    await act(async () => {
      root = createRoot(container);
      root.render(<SyncHarness onReady={value => { api = value; }} />);
    });
    await act(async () => {
      api.notifySettingsChanged(defaultSettings, 1, true);
      api.cancelAutomaticSave();
      vi.advanceTimersByTime(250);
    });
    expect(save).not.toHaveBeenCalled();
    await act(async () => {
      api.notifySettingsChanged(defaultSettings, 1);
      expect(api.hasPendingLocalSave()).toBe(true);
      api.cancelAutomaticSave();
      vi.advanceTimersByTime(250);
    });
    expect(save).toHaveBeenCalledTimes(1);
  });

  it('retries the last dispatched payload once after sync failure', async () => {
    vi.useFakeTimers();
    const onSettingsChanged = vi.fn();
    let api: SyncHarnessValue | null = null;
    window.onSettingsChanged = onSettingsChanged;

    await act(async () => {
      root = createRoot(container);
      root.render(<SyncHarness onReady={value => { api = value; }} />);
    });

    await act(async () => {
      api?.notifySettingsChanged({
        ...defaultSettings,
        general: { ...defaultSettings.general, opacity: 77 },
      });
      vi.advanceTimersByTime(200);
    });

    const dispatchedRevision = readRevisionFromPayload(onSettingsChanged.mock.calls[0]?.[0]);

    await act(async () => {
      api?.handleSettingsSyncResult(false, dispatchedRevision);
      vi.advanceTimersByTime(200);
    });

    expect(api!.settingsSyncState).toBe('retrying');
    expect(onSettingsChanged).toHaveBeenCalledTimes(2);
    expect(onSettingsChanged.mock.calls[1]?.[0]).toBe(onSettingsChanged.mock.calls[0]?.[0]);
  });

  it('allows same-value persist retry after a failed sync', async () => {
    vi.useFakeTimers();
    const onSettingsChanged = vi.fn();
    let api: SyncHarnessValue | null = null;
    window.onSettingsChanged = onSettingsChanged;

    await act(async () => {
      root = createRoot(container);
      root.render(<SyncHarness onReady={value => { api = value; }} />);
    });

    expect(api).not.toBeNull();

    const currentSettings = {
      ...defaultSettings,
      general: { ...defaultSettings.general, opacity: 77 },
    };

    await act(async () => {
      api?.notifySettingsChanged(currentSettings);
      vi.advanceTimersByTime(200);
    });

    const dispatchedRevision = readRevisionFromPayload(onSettingsChanged.mock.calls[0]?.[0]);

    await act(async () => {
      api?.handleSettingsSyncResult(false, dispatchedRevision);
      vi.advanceTimersByTime(200);
    });

    const didRetry = api!.retryPersistedSettings(currentSettings);

    await act(async () => {
      vi.advanceTimersByTime(200);
    });

    expect(didRetry).toBe(true);
    expect(onSettingsChanged).toHaveBeenCalledTimes(3);
    const retriedPayload = JSON.parse(onSettingsChanged.mock.calls[2]?.[0] as string) as WidgetSettings & { rev?: number };
    expect(retriedPayload.general.opacity).toBe(77);
    expect(retriedPayload.rev).toBeGreaterThan(0);
  });

  it('marks the sync state as failed after the retry also fails', async () => {
    vi.useFakeTimers();
    const onSettingsChanged = vi.fn();
    let api: SyncHarnessValue | null = null;
    window.onSettingsChanged = onSettingsChanged;

    await act(async () => {
      root = createRoot(container);
      root.render(<SyncHarness onReady={value => { api = value; }} />);
    });

    expect(api).not.toBeNull();

    await act(async () => {
      api!.notifySettingsChanged(defaultSettings);
      vi.advanceTimersByTime(200);
    });

    const dispatchedRevision = readRevisionFromPayload(onSettingsChanged.mock.calls[0]?.[0]);

    await act(async () => {
      api!.handleSettingsSyncResult(false, dispatchedRevision);
      vi.advanceTimersByTime(200);
    });

    expect(api!.settingsSyncState).toBe('retrying');

    await act(async () => {
      api!.handleSettingsSyncResult(false, dispatchedRevision);
      vi.advanceTimersByTime(200);
    });

    expect(api!.settingsSyncState).toBe('failed');
  });

  it('ignores stale sync results for older revisions', async () => {
    vi.useFakeTimers();
    const onSettingsChanged = vi.fn();
    let api: SyncHarnessValue | null = null;
    window.onSettingsChanged = onSettingsChanged;

    await act(async () => {
      root = createRoot(container);
      root.render(<SyncHarness onReady={value => { api = value; }} />);
    });

    await act(async () => {
      api!.notifySettingsChanged({
        ...defaultSettings,
        general: { ...defaultSettings.general, opacity: 70 },
      });
      vi.advanceTimersByTime(200);
    });

    const firstRevision = readRevisionFromPayload(onSettingsChanged.mock.calls[0]?.[0]);

    await act(async () => {
      api!.notifySettingsChanged({
        ...defaultSettings,
        general: { ...defaultSettings.general, opacity: 80 },
      });
      vi.advanceTimersByTime(200);
    });

    const secondRevision = readRevisionFromPayload(onSettingsChanged.mock.calls[1]?.[0]);

    await act(async () => {
      api!.handleSettingsSyncResult(true, firstRevision);
      vi.advanceTimersByTime(200);
    });

    expect(api!.lastSettingsSyncOk).toBe(null);
    expect(api!.settingsSyncState).toBe('idle');

    await act(async () => {
      api!.handleSettingsSyncResult(true, secondRevision);
      vi.advanceTimersByTime(200);
    });

    expect(api!.lastSettingsSyncOk).toBe(true);
    expect(api!.settingsSyncState).toBe('saved');
  });
});
