import { expect, type Page } from '@playwright/test';
import { defaultSettings } from '../src/data/defaultSettings';
import type { ClusterPreferences, ClusterPart } from '../src/types/settings';
import { dropEnterCharacter, sendStats } from './hud';

export const peaceful = {
  isInCombat: false, weaponDrawn: false, timedEffects: [],
  playerInfo: { level: 14, experience: 544, nextLevelTotalXp: 510, gold: 12503, carryWeight: 278, maxCarryWeight: 320,
    health: 168, healthMax: 280, magicka: 114, magickaMax: 114, stamina: 233, staminaMax: 233 },
  alertData: { healthPct: 60, magickaPct: 100, staminaPct: 100 },
  equipped: { rightHand: '강철 검', rightHandKind: 'sword', leftHand: '방패', leftHandKind: 'shield',
    rightHandChargePct: null, leftHandChargePct: null, voice: '거침없는 힘', voiceType: 'shout',
    voiceWordsKnown: 3, voiceWordsUnlocked: 2, potionKind: 'health', potionCount: 3, potionName: '회복 물약' },
  resistances: { magic: 0, fire: 0, frost: 50, shock: 0, poison: 0, disease: 0 },
  calcMeta: { rawResistances: { magic: 0, fire: 0, frost: 50, shock: 0, poison: 0, disease: 0 },
    rawCritChance: 0, rawDamageReduction: 37 },
  defense: { armorRating: 234, damageReduction: 37 }, offense: { rightHandDamage: 27, leftHandDamage: 0, critChance: 0 },
};

export async function newInstall(page: Page) {
  await dropEnterCharacter(page);
  await page.addInitScript(() => {
    Object.defineProperty(window, 'sendDataToSKSE', { value: () => undefined });
    window.__e2eSaves = [];
    window.__e2eGen = 1;
    window.requestSettings = () => window.settingsState?.(JSON.stringify({ gen: 1, kind: 'missing', external: false }));
    window.onSettingsChanged = json => window.__e2eSaves?.push(json);
  });
  await page.goto('/');
  await page.waitForFunction(() => typeof window.updateStats === 'function' && typeof window.updateSettings === 'function');
  await expect(page.locator('[data-widget-item-id]')).toHaveCount(0);
  await sendStats(page, peaceful);
  await expect(page.locator('.cluster-level')).toBeVisible();
}

export function clusterFile(cluster: Partial<Omit<ClusterPreferences, 'parts'>> & { parts?: Partial<Record<ClusterPart, boolean>> } = {}, extra: object = {}) {
  return { schemaVersion: 8, general: { hudStyle: 'compact', compactLayout: 'cluster', onboardingSeen: true, language: 'ko' }, equipped: { nameDisplay: 'onChange' },
    cluster: { ...defaultSettings.cluster, ...cluster, parts: { ...defaultSettings.cluster.parts, ...cluster.parts } }, ...extra };
}
