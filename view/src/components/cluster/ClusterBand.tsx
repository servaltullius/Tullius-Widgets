import { t } from '../../i18n/translations';
import type { ClusterPresentation } from '../../utils/clusterPresentation';
import { clampPercent, resolveExperienceProgress } from '../../utils/hudPresentation';
import { CombatChips, ConditionChips, LifeChip, type ChipProps } from './ClusterChips';
import { ClusterEquipment } from './ClusterEquipment';
import { useDelta } from './useDelta';

interface Props extends ChipProps {
  placement: string;
  model: ClusterPresentation;
}

function Level({ stats, settings, lang }: Pick<Props, 'stats' | 'settings' | 'lang'>) {
  const { currentXp, totalXpForNextLevel, levelUpPending } = resolveExperienceProgress(stats.playerInfo);
  const delta = useDelta(currentXp);
  const pct = totalXpForNextLevel ? clampPercent(currentXp / totalXpForNextLevel * 100) : 0;
  return <div className="cluster-level" data-part="level" data-pending={levelUpPending}>
    <svg viewBox="0 0 52 52" aria-hidden="true">
      <circle cx="26" cy="26" r="24" fill="var(--c-surface)" stroke="var(--c-line)" strokeWidth="3" />
      <circle cx="26" cy="26" r="24" fill="none" stroke="var(--c-gold)" strokeWidth="3" strokeLinecap="round"
        pathLength="100" strokeDasharray={pct + ' 100'} transform="rotate(-90 26 26)" />
    </svg>
    <b key={stats.playerInfo.level}>{stats.playerInfo.level}</b>
    {levelUpPending && <small>{t(lang, 'clusterLevelUp')}</small>}
    {delta > 0 && <span className="cluster-delta" key={currentXp}>+{delta}{settings.experience.showNumbers && <em>{currentXp} / {totalXpForNextLevel}</em>}</span>}
  </div>;
}

export function ClusterBand(props: Props) {
  const { model, stats, settings, lang } = props;
  const band = model.level || model.resources.length > 0 || model.slots.length > 0;
  return <div className="cluster-stack" data-band={band} data-resources={model.resources.length > 0}>
    {/* On the far side of the other rows: only an attached effect list makes way for it. */}
    {model.conditions.length > 0 && <div className="cluster-context" data-row="conditions">
      <ConditionChips conditions={model.conditions} lang={lang} />
    </div>}
    {model.life.length > 0 && <div className="cluster-context" data-row="life">
      {model.life.map(part => <LifeChip key={part} {...props} part={part} />)}
    </div>}
    {model.combat.length > 0 && <div className="cluster-context" data-row="combat">
      <CombatChips chips={model.combat} lang={lang} />
    </div>}
    {band && <div className="cluster-band">
      {model.level && <Level key={stats.playerInfo.level} {...props} />}
      {model.resources.length > 0 && <div className="cluster-resources">{model.resources.map(part => {
        const pct = clampPercent(stats.alertData[`${part}Pct`]);
        const value = Math.round(stats.playerInfo[part]);
        const rawMax = stats.playerInfo[`${part}Max`];
        const max = rawMax === undefined ? undefined : Math.round(rawMax);
        const depleted = max !== undefined && value < max;
        return <div key={part} data-part={part} data-resource={part}>
          <span className="cluster-bar"><i style={{ width: pct + '%', background: `var(--c-${part})` }} /></span>
          <b key={depleted ? value + '/' + max : value}>{value}{depleted && max !== undefined && <small> / {max}</small>}</b>
        </div>;
      })}</div>}
      {model.slots.length > 0 && <ClusterEquipment placement={props.placement} slots={model.slots} cross={model.cross} stats={stats} lang={lang} mode={settings.equipped.nameDisplay} />}
    </div>}
  </div>;
}
