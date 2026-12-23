// @vitest-environment jsdom
import { sendMissingSettings, sendSettingsFile } from '../../test-fixtures/settingsState';
import { act, type ComponentProps } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { SettingsPanel } from '../SettingsPanel';
import { App } from '../../App';
import { defaultSettings } from '../../data/defaultSettings';
import { mockStats } from '../../data/mockStats';
import { clusterRowAtViewport } from '../../data/clusterRegistry';

let panel: ComponentProps<typeof SettingsPanel>;
vi.mock('../SettingsPanel', () => ({ SettingsPanel: (props: typeof panel) => { panel = props; return null; } }));
let host: HTMLDivElement, root: ReturnType<typeof createRoot>;
beforeEach(async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.useFakeTimers();
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
  await act(async () => root.render(<App />));
});
afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it('seeds a first detach from the attached bounds, reverses growth in place, and recalls the last detached row', async () => {
  await act(async () => sendMissingSettings());
  const effects = [{ ...mockStats.timedEffects[0], snapshotAtMs: Date.now() }];
  await act(async () => window.updateStats?.(JSON.stringify({ timedEffects: effects })));
  await act(async () => window.toggleSettings?.());
  const attached = host.querySelector<HTMLElement>('.cluster-effects')!;
  const box = new DOMRect(45, 360, 250, 60);
  vi.spyOn(attached, 'getBoundingClientRect').mockReturnValue(box);
  const edit = (path: string, value: unknown) => act(async () => panel.onUpdate(path, value));
  await edit('cluster.effectsPlacement', 'free');
  const point = () => clusterRowAtViewport(panel.settings.clusterLayouts.clusterEffects!, window.innerWidth, window.innerHeight);
  expect(point()).toMatchObject({ x: 45, y: 420 });
  const detached = host.querySelector<HTMLElement>('[data-widget-item-id=clusterEffects]')!;
  vi.spyOn(detached, 'getBoundingClientRect').mockReturnValue(box);
  await edit('cluster.effectsGrowDirection', 'down');
  expect(point()).toMatchObject({ x: 45, y: 360 });
  const saved = structuredClone(panel.settings.clusterLayouts.clusterEffects);
  await edit('cluster.effectsLayout', 'horizontal');
  await edit('cluster.effectsPlacement', 'attached');
  await edit('cluster.effectsPlacement', 'free');
  expect(panel.settings.clusterLayouts.clusterEffects).toEqual(saved);
  expect(panel.settings.itemLayouts).toEqual({});
  await edit('cluster.parts.effects', false);
  expect(host.querySelector('[data-widget-item-id=clusterEffects]')).toBeNull();
  const before = point();
  await edit('cluster.effectsGrowDirection', 'up');
  expect(point().y).toBeCloseTo(before.y + 19 * before.scale);
});

it('wakes for an effect on the axis of the shield even where a list would have no room', async () => {
  const general = { ...defaultSettings.general, autoHide: { enabled: true, showOnChange: true, hideDelaySeconds: 0,
    showInCombat: false, showWeaponDrawn: false, showResourcesNotFull: false, showSneaking: false } };
  const clusterLayouts = { clusterMain: { corner: 'bottomLeft', dx: 34, dy: 1075, scale: 1, locked: false, zIndex: 1 } };
  const hud = host.querySelector<HTMLElement>('.tw-hud-font-root')!;
  const wakes = async (shape: string) => {
    await act(async () => sendSettingsFile(JSON.stringify({ schemaVersion: 8, general, clusterLayouts, cluster: { ...defaultSettings.cluster, shape } })));
    await act(async () => window.updateStats?.(JSON.stringify({ ...mockStats, timedEffects: [] })));
    await act(async () => vi.advanceTimersByTimeAsync(20000));
    expect(hud.style.opacity).toBe('0');
    await act(async () => window.updateStats?.(JSON.stringify({ ...mockStats, timedEffects: [{ ...mockStats.timedEffects[0], remainingSec: 20, snapshotAtMs: Date.now() }] })));
    return hud.style.opacity === '1';
  };
  expect(await wakes('shield')).toBe(true);
  expect(await wakes('standard')).toBe(false);
});

