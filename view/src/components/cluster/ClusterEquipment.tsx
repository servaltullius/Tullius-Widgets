import { useEffectEvent, useLayoutEffect, useRef, useState } from 'react';
import { Droplet } from 'lucide-react';
import { FONTS_READY_EVENT } from '../../utils/fontsReady';
import { useCooldown } from '../../hooks/useCooldown';
import { t } from '../../i18n/translations';
import type { EquipNameDisplay, Language } from '../../types/settings';
import type { CombatStats } from '../../types/stats';
import { changedSlotNames, placeEquipmentLabel, type SlotPart } from '../../utils/clusterPresentation';
import { isLeftHandHeldByTwoHanded } from '../../utils/hudPresentation';
import { ClusterIcon } from './ClusterIcon';

const potionColors = { health: '#d8675d', magicka: '#6f9be0', stamina: '#7fbf74', other: '#c3bdb0' };
function slotCount(count: number) {
  return count >= 1000 ? '999+' : String(count);
}

function Slot({ slot, stats, lang }: { slot: SlotPart; stats: CombatStats; lang: Language }) {
  const eq = stats.equipped;
  const hand = slot === 'leftHand' || slot === 'rightHand' ? slot : null;
  const held = slot === 'leftHand' && isLeftHandHeldByTwoHanded(stats);
  const isPotion = slot === 'potion';
  const isVoice = slot === 'voice';
  const empty = hand ? !eq[hand] || eq[`${hand}Kind`] === 'empty' : isPotion ? eq.potionCount === null : !eq.voice;
  const icon = hand ? empty ? 'empty' : eq[`${hand}Kind`] : isPotion ? `potion-${eq.potionKind}` : 'voice';
  const damage = hand && !held && !empty ? Math.round(stats.offense[`${hand}Damage`]) : 0;
  const charge = hand && !held && !empty ? eq[`${hand}ChargePct`] : null;
  const poison = hand && !held && !empty ? eq[`${hand}PoisonCount`] : 0;
  const bow = !held && (icon === 'bow' || icon === 'crossbow');
  const cooldown = useCooldown(isVoice && !empty ? eq.voiceCooldownSec : 0);
  const words = isVoice && !empty && eq.voiceType === 'shout' && eq.voiceWordsKnown > 0;
  let value = damage > 0 ? String(damage) : '';
  if (charge !== null && charge < 20 && !value) value = Math.round(charge) + '%';
  if (isPotion && eq.potionCount !== null) value = '×' + slotCount(eq.potionCount);
  if (isVoice && !empty && cooldown.remaining > 0.05) value = Math.ceil(cooldown.remaining) + 's';
  const hasTop = bow || words;
  const hasBottom = Boolean(value || poison);
  const stacked = poison > 0 && value.length + String(poison).length > 5;
  const valueHeight = stacked ? 20 : hasBottom ? 12 : 0;
  const artSize = Math.min(36, 39 - (hasTop ? 9 : 0) - valueHeight - (charge !== null ? 4 : 0));
  return <div className="cluster-slot" data-slot={slot} data-empty={empty || held}
    style={{ gridTemplateRows: `${hasTop ? 9 : 0}px 1fr ${valueHeight}px ${charge !== null ? 4 : 0}px` }}>
    {bow && <span className="cluster-ammo" key={'ammo' + eq.ammoCount} data-danger={!eq.ammoCount}>↗ {eq.ammoCount === null ? '—' : slotCount(eq.ammoCount)}</span>}
    {words && <span className="cluster-words">{[0, 1, 2].map(i =>
      <i key={i} data-known={i < eq.voiceWordsKnown} data-unlocked={i < eq.voiceWordsUnlocked} />)}</span>}
    <span className="cluster-art" data-muted={empty || cooldown.remaining > 0.05 || (isPotion && eq.potionCount === 0)}>
      {held ? t(lang, 'clusterTwoHanded') : <ClusterIcon name={icon} defaultArt={empty && (isPotion || isVoice)} hand={slot === 'leftHand' ? 'left' : 'right'}
        color={isPotion ? potionColors[eq.potionKind] : undefined} size={artSize} />}
    </span>
    {hasBottom && <span className="cluster-slot-values" data-stacked={stacked}>
      {poison > 0 && <small key={'poison' + poison}><Droplet size={8} fill="currentColor" aria-hidden="true" />{poison}</small>}
      {value && <b key={value} data-danger={isPotion && eq.potionCount === 0}>{value}</b>}
    </span>}
    {charge !== null && <span className="cluster-charge"><i style={{ width: charge + '%', background: charge < 20 ? 'var(--c-warn)' : '#a991e8' }} /></span>}
  </div>;
}

