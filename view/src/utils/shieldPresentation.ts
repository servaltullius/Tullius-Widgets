import type { WidgetSettings } from '../types/settings';
import type { CombatStats, TimedEffect } from '../types/stats';
import type { ClusterPresentation, LastingCondition } from './clusterPresentation';
import { resolveExperienceProgress } from './hudPresentation';
import { AILMENTS, type Ailment, type Ailments } from './shieldAilment';
import { healthStep, poolStep, type Pool } from './shieldGeometry';
import type { ShieldFrame, ShieldSample, TimedAxisEvent } from './shieldMotion';
import { effectIconName, effectPackName } from './timedEffectText';

const HARMFUL_COLORS: Partial<Record<TimedEffect['category'], string>> = {
  fire: '#ff9a4d', frost: '#bfe3f5', poison: '#b9d84a', shock: '#e6d768', disease: '#e8ab62',
};

/** A vital this close to its maximum counts as whole: the engine's values rarely land on it. */
const WHOLE = 0.995;
const share = (percent: number) => percent >= WHOLE * 100 ? 1 : Math.max(0, percent / 100);

export type ShieldBadge = LastingCondition | { kind: 'encumbered'; count: null };

function shieldBadges({ playerInfo }: CombatStats, model: ClusterPresentation, settings: WidgetSettings): readonly ShieldBadge[] {
  const encumbered = !model.vitalsOnly && settings.cluster.parts.carryWeight && playerInfo.carryWeight > playerInfo.maxCarryWeight;
  return encumbered ? [...model.conditions, { kind: 'encumbered', count: null }] : model.conditions;
}

function currentAilments({ burning, chilled, poisoned }: CombatStats['conditions']): Ailments {
  const suffered: Record<Ailment, boolean> = { fire: burning, frost: chilled, poison: poisoned };
  return AILMENTS.filter(ailment => suffered[ailment]);
}

export interface ShieldModel {
  /** Shares of 1; all whole when the rim does not show resources. */
  health: number;
  magicka: number;
  stamina: number;
  showResources: boolean;
  /** Health for the middle in percent, or null when there is nothing to report. */
  healthText: number | null;
  low: boolean;
  engaged: boolean;
  sneaking: boolean;
  /** Lasting trouble, with a number where there is more to say than that it is there. */
  badges: readonly ShieldBadge[];
  /** Fire, frost and poison that work on the player at this moment. */
  ailments: Ailments;
  levelUp: boolean;
}

export function shieldModel(stats: CombatStats, model: ClusterPresentation, settings: WidgetSettings): ShieldModel {
  const showResources = model.resources.length > 0;
  const read = (percent: number) => showResources ? share(percent) : 1;
  const health = read(stats.alertData.healthPct);
  return {
    health,
    magicka: read(stats.alertData.magickaPct),
    stamina: read(stats.alertData.staminaPct),
    showResources,
    // Neither a sliver of health may read 0 nor a scratch 100.
    healthText: health < 1 ? Math.max(health > 0 ? 1 : 0, Math.min(99, Math.round(health * 100))) : null,
    low: health <= 0.25,
    engaged: model.engaged,
    sneaking: stats.sneaking,
    badges: shieldBadges(stats, model, settings),
    ailments: settings.cluster.conditions && !model.vitalsOnly ? currentAilments(stats.conditions) : [],
    levelUp: model.level && resolveExperienceProgress(stats.playerInfo).levelUpPending,
  };
}

function axisEvent(effect: TimedEffect): TimedAxisEvent {
  // Poison that eats at health is poison here: its own colour and picture say more than a heart does.
  // Being unable to move says more than what it comes from.
  const category = effect.element === 'none' || effect.category === 'paralysis' ? effect.category : effect.element;
  return {
    id: effect.stableKey,
    icon: effectIconName({ ...effect, category }),
    packIcon: effectPackName({ ...effect, category }),
    harmful: effect.isDebuff,
    color: effect.isDebuff ? HARMFUL_COLORS[category] ?? '#ff8a70' : '#ece4d0',
    // The plugin rounds up to whole seconds.
    earliest: effect.snapshotAtMs + (effect.remainingSec - 1) * 1000,
    latest: effect.snapshotAtMs + effect.remainingSec * 1000,
  };
}

/** A spell or a power attack costs points, which a short strip cannot tell. Told in a fight, while some are missing. */
const poolText = (shield: ShieldModel, pool: Pool, stats: CombatStats): number | null =>
  shield.showResources && shield.engaged && shield[pool] < 1 ? Math.round(stats.playerInfo[pool]) : null;

export function shieldSample(stats: CombatStats, shield: ShieldModel, model: ClusterPresentation, settings: WidgetSettings): ShieldSample {
  const showAxis = model.effects && settings.cluster.effectsPlacement === 'attached';
  return {
    health: shield.showResources ? healthStep(shield.health) : null,
    healthExact: shield.showResources ? shield.health : null,
    magicka: poolStep(shield.magicka),
    stamina: poolStep(shield.stamina),
    healthText: shield.healthText,
    ailments: shield.ailments,
    magickaText: poolText(shield, 'magicka', stats),
    staminaText: poolText(shield, 'stamina', stats),
    events: showAxis ? stats.timedEffects.map(axisEvent) : [],
    voiceSec: model.slots.includes('voice') && stats.equipped.voice ? stats.equipped.voiceCooldownSec : null,
    showAxis,
    filter: `${settings.timedEffects.filter} ${settings.timedEffects.hideLongerThanMin}`,
    maxVisible: settings.timedEffects.maxVisible,
  };
}

/** The last moment before the shout is back already counts as ready. */
export const isVoiceCooling = (voice: ShieldFrame['voice']): boolean => voice.remaining > 0.05;

/** Out of a fight, unhurt, free of fire, frost and poison and with nothing coming, the shield draws small. */
export function isShieldResting(shield: ShieldModel, frame: ShieldFrame): boolean {
  return !shield.engaged && shield.health === 1 && !frame.ailments.length && !frame.axis.length && !frame.arrivals.length && !frame.flakes.length;
}
