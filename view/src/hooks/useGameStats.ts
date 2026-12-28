import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { BRIDGE_HANDLERS } from '../constants/bridge';
import { EFFECT_CATEGORIES, EQUIPPED_ITEM_KINDS, HARM_ELEMENTS, type Affliction, type CombatStats, type EffectCategory, type EquippedItemKind, type EquippedVoiceType, type GameTimeInfo, type PlayerConditions, type TimedEffect, type WeatherKind } from '../types/stats';
import { mockStats } from '../data/mockStats';
import { isPlainObject, readBoolean, readNumber, readText } from '../utils/normalize';
import { registerDualBridgeHandler } from '../utils/bridge';
import { IS_DEV_PREVIEW } from '../utils/devPreview';
import { SKYRIM_MONTH_NAMES } from '../data/constants';

// Older payloads have no daysPassed; the ceiling only guards against a malformed number.
const MAX_DAYS_PASSED = 4_000_000_000;

const STATS_SCHEMA_VERSION = 1;

function quantize2(value: number): number {
  return Math.round(value * 100) / 100;
}

function readFormId(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 0;
  const id = Math.trunc(value);
  if (id <= 0) return 0;
  return Math.min(id, 0xFFFFFFFF);
}

function toHexId(value: number): string {
  return value.toString(16).toUpperCase().padStart(8, '0');
}

function sanitizeEffectText(value: string): string {
  let cleaned = '';
  for (const char of value) {
    const code = char.charCodeAt(0);
    cleaned += (code >= 0x20 && code !== 0x7F) ? char : ' ';
  }
  return cleaned.replace(/\s+/g, ' ').trim();
}

function keySafeText(value: string): string {
  return encodeURIComponent(value);
}

function readSequence(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  const sequence = Math.trunc(value);
  if (sequence < 0) return null;
  return sequence;
}

function readSchemaVersion(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  const schemaVersion = Math.trunc(value);
  if (schemaVersion < 0) return null;
  return schemaVersion;
}

// Negative or missing means "not applicable" (e.g. an unenchanted weapon).
function readOptionalPercent(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) return null;
  return Math.min(100, value);
}

const MAX_RESOURCE_VALUE = 100_000;

function readResourceMax(value: unknown): number | undefined {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) return undefined;
  return Math.min(value, MAX_RESOURCE_VALUE);
}

// Older plugins do not send a hand kind; fall back to what the item name alone can tell us.
// A packet without a name says nothing about the hand, so the kind stays with the name kept from before.
function readEquippedItemKind(value: unknown, name: unknown, fallback: EquippedItemKind): EquippedItemKind {
  if (typeof value === 'string' && (EQUIPPED_ITEM_KINDS as readonly string[]).includes(value)) {
    return value as EquippedItemKind;
  }
  if (typeof name !== 'string') return fallback;
  return name ? 'other' : 'empty';
}

function readEquippedVoiceType(value: unknown, fallback: EquippedVoiceType): EquippedVoiceType {
  if (value === 'empty' || value === 'shout' || value === 'power') {
    return value;
  }
  return fallback;
}

function warnFutureStatsSchemaVersion(
  parsed: Record<string, unknown>,
  warnedFutureStatsSchemaRef: { current: boolean },
): void {
  const schemaVersion = readSchemaVersion(parsed.schemaVersion);
  if (
    schemaVersion === null
    || schemaVersion <= STATS_SCHEMA_VERSION
    || warnedFutureStatsSchemaRef.current
  ) {
    return;
  }

  warnedFutureStatsSchemaRef.current = true;
  console.warn(
    `[TulliusWidgets] Received stats schemaVersion ${schemaVersion}, but UI supports up to ${STATS_SCHEMA_VERSION}. Falling back to tolerant parsing.`,
  );
}

