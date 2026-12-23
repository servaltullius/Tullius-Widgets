import { memo, useLayoutEffect, useRef } from 'react';
import { t } from '../../i18n/translations';
import type { ClusterPresentation } from '../../utils/clusterPresentation';
import { clampPercent, resolveExperienceProgress } from '../../utils/hudPresentation';
import type { ShieldFrame } from '../../utils/shieldMotion';
import { formatCompactRemaining } from '../../utils/timedEffectText';
import { CombatChips, LifeChip, type ChipProps } from './ClusterChips';
import { ClusterIcon } from './ClusterIcon';
import { useDelta } from './useDelta';

/** One row of chips is 21px high; anything taller has wrapped. */
const WRAPPED_HEIGHT = 30;

function LevelChip({ stats, settings, lang }: Pick<ChipProps, 'stats' | 'settings' | 'lang'>) {
  const { currentXp, totalXpForNextLevel, levelUpPending } = resolveExperienceProgress(stats.playerInfo);
  const delta = useDelta(currentXp);
  const progress = totalXpForNextLevel ? clampPercent(currentXp / totalXpForNextLevel * 100) : 0;
  const level = stats.playerInfo.level + (levelUpPending ? ' ' + t(lang, 'clusterLevelUp') : '');
  return <span className="cluster-chip" data-part="level" data-tone={levelUpPending ? 'capped' : undefined}>
    <ClusterIcon name="level" size={13} color="var(--c-gold)" />
    <span key={level}>{level}</span>
    <meter data-combined="true" min={0} max={100} value={progress} />
    {delta > 0 && <small className="cluster-delta">+{delta}{settings.experience.showNumbers && <em>{currentXp} / {totalXpForNextLevel}</em>}</small>}
  </span>;
}

/** Long effects have no place on the axis; the next one to end is told here instead. */
function LaterChip({ later }: { later: NonNullable<ShieldFrame['later']> }) {
  const { event, remaining, others } = later;
  const time = formatCompactRemaining(remaining);
  return <span className="cluster-chip" data-part="effects" data-tone={event.harmful ? 'danger' : undefined}>
    <ClusterIcon name={event.icon} packName={event.packIcon} size={13} color={event.color} />
    <span key={`${time} ${others}`}>{time}{others > 0 && <small> +{others}</small>}</span>
  </span>;
}

interface Props extends ChipProps {
  model: ClusterPresentation;
  later: ShieldFrame['later'];
  /** The time axis is drawn here, or may appear at any moment during a fight. */
  axis: boolean;
}

/** The chips beside the shield. Memoized, so the moving axis does not redraw them. */
export const ShieldSide = memo(function ShieldSide({ model, later, axis, ...chips }: Props) {
  const side = useRef<HTMLDivElement>(null);
  const levelChip = model.level && model.lifeRow;
  const lifeRow = levelChip || model.life.length > 0;
  const laterChip = later && <LaterChip later={later} />;
  // One row fits above the axis and one below it. When either wraps, all of them move clear of it.
  useLayoutEffect(() => {
    const element = side.current;
    if (!element) return;
    const wrapped = axis && Array.from(element.children).some(row => (row as HTMLElement).offsetHeight > WRAPPED_HEIGHT);
    element.setAttribute('data-stacked', String(wrapped));
  });
  return <div className="cluster-shield-side" ref={side} data-axis={axis}>
    {lifeRow && <div className="cluster-context" data-row="life">
      {levelChip && <LevelChip key={chips.stats.playerInfo.level} {...chips} />}
      {model.life.map(part => <LifeChip key={part} {...chips} part={part} />)}
      {laterChip}
    </div>}
    {(model.combat.length > 0 || (laterChip && !lifeRow)) && <div className="cluster-context" data-row="combat">
      <CombatChips chips={model.combat} lang={chips.lang} />
      {!lifeRow && laterChip}
    </div>}
  </div>;
});
