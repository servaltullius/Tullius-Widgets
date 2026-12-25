import { CLUSTER_PART_ITEMS } from '../data/clusterRegistry';
import type { ClusterPart, ClusterSettings, WidgetSettings } from '../types/settings';
import type { CombatStats } from '../types/stats';
import { getEffectListTopLimit, getResistanceCap, getVampireHunger, isArmorOverCap, isResistanceOverCap, LASTING_CONDITIONS_ID } from './hudPresentation';

export const MIN_CLUSTER_EFFECT_HEIGHT = 13;

export const RESOURCE_PARTS = ['health', 'magicka', 'stamina'] as const;
export const SLOT_PARTS = ['leftHand', 'rightHand', 'voice', 'potion'] as const;
export const LIFE_PARTS = ['gold', 'carryWeight', 'gameTime', 'realTime', 'weather', 'playtime', 'daysPassed'] as const;
export type ResourcePart = typeof RESOURCE_PARTS[number];
export type SlotPart = typeof SLOT_PARTS[number];
export type LifePart = typeof LIFE_PARTS[number];

export function isClusterEngaged(stats: CombatStats, cluster: ClusterSettings) {
  return stats.isInCombat || (cluster.switchOnWeaponDrawn && stats.weaponDrawn);
}

/** The shield has one switch for its rim; the bars keep their own. */
export function clusterResources(cluster: ClusterSettings) {
  return RESOURCE_PARTS.filter(part => cluster.shape === 'shield' ? cluster.shieldResources : cluster.parts[part]);
}

export function contextRows(cluster: ClusterSettings, active: boolean, releasedAt: number | null, now: number, editing: boolean) {
  const both = editing || cluster.contextRow === 'both';
  const deadline = !both && !active && releasedAt !== null ? releasedAt + cluster.holdSeconds * 1000 : 0;
  const combat = active || now < deadline;
  return { life: both || !combat, combat: both || combat, expiresAt: deadline > now ? deadline : null };
}

const resistances = {
  resistMagic: 'magic', resistFire: 'fire', resistFrost: 'frost', resistShock: 'shock',
  resistPoison: 'poison', resistDisease: 'disease',
} as const;

export interface CombatChip {
  part: ClusterPart;
  icon: string;
  value: string;
  tone: 'normal' | 'capped' | 'danger';
  folded: boolean;
}

export function combatChips(stats: CombatStats, settings: WidgetSettings, editing: boolean) {
  const chips: CombatChip[] = [];
  function add(part: ClusterPart, icon: string, value: string, neutral: boolean, negative: boolean, capped: boolean) {
    const folded = neutral && settings.cluster.foldNeutral;
    if (settings.cluster.parts[part] && (!folded || editing)) {
      chips.push({ part, icon, value, folded, tone: negative ? 'danger' : capped ? 'capped' : 'normal' });
    }
  }
  const armor = Math.round(stats.defense.armorRating);
  const reduction = Math.round(stats.defense.damageReduction);
  add('armorRating', 'armor', String(armor), false, armor < 0, isArmorOverCap(stats));
  add('damageReduction', 'damageReduce', reduction + '%', false, reduction < 0, stats.calcMeta.flags.damageReductionClamped);
  for (const part of Object.keys(resistances) as (keyof typeof resistances)[]) {
    const icon = resistances[part];
    const raw = stats.calcMeta.rawResistances[icon];
    const rawDisplay = Math.round(raw);
    const effective = Math.round(stats.resistances[icon]);
    const mode = settings.resistances.displayMode;
    const values = mode === 'rawOnly' ? [rawDisplay] : mode === 'both' && rawDisplay !== effective ? [effective, rawDisplay] : [effective];
    const capped = mode !== 'rawOnly' && isResistanceOverCap(raw, getResistanceCap(stats, icon === 'disease'));
    add(part, icon, values.map(n => n + '%').join(' / '), values.every(n => n === 0), values.some(n => n < 0), capped);
  }
  const crit = Math.round(stats.offense.critChance);
  const speed = Math.round(stats.movement.speedMult);
  add('crit', 'crit', crit + '%', crit === 0, crit < 0, stats.calcMeta.flags.critChanceClamped);
  add('speed', 'speed', speed + '%', speed === 100, speed < 0, false);
  return chips;
}

/** Trouble that stays until the player sees to it, with a number where there is more to say than that it is there. */
export interface LastingCondition {
  kind: 'disease' | 'vampire' | 'affliction';
  count: number | null;
  /** What the first affliction is called. */
  name?: string;
}

function lastingConditions(stats: CombatStats): LastingCondition[] {
  const { diseases, afflictions } = stats.conditions, hunger = getVampireHunger(stats);
  const found: LastingCondition[] = [];
  if (diseases > 0) found.push({ kind: 'disease', count: diseases > 1 ? diseases : null });
  if (hunger > 0) found.push({ kind: 'vampire', count: hunger });
  if (afflictions.length > 0) found.push({ kind: 'affliction', count: afflictions.length > 1 ? afflictions.length : null, name: afflictions[0].name });
  return found;
}