function warnInvalidStatsContract(
  parsed: Record<string, unknown>,
  warnedInvalidStatsContractRef: { current: boolean },
): void {
  if (warnedInvalidStatsContractRef.current) {
    return;
  }

  const calcMeta = isPlainObject(parsed.calcMeta) ? parsed.calcMeta : null;
  if (!calcMeta) {
    return;
  }

  const caps = isPlainObject(calcMeta.caps) ? calcMeta.caps : null;
  const suspicious: string[] = [];
  if (!caps) {
    suspicious.push('calcMeta.caps missing');
  } else {
    const elementalResist = typeof caps.elementalResist === 'number' ? caps.elementalResist : null;
    const diseaseResist = typeof caps.diseaseResist === 'number' ? caps.diseaseResist : null;
    const critChance = typeof caps.critChance === 'number' ? caps.critChance : null;
    const damageReduction = typeof caps.damageReduction === 'number' ? caps.damageReduction : null;

    if (elementalResist !== null && (elementalResist < 0 || elementalResist > 100)) {
      suspicious.push(`elementalResist=${elementalResist}`);
    }
    if (diseaseResist !== null && (diseaseResist < 0 || diseaseResist > 100)) {
      suspicious.push(`diseaseResist=${diseaseResist}`);
    }
    if (critChance !== null && (critChance < 0 || critChance > 100)) {
      suspicious.push(`critChance=${critChance}`);
    }
    if (damageReduction !== null && (damageReduction < 0 || damageReduction > 100)) {
      suspicious.push(`damageReduction=${damageReduction}`);
    }
  }

  if (suspicious.length === 0) {
    return;
  }

  warnedInvalidStatsContractRef.current = true;
  console.warn(
    `[TulliusWidgets] Suspicious stats contract metadata detected: ${suspicious.join(', ')}.`,
  );
}

const WEATHER_KINDS: readonly WeatherKind[] = ['clear', 'cloudy', 'rain', 'snow', 'indoor', 'unknown'];

function readWeatherKind(value: unknown, fallback: WeatherKind): WeatherKind {
  return typeof value === 'string' && (WEATHER_KINDS as readonly string[]).includes(value) ? value as WeatherKind : fallback;
}

function normalizeGameTime(value: unknown, fallback?: GameTimeInfo): GameTimeInfo {
  const snapshotAtMs = Date.now();
  const fallbackMonth = fallback ? Math.trunc(readNumber(fallback.month, 0, 0, 11)) : 0;
  const fallbackMonthName = fallback?.monthName || SKYRIM_MONTH_NAMES[fallbackMonth];
  const fallbackYear = fallback?.year ?? 201;
  const fallbackDay = fallback?.day ?? 1;
  const fallbackHour = fallback?.hour ?? 12;
  const fallbackMinute = fallback?.minute ?? 0;
  const fallbackTimeScale = fallback?.timeScale ?? 20;

  if (!isPlainObject(value)) {
    return {
      year: Math.trunc(readNumber(fallbackYear, 201, 1, 9999)),
      month: fallbackMonth,
      day: Math.trunc(readNumber(fallbackDay, 1, 1, 31)),
      hour: Math.trunc(readNumber(fallbackHour, 12, 0, 23)),
      minute: Math.trunc(readNumber(fallbackMinute, 0, 0, 59)),
      monthName: fallbackMonthName,
      timeScale: readNumber(fallbackTimeScale, 20, 0, 2000),
      weather: fallback?.weather ?? 'unknown',
      daysPassed: Math.floor(readNumber(fallback?.daysPassed ?? 0, 0, 0, MAX_DAYS_PASSED)),
      snapshotAtMs,
    };
  }

  const month = Math.trunc(readNumber(value.month, fallbackMonth, 0, 11));
  const monthName = readText(value.monthName, SKYRIM_MONTH_NAMES[month] ?? fallbackMonthName);

  return {
    year: Math.trunc(readNumber(value.year, fallbackYear, 1, 9999)),
    month,
    day: Math.trunc(readNumber(value.day, fallbackDay, 1, 31)),
    hour: Math.trunc(readNumber(value.hour, fallbackHour, 0, 23)),
    minute: Math.trunc(readNumber(value.minute, fallbackMinute, 0, 59)),
    monthName,
    timeScale: readNumber(value.timeScale, fallbackTimeScale, 0, 2000),
    weather: readWeatherKind(value.weather, fallback?.weather ?? 'unknown'),
    daysPassed: Math.floor(readNumber(value.daysPassed, fallback?.daysPassed ?? 0, 0, MAX_DAYS_PASSED)),
    snapshotAtMs,
  };
}

