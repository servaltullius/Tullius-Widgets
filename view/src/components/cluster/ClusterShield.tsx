import { useContext, useMemo, useRef } from 'react';
import { Droplet } from 'lucide-react';
import type { Affliction } from '../../types/stats';
import type { ClusterPresentation, SlotPart } from '../../utils/clusterPresentation';
import { formatSlotCount, readEquipmentSlot, type EquipmentSlotReading } from '../../utils/equipmentSlots';
import { INK } from '../../utils/shieldColors';
import { polar, SHIELD_SIZE, type Pool } from '../../utils/shieldGeometry';
import { ironColor } from '../../utils/shieldDrawing';
import { isShieldResting, isVoiceCooling, shieldModel, shieldSample, type ShieldBadge } from '../../utils/shieldPresentation';
import { CompactIconThemeContext, getCompactSlotArt } from '../compact/compactIconTheme';
import type { ChipProps } from './ClusterChips';
import { ClusterIcon } from './ClusterIcon';
import { ConditionIcon } from './ConditionIcon';
import { EquipmentNameLabel } from './EquipmentNameLabel';
import { ShieldAxis } from './ShieldAxis';
import { ShieldAilment, ShieldFace, ShieldRim, ShieldVoice } from './ShieldCanvas';
import { ShieldSide } from './ShieldSide';
import { useEquipmentNames } from './useEquipmentNames';
import { useShieldClock, useShieldPart, type ShieldClock } from './useShieldFrame';

const REST_SCALE = 0.72;
/** The background opacity the shield's own shades are drawn for. */
const DEFAULT_OPACITY = 70;
/** Theme pictures carry a border that the line icons do not have. */
const THEME_ART_MARGIN = 9;
const LOW_CHARGE = 20;
/** Light enough to read on the shield and past its rim. */
const VITAL_INK = { health: '#ff7a6a', magicka: '#8db8f5', stamina: '#a6de87' } as const;
/** Badges line up over the top, clear of the magicka number and the time axis, and as close to the rim as they fit. */
const BADGE_RADIUS = 97, BADGE_FROM = 22, BADGE_STEP = 25;

function CellIcon({ x, y, size, themed, ...icon }: { x: number; y: number; size: number; themed: boolean; name: string; hand?: 'left' | 'right'; color?: string; defaultArt?: boolean }) {
  const drawn = themed && !icon.defaultArt ? size + THEME_ART_MARGIN : size;
  return <span className="cluster-shield-mark" style={{ left: x, top: y }}><ClusterIcon {...icon} size={drawn} /></span>;
}

/** What is left of a pool, past the rim beside its strip. */
function PoolNumber({ clock, pool, right }: { clock: ShieldClock; pool: Pool; right: boolean }) {
  const points = useShieldPart(clock, frame => pool === 'magicka' ? frame.magickaText : frame.staminaText);
  // The number is a new element at each value; the one around it stays, so a blink is not cut short.
  return points !== null && <span data-resource={pool}>
    <b key={points} className="cluster-shield-pool" data-pool={pool} data-right={right} style={{ color: VITAL_INK[pool] }}>{points}</b>
  </span>;
}

/** A hand's cell. Its numbers show once the weapon is out. */
function HandCell({ slot, reading, twoHanded, engaged, themed }: {
  slot: 'leftHand' | 'rightHand'; reading: EquipmentSlotReading; twoHanded: boolean; engaged: boolean; themed: boolean;
}) {
  const { empty, held, icon, damage, charge, poison } = reading;
  const left = slot === 'leftHand';
  const x = left ? 42 : 132;
  const lowCharge = charge !== null && charge < LOW_CHARGE;
  const number = damage > 0 ? String(damage) : lowCharge ? Math.round(charge) + '%' : '';
  const detailed = engaged && !held && Boolean(number || charge !== null);
  return <div className="cluster-shield-cell" data-slot={slot} data-empty={empty} data-held={held} style={{ left: x - 24, top: 64 - 14, width: 48, height: 74 }}>
    {/* The picture of a two-handed weapon is on the right; a faint copy marks the hand it takes. */}
    <CellIcon x={24} y={detailed ? 29 : 38} size={held ? 30 : twoHanded ? 36 : 30} themed={themed} name={icon} hand={left ? 'left' : 'right'} />
    {engaged && number && <b key={number} style={{ top: 48 }} data-danger={lowCharge && !damage}>{number}</b>}
    {engaged && charge !== null && <span className="cluster-charge" style={{ top: 66 }}>
      <i style={{ width: charge + '%', background: lowCharge ? 'var(--c-warn)' : '#a991e8' }} /></span>}
    {engaged && poison > 0 && <small key={'poison' + poison} style={{ top: 2 }}><Droplet size={9} fill="currentColor" aria-hidden="true" />{poison}</small>}
  </div>;
}

