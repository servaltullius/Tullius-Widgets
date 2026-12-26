// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { defaultSettings } from './data/defaultSettings';
import { createStatsPayload } from './test-fixtures/bridgePayloads';
import { sendSettingsFile } from './test-fixtures/settingsState';

// The plugin adds its functions to the page once the page has loaded, and none of them says
// "this is the game" while the scripts start. These tests begin the same way.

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

const LAYOUTS = {
  cluster: { general: { hudStyle: 'compact', compactLayout: 'cluster' } },
  shield: { general: { hudStyle: 'compact', compactLayout: 'cluster' }, cluster: { ...defaultSettings.cluster, shape: 'shield' } },
  free: { general: { hudStyle: 'compact', compactLayout: 'free' } },
};
const QUIET = { enabled: true, showOnChange: true, hideDelaySeconds: 0,
  showInCombat: false, showWeaponDrawn: false, showResourcesNotFull: false, showSneaking: false };
const GOLD = [0, 1, 300, 12499, 12500, 12501, 200000];

// Free placement draws a change one timer after the value itself.
const settle = () => act(async () => vi.advanceTimersByTimeAsync(20));
let seq = 0;
const send = async (gold: number, rightHand: string, gameLoad = 1, state: object = {}) => {
  const sample = createStatsPayload({ seq: ++seq, gameLoad, ...state });
  await act(async () => window.updateStats?.(JSON.stringify({
    ...sample,
    playerInfo: { ...(sample.playerInfo as object), gold },
    equipped: { ...(sample.equipped as object), rightHand, rightHandKind: 'sword' },
  })));
  await settle();
};
const settings = async (layout: keyof typeof LAYOUTS, general: object = {}) => {
  const base = LAYOUTS[layout];
  await act(async () => sendSettingsFile(JSON.stringify({ schemaVersion: 8, equipped: { nameDisplay: 'onChange' }, ...base,
    general: { onboardingSeen: true, language: 'ko', ...base.general, ...general } })));
  await settle();
};
const widgets = () => host.querySelectorAll('[data-widget-item-id]').length;
const changes = () => [...host.querySelectorAll('.cluster-delta, [data-compact-delta]')].map(e => e.textContent);

describe.each(Object.keys(LAYOUTS) as Array<keyof typeof LAYOUTS>)('the first stats of the game in the %s layout', layout => {
  it('are a starting point, whatever they are, and only what follows is a change', async () => {
    for (const gold of GOLD) {
      await act(async () => root.unmount());
      root = createRoot(host);
      await act(async () => root.render(<App />));
      await settings(layout);
      expect(widgets(), 'nothing is drawn before the game has sent a value').toBe(0);

      await send(gold, 'Iron Sword');
      expect(widgets()).toBeGreaterThan(0);
      expect(changes(), `first gold ${gold}`).toEqual([]);

      await send(gold + 50, 'Iron Sword');
      expect(changes(), `gold ${gold} to ${gold + 50}`).toEqual(['+50']);
    }
  });

  it('do not wake a HUD that shows itself on a change', async () => {
    const hud = host.querySelector<HTMLElement>('.tw-hud-font-root')!;
    await settings(layout, { autoHide: QUIET });
    await send(300, 'Iron Sword');
    expect(hud.style.opacity).toBe('0');
    await send(350, 'Iron Sword');
    expect(hud.style.opacity).toBe('1');
  });

  it('name no slot until what it holds changes', async () => {
    await settings(layout);
    await send(300, 'Iron Sword');
    expect(host.textContent).not.toContain('Iron Sword');
    await send(300, 'Steel Axe');
    expect(host.textContent).toContain('Steel Axe');
  });

  it('start over when another game is loaded, with what the last one still showed gone', async () => {
    await settings(layout);
    await send(5000, 'Iron Sword');
    await send(5050, 'Steel Axe');
    expect(changes()).toEqual(['+50']);
    expect(host.textContent).toContain('Steel Axe');

    await send(0, 'Iron Sword', 2);
    expect(widgets()).toBeGreaterThan(0);
    expect(changes()).toEqual([]);
    expect(host.textContent).not.toContain('Iron Sword');
    await send(50, 'Steel Axe', 2);
    expect(changes()).toEqual(['+50']);
    expect(host.textContent).toContain('Steel Axe');
  });

  it('show the change that follows, also when the last game was left in a fight', async () => {
    await settings(layout);
    await send(5000, 'Iron Sword', 1, { weaponDrawn: true, isInCombat: true });
    await send(0, 'Iron Sword', 2);
    await send(50, 'Iron Sword', 2);
    expect(changes()).toEqual(['+50']);
  });

  it('of another game do not wake a HUD that shows itself on a change', async () => {
    const hud = host.querySelector<HTMLElement>('.tw-hud-font-root')!;
    await settings(layout, { autoHide: QUIET });
    await send(5000, 'Iron Sword');
    await send(0, 'Steel Axe', 2);
    expect(hud.style.opacity).toBe('0');
    await send(50, 'Steel Axe', 2);
    expect(hud.style.opacity).toBe('1');
  });
});
