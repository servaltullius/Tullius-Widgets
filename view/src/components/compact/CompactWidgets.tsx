import { memo, useContext, useEffect, useRef, useState } from 'react';
import {
  Axe,
  BowArrow,
  Crosshair,
  Droplet,
  FlaskConical,
  Flame,
  Hammer,
  Hand,
  HandFist,
  HeartPulse,
  Shield,
  Sparkles,
  Sword,
  Swords,
  Wand,
  WandSparkles,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import { standardStatIconMap } from '../../data/standardStatIcons';
import { CompactIconThemeContext, getCompactSlotArt, getCompactStatArt } from './compactIconTheme';
import type { EquippedItemKind, PotionKind } from '../../types/stats';
import { formatDeltaMagnitude, formatThousands, isResistanceOverCap } from '../../utils/hudPresentation';
import { useCooldown } from '../../hooks/useCooldown';

export type CompactTone = 'default' | 'warning' | 'danger' | 'capped' | 'muted';

const DELTA_VISIBLE_MS = 1600;

// Briefly reports how much a counter moved (gold looted, XP gained). Mount does not count.
function useValueDelta(value: number | undefined): { delta: number; key: number } | null {
  const previousRef = useRef(value);
  const [state, setState] = useState<{ delta: number; key: number } | null>(null);

  useEffect(() => {
    const previous = previousRef.current;
    previousRef.current = value;
    if (value === undefined || previous === undefined) return;
    const delta = Math.round(value - previous);
    if (delta === 0) return;
    const show = window.setTimeout(() => setState(prev => ({ delta, key: (prev?.key ?? 0) + 1 })), 0);
    const hide = window.setTimeout(() => setState(null), DELTA_VISIBLE_MS);
    return () => {
      window.clearTimeout(show);
      window.clearTimeout(hide);
    };
  }, [value]);

  return state;
}

// Below the value by default: above it the badge sits right under the combat row and reads
// like a change to the armour figure.
function DeltaBadge({ delta, placement = 'below' }: { delta: { delta: number; key: number } | null; placement?: 'below' | 'right' }) {
  if (!delta) return null;
  return (
    <span
      key={delta.key}
      className={`tw-compact-delta tw-compact-delta--${placement}`}
      data-compact-delta
      data-direction={delta.delta > 0 ? 'up' : 'down'}
    >
      {delta.delta > 0 ? '+' : '\u2212'}{formatDeltaMagnitude(Math.abs(delta.delta))}
    </span>
  );
}

interface CompactStatProps {
  icon: string;
  iconColor: string;
  value: string;
  unit?: string;
  label?: string;
  tone?: CompactTone;
  sub?: string;
  iconSize?: number;
  title?: string;
  /** Raw numeric value; when set, changes flash a short +/- delta. */
  trackValue?: number;
}

// One icon in the compact HUD: the line icon, or the mini Dororong art when that theme is on.
// The art needs about 2x the size to read; the Dororong layout gives the widgets that room.
const DORORONG_ICON_SCALE = 2;

export function CompactIcon({ name, size, color }: { name: string; size: number; color: string }) {
  const source = useContext(CompactIconThemeContext);
  const art = getCompactStatArt(source, name);
  if (art) {
    // Packs over the standard theme keep the line icon's footprint and layout.
    const drawn = Math.round(size * (source.theme === 'dororong' ? DORORONG_ICON_SCALE : 1));
    return (
      <img
        src={art}
        alt=""
        aria-hidden="true"
        data-compact-icon-art={name}
        width={drawn}
        height={drawn}
        style={{ flex: 'none', display: 'block' }}
      />
    );
  }
  const Icon = standardStatIconMap[name];
  return Icon ? <Icon size={size} strokeWidth={1.9} color={color} aria-hidden="true" style={{ flex: 'none' }} /> : null;
}

// Changing text is keyed by its content throughout the compact widgets so every new value is a
// fresh DOM node: in game, Prisma UI (Ultralight) did not repaint a text run that grew wider in
// place, cutting off its end (a clock's last digit after the minute changed).
export const CompactStat = memo(function CompactStat({
  icon,
  iconColor,
  value,
  unit,
  label,
  tone = 'default',
  sub,
  iconSize = 15,
  title,
  trackValue,
}: CompactStatProps) {
  const delta = useValueDelta(trackValue);
  return (
    <div title={title} data-compact-item="stat" style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: 5 }}>
      <CompactIcon name={icon} size={iconSize} color={iconColor} />
      {label && <span key={label} className="tw-compact-label">{label}</span>}
      <div key={`${value}|${unit ?? ''}|${sub ?? ''}`} style={{ display: 'flex', flexDirection: 'column', lineHeight: 1 }}>
        <span className="tw-compact-value" data-tone={tone}>
          {value}
          {unit && <span className="tw-compact-unit">{unit}</span>}
        </span>
        {sub && <span className="tw-compact-sub" style={{ marginTop: 2 }}>{sub}</span>}
      </div>
      <DeltaBadge delta={delta} />
    </div>
  );
});