function normalizeTimedEffects(value: unknown): TimedEffect[] {
  if (!Array.isArray(value)) return [];
  const occurrenceBySignature = new Map<string, number>();
  const occurrenceByStableBase = new Map<string, number>();
  const snapshotAtMs = Date.now();
  const mergedByLogicalKey = new Map<string, Omit<TimedEffect, 'stableKey' | 'snapshotAtMs'>>();

  for (let index = 0; index < value.length; index++) {
    const item = value[index];
    if (!isPlainObject(item)) continue;

    const rawSourceName = typeof item.sourceName === 'string'
      ? item.sourceName
      : typeof item.name === 'string'
        ? item.name
        : '';
    const rawEffectName = typeof item.effectName === 'string' ? item.effectName : rawSourceName;

    let sourceName = sanitizeEffectText(rawSourceName);
    let effectName = sanitizeEffectText(rawEffectName);

    const remainingSec = typeof item.remainingSec === 'number' && Number.isFinite(item.remainingSec)
      ? item.remainingSec
      : 0;
    const totalSec = typeof item.totalSec === 'number' && Number.isFinite(item.totalSec)
      ? item.totalSec
      : remainingSec;
    const isDebuff = item.isDebuff === true;
    const rawInstanceId = typeof item.instanceId === 'number' && Number.isFinite(item.instanceId)
      ? Math.trunc(item.instanceId)
      : null;
    const instanceId = rawInstanceId ?? -1;
    const category: EffectCategory = typeof item.category === 'string' && (EFFECT_CATEGORIES as readonly string[]).includes(item.category)
      ? item.category as EffectCategory
      : 'other';
    const magnitude = typeof item.magnitude === 'number' && Number.isFinite(item.magnitude) ? item.magnitude : 0;
    const element = HARM_ELEMENTS.find(name => name === item.element) ?? 'none';
    const sourceFormId = readFormId(item.sourceFormId);
    const effectFormId = readFormId(item.effectFormId);
    const spellFormId = readFormId(item.spellFormId);

    if (!sourceName && effectName) sourceName = effectName;
    if (!effectName && sourceName) effectName = sourceName;
    if (!sourceName && !effectName) continue;

    const roundedRemaining = Math.trunc(Math.max(0, remainingSec));
    const roundedTotal = Math.trunc(Math.max(0, totalSec));
    const safeSourceName = keySafeText(sourceName);
    const safeEffectName = keySafeText(effectName);
    const hasStrongIdentity = rawInstanceId !== null && rawInstanceId >= 0;
    const logicalKey = hasStrongIdentity
      ? `pid:${rawInstanceId}|sf:${sourceFormId}|ef:${effectFormId}|pf:${spellFormId}|d:${isDebuff ? 1 : 0}`
      : `volatile:${safeSourceName}|${safeEffectName}|${roundedTotal}|${roundedRemaining}|${isDebuff ? 1 : 0}|sf:${sourceFormId}|ef:${effectFormId}|pf:${spellFormId}|idx:${index}`;

    const existing = mergedByLogicalKey.get(logicalKey);
    if (existing) {
      existing.remainingSec = Math.max(existing.remainingSec, roundedRemaining);
      existing.totalSec = Math.max(existing.totalSec, roundedTotal);
      continue;
    }

    mergedByLogicalKey.set(logicalKey, {
      instanceId,
      sourceName,
      effectName,
      remainingSec: roundedRemaining,
      totalSec: roundedTotal,
      isDebuff,
      sourceFormId,
      effectFormId,
      spellFormId,
      category,
      magnitude,
      element,
    });
  }

  const out: TimedEffect[] = [];
  for (const merged of mergedByLogicalKey.values()) {
    const signature = `${keySafeText(merged.sourceName)}|${keySafeText(merged.effectName)}|${Math.trunc(merged.totalSec)}|${merged.isDebuff ? 1 : 0}`;
    const occurrence = occurrenceBySignature.get(signature) ?? 0;
    occurrenceBySignature.set(signature, occurrence + 1);

    const stableIdentityParts: string[] = [];
    if (merged.instanceId >= 0) stableIdentityParts.push(`i:${merged.instanceId}`);
    if (merged.sourceFormId > 0) stableIdentityParts.push(`sf:${toHexId(merged.sourceFormId)}`);
    if (merged.effectFormId > 0) stableIdentityParts.push(`ef:${toHexId(merged.effectFormId)}`);
    if (merged.spellFormId > 0) stableIdentityParts.push(`pf:${toHexId(merged.spellFormId)}`);
    const stableBase = stableIdentityParts.length > 0
      ? stableIdentityParts.join('|')
      : `sig:${signature}|${occurrence}`;

    const stableOccurrence = occurrenceByStableBase.get(stableBase) ?? 0;
    occurrenceByStableBase.set(stableBase, stableOccurrence + 1);
    const stableKey = stableOccurrence === 0
      ? stableBase
      : `${stableBase}|dup:${stableOccurrence}`;

    out.push({
      instanceId: merged.instanceId,
      stableKey,
      snapshotAtMs,
      sourceName: merged.sourceName,
      effectName: merged.effectName,
      remainingSec: merged.remainingSec,
      totalSec: merged.totalSec,
      isDebuff: merged.isDebuff,
      sourceFormId: merged.sourceFormId,
      effectFormId: merged.effectFormId,
      spellFormId: merged.spellFormId,
      category: merged.category,
      magnitude: merged.magnitude,
      element: merged.element,
    });
  }

  return out;
}