function NameLabel({ slots, names, host, placement }: { slots: SlotPart[]; names: Partial<Record<SlotPart, string>>; host: React.RefObject<HTMLDivElement | null>; placement: string }) {
  const label = useRef<HTMLDivElement>(null);
  const targetSlot = slots.length === 1 ? slots[0] : 'rightHand';
  const place = useEffectEvent(() => {
    const box = host.current, tag = label.current;
    if (!box || !tag) return;
    const frame = box.getBoundingClientRect();
    const scale = frame.width / box.offsetWidth;
    if (!(scale > 0) || !Number.isFinite(scale)) return;
    const slot = box.querySelector('[data-slot="' + targetSlot + '"]');
    const centerX = frame.left + frame.width / 2;
    const centerY = frame.top + frame.height / 2;
    const target = slot?.getBoundingClientRect() ?? { left: centerX, right: centerX, top: centerY, bottom: centerY };
    const rect = tag.getBoundingClientRect();
    const root = box.closest('.cluster-main');
    const obstacles = Array.from(root?.querySelectorAll('.cluster-context, .cluster-effects, .cluster-slot, .cluster-level, .cluster-resources') ?? [])
      .filter(element => element !== slot)
      .map(element => element.getBoundingClientRect());
    const { x, y } = placeEquipmentLabel(target, rect.width, rect.height, obstacles, window.innerWidth, window.innerHeight, 6 * scale);
    tag.style.left = (x - frame.left) / scale + 'px';
    tag.style.top = (y - frame.top) / scale + 'px';
  });
  useLayoutEffect(() => {
    const root = host.current?.closest('.cluster-main');
    const measure = () => place();
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(measure) : null;
    if (root) observer?.observe(root);
    if (label.current) observer?.observe(label.current);
    window.addEventListener(FONTS_READY_EVENT, measure);
    window.addEventListener('resize', measure);
    return () => {
      window.removeEventListener(FONTS_READY_EVENT, measure);
      window.removeEventListener('resize', measure);
      observer?.disconnect();
    };
  }, [host]);
  const text = slots.map(slot => names[slot]).join('\n');
  useLayoutEffect(() => { place(); }, [targetSlot, placement, text]);
  return <div className="cluster-name" ref={label}>{slots.map(slot => <div key={slot + names[slot]}>{names[slot]}</div>)}</div>;
}

export function ClusterEquipment({ slots, cross, stats, lang, mode, placement }: {
  slots: SlotPart[]; cross: boolean; stats: CombatStats; lang: Language; mode: EquipNameDisplay; placement: string;
}) {
  const host = useRef<HTMLDivElement>(null);
  const names: Partial<Record<SlotPart, string>> = {};
  const identities: Partial<Record<SlotPart, string>> = {};
  const eq = stats.equipped;
  for (const slot of slots) {
    const held = slot === 'leftHand' && isLeftHandHeldByTwoHanded(stats);
    const name = slot === 'potion' ? (eq.potionCount === null ? '' : eq.potionName)
      : eq[slot];
    identities[slot] = JSON.stringify([held, name]);
    names[slot] = held ? t(lang, 'clusterTwoHanded') : name || t(lang, 'equippedEmpty');
  }
  const previous = useRef(identities);
  const timers = useRef(new Map<SlotPart, number>());
  const [flashing, setFlashing] = useState<SlotPart[]>([]);
  useLayoutEffect(() => {
    const changed = mode === 'onChange' ? changedSlotNames(previous.current, identities) : [];
    const removed = mode === 'onChange' ? Object.keys(previous.current).filter(slot => !(slot in names))
      : [...timers.current.keys()];
    for (const slot of removed as SlotPart[]) {
      window.clearTimeout(timers.current.get(slot));
      timers.current.delete(slot);
    }
    previous.current = identities;
    for (const slot of changed) {
      window.clearTimeout(timers.current.get(slot));
      timers.current.set(slot, window.setTimeout(() => {
        timers.current.delete(slot);
        setFlashing(current => current.filter(s => s !== slot));
      }, 3000));
    }
    if (changed.length || removed.length) {
      queueMicrotask(() => setFlashing(current => [...new Set([...current.filter(s => !removed.includes(s)), ...changed])]));
    }
  });
  useLayoutEffect(() => {
    const running = timers.current;
    return () => { for (const timer of running.values()) window.clearTimeout(timer); };
  }, []);
  const labelled = mode === 'always' ? slots : mode === 'onChange' ? slots.filter(slot => flashing.includes(slot)) : [];
  return <div ref={host} className="cluster-equipment" data-cross={cross}>
    {slots.map(slot => <Slot key={slot} slot={slot} stats={stats} lang={lang} />)}
    {labelled.length > 0 && <NameLabel slots={labelled} names={names} host={host} placement={placement} />}
  </div>;
}
