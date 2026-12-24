import { describe, expect, it } from 'vitest';
import { defaultSettings } from '../data/defaultSettings';
import type { WidgetSettings } from '../types/settings';
import { ownBars, ownBarPaths, replacedGameBars } from './gameBars';

function settingsWith(change: (settings: WidgetSettings) => void): WidgetSettings {
  const settings = structuredClone(defaultSettings);
  change(settings);
  return settings;
}

const ALL = ['health', 'magicka', 'stamina'];

describe('ownBars', () => {
  it('follows the switches of the layout in use', () => {
    expect(ownBars(defaultSettings)).toEqual([]);
    expect(ownBars(settingsWith(s => { s.cluster.parts.magicka = true; }))).toEqual(['magicka']);
    // The shield has one switch for its rim and leaves the bars' own alone.
    expect(ownBars(settingsWith(s => { s.cluster.shape = 'shield'; }))).toEqual(ALL);
    expect(ownBars(settingsWith(s => { s.cluster.shape = 'shield'; s.cluster.shieldResources = false; s.cluster.parts.health = true; }))).toEqual([]);
    expect(ownBars(settingsWith(s => { s.general.compactLayout = 'free'; s.cluster.parts.health = true; s.playerInfo.stamina = true; }))).toEqual(['stamina']);
    expect(ownBars(settingsWith(s => {
      s.general.hudStyle = 'classic';
      s.playerInfo.health = true;
      s.itemLayouts['player.health'] = { visible: false, x: 0, y: 0, scale: 1, locked: false, zIndex: 0 };
      s.itemLayouts['player.magicka'] = { visible: true, x: 0, y: 0, scale: 1, locked: false, zIndex: 0 };
    }))).toEqual(['magicka']);
  });

  it('names a switch for each bar the layout can turn on', () => {
    expect(ownBarPaths(defaultSettings)).toEqual(['cluster.parts.health', 'cluster.parts.magicka', 'cluster.parts.stamina']);
    expect(ownBarPaths(settingsWith(s => { s.cluster.shape = 'shield'; }))).toEqual(['cluster.shieldResources']);
    expect(ownBarPaths(settingsWith(s => { s.general.compactLayout = 'free'; })))
      .toEqual(['itemLayouts.player.health.visible', 'itemLayouts.player.magicka.visible', 'itemLayouts.player.stamina.visible']);
  });
});

describe('replacedGameBars', () => {
  const barsOn = settingsWith(s => { s.general.hideGameBars = true; s.cluster.parts.health = true; s.cluster.parts.stamina = true; });

  it('hides nothing of the game unless asked to', () => {
    expect(replacedGameBars(settingsWith(s => { s.cluster.parts.health = true; }), true)).toBe('');
  });

  it("names only the bars this mod draws, so the game's other bars stay", () => {
    expect(replacedGameBars(barsOn, true)).toBe('health,stamina');
  });

  it('gives the bars back while the widgets are off', () => {
    expect(replacedGameBars(barsOn, false)).toBe('');
  });

  it('keeps them hidden while auto-hide waits, or each hit would show both for a moment', () => {
    expect(replacedGameBars({ ...barsOn, general: { ...barsOn.general, autoHide: { ...barsOn.general.autoHide, enabled: true } } }, true)).toBe('health,stamina');
  });
});