interface CompactResistanceProps {
  icon: string;
  iconColor: string;
  value: number;
  raw: number;
  cap?: number;
  min?: number;
  rawLabel: string;
  showRaw: 'auto' | 'always' | 'never';
  title?: string;
}

function formatSignedPercent(value: number): string {
  return `${Math.round(value)}`;
}

export const CompactResistance = memo(function CompactResistance({
  icon,
  iconColor,
  value,
  raw,
  cap,
  min,
  rawLabel,
  showRaw,
  title,
}: CompactResistanceProps) {
  const rounded = Math.round(value);
  const differs = Math.abs(raw - value) > 0.5;
  const capped = isResistanceOverCap(raw, cap);
  const tone: CompactTone = rounded < 0 || (min !== undefined && raw < min - 0.05)
    ? 'danger'
    : capped ? 'capped' : rounded === 0 ? 'muted' : 'default';
  const rawVisible = showRaw === 'always' || (showRaw === 'auto' && differs);

  return (
    <div title={title} data-compact-item="resistance" style={{ display: 'flex', alignItems: 'center', gap: 5, minWidth: 54 }}>
      <CompactIcon name={icon} size={16} color={iconColor} />
      <div key={`${Math.round(value)}|${rawVisible ? Math.round(raw) : ''}`} style={{ display: 'flex', flexDirection: 'column', lineHeight: 1 }}>
        <span className="tw-compact-value" data-tone={tone}>
          {formatSignedPercent(value)}
          <span className="tw-compact-unit">%</span>
        </span>
        {rawVisible && (
          <span className="tw-compact-sub" style={{ marginTop: 2 }}>
            {rawLabel} {Math.round(raw)}
          </span>
        )}
      </div>
    </div>
  );
});

interface CompactResourceProps {
  icon: string;
  color: string;
  value: number;
  pct: number;
  tone: 'default' | 'warning' | 'danger';
  /** Stats arrive every 0.1 s in combat and every 0.5 s otherwise; the bar eases over that span. */
  inCombat?: boolean;
}

export const CompactResource = memo(function CompactResource({ icon, color, value, pct, tone, inCombat = false }: CompactResourceProps) {
  const clamped = Math.max(0, Math.min(100, pct));
  return (
    <div data-compact-item="resource" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
      <CompactIcon name={icon} size={14} color={color} />
      <div style={{ width: 96, height: 6, background: 'rgba(8, 8, 8, 0.55)', boxShadow: '0 0 0 1px var(--c-line)' }}>
        {/* Easing over the update interval keeps draining and regenerating smooth without the bar
            trailing the number in combat; scaleX animates without re-laying out the HUD each frame. */}
        <div
          style={{
            width: '100%',
            height: 6,
            background: color,
            transform: `scaleX(${clamped / 100})`,
            transformOrigin: 'left center',
            transition: `transform ${inCombat ? 0.1 : 0.5}s linear`,
          }}
        />
      </div>
      <span key={Math.round(value)} className="tw-compact-value" data-tone={tone === 'default' ? 'default' : tone} style={{ fontSize: 13 }}>
        {Math.round(value)}
      </span>
    </div>
  );
});

interface CompactExperienceRingProps {
  level: number;
  currentXp: number;
  totalXp: number;
  xpLabel: string;
  /** Set while a level-up is waiting to be taken; shown in place of the percentage. */
  levelUpLabel?: string;
  showNumbers?: boolean;
}

const RING_SIZE = 50;
const RING_RADIUS = 21;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

