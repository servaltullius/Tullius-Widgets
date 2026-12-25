import { describe, expect, it } from 'vitest';
import { defaultSettings } from '../data/defaultSettings';
import { mockStats } from '../data/mockStats';
import { attachedEffectCapacity, changedSlotNames, clusterPresentation, combatChips, contextRows, fitEffectRows, placeEquipmentLabel, placeShieldLabel } from './clusterPresentation';
import { buildItemChangeSignatures, resolveExperienceProgress } from './hudPresentation';

describe('cluster presentation', () => {
  it('holds to the last release, with independent editing and both-row previews', () => {
    const cluster = structuredClone(defaultSettings.cluster);
    expect(contextRows(cluster, false, null, 0, false).life).toBe(true);
    expect(contextRows(cluster, true, null, 0, false).combat).toBe(true);
    expect(contextRows(cluster, false, 100, 3099, false)).toEqual({ life: false, combat: true, expiresAt: 3100 });
    expect(contextRows(cluster, false, 100, 3100, false)).toEqual({ life: true, combat: false, expiresAt: null });
    for (const editing of [true, false]) {
      cluster.contextRow = editing ? 'auto' : 'both';
      expect(contextRows(cluster, false, 100, 200, editing)).toEqual({ life: true, combat: true, expiresAt: null });
    }
    expect(contextRows({ ...cluster, contextRow: 'auto', holdSeconds: 0 }, false, 100, 100, false).combat).toBe(false);
  });
  it('folds displayed resistances and neutral speed and crit only, with toggle priority', () => {
    const settings = structuredClone(defaultSettings), stats = structuredClone(mockStats);
    settings.cluster.parts.resistDisease = true;
    stats.resistances.disease = 0;
    stats.calcMeta.rawResistances.disease = -15;
    stats.offense.critChance = 0.49;
    stats.movement.speedMult = 99.51;
    stats.defense = { armorRating: 0, damageReduction: 0 };
    for (const mode of ['effectiveOnly', 'rawOnly', 'both'] as const) {
      settings.resistances.displayMode = mode;
      const chips = combatChips(stats, settings, false);
      expect(chips.find(c => c.part === 'resistDisease')?.value).toBe(
        mode === 'effectiveOnly' ? undefined : mode === 'rawOnly' ? '-15%' : '0% / -15%');
      expect(chips.filter(c => c.part === 'speed' || c.part === 'crit')).toHaveLength(0);
      expect(chips.filter(c => ['armorRating', 'damageReduction'].includes(c.part))).toHaveLength(2);
    }
    stats.calcMeta.rawResistances.disease = -0.4;
    expect(combatChips(stats, settings, true).find(c => c.part === 'resistDisease')?.folded).toBe(true);
    stats.calcMeta.rawResistances.fire = stats.calcMeta.caps.elementalResist;
    expect(combatChips(stats, settings, false).find(c => c.part === 'resistFire')?.tone).toBe('normal');
    stats.calcMeta.rawResistances.fire += 0.05;
    expect(combatChips(stats, settings, false).find(c => c.part === 'resistFire')?.tone).toBe('normal');
    stats.calcMeta.rawResistances.fire += 0.01;
    expect(combatChips(stats, settings, false).find(c => c.part === 'resistFire')?.tone).toBe('capped');
    settings.cluster.foldNeutral = false;
    settings.cluster.parts.speed = false;
    expect(combatChips(stats, settings, true).some(c => c.part === 'speed')).toBe(false);
    expect(combatChips(stats, settings, false).some(c => c.part === 'crit')).toBe(true);
  });
  it('uses the free compact cap tolerances and keeps raw-only resistance unhighlighted', () => {
    const settings = structuredClone(defaultSettings), stats = structuredClone(mockStats);
    stats.calcMeta.armorCapForMaxReduction = 566.67;
    stats.defense.armorRating = 567;
    stats.calcMeta.rawResistances.fire = 105;
    stats.resistances.fire = 85;
    const tone = (part: string) => combatChips(stats, settings, false).find(chip => chip.part === part)?.tone;
    expect(tone('armorRating')).toBe('normal');
    stats.defense.armorRating = 567.18;
    expect(tone('armorRating')).toBe('capped');
    for (const mode of ['effectiveOnly', 'both', 'rawOnly'] as const) {
      settings.resistances.displayMode = mode;
      expect(tone('resistFire')).toBe(mode === 'rawOnly' ? 'normal' : 'capped');
    }
  });
  it('uses the raw XP boundary and preserves the legacy total fallback', () => {
    for (const [experience, nextLevelTotalXp, expected] of [[0,0,false],[494.6,495,false],[495,495,true],[565,495,true],[1,520,false]] as const) {
      expect(resolveExperienceProgress({ ...mockStats.playerInfo, experience, nextLevelTotalXp }).levelUpPending).toBe(expected);
    }
    expect(resolveExperienceProgress({ ...mockStats.playerInfo, nextLevelTotalXp: 0, experience: 80, expToNextLevel: 20 }))
      .toEqual({ currentXp: 80, totalXpForNextLevel: 100, levelUpPending: false });
  });
  it('uses the drawn row and hand damage for change detection and ignores isolated maximum changes', () => {
    const settings = structuredClone(defaultSettings), stats = structuredClone(mockStats);
    const model = (combat: boolean) => clusterPresentation(stats, settings, { combat, life: !combat, expiresAt: null }, false);
    const signatures = (combat: boolean) => buildItemChangeSignatures(stats, {}, model(combat).itemIds);
    expect(signatures(false)).toHaveProperty(['player.gold']);
    expect(signatures(true)).not.toHaveProperty(['player.gold']);
    const before = signatures(false);
    stats.offense.rightHandDamage++;
    expect(signatures(false)['equipped.rightHand']).not.toBe(before['equipped.rightHand']);
    settings.cluster.parts.rightHand = false;
    expect(signatures(false)).not.toHaveProperty(['equipped.rightHand']);
    settings.general.freeCameraDisplay = 'vitals';
    stats.freeCamera = true;
    expect(model(true).itemIds.size).toBe(0);
    settings.cluster.parts.health = true;
    const vitals = signatures(true);
    expect(Object.keys(vitals)).toEqual(['player.health']);
    stats.playerInfo.healthMax = 999;
    expect(signatures(true)).toEqual(vitals);
  });
  it.each(['standard', 'shield'] as const)('counts a new disease, a new curse or a hungrier vampire as a change on the %s shape', shape => {
    const settings = structuredClone(defaultSettings), stats = structuredClone(mockStats);
    settings.cluster.shape = shape;
    const id = 'player.lastingConditions';
    const signature = (conditions = {}) => {
      const now = { ...stats, conditions: { ...stats.conditions, diseases: 0, vampireStage: 0, afflictions: [], ...conditions } };
      const { itemIds } = clusterPresentation(now, settings, { combat: false, life: true, expiresAt: null }, false);
      return buildItemChangeSignatures(now, {}, itemIds)[id];
    };
    const well = signature();
    expect(well).toBeDefined();
    expect(signature({ diseases: 1 })).not.toBe(well);
    expect(signature({ diseases: 2 })).not.toBe(signature({ diseases: 1 }));
    expect(signature({ vampireStage: 2 })).not.toBe(well);
    const curse = { formId: 1, name: 'Curse' }, hunger = { formId: 2, name: 'Hunger' };
    expect(signature({ afflictions: [curse] })).not.toBe(well);
    expect(signature({ afflictions: [hunger] })).not.toBe(signature({ afflictions: [curse] }));
    // The engine lists them in any order.
    expect(signature({ afflictions: [hunger, curse] })).toBe(signature({ afflictions: [curse, hunger] }));
    // Nothing on the HUD changes for a vampire who has just fed.
    expect(signature({ vampireStage: 1 })).toBe(well);
    settings.cluster.conditions = false;
    expect(signature({ diseases: 1 })).toBeUndefined();
  });
  it('keeps the cross with either vertical slot and distinguishes per-slot changes including unequipping', () => {
    const settings = structuredClone(defaultSettings);
    for (const voice of [true,false]) for (const potion of [true,false]) {
      Object.assign(settings.cluster.parts, { voice, potion });
      expect(clusterPresentation(mockStats, settings, { life: true, combat: false, expiresAt: null }, false).cross).toBe(voice || potion);
    }
    expect(changedSlotNames({ rightHand: 'A', leftHand: 'B' }, { rightHand: 'C', leftHand: '' })).toEqual(['leftHand','rightHand']);
    expect(changedSlotNames({ voice: 'A' }, { voice: 'A', potion: 'B' })).toEqual([]);
    expect(changedSlotNames({ potion: 'A' }, { potion: 'B' })).toEqual(['potion']);
  });
  it('keeps the shield label on the free side, past anything in the way', () => {
    const shield = { left: 40, right: 60, top: 100, bottom: 120 };
    const place = (obstacles: typeof shield[], up: boolean, right = false, width = 30) => placeShieldLabel(shield, width, 10, obstacles, 200, 200, 4, up, right);
    expect(place([], true)).toEqual({ x: 40, y: 86 });
    expect(place([], false, true)).toEqual({ x: 30, y: 124 });
    // Two rows of chips stacked beside the shield reach over its top.
    const rows = [{ left: 65, right: 120, top: 78, bottom: 84 }, { left: 65, right: 120, top: 90, bottom: 96 }];
    expect(place(rows, true, false, 20)).toEqual({ x: 40, y: 86 });
    expect(place(rows, true)).toEqual({ x: 40, y: 64 });
    expect(place([], true, false, 190)).toEqual({ x: 10, y: 86 });
  });
  it('fits one row without reserving overflow and uses both protected screen edges', () => {
    expect(fitEffectRows(1, 5, 19)).toEqual({ rows: 1, more: false });
    expect(fitEffectRows(3, 5, 19)).toEqual({ rows: 0, more: true });
    expect(fitEffectRows(3, 5, 12)).toEqual({ rows: 0, more: false });
    expect(fitEffectRows(3, 1, 40)).toEqual({ rows: 1, more: true });
    expect(attachedEffectCapacity(90, 1, 1080, true)).toBe(18);
    expect(attachedEffectCapacity(970, 1, 1080, false)).toBeCloseTo(12.8);
    const box = { left: 40, top: 30, right: 60, bottom: 50 };
    expect(placeEquipmentLabel(box, 20, 10, [], 100, 100, 4)).toEqual({ x: 64, y: 35 });
    expect(placeEquipmentLabel(box, 20, 10, [{ ...box, right: 90 }], 100, 100, 4)).toEqual({ x: 40, y: 16 });
  });
});
