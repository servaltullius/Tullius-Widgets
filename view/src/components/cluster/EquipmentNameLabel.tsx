import { useEffectEvent, useLayoutEffect, useRef } from 'react';
import { placeEquipmentLabel, placeShieldLabel, type SlotPart } from '../../utils/clusterPresentation';
import { FONTS_READY_EVENT } from '../../utils/fontsReady';

const GAP = 6;
/** The number of the stamina left hangs below the shield. */
const GAP_BELOW_SHIELD = GAP + 4;

interface Props {
  slots: SlotPart[];
  names: Partial<Record<SlotPart, string>>;
  host: React.RefObject<HTMLDivElement | null>;
  /** Changes whenever something the label keeps clear of may have moved. */
  placement: string;
  /** For the shield: keeps the label out of it, on the side the cluster grows toward. */
  outside?: { up: boolean; right: boolean };
}

export function EquipmentNameLabel({ slots, names, host, placement, outside }: Props) {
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
    const obstacles = Array.from(root?.querySelectorAll('.cluster-context, .cluster-effects, .cluster-slot, .cluster-level, .cluster-resources, .cluster-shield-companion, .cluster-shield-badge, .cluster-shield-badge b') ?? [])
      .filter(element => element !== slot)
      .map(element => element.getBoundingClientRect());
    const { x, y } = outside
      ? placeShieldLabel(frame, rect.width, rect.height, obstacles, window.innerWidth, window.innerHeight, (outside.up ? GAP : GAP_BELOW_SHIELD) * scale, outside.up, outside.right)
      : placeEquipmentLabel(target, rect.width, rect.height, obstacles, window.innerWidth, window.innerHeight, GAP * scale);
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
