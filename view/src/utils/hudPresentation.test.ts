import { describe, expect, it } from 'vitest';
import { defaultSettings } from '../data/defaultSettings';
import { mockStats } from '../data/mockStats';
import { resolveWidgetItemLayouts } from '../hooks/useWidgetItemLayouts';
import {
  buildItemChangeSignatures,
  getVisibleHudItemIds,
  hasChangeDrivenItems,
  getRuntimeWarningText,
  getSettingsSyncWarningText,
  resolveExperienceProgress,
  buildClassicEquipDetail,
  formatThousands,
  getCompactEffectRowLimit,
  getEffectListTopLimit,
  getHandItemName,
} from './hudPresentation';
import { EQUIPPED_ITEM_KINDS, type CombatStats, type PlayerInfo } from '../types/stats';
import type { WidgetSettings } from '../types/settings';

function cloneSettings(): WidgetSettings {
  return structuredClone(defaultSettings);
}

function cloneStats(): CombatStats {
  return structuredClone(mockStats);
}

function getItemSignatureText(...args: Parameters<typeof buildItemChangeSignatures>): string {
  return Object.values(buildItemChangeSignatures(...args)).join('|');
}

describe('hudPresentation', () => {
  it('summarises charge, poison and ammo for the classic equipment cards', () => {
    const stats = structuredClone(mockStats);
    stats.equipped.rightHandKind = 'bow';
    stats.equipped.rightHandChargePct = 64.4;
    stats.equipped.rightHandPoisonCount = 3;
    stats.equipped.ammoCount = 1200;
    expect(buildClassicEquipDetail(stats, 'right', 'ko')).toBe('충전 64% · 독 3회 · 탄약 1,200');
    stats.equipped.leftHandKind = 'sword';
    stats.equipped.leftHandChargePct = null;
    stats.equipped.leftHandPoisonCount = 0;
    expect(buildClassicEquipDetail(stats, 'left', 'ko')).toBeUndefined();
  });

  it('has words for every item the game has no name for, and only for those', () => {
    const stats = cloneStats();
    for (const lang of ['ko', 'en'] as const) {
      for (const kind of EQUIPPED_ITEM_KINDS) {
        Object.assign(stats.equipped, { rightHand: '', rightHandKind: kind, leftHand: 'Iron Dagger', leftHandKind: kind });
        expect(getHandItemName(stats, 'rightHand', lang) === '', kind).toBe(kind === 'empty');
        expect(getHandItemName(stats, 'leftHand', lang), kind).toBe('Iron Dagger');
      }
    }
  });

  it('counts bare hands as a change from an empty hand, though neither has a name', () => {
    for (const hand of ['rightHand', 'leftHand'] as const) {
      const stats = cloneStats();
      const signature = () => buildItemChangeSignatures(stats, {}, new Set([`equipped.${hand}`]))[`equipped.${hand}`];
      Object.assign(stats.equipped, { [hand]: '', [`${hand}Kind`]: 'empty' });
      const before = signature();
      expect(signature()).toBe(before);
      Object.assign(stats.equipped, { [`${hand}Kind`]: 'unarmed' });
      expect(signature()).not.toBe(before);
    }
  });

  it('stops the compact effect list above the resource bars', () => {
    // Default bottom-left list at y=790 on 1080p: rows down to ~983, minus one for "+N".
    expect(getCompactEffectRowLimit({ y: 790, scale: 1, viewportHeight: 1080 }, 'vertical', 1080)).toBe(7);
    expect(getCompactEffectRowLimit({ y: 790, scale: 1, viewportHeight: 1080 }, 'horizontal', 1080)).toBe(14);
    // Top-corner lists have plenty of room.
    expect(getCompactEffectRowLimit({ y: 80, scale: 1, viewportHeight: 1080 }, 'vertical', 1080)).toBeGreaterThan(12);
    // Placed inside the bar zone: use the screen edge, but always keep one row.
    expect(getCompactEffectRowLimit({ y: 1060, scale: 1, viewportHeight: 1080 }, 'vertical', 1080)).toBe(1);
    expect(getCompactEffectRowLimit(undefined, 'vertical', 1080)).toBe(Number.POSITIVE_INFINITY);
  });

  it('lets a list growing up use the room above its bottom edge, below the compass row', () => {
    // Default grow-up spot just above the bars: rows up to the compass row (72px at 1080p), minus "+N".
    expect(getCompactEffectRowLimit({ y: 975, scale: 1, viewportHeight: 1080 }, 'vertical', 1080, 'up')).toBe(36);
    expect(getCompactEffectRowLimit({ y: 975, scale: 2, viewportHeight: 2160 }, 'horizontal', 2160, 'up')).toBe(32);
    // A top-corner cluster puts the list's bottom edge high: (257 - 72) / 24 = 7 rows, minus "+N".
    expect(getCompactEffectRowLimit({ y: 257, scale: 1, viewportHeight: 1080 }, 'vertical', 1080, 'up')).toBe(6);
    // Inside the compass row already it may use the screen edge, and always keeps one row.
    expect(getCompactEffectRowLimit({ y: 30, scale: 1, viewportHeight: 1080 }, 'vertical', 1080, 'up')).toBe(1);
  });

  it('keeps a list growing up below the compass row unless it starts inside it', () => {
    expect(getEffectListTopLimit(975, 1080)).toBe(72);
    expect(getEffectListTopLimit(1950, 2160)).toBe(144);
    expect(getEffectListTopLimit(72, 1080)).toBe(0);
    expect(getEffectListTopLimit(30, 1080)).toBe(0);
  });

  it('groups thousands like the en-US locale without calling it', () => {
    for (const value of [0, 7, 999, 1000, 8876, 12500, 1234567, -3624, 42.6]) {
      expect(formatThousands(value), String(value)).toBe(Math.round(value).toLocaleString('en-US'));
    }
  });

  it('tracks only enabled widget values in the change signature', () => {
    const settings = cloneSettings();
    const stats = cloneStats();
    const itemLayouts = resolveWidgetItemLayouts({
      settings,
      viewportWidth: 1920,
      viewportHeight: 1080,
    });

    itemLayouts['resistance.disease'] = { ...itemLayouts['resistance.disease'], visible: false };
    itemLayouts['player.health'] = { ...itemLayouts['player.health'], visible: false };

    const signature = getItemSignatureText(stats, itemLayouts);

    expect(signature).toContain(`res.magic:${stats.resistances.magic}`);
    expect(signature).not.toContain(`res.disease:${stats.resistances.disease}`);
    expect(signature).not.toContain(`pi.health:${stats.playerInfo.health}`);
    expect(signature).toContain('effects:id:101:120:0');
  });

  it('ignores clock ticks and effect countdowns but tracks equipment and effect changes', () => {
    const settings = cloneSettings();
    const stats = cloneStats();
    const itemLayouts = resolveWidgetItemLayouts({
      settings,
      viewportWidth: 1920,
      viewportHeight: 1080,
    });
    for (const itemId of ['time.game', 'time.real', 'timedEffects.list', 'equipped.voice']) {
      itemLayouts[itemId] = { ...itemLayouts[itemId], visible: true };
    }

    const before = getItemSignatureText(stats, itemLayouts);
    stats.time.minute = (stats.time.minute + 1) % 60;
    stats.time.hour = (stats.time.hour + 1) % 24;
    stats.timedEffects = stats.timedEffects.map(effect => ({ ...effect, remainingSec: Math.max(0, effect.remainingSec - 5) }));
    expect(getItemSignatureText(stats, itemLayouts)).toBe(before);
    // The plugin sorts effects by remaining time, so equal effects can swap places while counting down.
    expect(stats.timedEffects.length).toBeGreaterThan(1);
    stats.timedEffects = [...stats.timedEffects].reverse();
    expect(getItemSignatureText(stats, itemLayouts)).toBe(before);

    stats.equipped.voice = 'Whirlwind Sprint';
    const afterVoice = getItemSignatureText(stats, itemLayouts);
    expect(afterVoice).not.toBe(before);

    stats.timedEffects = stats.timedEffects.slice(1);
    expect(getItemSignatureText(stats, itemLayouts)).not.toBe(afterVoice);
  });

  it('shows every compact widget by default and hides combat-or-change ones while exploring', () => {
    const settings = cloneSettings();
    const stats = cloneStats();
    stats.isInCombat = false;
    const itemLayouts = resolveWidgetItemLayouts({ settings, viewportWidth: 1920, viewportHeight: 1080 });
    const presence = { hudStyle: 'compact' as const, nowMs: 10_000, lastChangeAtByItem: {}, changeWindowMs: 4000 };
    expect(getVisibleHudItemIds(itemLayouts, stats, false, presence)).toContain('resistance.fire');
    for (const itemId of Object.keys(itemLayouts).filter(id => id.startsWith('resistance.'))) {
      itemLayouts[itemId] = { ...itemLayouts[itemId], showWhen: 'combatOrChange' };
    }

    const exploring = getVisibleHudItemIds(itemLayouts, stats, false, presence);
    expect(exploring).toContain('player.gold');
    expect(exploring).toContain('equipped.rightHand');
    expect(exploring).not.toContain('resistance.fire');

    const changed = getVisibleHudItemIds(itemLayouts, stats, false, {
      ...presence,
      lastChangeAtByItem: { 'resistance.fire': 8000 },
    });
    expect(changed).toContain('resistance.fire');
    expect(changed).not.toContain('resistance.frost');

    stats.isInCombat = true;
    expect(getVisibleHudItemIds(itemLayouts, stats, false, presence)).toContain('resistance.frost');
    expect(getVisibleHudItemIds(itemLayouts, { ...stats, isInCombat: false }, true, presence)).toContain('resistance.frost');
  });

  it('keeps the classic style always visible and honors explicit per-item overrides', () => {
    const settings = cloneSettings();
    const stats = cloneStats();
    stats.isInCombat = false;
    const itemLayouts = resolveWidgetItemLayouts({ settings, viewportWidth: 1920, viewportHeight: 1080 });
    const presence = { hudStyle: 'classic' as const, nowMs: 10_000, lastChangeAtByItem: {}, changeWindowMs: 4000 };
    expect(getVisibleHudItemIds(itemLayouts, stats, false, presence)).toContain('resistance.fire');
    expect(hasChangeDrivenItems(itemLayouts, 'classic')).toBe(false);

    expect(hasChangeDrivenItems(itemLayouts, 'compact')).toBe(false);

    itemLayouts['player.gold'] = { ...itemLayouts['player.gold'], showWhen: 'combat' };
    expect(getVisibleHudItemIds(itemLayouts, stats, false, presence)).not.toContain('player.gold');
    itemLayouts['player.carryWeight'] = { ...itemLayouts['player.carryWeight'], showWhen: 'change' };
    expect(hasChangeDrivenItems(itemLayouts, 'compact')).toBe(true);
  });

  it('builds one change signature per visible item', () => {
    const settings = cloneSettings();
    const stats = cloneStats();
    const itemLayouts = resolveWidgetItemLayouts({ settings, viewportWidth: 1920, viewportHeight: 1080 });
    const before = buildItemChangeSignatures(stats, itemLayouts);
    stats.resistances.fire += 10;
    const after = buildItemChangeSignatures(stats, itemLayouts);
    const changed = Object.keys(after).filter(itemId => after[itemId] !== before[itemId]);
    expect(changed).toEqual(['resistance.fire']);
  });

  it('counts a new day as a change of the days-passed widget', () => {
    const settings = cloneSettings();
    const stats = cloneStats();
    const itemLayouts = resolveWidgetItemLayouts({ settings, viewportWidth: 1920, viewportHeight: 1080 });
    itemLayouts['time.daysPassed'] = { ...itemLayouts['time.daysPassed'], visible: true, showWhen: 'change' };
    const before = buildItemChangeSignatures(stats, itemLayouts);
    expect(before['time.daysPassed']).toBeDefined();
    stats.time.daysPassed += 1;
    const after = buildItemChangeSignatures(stats, itemLayouts);
    const changed = Object.keys(after).filter(itemId => after[itemId] !== before[itemId]);
    expect(changed).toEqual(['time.daysPassed']);
  });

  it('tracks raw resistance changes when the visible widget presentation includes raw values', () => {
    const settings = cloneSettings();
    const stats = cloneStats();
    const itemLayouts = resolveWidgetItemLayouts({
      settings,
      viewportWidth: 1920,
      viewportHeight: 1080,
    });

    for (const itemId of Object.keys(itemLayouts)) {
      itemLayouts[itemId] = { ...itemLayouts[itemId], visible: false };
    }
    itemLayouts['resistance.fire'] = { ...itemLayouts['resistance.fire'], visible: true };

    const before = getItemSignatureText(stats, itemLayouts);
    stats.calcMeta.rawResistances.fire = 130;
    const after = getItemSignatureText(stats, itemLayouts);

    expect(before).not.toBe(after);
  });

  it('tracks level changes whenever the progression widget is visible', () => {
    const settings = cloneSettings();
    const stats = cloneStats();
    const itemLayouts = resolveWidgetItemLayouts({
      settings,
      viewportWidth: 1920,
      viewportHeight: 1080,
    });

    for (const itemId of Object.keys(itemLayouts)) {
      itemLayouts[itemId] = { ...itemLayouts[itemId], visible: false };
    }

    itemLayouts['experience.progress'] = { ...itemLayouts['experience.progress'], visible: true };
    itemLayouts['player.level'] = { ...itemLayouts['player.level'], visible: false };

    const before = getItemSignatureText(stats, itemLayouts);
    stats.playerInfo.level = 43;
    const after = getItemSignatureText(stats, itemLayouts);

    expect(before).toContain('pi.level:42');
    expect(before).toContain(`xp.current:${mockStats.playerInfo.experience}`);
    expect(before).toContain(`xp.total:${mockStats.playerInfo.nextLevelTotalXp}`);
    expect(after).toContain('pi.level:43');
    expect(before).not.toBe(after);
  });

  it('treats time.game and time.real as independently visible widget items', () => {
    const settings = cloneSettings();
    const stats = cloneStats();
    const itemLayouts = resolveWidgetItemLayouts({
      settings,
      viewportWidth: 1920,
      viewportHeight: 1080,
    });

    itemLayouts['time.real'] = { ...itemLayouts['time.real'], visible: false };

    const visibleItemIds = getVisibleHudItemIds(itemLayouts, stats, false);

    expect(visibleItemIds).toContain('time.game');
    expect(visibleItemIds).not.toContain('time.real');
  });

  it('keeps timed effects as one special list widget item', () => {
    const settings = cloneSettings();
    const stats = cloneStats();
    const itemLayouts = resolveWidgetItemLayouts({
      settings,
      viewportWidth: 1920,
      viewportHeight: 1080,
    });

    const visibleItemIds = getVisibleHudItemIds(itemLayouts, stats, false);

    expect(visibleItemIds.filter(itemId => itemId.startsWith('timedEffects.'))).toEqual(['timedEffects.list']);
  });

  it('keeps a pending level-up full instead of guessing the next level', () => {
    // 2026-10-13 in-game: level 13, 565 XP of a 495 threshold, while the game settings
    // formula gave 495 too (the load order changed it after loading).
    const pending: PlayerInfo = {
      ...cloneStats().playerInfo,
      experience: 565,
      expToNextLevel: 0,
      nextLevelTotalXp: 495,
      expectedLevelThreshold: 495,
    };
    expect(resolveExperienceProgress(pending)).toEqual({ levelUpPending: true, currentXp: 565, totalXpForNextLevel: 495 });

    const normal: PlayerInfo = { ...pending, experience: 447, expToNextLevel: 48 };
    expect(resolveExperienceProgress(normal)).toEqual({ levelUpPending: false, currentXp: 447, totalXpForNextLevel: 495 });

    const noTotal: PlayerInfo = { ...pending, experience: 100, expToNextLevel: 300, nextLevelTotalXp: 0 };
    expect(resolveExperienceProgress(noTotal)).toEqual({ levelUpPending: false, currentXp: 100, totalXpForNextLevel: 400 });
  });

  it('reads an unset threshold as the game does: the total from the settings, and a level-up to take', () => {
    for (let level = 1; level <= 80; level++) {
      const expectedLevelThreshold = 75 + 25 * level;
      const base: PlayerInfo = { ...cloneStats().playerInfo, level, expectedLevelThreshold };
      for (const experience of [0, 1, 90, expectedLevelThreshold - 1, expectedLevelThreshold, 5000]) {
        expect(resolveExperienceProgress({ ...base, experience, expToNextLevel: 0, nextLevelTotalXp: 0 }))
          .toEqual({ currentXp: experience, totalXpForNextLevel: expectedLevelThreshold, levelUpPending: true });
        // A threshold the game does hold wins, whatever the settings say.
        for (const nextLevelTotalXp of [1, 100, 495, 3000]) {
          expect(resolveExperienceProgress({
            ...base, experience, nextLevelTotalXp, expToNextLevel: Math.max(0, nextLevelTotalXp - experience),
          })).toEqual({ currentXp: experience, totalXpForNextLevel: nextLevelTotalXp, levelUpPending: experience >= nextLevelTotalXp });
        }
      }
    }
  });

  it('takes the experience total that is drawn as the change to show', () => {
    const signature = (playerInfo: Partial<PlayerInfo>) => {
      const stats = cloneStats();
      Object.assign(stats.playerInfo, { level: 1, experience: 90, expToNextLevel: 0, ...playerInfo });
      return buildItemChangeSignatures(stats, {}, new Set(['experience.progress']))['experience.progress'];
    };
    const unset = { nextLevelTotalXp: 0 };
    expect(signature({ ...unset, expectedLevelThreshold: 125 })).not.toBe(signature({ ...unset, expectedLevelThreshold: 100 }));
    const held = { nextLevelTotalXp: 100, expToNextLevel: 10 };
    expect(signature({ ...held, expectedLevelThreshold: 125 })).toBe(signature({ ...held, expectedLevelThreshold: 100 }));
  });

  it('maps runtime and settings sync warnings to translated text', () => {
    expect(getRuntimeWarningText('ko', {
      runtimeVersion: '1.5.97.0',
      skseVersion: '2.0.20.0',
      addressLibraryPath: 'C:/Games/Skyrim/Data/SKSE/Plugins/version-1-5-97-0.bin',
      addressLibraryPresent: false,
      runtimeSupported: true,
      usesAddressLibrary: true,
      warningCode: 'missing-address-library',
    })).toBe('현재 런타임용 Address Library 파일이 없습니다.');

    expect(getSettingsSyncWarningText('en', 'retrying')).toBe('Retrying settings save...');
    expect(getSettingsSyncWarningText('en', 'failed')).toBe('Failed to save settings. Check file path and permissions.');
  });
});