it('wakes for a visible hand attack, ignores a hidden context row, and clears history on mode changes', async () => {
  const general = { ...defaultSettings.general, autoHide: { enabled: true, showOnChange: true, hideDelaySeconds: 0,
    showInCombat: false, showWeaponDrawn: false, showResourcesNotFull: false, showSneaking: false } };
  await act(async () => sendSettingsFile(JSON.stringify({ schemaVersion: 8, general, cluster: defaultSettings.cluster })));
  const sample = { ...mockStats, timedEffects: [] };
  await act(async () => window.updateStats?.(JSON.stringify(sample)));
  await act(async () => vi.advanceTimersByTimeAsync(5000));
  const hud = host.querySelector<HTMLElement>('.tw-hud-font-root')!;
  await act(async () => window.updateStats?.(JSON.stringify({ ...sample, defense: { ...sample.defense, armorRating: 1 } })));
  expect(hud.style.opacity).toBe('0');
  await act(async () => window.updateStats?.(JSON.stringify({ ...sample, offense: { ...sample.offense, rightHandDamage: 7 } })));
  expect(hud.style.opacity).toBe('1');
  await act(async () => panel.onUpdate('general.compactLayout', 'free'));
  expect(hud.style.opacity).toBe('0');
  await act(async () => panel.onUpdate('general.compactLayout', 'cluster'));
  expect(hud.style.opacity).toBe('0');
});

it('keeps the detached list in place on undo immediately after reversing its growth', async () => {
  await act(async () => sendMissingSettings());
  await act(async () => window.toggleSettings?.());
  await act(async () => panel.onUpdate('cluster.effectsPlacement', 'free'));
  await act(async () => panel.onUpdate('clusterLayouts.clusterEffects.dy', 150));
  const before = panel.settings.clusterLayouts.clusterEffects;
  expect(panel.settings.cluster).toMatchObject({ effectsPlacement: 'free', effectsGrowDirection: 'up' });
  expect(before?.dy).toBe(150);
  await act(async () => panel.onUpdate('cluster.effectsGrowDirection', 'down'));
  const after = panel.settings.clusterLayouts.clusterEffects;
  expect(panel.settings.cluster.effectsGrowDirection).toBe('down');
  expect(after).toBeDefined();
  expect(after).not.toEqual(before);
  await act(async () => { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true })); });
  expect(panel.settings.clusterLayouts.clusterEffects).toEqual(after);
});

it('blocks only onboarding writes after a late load failure until another file is adopted', async () => {
  const save = vi.fn();
  vi.stubGlobal('onSettingsChanged', save);
  const disk = { schemaVersion: 8, rev: 10, general: { compactLayout: 'free', onboardingSeen: false } };
  await act(async () => sendSettingsFile(JSON.stringify(disk)));
  await act(async () => vi.advanceTimersByTimeAsync(300));
  save.mockClear();
  await act(async () => window.showSettingsLoadFailure?.());
  await act(async () => window.toggleSettings?.());
  expect(panel.clusterNoticeVisible).toBe(true);
  expect(panel.settingsFileNotice).toBeNull();
  expect(panel.settings.general.onboardingSeen).toBe(false);
  const dismiss = Array.from(host.querySelectorAll('button')).find(button => /다시 보지 않기|show again/i.test(button.textContent ?? ''))!;
  await act(async () => dismiss.click());
  await act(async () => vi.advanceTimersByTimeAsync(300));
  expect(save).not.toHaveBeenCalled();
  await act(async () => panel.onUpdate('general.opacity', 71));
  await act(async () => vi.advanceTimersByTimeAsync(300));
  expect(JSON.parse(save.mock.lastCall![0]).general).toMatchObject({ opacity: 71, onboardingSeen: false });
  await act(async () => sendSettingsFile(JSON.stringify({ ...disk, rev: 30 })));
  await act(async () => vi.advanceTimersByTimeAsync(300));
  expect(JSON.parse(save.mock.lastCall![0]).general.onboardingSeen).toBe(true);
});

it('cancels an onboarding-only timer when reading fails after opening the panel', async () => {
  const save = vi.fn();
  vi.stubGlobal('onSettingsChanged', save);
  await act(async () => sendSettingsFile(JSON.stringify({ schemaVersion: 8, rev: 10, general: { compactLayout: 'cluster' } })));
  await act(async () => window.toggleSettings?.());
  expect(panel.settings.general.onboardingSeen).toBe(true);
  await act(async () => window.showSettingsLoadFailure?.());
  await act(async () => vi.advanceTimersByTimeAsync(300));
  expect(save).not.toHaveBeenCalled();
});

it('preserves undo across selecting the same compact layout and keeping the free HUD', async () => {
  await act(async () => sendSettingsFile(JSON.stringify({ schemaVersion: 7, rev: 10 })));
  await act(async () => window.toggleSettings?.());
  const x = panel.settings.itemLayouts['player.gold'].x;
  await act(async () => panel.onUpdate('itemLayouts.player.gold.x', x + 18));
  await act(async () => panel.onCompactLayoutChange?.('free'));
  await act(async () => panel.onClusterNotice?.('dismiss'));
  await act(async () => { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true })); });
  expect(panel.settings.itemLayouts['player.gold'].x).toBe(x);
});
