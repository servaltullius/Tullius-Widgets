import { memo, useMemo } from 'react';
import { AXIS_CLASP, AXIS_END, AXIS_LIFT, AXIS_LIMIT_SEC, AXIS_WAITING, axisX, SHIELD_CENTER } from '../../utils/shieldGeometry';
import { arrivalsDrawing, AXIS_BAR, stemsDrawing } from '../../utils/shieldDrawing';
import { INK } from '../../utils/shieldColors';
import type { AxisItem, UpcomingEvent } from '../../utils/shieldMotion';
import { formatCompactRemaining } from '../../utils/timedEffectText';
import { ClusterIcon } from './ClusterIcon';
import { ShieldCanvas } from './ShieldCanvas';
import { useShieldPart, type ShieldClock } from './useShieldFrame';

/** Within this many seconds an icon is filled in: it is about to matter. */
const NEAR_SEC = 5;
const MARKS = [[5, '5'], [15, '15'], [60, '60s']] as const;
const BAR_BOX = { left: AXIS_CLASP - 12, top: SHIELD_CENTER - 12, width: AXIS_END - AXIS_CLASP + 16, height: 24 };
const STEMS_BOX = { left: AXIS_CLASP, top: SHIELD_CENTER - AXIS_LIFT, width: AXIS_END - AXIS_CLASP + 4, height: 2 * AXIS_LIFT };
/** The right side of the rim and the ring around the clasp. */
const ARRIVALS_BOX = { left: SHIELD_CENTER, top: SHIELD_CENTER - 84, width: AXIS_CLASP - SHIELD_CENTER + 28, height: 168 };

const place = (x: number, y: number, right: boolean) => ({ transform: `translate(${right ? 2 * SHIELD_CENTER - x : x}px, ${y}px)` });

const AxisIcon = memo(function AxisIcon({ item, x, lift = 1, right }: { item: UpcomingEvent; x: number; lift?: AxisItem['lift']; right: boolean }) {
  const { id, icon, packIcon, harmful, color, remaining } = item;
  const seconds = Math.ceil(remaining), label = remaining > AXIS_LIMIT_SEC ? formatCompactRemaining(seconds) : String(seconds);
  const near = remaining <= NEAR_SEC;
  return <div className="cluster-shield-event" data-event={id} data-harmful={harmful} data-near={near}
    style={{ ...place(x, SHIELD_CENTER + AXIS_LIFT * lift * (harmful ? 1 : -1), right), color }}>
    <span className="cluster-shield-coin" style={near ? { background: color } : undefined}>
      <ClusterIcon name={icon} packName={packIcon} size={18} color={near ? INK : color} />
    </span>
    {remaining >= 1 && <b key={label}>{label}</b>}
  </div>;
});

/** The player's own effects ride above the bar, harmful effects below it. One of each may wait past its end. */
export const ShieldAxis = memo(function ShieldAxis({ clock, right, fit }: { clock: ShieldClock; right: boolean; fit: string }) {
  const axis = useShieldPart(clock, frame => frame.axis), waiting = useShieldPart(clock, frame => frame.waiting);
  const arrivals = useShieldPart(clock, frame => frame.arrivals);
  const hiddenHelpful = useShieldPart(clock, frame => frame.hiddenHelpful), hiddenHarmful = useShieldPart(clock, frame => frame.hiddenHarmful);
  const stems = useMemo(() => stemsDrawing(axis), [axis]);
  const lights = useMemo(() => arrivalsDrawing(arrivals), [arrivals]);
  return <div className="cluster-shield-axis" data-arrivals={arrivals.length}>
    <ShieldCanvas drawing={AXIS_BAR} box={BAR_BOX} mirrored={right} fit={fit} />
    <ShieldCanvas drawing={stems} box={STEMS_BOX} mirrored={right} fit={fit} />
    {arrivals.length > 0 && <ShieldCanvas drawing={lights} box={ARRIVALS_BOX} mirrored={right} fit={fit} />}
    {MARKS.map(([seconds, label]) => <span key={seconds} className="cluster-shield-tick" style={place(axisX(seconds), SHIELD_CENTER, right)}><i>{label}</i></span>)}
    {axis.map(item => <AxisIcon key={item.id} item={item} x={item.x} lift={item.lift} right={right} />)}
    {waiting.map(item => <AxisIcon key={item.id} item={item} x={AXIS_WAITING} right={right} />)}
    {([[false, hiddenHelpful], [true, hiddenHarmful]] as const).map(([harmful, count]) => count > 0 && axis.length > 0 &&
      <b key={`${harmful} ${count}`} className="cluster-shield-more" data-harmful={harmful} style={place(waiting.some(item => item.harmful === harmful) ? AXIS_WAITING + 38 : AXIS_END + 24, SHIELD_CENTER + AXIS_LIFT * (harmful ? 1 : -1), right)}>+{count}</b>)}
  </div>;
});