function readAfflictions(value: unknown): Affliction[] {
  if (!Array.isArray(value)) return [];
  const byForm = new Map<number, Affliction>();
  for (const item of value) {
    if (!isPlainObject(item) || typeof item.name !== 'string') continue;
    const formId = readFormId(item.formId), name = sanitizeEffectText(item.name);
    if (formId && name) byForm.set(formId, { formId, name });
  }
  return [...byForm.values()];
}

// Every packet that knows of conditions carries them all: a missing one is over, not unchanged.
function normalizeConditions(value: unknown): PlayerConditions {
  const raw = isPlainObject(value) ? value : {};
  return {
    burning: raw.burning === true,
    chilled: raw.chilled === true,
    poisoned: raw.poisoned === true,
    diseases: Math.trunc(readNumber(raw.diseases, 0, 0, 99)),
    vampireStage: Math.trunc(readNumber(raw.vampireStage, 0, 0, 9)),
    afflictions: readAfflictions(raw.afflictions),
  };
}

function readXpThreshold(player: Record<string, unknown> | null, previous: number): number {
  // Fast partial updates can carry combat or inventory alone, without an XP sample.
  if (!player) return previous;
  const threshold = quantize2(readNumber(player.nextLevelTotalXp, 0, 0, 999999999));
  if (threshold > 0) return threshold;
  // An explicit zero with zero remaining XP is a reported lack of a threshold.
  if (player.nextLevelTotalXp === 0 && player.expToNextLevel === 0) return 0;
  if (!Number.isFinite(player.experience) || !Number.isFinite(player.expToNextLevel)) return previous;
  return quantize2(readNumber(player.experience, 0, 0, 999999999) + readNumber(player.expToNextLevel, 0, 0, 999999999));
}