export const CompactExperienceRing = memo(function CompactExperienceRing({
  level,
  currentXp,
  totalXp,
  xpLabel,
  levelUpLabel,
  showNumbers = true,
}: CompactExperienceRingProps) {
  const pct = totalXp > 0 ? Math.max(0, Math.min(1, currentXp / totalXp)) : 0;
  const delta = useValueDelta(currentXp + level * 1e9);
  const xpDelta = delta && Math.abs(delta.delta) < 1e8 ? delta : null;
  const dash = Math.max(0.001, RING_CIRCUMFERENCE * pct);
  return (
    <div data-compact-item="experience" style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
      <div style={{ position: 'relative', width: RING_SIZE, height: RING_SIZE, flex: 'none' }}>
        <svg width={RING_SIZE} height={RING_SIZE} viewBox={`0 0 ${RING_SIZE} ${RING_SIZE}`} aria-hidden="true" style={{ filter: 'none' }}>
          <circle cx={RING_SIZE / 2} cy={RING_SIZE / 2} r={RING_RADIUS} fill="rgba(10, 9, 8, 0.5)" stroke="rgba(236, 231, 219, 0.16)" strokeWidth={3} />
          <circle
            cx={RING_SIZE / 2}
            cy={RING_SIZE / 2}
            r={RING_RADIUS}
            fill="none"
            stroke="var(--c-gold)"
            strokeWidth={3}
            strokeLinecap="round"
            strokeDasharray={`${dash} ${RING_CIRCUMFERENCE}`}
            transform={`rotate(-90 ${RING_SIZE / 2} ${RING_SIZE / 2})`}
          />
        </svg>
        <span
          key={level}
          className="tw-compact-value"
          style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 17, fontWeight: 700 }}
        >
          {level}
        </span>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <span
          key={levelUpLabel ?? Math.floor(pct * 100)}
          className="tw-compact-label"
          style={{ position: 'relative', color: levelUpLabel && 'var(--c-gold)' }}
        >
          {levelUpLabel ?? `${xpLabel} ${Math.floor(pct * 100)}%`}
          <DeltaBadge delta={xpDelta} placement="right" />
        </span>
        {showNumbers && (
          <span key={`${Math.round(currentXp)}/${Math.round(totalXp)}`} className="tw-compact-value" data-compact-xp-numbers style={{ fontSize: 13 }}>
            {formatThousands(currentXp)}
            <span className="tw-compact-unit"> / {formatThousands(totalXp)}</span>
          </span>
        )}
      </div>
    </div>
  );
});

const EQUIP_KIND_ICONS: Record<EquippedItemKind, LucideIcon> = {
  empty: Hand,
  unarmed: HandFist,
  sword: Sword,
  dagger: Sword,
  waraxe: Axe,
  mace: Hammer,
  greatsword: Swords,
  battleaxe: Axe,
  warhammer: Hammer,
  bow: BowArrow,
  crossbow: Crosshair,
  staff: Wand,
  spell: WandSparkles,
  destruction: Flame,
  restoration: HeartPulse,
  alteration: Shield,
  illusion: Sparkles,
  conjuration: WandSparkles,
  shield: Shield,
  torch: Flame,
  other: Zap,
};

const VOICE_ICON = standardStatIconMap.voice;

// lucide has no dagger; a short blade with a cross guard keeps it distinct from the sword.
function DaggerIcon({ size, color, strokeWidth }: { size: number; color: string; strokeWidth: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M17.5 3.5l3 3-8 8-3-3z" />
      <path d="M8 11l5 5" />
      <path d="M10.5 13.5l-5 5" />
      <path d="M4 20l1.5-1.5" />
    </svg>
  );
}

export type EquipSlotKey = 'R' | 'L' | 'Z' | 'P';

const POTION_COLORS: Record<PotionKind, string> = {
  health: '#d8675d',
  magicka: '#6f9be0',
  stamina: '#7fbf74',
  other: '#c3bdb0',
};
const POISON_COLOR = '#a8d46f';
export type EquipNameDisplay = 'always' | 'onChange' | 'never';

interface CompactEquipSlotProps {
  slotKey: EquipSlotKey;
  name: string;
  emptyLabel: string;
  kind: EquippedItemKind;
  value?: number;
  nameDisplay: EquipNameDisplay;
  chargePct?: number | null;
  ammoCount?: number | null;
  /** Doses left of a poison applied to this weapon (0: none). */
  poisonCount?: number;
  /** Left slot while a two-handed weapon (bow, greatsword, ...) fills both hands. */
  heldByOtherHand?: boolean;
  cooldownSec?: number;
  /** Potion slot: tints the flask and always shows the remaining count (even 0). */
  potionKind?: PotionKind;
  /** Shout slot: words learned / unlocked, drawn as three pips. */
  wordsKnown?: number;
  wordsUnlocked?: number;
}

const NAME_FLASH_MS = 3000;
const LOW_CHARGE_PCT = 20;