export function clusterPresentation(stats: CombatStats, settings: WidgetSettings, rows: ReturnType<typeof contextRows>, editing: boolean) {
  const parts = settings.cluster.parts;
  const vitalsOnly = !editing && stats.freeCamera && settings.general.freeCameraDisplay === 'vitals';
  const resources = clusterResources(settings.cluster);
  // With both rows always shown, the rows no longer tell whether the player is fighting.
  const engaged = editing || (settings.cluster.contextRow === 'auto' ? rows.combat : isClusterEngaged(stats, settings.cluster));
  const slots = SLOT_PARTS.filter(p => !vitalsOnly && parts[p]);
  const lifeRow = rows.life && !vitalsOnly;
  const life = lifeRow ? LIFE_PARTS.filter(p => parts[p]) : [];
  const enabledCombat = rows.combat && !vitalsOnly ? combatChips(stats, settings, true) : [];
  const combat = editing ? enabledCombat : enabledCombat.filter(chip => !chip.folded);
  const level = !vitalsOnly && parts.level;
  const effects = !vitalsOnly && parts.effects;
  const showConditions = !vitalsOnly && settings.cluster.conditions;
  const conditions = showConditions ? lastingConditions(stats) : [];
  const visibleParts: ClusterPart[] = [...resources, ...slots, ...life, ...enabledCombat.map(c => c.part)];
  if (level) visibleParts.push('level');
  if (effects) visibleParts.push('effects');
  const itemIds = new Set<string>(visibleParts.map(part => CLUSTER_PART_ITEMS[part]));
  if (showConditions) itemIds.add(LASTING_CONDITIONS_ID);
  return { engaged, vitalsOnly, resources, slots, cross: slots.includes('voice') || slots.includes('potion'), level, lifeRow, life, combat, conditions, effects, itemIds };
}
export type ClusterPresentation = ReturnType<typeof clusterPresentation>;

export function attachedEffectCapacity(fixedEdge: number, scale: number, viewportHeight: number, up: boolean) {
  const bottomZone = viewportHeight * 0.91;
  const room = up ? fixedEdge - getEffectListTopLimit(fixedEdge, viewportHeight)
    : (fixedEdge < bottomZone ? bottomZone : viewportHeight) - fixedEdge;
  return Math.max(0, room / scale);
}

const EFFECT_ROW = 19, EFFECT_GAP = 5;

/** Of `rows` effects and the count of those left out. */
export const effectListHeight = (rows: number) => rows * (EFFECT_ROW + EFFECT_GAP) + MIN_CLUSTER_EFFECT_HEIGHT;

export function fitEffectRows(count: number, maximum: number, room: number) {
  const row = EFFECT_ROW, gap = EFFECT_GAP, more = MIN_CLUSTER_EFFECT_HEIGHT;
  const all = Math.min(count, maximum);
  if (all === count && all * (row + gap) - gap <= room) return { rows: all, more: false };
  return { rows: Math.min(all, Math.max(0, Math.floor((room - more) / (row + gap)))), more: room >= more };
}

type Box = Pick<DOMRect, 'left' | 'right' | 'top' | 'bottom'>;
export function placeEquipmentLabel(anchor: Box, width: number, height: number, obstacles: Box[], vw: number, vh: number, gap: number) {
  const centerY = (anchor.top + anchor.bottom - height) / 2;
  const candidates = [
    { x: anchor.right + gap, y: centerY },
    { x: (anchor.left + anchor.right - width) / 2, y: anchor.top - gap - height },
    { x: anchor.left - gap - width, y: centerY },
  ];
  const clear = ({ x, y }: { x: number; y: number }) => x >= 0 && y >= 0 && x + width <= vw && y + height <= vh
    && obstacles.every(b => x >= b.right || x + width <= b.left || y >= b.bottom || y + height <= b.top);
  const adjacent = candidates.find(clear);
  if (adjacent) return adjacent;
  // A long label can span the entire cross. Try just beyond each obstructing edge.
  for (const box of obstacles) {
    candidates.push({ x: Math.max(box.right, anchor.right) + gap, y: centerY },
      { x: candidates[1].x, y: Math.min(box.top, anchor.top) - gap - height },
      { x: Math.min(box.left, anchor.left) - gap - width, y: centerY });
  }
  return candidates.find(clear)
    ?? { x: Math.max(0, Math.min(vw - width, candidates[0].x)), y: Math.max(0, Math.min(vh - height, centerY)) };
}

/** Beyond the shield on the side the cluster grows toward: clear of the time axis, so the label stays put when that appears. */
export function placeShieldLabel(shield: Box, width: number, height: number, obstacles: Box[], vw: number, vh: number, gap: number, up: boolean, right: boolean) {
  const x = Math.max(0, Math.min(vw - width, right ? shield.right - width : shield.left));
  const beyond = (box: Box) => up ? box.top - gap - height : box.bottom + gap;
  let y = beyond(shield);
  for (const box of [...obstacles].sort((a, b) => up ? b.bottom - a.bottom : a.top - b.top)) {
    if (x < box.right && x + width > box.left && y < box.bottom && y + height > box.top) y = beyond(box);
  }
  return { x, y: Math.max(0, Math.min(vh - height, y)) };
}

export function changedSlotNames(previous: Partial<Record<SlotPart, string>>, current: Partial<Record<SlotPart, string>>) {
  return SLOT_PARTS.filter(slot => previous[slot] !== undefined && current[slot] !== undefined && previous[slot] !== current[slot]);
}
