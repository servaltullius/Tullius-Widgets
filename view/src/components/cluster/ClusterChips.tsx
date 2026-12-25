import { t } from '../../i18n/translations';
import type { Language, WidgetSettings } from '../../types/settings';
import type { CombatStats } from '../../types/stats';
import type { CombatChip, LastingCondition, LifePart } from '../../utils/clusterPresentation';
import { formatDeltaMagnitude, formatGold, getCarryTone } from '../../utils/hudPresentation';
import { formatDaysPassed, formatGameCompact, formatPlaytime, formatRealCompact } from '../../utils/timeWidgetShared';
import { ClusterIcon } from './ClusterIcon';
import { ConditionIcon } from './ConditionIcon';
import { useDelta } from './useDelta';

function Gold({ value }: { value: number }) {
  const delta = useDelta(value);
  return <><span key={value}>{formatGold(value)}</span>{delta !== 0 &&
    <small className="cluster-delta" key={'delta' + delta} data-danger={delta < 0}>{delta > 0 ? '+' : '−'}{formatDeltaMagnitude(Math.abs(delta))}</small>}</>;
}

const weatherIcons = { clear: 'weatherClear', cloudy: 'weatherCloudy', rain: 'weatherRain', snow: 'weatherSnow', indoor: 'weatherIndoor', unknown: 'weatherUnknown' } as const;
export interface ChipProps { stats: CombatStats; settings: WidgetSettings; lang: Language; nowMs: number }

export function LifeChip({ part, stats, settings, lang, nowMs }: ChipProps & { part: LifePart }) {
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

export function CombatChips({ chips, lang }: { chips: CombatChip[]; lang: Language }) {
  return <>
    {chips.map(chip => <span key={chip.part} className="cluster-chip" data-part={chip.part} data-folded={chip.folded} data-tone={chip.tone}>
      <ClusterIcon name={chip.icon} size={14} color={`var(--c-res-${chip.icon}, var(--c-text-2))`} />
      {chip.part === 'armorRating' && <small>{t(lang, 'clusterArmor')}</small>}
      {chip.part === 'damageReduction' && <small>{t(lang, 'clusterReduction')}</small>}
      <span key={chip.value}>{chip.value}</span>
    </span>)}
  </>;
}

export function ConditionChips({ conditions, lang }: { conditions: readonly LastingCondition[]; lang: Language }) {
  return <>
    {conditions.map(({ kind, count, name }) => {
      const text = kind === 'vampire' ? t(lang, 'clusterVampireStage').replace('{n}', String(count))
        : kind === 'affliction' ? name
        : t(lang, 'disease') + (count === null ? '' : ' ×' + count);
      return <span key={kind} className="cluster-chip" data-part={kind} data-tone="danger">
        <ConditionIcon kind={kind} size={13} />
        <span key={text}>{text}</span>
        {kind === 'affliction' && count !== null && <small key={count}>+{count - 1}</small>}
      </span>;
    })}
  </>;
}
