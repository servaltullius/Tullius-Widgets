import { useEffect, useState } from 'react';
import { t } from '../../i18n/translations';
import type { Language, WidgetSettings } from '../../types/settings';
import type { CombatStats } from '../../types/stats';
import type { ClusterPresentation, LifePart } from '../../utils/clusterPresentation';
import { clampPercent, formatDeltaMagnitude, formatGold, getCarryTone, resolveExperienceProgress } from '../../utils/hudPresentation';
import { formatGameCompact, formatRealCompact, formatDaysPassed, formatPlaytime } from '../../utils/timeWidgetShared';
import { ClusterEquipment } from './ClusterEquipment';
import { ClusterIcon } from './ClusterIcon';

interface Props {
  placement: string;
  model: ClusterPresentation; settings: WidgetSettings; stats: CombatStats; lang: Language; nowMs: number;
}
function useDelta(value: number) {
  const [previous, setPrevious] = useState(value);
  const [change, setChange] = useState<{ amount: number } | null>(null);
  if (value !== previous) {
    setPrevious(value);
    setChange({ amount: value - previous });
  }
  useEffect(() => {
    if (!change) return;
    const timer = window.setTimeout(() => setChange(null), 2000);
    return () => window.clearTimeout(timer);
  }, [change]);
  return change?.amount ?? 0;
}

function Gold({ value }: { value: number }) {
  const delta = useDelta(value);
  return <><span key={value}>{formatGold(value)}</span>{delta !== 0 &&
    <small className="cluster-delta" key={'delta' + delta} data-danger={delta < 0}>{delta > 0 ? '+' : '−'}{formatDeltaMagnitude(Math.abs(delta))}</small>}</>;
}

const weatherIcons = { clear: 'weatherClear', cloudy: 'weatherCloudy', rain: 'weatherRain', snow: 'weatherSnow', indoor: 'weatherIndoor', unknown: 'weatherUnknown' } as const;
function LifeChip({ part, stats, settings, lang, nowMs }: Omit<Props, 'model'> & { part: LifePart }) {
  const { playerInfo: player, time } = stats;
  const icon = part === 'carryWeight' ? 'weight' : part === 'weather' ? weatherIcons[time.weather] : part;
  let value: string | undefined;
  switch (part) {
    case 'carryWeight': value = settings.playerInfo.carryWeightDisplay === 'meterOnly' ? undefined : Number(player.carryWeight.toFixed(1)) + '/' + Math.round(player.maxCarryWeight); break;
    case 'gameTime': value = formatGameCompact(time, nowMs, settings.time.gameDisplay === 'dateTime'); break;
    case 'realTime': value = formatRealCompact(nowMs, settings.time.realDisplay === 'dateTime'); break;
    case 'weather': value = t(lang, weatherIcons[time.weather]); break;
    case 'playtime': value = formatPlaytime(player.playtimeHours, t(lang, 'playtimeFormat')); break;
    case 'daysPassed': value = formatDaysPassed(time.daysPassed, t(lang, 'daysPassedFormatOne'), t(lang, 'daysPassedFormat')); break;
  }
  return <span className="cluster-chip" data-part={part} data-tone={part === 'carryWeight' ? getCarryTone(stats.alertData.carryPct) : undefined}>
    <ClusterIcon name={icon} size={13} color={part === 'gold' || part === 'gameTime' ? 'var(--c-gold)' : undefined} />
    {part === 'gold' ? <Gold value={player.gold} /> : value && <span key={value}>{value}</span>}
    {part === 'carryWeight' && settings.playerInfo.carryWeightDisplay !== 'valueOnly' &&
      <meter data-combined={settings.playerInfo.carryWeightDisplay === 'combined'} min={0} max={100} value={stats.alertData.carryPct} title={Math.round(stats.alertData.carryPct) + '%'} />}
  </span>;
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
    {model.life.length > 0 && <div className="cluster-context" data-row="life">
      {model.life.map(part => <LifeChip key={part} {...props} part={part} />)}
    </div>}
    {model.combat.length > 0 && <div className="cluster-context" data-row="combat">
      {model.combat.map(chip => <span key={chip.part} className="cluster-chip" data-part={chip.part} data-folded={chip.folded} data-tone={chip.tone}>
        <ClusterIcon name={chip.icon} size={14} color={`var(--c-res-${chip.icon}, var(--c-text-2))`} />
        {chip.part === 'armorRating' && <small>{t(lang, 'clusterArmor')}</small>}
        {chip.part === 'damageReduction' && <small>{t(lang, 'clusterReduction')}</small>}
        <span key={chip.value}>{chip.value}</span>
      </span>)}
    </div>}
    {band && <div className="cluster-band">
      {model.level && <Level key={stats.playerInfo.level} {...props} />}
      {model.resources.length > 0 && <div className="cluster-resources">{model.resources.map(part => {
        const pct = clampPercent(stats.alertData[`${part}Pct`]);
        const value = Math.round(stats.playerInfo[part]);
        const rawMax = stats.playerInfo[`${part}Max`];
        const max = rawMax === undefined ? undefined : Math.round(rawMax);
        const depleted = max !== undefined && value < max;
        return <div key={part} data-part={part}>
          <span className="cluster-bar"><i style={{ width: pct + '%', background: `var(--c-${part})` }} /></span>
          <b key={depleted ? value + '/' + max : value}>{value}{depleted && max !== undefined && <small> / {max}</small>}</b>
        </div>;
      })}</div>}
      {model.slots.length > 0 && <ClusterEquipment placement={props.placement} slots={model.slots} cross={model.cross} stats={stats} lang={lang} mode={settings.equipped.nameDisplay} />}
    </div>}
  </div>;
}