function normalizeCombatStats(value: unknown, fallback: CombatStats): CombatStats {
  if (!isPlainObject(value)) {
    return fallback;
  }

  const rawResistances = isPlainObject(value.resistances) ? value.resistances : null;
  const rawDefense = isPlainObject(value.defense) ? value.defense : null;
  const rawOffense = isPlainObject(value.offense) ? value.offense : null;
  const rawEquipped = isPlainObject(value.equipped) ? value.equipped : null;
  const rawMovement = isPlainObject(value.movement) ? value.movement : null;
  const rawPlayerInfo = isPlainObject(value.playerInfo) ? value.playerInfo : null;
  const rawAlertData = isPlainObject(value.alertData) ? value.alertData : null;
  const rawCalcMeta = isPlainObject(value.calcMeta) ? value.calcMeta : null;
  const rawCalcResistances = isPlainObject(rawCalcMeta?.rawResistances) ? rawCalcMeta.rawResistances : null;
  const rawCalcCaps = isPlainObject(rawCalcMeta?.caps) ? rawCalcMeta.caps : null;
  const rawCalcFlags = isPlainObject(rawCalcMeta?.flags) ? rawCalcMeta.flags : null;
  const normalizedExperience = quantize2(readNumber(rawPlayerInfo?.experience, fallback.playerInfo.experience, 0, 999999999));
  const normalizedExpToNextLevel = quantize2(readNumber(rawPlayerInfo?.expToNextLevel, fallback.playerInfo.expToNextLevel, 0, 999999999));

  return {
    resistances: {
      magic: readNumber(rawResistances?.magic, fallback.resistances.magic, -1000, 1000),
      fire: readNumber(rawResistances?.fire, fallback.resistances.fire, -1000, 1000),
      frost: readNumber(rawResistances?.frost, fallback.resistances.frost, -1000, 1000),
      shock: readNumber(rawResistances?.shock, fallback.resistances.shock, -1000, 1000),
      poison: readNumber(rawResistances?.poison, fallback.resistances.poison, -1000, 1000),
      disease: readNumber(rawResistances?.disease, fallback.resistances.disease, -1000, 1000),
    },
    defense: {
      armorRating: readNumber(rawDefense?.armorRating, fallback.defense.armorRating, -100000, 100000),
      damageReduction: readNumber(rawDefense?.damageReduction, fallback.defense.damageReduction, -1000, 1000),
    },
    offense: {
      rightHandDamage: readNumber(rawOffense?.rightHandDamage, fallback.offense.rightHandDamage, -100000, 100000),
      leftHandDamage: readNumber(rawOffense?.leftHandDamage, fallback.offense.leftHandDamage, -100000, 100000),
      critChance: readNumber(rawOffense?.critChance, fallback.offense.critChance, -1000, 1000),
    },
    equipped: {
      rightHand: readText(rawEquipped?.rightHand, fallback.equipped.rightHand, true),
      leftHand: readText(rawEquipped?.leftHand, fallback.equipped.leftHand, true),
      rightHandKind: readEquippedItemKind(rawEquipped?.rightHandKind, rawEquipped?.rightHand, fallback.equipped.rightHandKind),
      leftHandKind: readEquippedItemKind(rawEquipped?.leftHandKind, rawEquipped?.leftHand, fallback.equipped.leftHandKind),
      rightHandChargePct: readOptionalPercent(rawEquipped?.rightHandChargePct),
      leftHandChargePct: readOptionalPercent(rawEquipped?.leftHandChargePct),
      rightHandPoisonCount: Math.trunc(readNumber(rawEquipped?.rightHandPoisonCount, 0, 0, 9999)),
      leftHandPoisonCount: Math.trunc(readNumber(rawEquipped?.leftHandPoisonCount, 0, 0, 9999)),
      ammoName: readText(rawEquipped?.ammoName, '', true),
      ammoCount: typeof rawEquipped?.ammoCount === 'number' && Number.isFinite(rawEquipped.ammoCount) && rawEquipped.ammoCount >= 0
        ? Math.trunc(rawEquipped.ammoCount)
        : null,
      voiceCooldownSec: readNumber(rawEquipped?.voiceCooldownSec, 0, 0, 100000),
      voiceWordsKnown: Math.trunc(readNumber(rawEquipped?.voiceWordsKnown, 0, 0, 3)),
      voiceWordsUnlocked: Math.trunc(readNumber(rawEquipped?.voiceWordsUnlocked, 0, 0, 3)),
      potionName: readText(rawEquipped?.potionName, '', true),
      potionCount: typeof rawEquipped?.potionCount === 'number' && Number.isFinite(rawEquipped.potionCount) && rawEquipped.potionCount >= 0
        ? Math.trunc(rawEquipped.potionCount)
        : null,
      potionKind: rawEquipped?.potionKind === 'health' || rawEquipped?.potionKind === 'magicka' || rawEquipped?.potionKind === 'stamina'
        ? rawEquipped.potionKind
        : 'other',
      voice: readText(rawEquipped?.voice, fallback.equipped.voice, true),
      voiceType: readEquippedVoiceType(rawEquipped?.voiceType, fallback.equipped.voiceType),
    },
    movement: {
      speedMult: readNumber(rawMovement?.speedMult, fallback.movement.speedMult, 0, 10000),
    },
    time: value.time === undefined
      ? fallback.time
      : normalizeGameTime(value.time, fallback.time),
    playerInfo: {
      level: Math.trunc(readNumber(rawPlayerInfo?.level, fallback.playerInfo.level, 1, 9999)),
      experience: normalizedExperience,
      expToNextLevel: normalizedExpToNextLevel,
      nextLevelTotalXp: readXpThreshold(rawPlayerInfo, fallback.playerInfo.nextLevelTotalXp),
      // An XP sample without it comes from an older plugin; the kept value may be for another level.
      expectedLevelThreshold: quantize2(readNumber(
        rawPlayerInfo?.expectedLevelThreshold,
        (rawPlayerInfo?.experience ?? rawPlayerInfo?.nextLevelTotalXp) === undefined ? fallback.playerInfo.expectedLevelThreshold : 0,
        0,
        999999999,
      )),
      gold: Math.trunc(readNumber(rawPlayerInfo?.gold, fallback.playerInfo.gold, 0, 999999999)),
      carryWeight: readNumber(rawPlayerInfo?.carryWeight, fallback.playerInfo.carryWeight, -100000, 100000),
      maxCarryWeight: readNumber(rawPlayerInfo?.maxCarryWeight, fallback.playerInfo.maxCarryWeight, 1, 100000),
      health: readNumber(rawPlayerInfo?.health, fallback.playerInfo.health, 0, MAX_RESOURCE_VALUE),
      magicka: readNumber(rawPlayerInfo?.magicka, fallback.playerInfo.magicka, 0, MAX_RESOURCE_VALUE),
      stamina: readNumber(rawPlayerInfo?.stamina, fallback.playerInfo.stamina, 0, MAX_RESOURCE_VALUE),
      playtimeHours: readNumber(rawPlayerInfo?.playtimeHours, fallback.playerInfo.playtimeHours ?? 0, 0, 1_000_000),
      healthMax: readResourceMax(rawPlayerInfo?.healthMax),
      magickaMax: readResourceMax(rawPlayerInfo?.magickaMax),
      staminaMax: readResourceMax(rawPlayerInfo?.staminaMax),
    },
    alertData: {
      healthPct: readNumber(rawAlertData?.healthPct, fallback.alertData.healthPct, 0, 1000),
      magickaPct: readNumber(rawAlertData?.magickaPct, fallback.alertData.magickaPct, 0, 1000),
      staminaPct: readNumber(rawAlertData?.staminaPct, fallback.alertData.staminaPct, 0, 1000),
      carryPct: readNumber(rawAlertData?.carryPct, fallback.alertData.carryPct, 0, 1000),
    },
    conditions: normalizeConditions(value.conditions),
    timedEffects: value.timedEffects === undefined
      ? fallback.timedEffects
      : normalizeTimedEffects(value.timedEffects),
    calcMeta: {
      rawResistances: {
        magic: readNumber(rawCalcResistances?.magic, fallback.calcMeta.rawResistances.magic, -1000, 1000),
        fire: readNumber(rawCalcResistances?.fire, fallback.calcMeta.rawResistances.fire, -1000, 1000),
        frost: readNumber(rawCalcResistances?.frost, fallback.calcMeta.rawResistances.frost, -1000, 1000),
        shock: readNumber(rawCalcResistances?.shock, fallback.calcMeta.rawResistances.shock, -1000, 1000),
        poison: readNumber(rawCalcResistances?.poison, fallback.calcMeta.rawResistances.poison, -1000, 1000),
        disease: readNumber(rawCalcResistances?.disease, fallback.calcMeta.rawResistances.disease, -1000, 1000),
      },
      rawCritChance: readNumber(rawCalcMeta?.rawCritChance, fallback.calcMeta.rawCritChance, -1000, 1000),
      rawDamageReduction: readNumber(rawCalcMeta?.rawDamageReduction, fallback.calcMeta.rawDamageReduction, -1000, 1000),
      armorCapForMaxReduction: readNumber(rawCalcMeta?.armorCapForMaxReduction, fallback.calcMeta.armorCapForMaxReduction, 0, 100000),
      caps: {
        elementalResist: readNumber(rawCalcCaps?.elementalResist, fallback.calcMeta.caps.elementalResist, 0, 1000),
        elementalResistMin: readNumber(rawCalcCaps?.elementalResistMin, fallback.calcMeta.caps.elementalResistMin, -1000, 1000),
        diseaseResist: readNumber(rawCalcCaps?.diseaseResist, fallback.calcMeta.caps.diseaseResist, 0, 1000),
        diseaseResistMin: readNumber(rawCalcCaps?.diseaseResistMin, fallback.calcMeta.caps.diseaseResistMin, -1000, 1000),
        critChance: readNumber(rawCalcCaps?.critChance, fallback.calcMeta.caps.critChance, 0, 1000),
        damageReduction: readNumber(rawCalcCaps?.damageReduction, fallback.calcMeta.caps.damageReduction, 0, 1000),
      },
      flags: {
        anyResistanceClamped: readBoolean(rawCalcFlags?.anyResistanceClamped, fallback.calcMeta.flags.anyResistanceClamped),
        critChanceClamped: readBoolean(rawCalcFlags?.critChanceClamped, fallback.calcMeta.flags.critChanceClamped),
        damageReductionClamped: readBoolean(rawCalcFlags?.damageReductionClamped, fallback.calcMeta.flags.damageReductionClamped),
      },
    },
    isInCombat: typeof value.isInCombat === 'boolean'
      ? value.isInCombat
      : fallback.isInCombat,
    weaponDrawn: readBoolean(value.weaponDrawn, false),
    sneaking: readBoolean(value.sneaking, false),
    freeCamera: readBoolean(value.freeCamera, false),
  };
}