function Badge({ kind, count, place, right }: ShieldBadge & { place: number; right: boolean }) {
  const [x, y] = polar(BADGE_RADIUS, BADGE_FROM - BADGE_STEP * place);
  return <span className="cluster-shield-badge" data-badge={kind} style={{ left: right ? SHIELD_SIZE - x : x, top: y }}>
    {kind === 'encumbered' ? <ClusterIcon name="weight" size={18} /> : <ConditionIcon kind={kind} size={18} />}
    {count !== null && <b key={count}>{count}</b>}
  </span>;
}

function Ammo({ count }: { count: number | null }) {
  return <div className="cluster-shield-ammo" data-danger={!count}>
    <svg width="26" height="11" viewBox="0 0 26 11" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
      <path d="M4 5.5H24M24 5.5L18.5 1M24 5.5L18.5 10M4 5.5L1 2M4 5.5L1 9" />
    </svg>
    <b key={count}>{count === null ? '—' : formatSlotCount(count)}</b>
  </div>;
}

interface Props extends ChipProps {
  placement: string;
  model: ClusterPresentation;
  right: boolean;
  up: boolean;
  news: readonly Affliction[];
  /** False while the HUD is faded out, so nothing is animated unseen. */
  running: boolean;
  editing: boolean;
}

export function ClusterShield({ model, stats, settings, lang, nowMs, placement, right, up, news, running, editing }: Props) {
  const source = useContext(CompactIconThemeContext);
  const themed = source.theme === 'dororong';
  const shield = useMemo(() => shieldModel(stats, model, settings), [stats, model, settings]);
  const sample = useMemo(() => shieldSample(stats, shield, model, settings), [stats, shield, model, settings]);
  const clock = useShieldClock(sample, running);
  // The moving parts read the clock themselves; this component follows only what changes its layout.
  const resting = useShieldPart(clock, frame => isShieldResting(shield, frame));
  const onAxis = useShieldPart(clock, frame => frame.axis.length > 0 || frame.arrivals.length > 0);
  const later = useShieldPart(clock, frame => frame.later);
  const voiceSec = useShieldPart(clock, ({ voice }) => isVoiceCooling(voice) ? Math.ceil(voice.remaining) : 0);
  const voiceLit = useShieldPart(clock, frame => frame.voiceGlow > 0.5);
  const { engaged } = shield;
  const body = useRef<HTMLDivElement>(null);
  const { names, labelled } = useEquipmentNames(model.slots, stats, lang, settings.equipped.nameDisplay);
  const shown = (slot: SlotPart) => model.slots.includes(slot);
  const rightHand = readEquipmentSlot('rightHand', stats), leftHand = readEquipmentSlot('leftHand', stats);
  const voice = readEquipmentSlot('voice', stats), potion = readEquipmentSlot('potion', stats);
  const axis = sample.showAxis && (editing || onAxis);
  const { potionKind } = stats.equipped;
  const need = potionKind === 'other' || shield[potionKind] > 0.5 ? undefined : VITAL_INK[potionKind];
  // The companion of the Dororong theme hides behind the plates and shows more as they fall off.
  // The second badge takes the place where it looks out.
  const companion = themed ? getCompactSlotArt(source, 'unarmed', 'right') : undefined;
  const scale = resting ? REST_SCALE : 1;
  const fit = placement + scale;

  return <div className="cluster-shield" data-right={right} data-up={up} data-engaged={engaged} data-resting={resting}>
    <div className="cluster-shield-body" ref={body} style={{ width: SHIELD_SIZE * scale, height: SHIELD_SIZE * scale }}>
      <div className="cluster-shield-plate" style={{ transform: `scale(${scale})` }}>
        <ShieldAilment clock={clock} right={right} fit={fit} />
        {companion && shield.badges.length < 2 && <img className="cluster-shield-companion" src={companion} alt="" width={60} height={60} data-low={shield.low} />}
        <ShieldFace engaged={engaged} sneaking={shield.sneaking} density={Math.min(1.16, settings.general.opacity / DEFAULT_OPACITY)}
          hurt={shield.healthText !== null} low={shield.low} levelUp={shield.levelUp} fit={fit} />
        {shown('voice') && <ShieldVoice clock={clock} fit={fit} />}
        {shown('voice') && <div className="cluster-shield-cell" data-slot="voice" data-empty={voice.empty} style={{ left: 64, top: 22, width: 48, height: 36 }}>
          {voiceSec > 0 ? <b key={voiceSec} className="cluster-shield-cooldown">{voiceSec}<small>s</small></b>
            : <CellIcon x={24} y={voice.words ? 21 : 19} size={voice.words ? 27 : 29} themed={themed} name="voice" hand="right"
              defaultArt={voice.empty} color={voiceLit ? INK : undefined} />}
          {voice.words && <span className="cluster-words">{[0, 1, 2].map(i =>
            <i key={i} data-known={i < voice.words!.known} data-unlocked={i < voice.words!.unlocked} />)}</span>}
        </div>}
        {shown('leftHand') && !(leftHand.held && engaged && rightHand.ammo) &&
          <HandCell slot="leftHand" reading={leftHand} twoHanded={false} engaged={engaged} themed={themed} />}
        {shown('rightHand') && <HandCell slot="rightHand" reading={rightHand} twoHanded={leftHand.held} engaged={engaged} themed={themed} />}
        {shown('rightHand') && engaged && rightHand.ammo && <Ammo count={rightHand.ammo.count} />}
        {shown('potion') && <div className="cluster-shield-cell" data-slot="potion" data-empty={potion.empty || potion.count === 0} style={{ left: 58, top: 119, width: 64, height: 32 }}>
          <CellIcon x={engaged && potion.count !== null ? 18 : 30} y={16} size={29} themed={themed} name={potion.icon} hand="right" defaultArt={potion.empty} color={need} />
          {engaged && potion.count !== null && <b key={potion.count} style={{ left: 48, top: 14 }} data-danger={potion.count === 0}>×{formatSlotCount(potion.count)}</b>}
        </div>}
        <ShieldRim clock={clock} showResources={shield.showResources}
          color={ironColor(shield.health, engaged)} plain={ironColor(1, engaged || shield.health < 1)} sneaking={shield.sneaking} right={right} fit={fit} />
        {(['magicka', 'stamina'] as const).map(pool => <PoolNumber key={pool} clock={clock} pool={pool} right={right} />)}
        {shield.healthText !== null
          ? <b key={shield.healthText} className="cluster-shield-health" data-low={shield.low}>{shield.healthText}<small>%</small></b>
          : companion && <span className="cluster-shield-face" data-gold={shield.levelUp}><img src={companion} alt="" width={74} height={74} /></span>}
        {shield.badges.map((badge, place) => <Badge key={badge.kind} {...badge} place={place} right={right} />)}
        {axis && <ShieldAxis clock={clock} right={right} fit={fit} />}
      </div>
      {labelled.length > 0 && <EquipmentNameLabel slots={labelled} names={names} host={body} placement={fit + shield.badges.map(({ kind, count }) => kind + count).join() + news.length} outside={{ up, right }} />}
    </div>
    <ShieldSide model={model} news={news} stats={stats} settings={settings} lang={lang} nowMs={nowMs} later={later} axis={axis || (engaged && sample.showAxis)} />
  </div>;
}
