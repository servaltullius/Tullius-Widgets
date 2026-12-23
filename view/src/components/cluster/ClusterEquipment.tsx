import { useRef } from 'react';
import { Droplet } from 'lucide-react';
import { useCooldown } from '../../hooks/useCooldown';
import { t } from '../../i18n/translations';
import type { EquipNameDisplay, Language } from '../../types/settings';
import type { CombatStats } from '../../types/stats';
import type { SlotPart } from '../../utils/clusterPresentation';
import { formatSlotCount, readEquipmentSlot } from '../../utils/equipmentSlots';
import { ClusterIcon } from './ClusterIcon';
import { EquipmentNameLabel } from './EquipmentNameLabel';
import { useEquipmentNames } from './useEquipmentNames';

const potionColors = { health: '#d8675d', magicka: '#6f9be0', stamina: '#7fbf74', other: '#c3bdb0' };

function Slot({ slot, stats, lang }: { slot: SlotPart; stats: CombatStats; lang: Language }) {
  const { empty, held, icon, damage, charge, poison, ammo, words, count } = readEquipmentSlot(slot, stats);
  const isPotion = slot === 'potion';
  const isVoice = slot === 'voice';
  const cooldown = useCooldown(isVoice && !empty ? stats.equipped.voiceCooldownSec : 0);
  let value = damage > 0 ? String(damage) : '';
  if (charge !== null && charge < 20 && !value) value = Math.round(charge) + '%';
  if (count !== null) value = '×' + formatSlotCount(count);
  if (isVoice && !empty && cooldown.remaining > 0.05) value = Math.ceil(cooldown.remaining) + 's';
  const hasTop = Boolean(ammo || words);
  const hasBottom = Boolean(value || poison);
  const stacked = poison > 0 && value.length + String(poison).length > 5;
  const valueHeight = stacked ? 20 : hasBottom ? 12 : 0;
  const artSize = Math.min(36, 39 - (hasTop ? 9 : 0) - valueHeight - (charge !== null ? 4 : 0));
  return <div className="cluster-slot" data-slot={slot} data-empty={empty || held}
    style={{ gridTemplateRows: `${hasTop ? 9 : 0}px 1fr ${valueHeight}px ${charge !== null ? 4 : 0}px` }}>
    {ammo && <span className="cluster-ammo" key={'ammo' + ammo.count} data-danger={!ammo.count}>↗ {ammo.count === null ? '—' : formatSlotCount(ammo.count)}</span>}
    {words && <span className="cluster-words">{[0, 1, 2].map(i =>
      <i key={i} data-known={i < words.known} data-unlocked={i < words.unlocked} />)}</span>}
    <span className="cluster-art" data-muted={empty || cooldown.remaining > 0.05 || count === 0}>
      {held ? t(lang, 'clusterTwoHanded') : <ClusterIcon name={icon} defaultArt={empty && (isPotion || isVoice)} hand={slot === 'leftHand' ? 'left' : 'right'}
        color={isPotion ? potionColors[stats.equipped.potionKind] : undefined} size={artSize} />}
    </span>
    {hasBottom && <span className="cluster-slot-values" data-stacked={stacked}>
      {poison > 0 && <small key={'poison' + poison}><Droplet size={8} fill="currentColor" aria-hidden="true" />{poison}</small>}
      {value && <b key={value} data-danger={count === 0}>{value}</b>}
    </span>}
    {charge !== null && <span className="cluster-charge"><i style={{ width: charge + '%', background: charge < 20 ? 'var(--c-warn)' : '#a991e8' }} /></span>}
  </div>;
}

export function ClusterEquipment({ slots, cross, stats, lang, mode, placement }: {
  slots: SlotPart[]; cross: boolean; stats: CombatStats; lang: Language; mode: EquipNameDisplay; placement: string;
}) {
  const host = useRef<HTMLDivElement>(null);
  const { names, labelled } = useEquipmentNames(slots, stats, lang, mode);
  return <div ref={host} className="cluster-equipment" data-cross={cross}>
    {slots.map(slot => <Slot key={slot} slot={slot} stats={stats} lang={lang} />)}
    {labelled.length > 0 && <EquipmentNameLabel slots={labelled} names={names} host={host} placement={placement} />}
  </div>;
}
