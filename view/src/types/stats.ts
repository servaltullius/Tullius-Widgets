export interface Resistances {
  magic: number;
  fire: number;
  frost: number;
  shock: number;
  poison: number;
  disease: number;
}

export interface Defense {
  armorRating: number;
  damageReduction: number;
}

export interface Offense {
  rightHandDamage: number;
  leftHandDamage: number;
  critChance: number;
}

export type EquippedVoiceType = 'empty' | 'shout' | 'power';

export const EQUIPPED_ITEM_KINDS = [
  'empty', 'unarmed', 'sword', 'dagger', 'waraxe', 'mace', 'greatsword', 'battleaxe', 'warhammer',
  'bow', 'crossbow', 'staff', 'spell', 'destruction', 'restoration', 'alteration', 'illusion',
  'conjuration', 'shield', 'torch', 'other',
] as const;

export type EquippedItemKind = typeof EQUIPPED_ITEM_KINDS[number];
export type PotionKind = 'health' | 'magicka' | 'stamina' | 'other';

export interface Equipped {
  rightHand: string;
  leftHand: string;
  rightHandKind: EquippedItemKind;
  leftHandKind: EquippedItemKind;
  /** Enchantment charge in percent, or null when the hand item is not enchanted. */
  rightHandChargePct: number | null;
  leftHandChargePct: number | null;
  /** Doses left of a poison applied to the hand's weapon (0: none). */
  rightHandPoisonCount: number;
  leftHandPoisonCount: number;
  ammoName: string;
  /** Equipped arrows/bolts in the inventory, or null when no ammo is equipped. */
  ammoCount: number | null;
  /** Seconds until the selected shout can be used again. */
  voiceCooldownSec: number;
  /** Shouts only: words learned and words unlocked with dragon souls (0-3). */
  voiceWordsKnown: number;
  voiceWordsUnlocked: number;
  /** Last potion the player drank this session and how many are left (null: none yet). */
  potionName: string;
  potionCount: number | null;
  potionKind: PotionKind;
  voice: string;
  voiceType: EquippedVoiceType;
}

export interface Movement {
  speedMult: number;
}

export type WeatherKind = 'clear' | 'cloudy' | 'rain' | 'snow' | 'indoor' | 'unknown';

export interface GameTimeInfo {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  monthName: string;
  timeScale: number;
  weather: WeatherKind;
  /** Whole game days since the game started (the vanilla "Days Passed"). */
  daysPassed: number;
  snapshotAtMs: number;
}

export interface PlayerInfo {
  level: number;
  experience: number;
  expToNextLevel: number;
  nextLevelTotalXp: number;
  expectedLevelThreshold: number;
  gold: number;
  carryWeight: number;
  maxCarryWeight: number;
  health: number;
  magicka: number;
  stamina: number;
  /** Real hours played on this character. */
  playtimeHours: number;
  healthMax?: number;
  magickaMax?: number;
  staminaMax?: number;
}

export interface AlertData {
  healthPct: number;
  magickaPct: number;
  staminaPct: number;
  carryPct: number;
}

export const EFFECT_CATEGORIES = [
  'health', 'magicka', 'stamina', 'fire', 'frost', 'shock', 'magic', 'poison', 'disease', 'armor',
  'speed', 'weight', 'water', 'invisibility', 'paralysis', 'vision', 'cloak', 'time', 'ethereal', 'skill', 'other',
] as const;

export type EffectCategory = typeof EFFECT_CATEGORIES[number];

/** What a harmful effect is made of, or 'none'. The category tells what an effect changes instead. */
export const HARM_ELEMENTS = ['none', 'fire', 'frost', 'shock', 'poison'] as const;
export type HarmElement = typeof HARM_ELEMENTS[number];

export interface TimedEffect {
  instanceId: number;
  stableKey: string;
  snapshotAtMs: number;
  sourceName: string;
  effectName: string;
  remainingSec: number;
  totalSec: number;
  isDebuff: boolean;
  sourceFormId: number;
  effectFormId: number;
  spellFormId: number;
  category: EffectCategory;
  magnitude: number;
  element: HarmElement;
}

/** A harmful effect without a time at which it ends: a curse, an addiction or hunger. */
export interface Affliction {
  formId: number;
  name: string;
}

/** What the player suffers from right now. All quiet with a plugin that does not report it. */
export interface PlayerConditions {
  burning: boolean;
  chilled: boolean;
  poisoned: boolean;
  /** Different diseases caught. */
  diseases: number;
  /** 0 for no vampire, 1 just after feeding, up to 4 when starved. */
  vampireStage: number;
  afflictions: readonly Affliction[];
}

export interface CalculationCaps {
  elementalResist: number;
  elementalResistMin: number;
  diseaseResist: number;
  diseaseResistMin: number;
  critChance: number;
  damageReduction: number;
}

export interface CalculationFlags {
  anyResistanceClamped: boolean;
  critChanceClamped: boolean;
  damageReductionClamped: boolean;
}

export interface CalculationMeta {
  rawResistances: Resistances;
  rawCritChance: number;
  rawDamageReduction: number;
  armorCapForMaxReduction: number;
  caps: CalculationCaps;
  flags: CalculationFlags;
}

export interface CombatStats {
  resistances: Resistances;
  defense: Defense;
  offense: Offense;
  equipped: Equipped;
  movement: Movement;
  time: GameTimeInfo;
  playerInfo: PlayerInfo;
  alertData: AlertData;
  conditions: PlayerConditions;
  timedEffects: TimedEffect[];
  calcMeta: CalculationMeta;
  isInCombat: boolean;
  weaponDrawn: boolean;
  sneaking: boolean;
  freeCamera: boolean;
}