export const CompactEquipSlot = memo(function CompactEquipSlot({
  slotKey,
  name,
  emptyLabel,
  kind,
  value,
  nameDisplay,
  chargePct = null,
  ammoCount = null,
  poisonCount = 0,
  heldByOtherHand = false,
  cooldownSec = 0,
  potionKind,
  wordsKnown = 0,
  wordsUnlocked = 0,
}: CompactEquipSlotProps) {
  const cooldown = useCooldown(cooldownSec);
  const coolingDown = cooldown.remaining > 0.05;
  const [flashName, setFlashName] = useState<string | null>(null);
  const previousNameRef = useRef(name);

  useEffect(() => {
    if (previousNameRef.current === name) return;
    previousNameRef.current = name;
    if (nameDisplay !== 'onChange') return;
    const show = window.setTimeout(() => setFlashName(name), 0);
    const hide = window.setTimeout(() => setFlashName(null), NAME_FLASH_MS);
    return () => {
      window.clearTimeout(show);
      window.clearTimeout(hide);
    };
  }, [name, nameDisplay]);

  const isEmpty = kind === 'empty' || !name || heldByOtherHand;
  const Icon = slotKey === 'Z' ? VOICE_ICON : EQUIP_KIND_ICONS[kind] ?? EQUIP_KIND_ICONS.other;
  const iconSource = useContext(CompactIconThemeContext);
  // Dororong slots are larger so the character holding the item is easy to read.
  const dororong = iconSource.theme === 'dororong';
  const slotWidth = dororong ? 64 : 54;
  const slotHeight = dororong ? 70 : 60;
  const artSize = dororong ? 56 : 36;
  const visibleName = nameDisplay === 'always' ? (name || emptyLabel) : nameDisplay === 'onChange' ? flashName : null;
  const highlighted = nameDisplay === 'onChange' && flashName !== null;
  const isPotion = slotKey === 'P';
  const showValue = value !== undefined && !isEmpty && (value > 0 || isPotion);
  const showCharge = chargePct !== null && !isEmpty;
  const showAmmo = ammoCount !== null && (kind === 'bow' || kind === 'crossbow') && !heldByOtherHand;
  const showPoison = poisonCount > 0 && !isEmpty;
  // A staff (or any weapon without a damage figure) running low shows the charge as a number,
  // since a short bar alone is easy to miss in combat.
  const showChargeNumber = showCharge && chargePct !== null && chargePct < LOW_CHARGE_PCT && !showValue;
  const potionSpent = isPotion && !isEmpty && value === 0;

  return (
    <div data-compact-item="equip-slot" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, width: slotWidth }}>
      <div
        style={{
          position: 'relative',
          width: slotWidth,
          height: slotHeight,
          boxSizing: 'border-box',
          background: 'var(--c-surface)',
          borderRadius: 3,
          boxShadow: highlighted
            ? '0 0 0 1px rgba(230, 196, 120, 0.9)'
            : isEmpty ? '0 0 0 1px rgba(236, 231, 219, 0.14)' : '0 0 0 1px rgba(236, 231, 219, 0.22)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <span className="tw-compact-label" style={{ position: 'absolute', left: 5, top: 3, fontSize: 10, fontWeight: 700, color: 'var(--c-text-2)' }}>
          {slotKey}
        </span>
        {(() => {
          // Mini Dororong art for the slot when that theme is on (empty slots keep the line icon).
          const artName = isPotion
            ? (isEmpty ? undefined : `potion-${potionKind ?? 'other'}`)
            : slotKey === 'Z' ? (isEmpty ? undefined : 'voice') : isEmpty && !heldByOtherHand ? 'empty' : kind;
          const art = artName ? getCompactSlotArt(iconSource, artName, slotKey === 'L' ? 'left' : 'right') : undefined;
          if (!art) return null;
          return (
            <img
              src={art}
              alt=""
              aria-hidden="true"
              data-compact-slot-art={artName}
              width={artSize}
              height={artSize}
              // Sits a little high so the damage / count figure in the bottom corner stays clear.
              style={{ display: 'block', marginTop: -8, opacity: heldByOtherHand || coolingDown || potionSpent ? 0.4 : 1 }}
            />
          );
        })() ?? (isPotion ? (
          <FlaskConical
            size={24}
            strokeWidth={1.8}
            color={isEmpty ? 'rgba(236, 231, 219, 0.35)' : POTION_COLORS[potionKind ?? 'other']}
            opacity={potionSpent ? 0.45 : 1}
            aria-hidden="true"
          />
        ) : slotKey !== 'Z' && kind === 'dagger' ? (
          <DaggerIcon size={26} strokeWidth={1.8} color="var(--c-text)" />
        ) : Icon && (
          <Icon
            size={26}
            strokeWidth={1.8}
            color={isEmpty || coolingDown ? 'rgba(236, 231, 219, 0.35)' : 'var(--c-text)'}
            aria-hidden="true"
          />
        ))}
        {coolingDown && (
          <>
            <div
              data-compact-cooldown
              style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: `${cooldown.fraction * 100}%`, background: 'rgba(8, 8, 8, 0.5)', borderRadius: '0 0 3px 3px' }}
            />
            <span key={Math.ceil(cooldown.remaining)} className="tw-compact-value" style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'baseline', justifyContent: 'center', paddingTop: 20, fontSize: 16, fontWeight: 700 }}>
              {Math.ceil(cooldown.remaining)}
              <span className="tw-compact-unit">s</span>
            </span>
          </>
        )}
        {slotKey === 'Z' && wordsKnown > 0 && (
          <span data-compact-shout-words style={{ position: 'absolute', right: 5, top: 5, display: 'flex', gap: 2 }}>
            {[0, 1, 2].map(index => (
              <span
                key={index}
                data-state={index < wordsUnlocked ? 'unlocked' : index < wordsKnown ? 'known' : 'unknown'}
                style={{
                  width: 4,
                  height: 4,
                  borderRadius: 2,
                  boxSizing: 'border-box',
                  background: index < wordsUnlocked ? 'var(--c-gold)' : 'transparent',
                  border: `1px solid ${index < wordsKnown ? 'var(--c-gold)' : 'rgba(236, 231, 219, 0.25)'}`,
                  boxShadow: '0 0 1px rgba(0, 0, 0, 0.9)',
                }}
              />
            ))}
          </span>
        )}
        {showAmmo && (
          <span key={ammoCount} className="tw-compact-value" style={{ position: 'absolute', right: 5, top: 3, display: 'flex', alignItems: 'center', gap: 2, fontSize: 10, fontWeight: 700, color: ammoCount === 0 ? 'var(--c-danger)' : 'var(--c-text-2)' }}>
            <svg width={8} height={8} viewBox="0 0 8 8" fill="none" stroke="currentColor" strokeWidth={1.2} strokeLinecap="round" aria-hidden="true" style={{ filter: 'none' }}>
              <path d="M1 7L7 1M4 1h3v3M1 5.5L2.5 7" />
            </svg>
            <span data-compact-ammo>{ammoCount}</span>
          </span>
        )}
        {showPoison && (
          <span
            key={poisonCount}
            className="tw-compact-value"
            data-compact-poison
            style={{ position: 'absolute', left: 5, bottom: showCharge ? 6 : 3, display: 'flex', alignItems: 'center', gap: 1, fontSize: 10, fontWeight: 700, color: POISON_COLOR }}
          >
            <Droplet size={9} strokeWidth={2} fill="currentColor" aria-hidden="true" />
            {poisonCount}
          </span>
        )}
        {showValue && (
          <span
            key={Math.round(value)}
            className="tw-compact-value"
            data-tone={isPotion && value === 0 ? 'danger' : 'default'}
            style={{ position: 'absolute', right: 5, bottom: showCharge ? 6 : 3, fontSize: 12, fontWeight: 700 }}
          >
            {isPotion ? `\u00d7${Math.round(value)}` : Math.round(value)}
          </span>
        )}
        {showChargeNumber && chargePct !== null && (
          <span
            key={Math.round(chargePct)}
            className="tw-compact-value"
            data-compact-charge-number
            style={{ position: 'absolute', right: 5, bottom: 6, fontSize: 11, fontWeight: 600, color: 'var(--c-warn)' }}
          >
            {Math.round(chargePct)}%
          </span>
        )}
        {showCharge && (
          <div data-compact-charge style={{ position: 'absolute', left: 4, right: 4, bottom: 3, height: 2, background: 'rgba(236, 231, 219, 0.16)' }}>
            <div style={{ width: `${chargePct}%`, height: 2, background: chargePct < LOW_CHARGE_PCT ? 'var(--c-warn)' : '#a991e8' }} />
          </div>
        )}
      </div>
      <span
        key={visibleName ?? ''}
        className="tw-compact-label"
        data-compact-equip-name
        style={{ fontSize: 11, color: potionSpent ? '#aaa69b' : 'var(--c-text)', height: 14, maxWidth: 80, overflow: 'hidden', textOverflow: 'ellipsis', visibility: visibleName ? 'visible' : 'hidden' }}
      >
        {visibleName ?? ' '}
      </span>
    </div>
  );
});
