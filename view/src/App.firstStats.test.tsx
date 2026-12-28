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
const settings = async (layout: keyof typeof LAYOUTS, general: object = {}, rest: object = {}) => {
  const base = LAYOUTS[layout];
  await act(async () => sendSettingsFile(JSON.stringify({ schemaVersion: 8, equipped: { nameDisplay: 'onChange' }, ...base, ...rest,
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

describe.each(['classic', 'cluster', 'shield', 'free'] as const)('the values of a game that was left in the %s layout', layout => {
  const use = (general: object = {}, rest: object = {}) => layout === 'classic'
    ? settings('free', { hudStyle: 'classic', ...general }, rest)
    : settings(layout, general, rest);
  // The game may draw its next frame before React gets to run again, so what counts is what the call leaves behind.
  const clearStats = async () => {
    let left = -1;
    await act(async () => {
      window.clearStats?.();
      left = widgets();
    });
    return left;
  };

  it('are off the page before the call that clears them returns, and stay off until the next game speaks', async () => {
    await use();
    for (const [index, gold] of GOLD.entries()) {
      await send(gold + 50, 'Steel Axe', index + 1, index % 2 ? { weaponDrawn: true, isInCombat: true } : {});
      expect(widgets()).toBeGreaterThan(0);

      expect(await clearStats(), `after gold ${gold + 50}`).toBe(0);
      await act(async () => vi.advanceTimersByTimeAsync(10_000));
      await use();
      expect(widgets(), 'settings that arrive with a load bring nothing back').toBe(0);

      await send(gold, 'Iron Sword', index + 2);
      expect(widgets()).toBeGreaterThan(0);
      expect(changes()).toEqual([]);
    }
  });

  it("do not decide whether the game's own bars are shown: they are gone before any game speaks, and stay so through the next load", async () => {
    const report = vi.fn();
    vi.stubGlobal('onGameBarsReplaced', report);
    // The shield has its bars on from the start.
    const bars = { cluster: { cluster: { parts: { health: true } } }, shield: {}, free: { playerInfo: { health: true } }, classic: { playerInfo: { health: true } } }[layout];
    await use({ hideGameBars: true }, bars);
    expect(report.mock.lastCall?.[0]).toContain('health');
    report.mockClear();
    await send(5000, 'Iron Sword');
    await clearStats();
    await use({ hideGameBars: true }, bars);
    await send(0, 'Iron Sword', 2);
    expect(report).not.toHaveBeenCalled();
  });
});

// Prisma UI puts them on the page when it has finished loading. The settings are sent once the DOM is ready, 1.7 s earlier in one game.
describe("the plugin's functions that come onto the page after the settings", () => {
  it.each([0, 90, 1700, 60_000])("still hear once which of the game's bars the widgets stand in for, %i ms later", async late => {
    await settings('shield', { hideGameBars: false });
    await settings('shield', { hideGameBars: true });
    await act(async () => vi.advanceTimersByTimeAsync(late));
    const report = vi.fn();
    vi.stubGlobal('onGameBarsReplaced', report);
    await act(async () => vi.advanceTimersByTimeAsync(100));
    expect(report.mock.calls).toEqual([['health,magicka,stamina']]);

    await act(async () => vi.advanceTimersByTimeAsync(5_000));
    await act(async () => window.toggleWidgetsVisibility?.());
    expect(report.mock.calls).toEqual([['health,magicka,stamina'], ['']]);
  });

  it('hear it no later than the widgets are drawn, also when the first stats come right behind them', async () => {
    await settings('shield', { hideGameBars: true });
    await act(async () => vi.advanceTimersByTimeAsync(5));
    const report = vi.fn();
    vi.stubGlobal('onGameBarsReplaced', report);
    await send(300, 'Iron Sword');
    expect(widgets()).toBeGreaterThan(0);
    expect(report.mock.calls).toEqual([['health,magicka,stamina']]);
  });
});
