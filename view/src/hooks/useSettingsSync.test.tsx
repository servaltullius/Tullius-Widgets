// @vitest-environment jsdom
import { act, useEffect, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { useSettingsSync } from './useSettingsSync';
import { defaultSettings } from '../data/defaultSettings';
import type { LoadedSettingsFile } from './settingsShared';

it('ignores replaced and duplicate results, then reports confirmed failure after one retry', async () => {
  vi.useFakeTimers();
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const send = vi.fn<(payload: string) => void>();
  vi.stubGlobal('onSettingsChanged', send);
  const node = document.createElement('div');
  const root = createRoot(node);
  let sync: ReturnType<typeof useSettingsSync>;
  function TestView() {
    const value = useSettingsSync({
      baseGen: useRef(1), settingsRevisionRef: useRef(3),
      loadedSettingsFileRef: useRef<LoadedSettingsFile>({ taken: true, rev: 3 }),
      automaticSaveAllowed: () => true,
      onSave: () => undefined,
    });
    useEffect(() => { sync = value; });
    return null;
  }
  const advance = () => vi.advanceTimersByTimeAsync(200);
  try {
    await act(async () => root.render(<TestView />));
    await act(async () => sync.notifySettingsChanged(defaultSettings));
    await act(async () => advance());
    await act(async () => sync.notifySettingsChanged(defaultSettings));
    await act(async () => advance());
    await act(async () => sync.handleSettingsSyncResult(4, 'failed'));
    expect(sync!.settingsSyncState).toBe('saving');
    await act(async () => sync.handleSettingsSyncResult(5, 'failed'));
    expect(send).toHaveBeenCalledTimes(3);
    await act(async () => sync.handleSettingsSyncResult(5, 'failed'));
    expect(sync!.settingsSyncState).toBe('retrying');
    expect(send).toHaveBeenCalledTimes(3);
    await act(async () => sync.handleSettingsSyncResult(6, 'failed'));
    expect(sync!.settingsSyncState).toBe('failed');
  } finally {
    await act(async () => root.unmount());
    vi.useRealTimers();
    vi.unstubAllGlobals();
  }
});