export interface GameStatsState {
  stats: CombatStats;
  /** False before the first stats, and from a load until the stats of the loaded game arrive. */
  hasLiveStats: boolean;
  /** Changes when the stats belong to another game than before; null when the plugin does not say. */
  gameLoad: number | null;
}

export function useGameStatsState(): GameStatsState {
  const [stats, setStats] = useState<CombatStats>(mockStats);
  const [hasLiveStats, setHasLiveStats] = useState<boolean>(IS_DEV_PREVIEW);
  const [gameLoad, setGameLoad] = useState<number | null>(null);
  const hasLiveStatsRef = useRef(hasLiveStats);
  const lastAppliedSequenceRef = useRef<number | null>(null);
  const warnedFutureStatsSchemaRef = useRef(false);
  const warnedInvalidStatsContractRef = useRef(false);
  const warnedEmptyPayloadRef = useRef(false);
  const warnedParseFailureRef = useRef(false);

  useEffect(() => {
    hasLiveStatsRef.current = hasLiveStats;
  }, [hasLiveStats]);

  useEffect(() => {
    const updateStatsHandler = (jsonString: string) => {
      try {
        const parsed = JSON.parse(jsonString) as unknown;

        if (!isPlainObject(parsed)) {
          if (hasLiveStatsRef.current && !warnedParseFailureRef.current) {
            warnedParseFailureRef.current = true;
            console.warn('[TulliusWidgets] Ignoring non-object stats payload and keeping the last live HUD state.');
          }
          return;
        }

        if (Object.keys(parsed).length === 0) {
          if (hasLiveStatsRef.current && !warnedEmptyPayloadRef.current) {
            warnedEmptyPayloadRef.current = true;
            console.warn('[TulliusWidgets] Ignoring empty stats payload and keeping the last live HUD state.');
          }
          return;
        }

        warnFutureStatsSchemaVersion(parsed, warnedFutureStatsSchemaRef);
        warnInvalidStatsContract(parsed, warnedInvalidStatsContractRef);

        const sequence = readSequence(parsed.seq);
        if (sequence !== null) {
          const lastAppliedSequence = lastAppliedSequenceRef.current;
          if (lastAppliedSequence !== null && sequence <= lastAppliedSequence) {
            return;
          }
          lastAppliedSequenceRef.current = sequence;
        }

        setStats(prev => normalizeCombatStats(parsed, prev));
        setGameLoad(readSequence(parsed.gameLoad));
        hasLiveStatsRef.current = true;
        setHasLiveStats(true);
      } catch (e) {
        console.error('[TulliusWidgets] Failed to parse stats JSON:', e);
        if (hasLiveStatsRef.current && !warnedParseFailureRef.current) {
          warnedParseFailureRef.current = true;
          console.warn('[TulliusWidgets] Failed to parse stats payload and kept the last live HUD state.');
        }
      }
    };

    const unregisterUpdateStats = registerDualBridgeHandler(BRIDGE_HANDLERS.updateStats, updateStatsHandler);
    // The plugin shows the page right after this call, and the frame drawn then must not hold the last
    // game's values. Without flushSync React would take them off one frame later.
    const unregisterClearStats = registerDualBridgeHandler(BRIDGE_HANDLERS.clearStats, () => {
      flushSync(() => setHasLiveStats(false));
    });

    if (IS_DEV_PREVIEW) {
      console.log('[TulliusWidgets] Dev mode - using mock stats');
    }

    return () => {
      unregisterUpdateStats();
      unregisterClearStats();
    };
  }, []);

  return { stats, hasLiveStats, gameLoad };
}

export function useGameStats(): CombatStats {
  return useGameStatsState().stats;
}
