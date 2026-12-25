import { memo, useLayoutEffect, useRef } from 'react';
import { t } from '../../i18n/translations';
import type { Affliction } from '../../types/stats';
import type { ClusterPresentation } from '../../utils/clusterPresentation';
import { clampPercent, resolveExperienceProgress } from '../../utils/hudPresentation';
import type { ShieldFrame } from '../../utils/shieldMotion';
import { formatCompactRemaining } from '../../utils/timedEffectText';
import { CombatChips, LifeChip, type ChipProps } from './ClusterChips';
import { ClusterIcon } from './ClusterIcon';
import { ConditionIcon } from './ConditionIcon';
import { useDelta } from './useDelta';

/** One row of chips is 21px high; anything taller has wrapped. */
const WRAPPED_HEIGHT = 30;
/** A row and the gap to the next one. */
const ROW_PITCH = 27;
const NAMED_AT_ONCE = 3;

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

/** What an affliction is called, on a row that takes no room from the others. */
function NewsRow({ news }: { news: readonly Affliction[] }) {
  const others = news.length - NAMED_AT_ONCE;
  return <div className="cluster-context" data-row="news">
    {news.slice(0, NAMED_AT_ONCE).map(({ formId, name }) => <span key={formId} className="cluster-chip" data-part="affliction">
      <ConditionIcon kind="affliction" size={14} />
      <span>{name}</span>
    </span>)}
    {others > 0 && <span className="cluster-chip" data-part="affliction"><span key={others}>+{others}</span></span>}
  </div>;
}

interface Props extends ChipProps {
  model: ClusterPresentation;
  later: ShieldFrame['later'];
  /** Afflictions to name now. */
  news: readonly Affliction[];
  /** The time axis is drawn here, or may appear at any moment during a fight. */
  axis: boolean;
}

/** The chips beside the shield. Memoized, so the moving axis does not redraw them. */
export const ShieldSide = memo(function ShieldSide({ model, later, news, axis, ...chips }: Props) {
  const side = useRef<HTMLDivElement>(null);
  const levelChip = model.level && model.lifeRow;
  const lifeRow = levelChip || model.life.length > 0;
  const laterChip = later && <LaterChip later={later} />;
  // One row fits above the axis and one below it. When either wraps, all of them move clear of it.
  useLayoutEffect(() => {
    const element = side.current;
    if (!element) return;
    const rows = Array.from(element.children as HTMLCollectionOf<HTMLElement>);
    const chips = rows.filter(row => row.dataset.row !== 'news');
    const wrapped = axis && chips.some(row => row.offsetHeight > WRAPPED_HEIGHT);
    element.setAttribute('data-stacked', String(wrapped));
    // At the top, beside the mark, where that is free; else past all rows, on the side the cluster grows toward.
    element.setAttribute('data-full', String(chips.length > 0 && chips[0].offsetTop < ROW_PITCH));
  });
  return <div className="cluster-shield-side" ref={side} data-axis={axis}>
    {news.length > 0 && <NewsRow news={news} />}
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
