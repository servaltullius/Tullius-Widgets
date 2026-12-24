import { describe, expect, it, vi } from 'vitest';
import { defaultSettings } from '../data/defaultSettings';
import {
  mergeWithDefaults,
  warnFutureSettingsSchemaVersion,
} from './settingsSchema';

describe('settingsSchema', () => {
  it('uses an explicit preset version before inferring one from its layout mode', () => {
    const general = { compactLayout: 'cluster' };
    for (const schemaVersion of [0, 6, 7]) {
      const settings = mergeWithDefaults({ schemaVersion, general, clusterLayouts: { clusterMain: { dx: 112 } } }, { preset: true });
      expect(settings.general.compactLayout).toBe('free');
      expect(settings.clusterLayouts).toEqual({});
    }
    expect(mergeWithDefaults({ general }, { preset: true }).general.compactLayout).toBe('cluster');
    expect(mergeWithDefaults({ schemaVersion: 8, general }, { preset: true }).general.compactLayout).toBe('cluster');
    expect(mergeWithDefaults({ general: {} }, { preset: true }).general.compactLayout).toBe('free');
  });

  it.each([[true, false], [false, true], [true, true], [false, false]])(
    'migrates legacy combatOnly=%s and showOnChangeOnly=%s when autoHide is absent',
    (combatOnly, showOnChangeOnly) => {
      const merged = mergeWithDefaults({ schemaVersion: 7, general: { combatOnly, showOnChangeOnly } });
      expect(merged.general.combatOnly).toBe(false);
      expect(merged.general.showOnChangeOnly).toBe(false);
      expect(merged.general.autoHide).toEqual(combatOnly || showOnChangeOnly ? {
        enabled: true,
        showInCombat: combatOnly,
        showWeaponDrawn: false,
        showSneaking: false,
        showResourcesNotFull: false,
        showOnChange: showOnChangeOnly,
        hideDelaySeconds: 0,
      } : defaultSettings.general.autoHide);
    },
  );

  it('uses the new fields even without a schema version and validates partial settings', () => {
    const merged = mergeWithDefaults({ general: {
      combatOnly: true,
      showOnChangeOnly: true,
      autoHide: { enabled: false, showInCombat: 'false', showWeaponDrawn: false, showSneaking: true, hideDelaySeconds: 12.8 },
      freeCameraDisplay: 'vitals',
    } });
    expect(merged.general).toMatchObject({
      combatOnly: false,
      showOnChangeOnly: false,
      autoHide: { ...defaultSettings.general.autoHide, showWeaponDrawn: false, showSneaking: true, hideDelaySeconds: 12 },
      freeCameraDisplay: 'vitals',
    });
  });

  it.each([{ autoHide: null }, { autoHide: 'on' }, { autoHide: [] }, { autoHide: undefined }])('ignores legacy flags when the new key exists with value $autoHide', ({ autoHide }) => {
    const merged = mergeWithDefaults({ general: { autoHide, combatOnly: true, showOnChangeOnly: true, freeCameraDisplay: 'invalid' } });
    expect(merged.general).toMatchObject({ combatOnly: false, showOnChangeOnly: false, autoHide: defaultSettings.general.autoHide, freeCameraDisplay: 'hide' });
  });

  it.each([[-2, 0], [31, 30], ['25', 3]])('validates hide delay %s as %s', (hideDelaySeconds, expected) => {
    expect(mergeWithDefaults({ general: { autoHide: { hideDelaySeconds } } }).general.autoHide.hideDelaySeconds).toBe(expected);
  });

  it('preserves valid user font names and defaults invalid or missing names to empty', () => {
    const merge = (general: Record<string, unknown>) => mergeWithDefaults({ schemaVersion: 7, general });
    expect(merge({ userFont: "King's 글꼴 👑" }).general.userFont).toBe("King's 글꼴 👑");
    expect(merge({ userFont: '가'.repeat(64) }).general.userFont).toBe('가'.repeat(64));
    for (const userFont of [42, null, {}, 'bad/path', ' bad', '가'.repeat(65)]) {
      expect(merge({ userFont }).general.userFont).toBe('');
    }
    expect(merge({ userFont: '' }).general.userFont).toBe('');
    expect(merge({}).general.userFont).toBe('');
  });

  it('defaults new installs to the compact HUD and keeps older saves on classic', () => {
    expect(defaultSettings.general.hudStyle).toBe('compact');
    expect(mergeWithDefaults({ schemaVersion: 7 }).general.hudStyle).toBe('compact');
    expect(mergeWithDefaults({ schemaVersion: 6, general: { opacity: 80 } }).general.hudStyle).toBe('classic');
    expect(mergeWithDefaults({ schemaVersion: 6 }).general.hudStyle).toBe('classic');
    expect(mergeWithDefaults({ general: { opacity: 80 } }).general.hudStyle).toBe('classic');
    expect(mergeWithDefaults({ schemaVersion: 6, general: { hudStyle: 'compact' } }).general.hudStyle).toBe('compact');
    expect(mergeWithDefaults({ schemaVersion: 7, general: { hudStyle: 'classic' } }).general.hudStyle).toBe('classic');
    expect(mergeWithDefaults({ schemaVersion: 7, general: { hudStyle: 'bogus' } }).general.hudStyle).toBe('compact');
  });

  it('reads the timed-effect filters and drops unknown values', () => {
    expect(mergeWithDefaults({ schemaVersion: 7, timedEffects: { filter: 'debuffs', hideLongerThanMin: 60 } }).timedEffects)
      .toMatchObject({ filter: 'debuffs', hideLongerThanMin: 60 });
    expect(mergeWithDefaults({ schemaVersion: 7, timedEffects: { filter: 'odd', hideLongerThanMin: 7 } }).timedEffects)
      .toMatchObject({ filter: 'all', hideLongerThanMin: 0 });
  });

  it('keeps valid hotkeys and repairs invalid or clashing ones', () => {
    expect(mergeWithDefaults({ schemaVersion: 7 }).general).toMatchObject({ settingsHotkey: 0xD2, visibilityHotkey: 0x57 });
    expect(mergeWithDefaults({ schemaVersion: 7, general: { settingsHotkey: 0xC7, visibilityHotkey: 0xCF } }).general)
      .toMatchObject({ settingsHotkey: 0xC7, visibilityHotkey: 0xCF });
    expect(mergeWithDefaults({ schemaVersion: 7, general: { settingsHotkey: 1, visibilityHotkey: 0xD2 } }).general)
      .toMatchObject({ settingsHotkey: 0xD2, visibilityHotkey: 0x57 });
  });

  it('keeps pre-compact defaults for fields missing from older saves', () => {
    const legacy = mergeWithDefaults({ schemaVersion: 6, general: { opacity: 80 } });
    expect(legacy.resistances.disease).toBe(false);
    expect(legacy.equipped.voice).toBe(false);
    expect(legacy.time.gameDisplay).toBe('dateTime');
    expect(legacy.time.realDisplay).toBe('dateTime');
    expect(legacy.time.weather).toBe(false);
    expect(legacy.equipped.potion).toBe(false);

    const fresh = mergeWithDefaults({ schemaVersion: 7 });
    expect(fresh.resistances.disease).toBe(false);
    expect(fresh.equipped.voice).toBe(false);
    expect(fresh.equipped.nameDisplay).toBe('always');
    expect(fresh.time.gameDisplay).toBe('timeOnly');
    expect(fresh.time.weather).toBe(false);
    expect(fresh.equipped.potion).toBe(false);
    expect(fresh.offense.rightHandDamage).toBe(true);
  });

  it("leaves the game's bars alone unless a save says otherwise", () => {
    const hides = (general: object) => mergeWithDefaults({ schemaVersion: 8, general }).general.hideGameBars;
    expect(defaultSettings.general.hideGameBars).toBe(false);
    expect(hides({})).toBe(false);
    expect(hides({ hideGameBars: 'yes' })).toBe(false);
    expect(hides({ hideGameBars: true })).toBe(true);
  });

  it('keeps the standard cluster shape for saves without one and round-trips the shield through a layout slot', () => {
    const general = { hudStyle: 'compact', compactLayout: 'cluster' };
    const saved = (cluster: object) => mergeWithDefaults({ schemaVersion: 8, general, cluster }, { preset: true });
    expect(saved({}).cluster).toMatchObject({ shape: 'standard', shieldResources: true, conditions: true });
    expect(saved({ conditions: false }).cluster.conditions).toBe(false);
    expect(saved({ shape: 'round', shieldResources: 'no' }).cluster).toMatchObject({ shape: 'standard', shieldResources: true });
    const shield = saved({ shape: 'shield', shieldResources: false });
    expect(shield.cluster).toMatchObject({ shape: 'shield', shieldResources: false });
    expect({ ...shield, cluster: { ...shield.cluster, shape: 'standard', shieldResources: true } }).toEqual(saved({}));
    const slot = { savedAt: 1, hudStyle: 'compact', compactLayout: 'cluster', cluster: shield.cluster, clusterLayouts: {} };
    expect(mergeWithDefaults({ schemaVersion: 8, general, layoutSlots: [slot] }, { preset: true }).layoutSlots[0])
      .toMatchObject({ cluster: { shape: 'shield', shieldResources: false } });
  });
  it('defaults equipment names to on-change in a v8 cluster and respects explicit choices', () => {
    const merged = (compactLayout: string, nameDisplay?: string) => mergeWithDefaults({
      schemaVersion: 8, general: { compactLayout }, equipped: { nameDisplay },
    }).equipped.nameDisplay;
    expect(merged('cluster')).toBe('onChange');
    expect(merged('free')).toBe('always');
    expect(merged('cluster', 'always')).toBe('always');
    expect(merged('cluster', 'never')).toBe('never');
  });

  it('keeps up to three valid layout slots and drops broken ones', () => {
    const merged = mergeWithDefaults({
      schemaVersion: 7,
      layoutSlots: [
        { savedAt: 5, hudStyle: 'classic', compactAnchor: 'topLeft', size: 'large', itemLayouts: { 'player.gold': { visible: true, x: 1, y: 2, scale: 1 } } },
        'junk',
        { savedAt: 9, hudStyle: 'compact', itemLayouts: {} },
        { savedAt: 1, hudStyle: 'compact', itemLayouts: { 'player.gold': { visible: true, x: 1, y: 2, scale: 1 } } },
      ],
    });
    expect(merged.layoutSlots).toHaveLength(3);
    expect(merged.layoutSlots[0]).toMatchObject({ savedAt: 5, hudStyle: 'classic', compactAnchor: 'topLeft', size: 'large' });
    expect(merged.layoutSlots[1]).toBeNull();
    expect(merged.layoutSlots[2]).toBeNull();
    expect(mergeWithDefaults({ schemaVersion: 7 }).layoutSlots).toEqual([null, null, null]);
  });

  it('reads the effect list direction, defaulting to down, and keeps it with layout slots', () => {
    expect(mergeWithDefaults({ schemaVersion: 7 }).timedEffects.growDirection).toBe('down');
    expect(mergeWithDefaults({ schemaVersion: 7, timedEffects: { growDirection: 'up' } }).timedEffects.growDirection).toBe('up');
    expect(mergeWithDefaults({ schemaVersion: 7, timedEffects: { growDirection: 'sideways' } }).timedEffects.growDirection).toBe('down');

    const merged = mergeWithDefaults({
      schemaVersion: 7,
      layoutSlots: [
        { savedAt: 5, hudStyle: 'compact', effectsGrowDirection: 'up', itemLayouts: { 'player.gold': { visible: true, x: 1, y: 2, scale: 1 } } },
        { savedAt: 6, hudStyle: 'compact', effectsGrowDirection: 'sideways', itemLayouts: { 'player.gold': { visible: true, x: 1, y: 2, scale: 1 } } },
      ],
    });
    expect(merged.layoutSlots[0]?.effectsGrowDirection).toBe('up');
    expect(merged.layoutSlots[1]?.effectsGrowDirection).toBeUndefined();
  });

  it('uses standard icons without badges for fresh schema v6 settings', () => {
    const merged = mergeWithDefaults({
      schemaVersion: 6,
    });

    expect(defaultSettings.general.iconTheme).toBe('standard');
    expect(defaultSettings.general.showIconBadges).toBe(false);
    expect(merged.general.iconTheme).toBe('standard');
    expect(merged.general.showIconBadges).toBe(false);
  });

  it('preserves the legacy Dororong appearance for schema v5 settings', () => {
    const merged = mergeWithDefaults({
      schemaVersion: 5,
      general: {
        opacity: 80,
      },
    });

    expect(merged.general.iconTheme).toBe('dororong');
    expect(merged.general.showIconBadges).toBe(true);
  });

  it('honors explicit icon presentation fields in imported legacy payloads', () => {
    const merged = mergeWithDefaults({
      schemaVersion: 5,
      general: {
        iconTheme: 'standard',
        showIconBadges: false,
      },
    });

    expect(merged.general.iconTheme).toBe('standard');
    expect(merged.general.showIconBadges).toBe(false);
  });

  it('defaults the standalone level widget off for fresh stage 2 installs', () => {
    const merged = mergeWithDefaults({
      schemaVersion: 4,
    });

    expect(defaultSettings.playerInfo.level).toBe(false);
    expect(merged.playerInfo.level).toBe(false);
  });

  it('preserves standalone level visibility for legacy payloads without explicit level flags', () => {
    const merged = mergeWithDefaults({
      schemaVersion: 3,
      playerInfo: {
        gold: false,
      },
    }, {
      allowLegacyStandaloneLevelFallback: true,
    });

    expect(merged.playerInfo.level).toBe(true);
  });

  it('keeps standalone level off for schema-less partial payloads by default', () => {
    const merged = mergeWithDefaults({
      playerInfo: {
        gold: false,
      },
    });

    expect(merged.playerInfo.level).toBe(false);
  });

  it('keeps standalone level hidden for legacy payloads that explicitly disable it', () => {
    const merged = mergeWithDefaults({
      schemaVersion: 3,
      playerInfo: {
        level: false,
      },
    }, {
      allowLegacyStandaloneLevelFallback: true,
    });

    expect(merged.playerInfo.level).toBe(false);
  });

  it('preserves standalone level visibility for invalid-schema legacy imports when fallback is allowed', () => {
    const merged = mergeWithDefaults({
      schemaVersion: 'invalid',
      playerInfo: {
        gold: false,
      },
    }, {
      allowLegacyStandaloneLevelFallback: true,
    });

    expect(merged.playerInfo.level).toBe(true);
  });

  it('prefers canonical item visibility when legacy player level flags conflict', () => {
    const merged = mergeWithDefaults({
      schemaVersion: 3,
      playerInfo: {
        level: true,
      },
      itemLayouts: {
        'player.level': { visible: false, x: 120, y: 240, scale: 1.1 },
      },
    }, {
      allowLegacyStandaloneLevelFallback: true,
    });

    expect(merged.playerInfo.level).toBe(false);
    expect(merged.itemLayouts['player.level']).toMatchObject({
      visible: false,
    });
  });

  it('preserves valid display-mode enum values', () => {
    const merged = mergeWithDefaults({
      timedEffects: {
        listLayout: 'horizontal',
      },
      playerInfo: {
        carryWeightDisplay: 'meterOnly',
      },
      resistances: {
        displayMode: 'rawOnly',
      },
      time: {
        gameDisplay: 'timeOnly',
        realDisplay: 'timeOnly',
      },
    });

    expect(merged.timedEffects).toMatchObject({
      listLayout: 'horizontal',
    });
    expect(merged.playerInfo).toMatchObject({
      carryWeightDisplay: 'meterOnly',
    });
    expect(merged.resistances).toMatchObject({
      displayMode: 'rawOnly',
    });
    expect(merged.time).toMatchObject({
      gameDisplay: 'timeOnly',
      realDisplay: 'timeOnly',
    });
  });

  it('falls back to defaults for invalid display-mode enum values', () => {
    const merged = mergeWithDefaults({
      timedEffects: {
        listLayout: 'grid',
      },
      playerInfo: {
        carryWeightDisplay: 'percentOnly',
      },
      resistances: {
        displayMode: 'effectiveAndRaw',
      },
      time: {
        gameDisplay: 'clockOnly',
        realDisplay: 123,
      },
    });

    expect(merged.timedEffects).toMatchObject({
      listLayout: 'vertical',
    });
    expect(merged.playerInfo).toMatchObject({
      carryWeightDisplay: 'combined',
    });
    expect(merged.resistances).toMatchObject({
      displayMode: 'both',
    });
    expect(merged.time).toMatchObject({
      gameDisplay: 'dateTime',
      realDisplay: 'dateTime',
    });
  });

  it('merges older payloads safely when display-mode fields are missing', () => {
    const merged = mergeWithDefaults({
      timedEffects: {
        enabled: false,
      },
      playerInfo: {
        carryWeight: false,
      },
      resistances: {
        fire: false,
      },
      time: {
        gameDateTime: false,
        realDateTime: false,
      },
    });

    expect(merged.timedEffects).toMatchObject({
      enabled: false,
      listLayout: 'vertical',
    });
    expect(merged.playerInfo).toMatchObject({
      carryWeight: false,
      carryWeightDisplay: 'combined',
    });
    expect(merged.resistances).toMatchObject({
      fire: false,
      displayMode: 'both',
    });
    expect(merged.time).toMatchObject({
      gameDateTime: false,
      gameDisplay: 'dateTime',
      realDateTime: false,
      realDisplay: 'dateTime',
    });
  });

  it('merges equipped.voice safely and defaults it to false when missing', () => {
    const merged = mergeWithDefaults({
      equipped: {
        rightHand: false,
        voice: true,
      },
    });

    const fallbackMerged = mergeWithDefaults({
      equipped: {
        leftHand: false,
      },
    });

    expect(merged.equipped).toMatchObject({
      rightHand: false,
      leftHand: true,
      voice: true,
    });
    expect(fallbackMerged.equipped).toMatchObject({
      leftHand: false,
      voice: false,
    });
  });

  it('drops invalid positions while preserving valid widget coordinates', () => {
    const merged = mergeWithDefaults({
      positions: {
        playerInfo: { x: 120, y: 240 },
        brokenA: { x: 'bad', y: 10 },
        brokenB: 10,
      },
    });

    expect(merged.positions).toEqual({
      playerInfo: { x: 120, y: 240 },
    });
  });

  it('accepts finite positive group scales while dropping invalid values', () => {
    const merged = mergeWithDefaults({
      groupScales: {
        playerInfo: 1.25,
        offense: 2,
        unknownGroup: 1.75,
        zero: 0,
        negative: -1,
        infinite: Infinity,
        nan: Number.NaN,
        text: 'bad',
      },
    });

    expect(merged.groupScales).toEqual({
      playerInfo: 1.25,
      offense: 2,
      unknownGroup: 1.75,
    });
  });

  it('accepts schema v2 item layouts while dropping invalid entries', () => {
    const merged = mergeWithDefaults({
      schemaVersion: 2,
      itemLayouts: {
        'player.level': { visible: true, x: 120, y: 240, scale: 1.4 },
        'time.real': { visible: false, x: 640, y: 40, scale: 0.9, locked: true, zIndex: 21 },
        brokenScale: { visible: true, x: 0, y: 0, scale: 0 },
        brokenShape: 10,
      },
    });

    expect(merged.itemLayouts).toEqual({
      'player.level': { visible: true, x: 120, y: 240, scale: 1.4, locked: false, zIndex: 1 },
      'time.real': { visible: false, x: 640, y: 40, scale: 0.9, locked: true, zIndex: 21 },
    });
  });

  it('preserves valid viewport metadata on canonical item layouts', () => {
    const merged = mergeWithDefaults({
      schemaVersion: 5,
      itemLayouts: {
        'player.level': {
          visible: true,
          x: 120,
          y: 240,
          scale: 1.4,
          viewportWidth: 1920,
          viewportHeight: 1080,
        },
        'time.real': {
          visible: false,
          x: 640,
          y: 40,
          scale: 0.9,
          locked: true,
          zIndex: 21,
          viewportWidth: Number.NaN,
          viewportHeight: 0,
        },
      },
    });

    expect(merged.itemLayouts['player.level']).toEqual({
      visible: true,
      x: 120,
      y: 240,
      scale: 1.4,
      locked: false,
      zIndex: 1,
      viewportWidth: 1920,
      viewportHeight: 1080,
    });
    expect(merged.itemLayouts['time.real']).toEqual({
      visible: false,
      x: 640,
      y: 40,
      scale: 0.9,
      locked: true,
      zIndex: 21,
    });
  });

  it('keeps legacy layout fields readable when schema v1 payload has no item layouts', () => {
    const merged = mergeWithDefaults({
      schemaVersion: 1,
      positions: {
        playerInfo: { x: 120, y: 240 },
      },
      layouts: {
        offense: 'horizontal',
        broken: 'diagonal',
      },
      groupScales: {
        playerInfo: 1.25,
        broken: 0,
      },
    });

    expect(merged.positions).toEqual({
      playerInfo: { x: 120, y: 240 },
    });
    expect(merged.layouts).toEqual({
      offense: 'horizontal',
    });
    expect(merged.groupScales).toEqual({
      playerInfo: 1.25,
    });
    expect(merged.itemLayouts).toEqual({});
  });

  it('treats missing group scales as optional schema v1 data', () => {
    const merged = mergeWithDefaults({
      general: {
        opacity: 55,
      },
    });

    expect(merged.groupScales).toEqual({});
    expect(merged.itemLayouts).toEqual({});
    expect(merged.general.opacity).toBe(55);
  });

  it('preserves custom language codes for external localization packs', () => {
    const merged = mergeWithDefaults({
      general: {
        language: 'fr',
      },
    });

    expect(merged.general.language).toBe('fr');
  });

  it('merges font presets independently from language and falls back invalid values', () => {
    const validMerged = mergeWithDefaults({
      general: {
        language: 'fr',
        fontPreset: 'readable',
      },
    });
    const invalidMerged = mergeWithDefaults({
      general: {
        fontPreset: 'unsupported-preset',
      },
    });

    expect(validMerged.general.language).toBe('fr');
    expect((validMerged.general as Record<string, unknown>).fontPreset).toBe('readable');
    expect((invalidMerged.general as Record<string, unknown>).fontPreset).toBe('default');
  });

  it('warns only once for future schema version payloads', () => {
    const warnedFutureSettingsSchemaRef = { current: false };
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

    warnFutureSettingsSchemaVersion({ schemaVersion: 99 }, warnedFutureSettingsSchemaRef);
    warnFutureSettingsSchemaVersion({ schemaVersion: 100 }, warnedFutureSettingsSchemaRef);

    expect(warnSpy).toHaveBeenCalledTimes(1);
  });
});
