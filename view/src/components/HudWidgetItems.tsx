import { useContext, useMemo, type ComponentProps, type ReactNode } from 'react';
import { ClusterHud } from './cluster/ClusterHud';
import { usesCluster } from '../data/clusterRegistry';
import type { ClusterPresentation } from '../utils/clusterPresentation';
import { EditableWidgetItem } from './EditableWidgetItem';
import { ExperienceWidget } from './ExperienceWidget';
import { ResistanceWidget } from './ResistanceWidget';
import { StatWidget } from './StatWidget';
import { ClassicVoiceWidget } from './ClassicVoiceWidget';
import { TimedEffectList } from './TimedEffectList';
import { CompactHudItem } from './compact/CompactHudItem';
import { CompactIconThemeContext, type CompactIconSource } from './compact/compactIconTheme';
import { findIconPack } from '../data/iconPacks';
import { IconPacksContext } from '../hooks/useIconPacks';
import { t } from '../i18n/translations';
import { getWidgetItemRegistryEntry, isBottomAnchoredItem } from '../data/widgetItemRegistry';
import type { WidgetInteractionMode } from '../hooks/useWidgetEditSelection';
import type { Language, WidgetItemLayout, WidgetSettings } from '../types/settings';
import type { CombatStats } from '../types/stats';
import {
  buildClassicEquipDetail,
  formatGold,
  formatPercent,
  formatWeight,
  getCarryTone,
  getLowResourceTone,
  LOW_RESOURCE_THRESHOLDS,
  getVisibleHudItemIds,
  hasMeaningfulDifference,
  getHandItemName,
  isLeftHandHeldByTwoHanded,
  type HudVisibility,
  type ItemPresenceContext,
  resolveExperienceProgress,
} from '../utils/hudPresentation';
import {
  formatGameDateTime,
  formatGameTimeOnly,
  formatRealDateTime,
  formatDaysPassed,
  formatPlaytime,
  formatRealTimeOnly,
  TIME_WIDGET_VALUE_MAX_WIDTH,
  useSharedTimeWidgetClock,
} from '../utils/timeWidgetShared';
import { sortItemIdsByZIndex } from '../utils/itemLayoutEditing';
import '../assets/hud-widgets.css';

const ELEMENTAL_RESIST_CAP = 85;

const WEATHER_KEYS = {
  clear: 'weatherClear',
  cloudy: 'weatherCloudy',
  rain: 'weatherRain',
  snow: 'weatherSnow',
  indoor: 'weatherIndoor',
  unknown: 'weatherUnknown',
} as const;
const DISEASE_RESIST_MIN = 0;
const WEAPON_DAMAGE_CAP = 9999;
const WEAPON_DAMAGE_MIN = 0;
const CRIT_CHANCE_CAP = 100;
const CRIT_CHANCE_MIN = 0;

function resolveCarryWeightDisplay(
  displayMode: WidgetSettings['playerInfo']['carryWeightDisplay'],
  carryPct: number,
): Pick<ComponentProps<typeof StatWidget>, 'helperText' | 'meterPct' | 'hideValue' | 'meterTrackColor' | 'meterTrackBorderColor' | 'meterHeight' | 'meterFillHeight' | 'meterEndpoint'> {
  switch (displayMode) {
    case 'valueOnly':
      return {
        helperText: undefined,
        meterPct: undefined,
        hideValue: false,
        meterTrackColor: undefined,
        meterTrackBorderColor: undefined,
        meterHeight: undefined,
        meterFillHeight: undefined,
        meterEndpoint: false,
      };
    case 'meterOnly':
      return {
        helperText: undefined,
        meterPct: carryPct,
        hideValue: true,
        meterTrackColor: 'rgba(86, 96, 112, 0.72)',
        meterTrackBorderColor: 'rgba(255, 255, 255, 0.4)',
        meterHeight: 6,
        meterFillHeight: 4,
        meterEndpoint: true,
      };
    case 'combined':
    default:
      return {
        helperText: formatPercent(carryPct),
        meterPct: carryPct,
        hideValue: false,
        meterTrackColor: undefined,
        meterTrackBorderColor: undefined,
        meterHeight: undefined,
        meterFillHeight: undefined,
        meterEndpoint: false,
      };
  }
}

function resolveResistanceDisplay(
  displayMode: WidgetSettings['resistances']['displayMode'],
  raw: number,
  effective: number,
  cap: number,
): {
  value: number;
  secondaryValue?: number;
  cap?: number;
} {
  switch (displayMode) {
    case 'rawOnly':
      return {
        value: raw,
        cap: undefined,
      };
    case 'effectiveOnly':
      return {
        value: effective,
        cap,
      };
    case 'both':
    default:
      return {
        value: effective,
        secondaryValue: raw,
        cap,
      };
  }
}

export interface HudWidgetItemsProps {
  clusterModel?: ClusterPresentation;
  shouldShow: boolean;
  stats: CombatStats;
  settings: WidgetSettings;
  settingsOpen: boolean;
  lang: Language;
  itemLayouts: Record<string, WidgetItemLayout>;
  itemPresence?: ItemPresenceContext;
  visibility?: Pick<HudVisibility, 'itemMask' | 'bypassShowWhen'> & Partial<Pick<HudVisibility, 'opacity'>>;
  accentColor: string;
  editable?: boolean;
  selectedItemId?: string | null;
  onSelectItem?: (itemId: string) => void;
  onInteractionStart?: (itemId: string, mode: WidgetInteractionMode) => void;
  onInteractionEnd?: () => void;
  onMoveItem?: (itemId: string, x: number, y: number) => void;
  onMoveItemEnd?: (itemId: string, x: number, y: number) => void;
  onResizeItem?: (itemId: string, scale: number) => void;
  onResizeItemEnd?: (itemId: string, scale: number) => void;
  onItemElementRef?: (itemId: string, element: HTMLDivElement | null) => void;
}

function renderItemShell(
  itemId: string,
  layout: WidgetItemLayout,
  opacity: number,
  accentColor: string,
  transparentBg: boolean,
  child: ReactNode,
  options?: {
    surface?: 'card' | 'bare';
    anchorBottom?: boolean;
    editable: boolean;
    selected: boolean;
    minScale: number;
    maxScale: number;
    onSelect: (itemId: string) => void;
    onInteractionStart: (itemId: string, mode: WidgetInteractionMode) => void;
    onInteractionEnd: () => void;
    onMove: (itemId: string, x: number, y: number) => void;
    onDragEnd: (itemId: string, x: number, y: number) => void;
    onResize: (itemId: string, scale: number) => void;
    onResizeEnd: (itemId: string, scale: number) => void;
    onElementRef?: (itemId: string, element: HTMLDivElement | null) => void;
  },
) {
  const resolvedOptions = options ?? {
    editable: false,
    selected: false,
    minScale: layout.scale,
    maxScale: layout.scale,
    onSelect: () => {},
    onInteractionStart: () => {},
    onInteractionEnd: () => {},
    onMove: () => {},
    onDragEnd: () => {},
    onResize: () => {},
    onResizeEnd: () => {},
    onElementRef: undefined,
  };

  return (
    <EditableWidgetItem
      key={itemId}
      itemId={itemId}
      x={layout.x}
      y={layout.y}
      scale={layout.scale}
      locked={layout.locked}
      zIndex={layout.zIndex}
      minScale={resolvedOptions.minScale}
      maxScale={resolvedOptions.maxScale}
      opacity={opacity}
      accentColor={accentColor}
      transparentBg={transparentBg}
      surface={resolvedOptions.surface ?? 'card'}
      anchorBottom={resolvedOptions.anchorBottom ?? false}
      editable={resolvedOptions.editable}
      selected={resolvedOptions.selected}
      onSelect={resolvedOptions.onSelect}
      onInteractionStart={resolvedOptions.onInteractionStart}
      onInteractionEnd={resolvedOptions.onInteractionEnd}
      onMove={resolvedOptions.onMove}
      onDragEnd={resolvedOptions.onDragEnd}
      onResize={resolvedOptions.onResize}
      onResizeEnd={resolvedOptions.onResizeEnd}
      onElementRef={resolvedOptions.onElementRef}
    >
      {child}
    </EditableWidgetItem>
  );
}

export function HudWidgetItems(props: HudWidgetItemsProps) {
  return usesCluster(props.settings) ? <ClusterHud {...props} /> : <FreeHudWidgetItems {...props} />;
}

function FreeHudWidgetItems({
  shouldShow,
  stats,
  settings,
  settingsOpen,
  lang,
  itemLayouts,
  itemPresence,
  visibility,
  accentColor,
  editable = false,
  selectedItemId = null,
  onSelectItem = () => {},
  onInteractionStart = () => {},
  onInteractionEnd = () => {},
  onMoveItem = () => {},
  onMoveItemEnd = () => {},
  onResizeItem = () => {},
  onResizeItemEnd = () => {},
  onItemElementRef,
}: HudWidgetItemsProps) {
  const visibleItemIds = useMemo(() => {
    return sortItemIdsByZIndex(
      itemLayouts,
      getVisibleHudItemIds(itemLayouts, stats, settingsOpen, itemPresence, visibility),
    );
  }, [itemLayouts, itemPresence, settingsOpen, stats, visibility]);
  const hasVisibleTimeItem = shouldShow && (visibleItemIds.includes('time.game') || visibleItemIds.includes('time.real'));
  const nowMs = useSharedTimeWidgetClock(stats.time.snapshotAtMs, hasVisibleTimeItem);
  const iconPacks = useContext(IconPacksContext);
  const iconSource = useMemo<CompactIconSource>(() => ({
    theme: settings.general.iconTheme,
    pack: findIconPack(iconPacks, settings.general.iconPack),
  }), [iconPacks, settings.general.iconPack, settings.general.iconTheme]);

  if (!shouldShow) {
    return null;
  }

  const compact = settings.general.hudStyle === 'compact';
  const { currentXp, totalXpForNextLevel, levelUpPending } = resolveExperienceProgress(stats.playerInfo);
  const capLabel = t(lang, 'capLimitLabel');
  const armorLimitLabel = t(lang, 'capArmorLimitLabel');
  const rawLabel = t(lang, 'capRawLabel');
  const statIconProps = {
    iconTheme: settings.general.iconTheme,
    showIconBadge: settings.general.showIconBadges,
  } as const;

  const elementalCap = stats.calcMeta.caps.elementalResist || ELEMENTAL_RESIST_CAP;
  const diseaseCap = stats.calcMeta.caps.diseaseResist || 100;
  const critCap = stats.calcMeta.caps.critChance || CRIT_CHANCE_CAP;
  const damageReductionCap = stats.calcMeta.caps.damageReduction;
  const armorCapForMaxReduction = stats.calcMeta.armorCapForMaxReduction;

  const critHelper = hasMeaningfulDifference(stats.calcMeta.rawCritChance, stats.offense.critChance)
    ? `${rawLabel} ${Math.round(stats.calcMeta.rawCritChance)}%`
    : undefined;
  const damageReductionHelper = hasMeaningfulDifference(stats.calcMeta.rawDamageReduction, stats.defense.damageReduction)
    ? `${rawLabel} ${Math.round(stats.calcMeta.rawDamageReduction)}%`
    : undefined;
  const armorHelper = stats.defense.armorRating > armorCapForMaxReduction + 0.5
    ? `${armorLimitLabel} ${Math.round(armorCapForMaxReduction)}`
    : undefined;
  const healthTone = getLowResourceTone(stats.alertData.healthPct, LOW_RESOURCE_THRESHOLDS.health);
  const magickaTone = getLowResourceTone(stats.alertData.magickaPct, LOW_RESOURCE_THRESHOLDS.magicka);
  const staminaTone = getLowResourceTone(stats.alertData.staminaPct, LOW_RESOURCE_THRESHOLDS.stamina);
  const carryTone = getCarryTone(stats.alertData.carryPct);
  const carryWeightDisplay = resolveCarryWeightDisplay(settings.playerInfo.carryWeightDisplay, stats.alertData.carryPct);
  const gameTimeValue = settings.time.gameDisplay === 'timeOnly'
    ? formatGameTimeOnly(stats.time, nowMs)
    : formatGameDateTime(stats.time, nowMs, lang);
  const realTimeValue = settings.time.realDisplay === 'timeOnly'
    ? formatRealTimeOnly(nowMs, lang)
    : formatRealDateTime(nowMs, lang);

  return (
    <>
      {visibleItemIds.map(itemId => {
        const layout = itemLayouts[itemId];
        if (!layout) {
          return null;
        }
        const registryEntry = getWidgetItemRegistryEntry(itemId);
        const renderEditableItem = (child: ReactNode) => renderItemShell(
          itemId,
          layout,
          settings.general.opacity,
          accentColor,
          settings.general.transparentBg,
          child,
          {
            surface: compact ? 'bare' : 'card',
            anchorBottom: isBottomAnchoredItem(itemId, settings),
            editable,
            selected: selectedItemId === itemId,
            minScale: registryEntry.minScale,
            maxScale: registryEntry.maxScale,
            onSelect: onSelectItem,
            onInteractionStart,
            onInteractionEnd,
            onMove: onMoveItem,
            onDragEnd: onMoveItemEnd,
            onResize: onResizeItem,
            onResizeEnd: onResizeItemEnd,
            onElementRef: onItemElementRef,
          },
        );

        if (compact) {
          return renderEditableItem((
            <CompactIconThemeContext.Provider value={iconSource}>
              <CompactHudItem itemId={itemId} stats={stats} settings={settings} lang={lang} nowMs={nowMs} layout={layout} />
            </CompactIconThemeContext.Provider>
          ));
        }

        switch (itemId) {
          case 'experience.progress':
            return renderEditableItem(
              (
                <ExperienceWidget
                  currentXp={currentXp}
                  totalXp={totalXpForNextLevel}
                  level={stats.playerInfo.level}
                  levelUpPending={levelUpPending}
                  visible
                  lang={lang}
                  iconTheme={settings.general.iconTheme}
                  showNumbers={settings.experience.showNumbers}
                />
              ),
            );
          case 'player.level':
            return renderEditableItem((
              <StatWidget {...statIconProps} icon="level" iconColor="#ffd700" value={stats.playerInfo.level} visible prominence="secondary" />
            ));
          case 'player.gold':
            return renderEditableItem((
              <StatWidget {...statIconProps} icon="gold" iconColor="#f0c040" value={stats.playerInfo.gold} visible format={formatGold} prominence="secondary" />
            ));
          case 'player.carryWeight':
            return renderEditableItem((
              <StatWidget
                {...statIconProps}
                icon="weight"
                iconColor="#cc9966"
                value={stats.playerInfo.carryWeight}
                unit={`/${Math.round(stats.playerInfo.maxCarryWeight)}`}
                visible
                format={formatWeight}
                prominence="secondary"
                helperText={carryWeightDisplay.helperText}
                helperTone={carryTone === 'default' ? 'neutral' : 'warning'}
                valueTone={carryTone}
                meterPct={carryWeightDisplay.meterPct}
                meterColor={carryTone === 'danger' ? '#ff8d8d' : carryTone === 'warning' ? '#ffd36a' : '#d7a26b'}
                meterTrackColor={carryWeightDisplay.meterTrackColor}
                meterTrackBorderColor={carryWeightDisplay.meterTrackBorderColor}
                meterHeight={carryWeightDisplay.meterHeight}
                meterFillHeight={carryWeightDisplay.meterFillHeight}
                meterEndpoint={carryWeightDisplay.meterEndpoint}
                hideValue={carryWeightDisplay.hideValue}
              />
            ));
          case 'player.health':
            return renderEditableItem((
              <StatWidget
                {...statIconProps}
                icon="health"
                iconColor="#e84040"
                value={stats.playerInfo.health}
                visible
                helperText={formatPercent(stats.alertData.healthPct)}
                helperTone={healthTone === 'default' ? 'neutral' : 'warning'}
                valueTone={healthTone}
                meterPct={stats.alertData.healthPct}
                meterColor={healthTone === 'danger' ? '#ff8d8d' : healthTone === 'warning' ? '#ffd36a' : '#ff6b6b'}
              />
            ));
          case 'player.magicka':
            return renderEditableItem((
              <StatWidget
                {...statIconProps}
                icon="magicka"
                iconColor="#4090e8"
                value={stats.playerInfo.magicka}
                visible
                helperText={formatPercent(stats.alertData.magickaPct)}
                helperTone={magickaTone === 'default' ? 'neutral' : 'warning'}
                valueTone={magickaTone}
                meterPct={stats.alertData.magickaPct}
                meterColor={magickaTone === 'danger' ? '#ff8d8d' : magickaTone === 'warning' ? '#ffd36a' : '#61b8ff'}
              />
            ));
          case 'player.stamina':
            return renderEditableItem((
              <StatWidget
                {...statIconProps}
                icon="stamina"
                iconColor="#40c840"
                value={stats.playerInfo.stamina}
                visible
                helperText={formatPercent(stats.alertData.staminaPct)}
                helperTone={staminaTone === 'default' ? 'neutral' : 'warning'}
                valueTone={staminaTone}
                meterPct={stats.alertData.staminaPct}
                meterColor={staminaTone === 'danger' ? '#ff8d8d' : staminaTone === 'warning' ? '#ffd36a' : '#72f07c'}
              />
            ));
          case 'resistance.magic':
            {
              const presentation = resolveResistanceDisplay(
                settings.resistances.displayMode,
                stats.calcMeta.rawResistances.magic,
                stats.resistances.magic,
                elementalCap,
              );
            return renderEditableItem((
              <ResistanceWidget
                iconTheme={settings.general.iconTheme}
                icon="magic"
                iconColor="#b366ff"
                label={t(lang, 'magic')}
                value={presentation.value}
                unit="%"
                visible
                cap={presentation.cap}
                secondaryValue={presentation.secondaryValue}
                secondaryUnit="%"
                secondaryLabel={rawLabel}
                secondaryTone={stats.calcMeta.rawResistances.magic > elementalCap + 0.05 ? 'warning' : 'neutral'}
                tooltip={`${rawLabel} ${Math.round(stats.calcMeta.rawResistances.magic)}% | ${capLabel} <= ${elementalCap}%`}
              />
            ));
            }
          case 'resistance.fire':
            {
              const presentation = resolveResistanceDisplay(
                settings.resistances.displayMode,
                stats.calcMeta.rawResistances.fire,
                stats.resistances.fire,
                elementalCap,
              );
            return renderEditableItem((
              <ResistanceWidget
                iconTheme={settings.general.iconTheme}
                icon="fire"
                iconColor="#ff6633"
                label={t(lang, 'fire')}
                value={presentation.value}
                unit="%"
                visible
                cap={presentation.cap}
                secondaryValue={presentation.secondaryValue}
                secondaryUnit="%"
                secondaryLabel={rawLabel}
                secondaryTone={stats.calcMeta.rawResistances.fire > elementalCap + 0.05 ? 'warning' : 'neutral'}
                tooltip={`${rawLabel} ${Math.round(stats.calcMeta.rawResistances.fire)}% | ${capLabel} <= ${elementalCap}%`}
              />
            ));
            }
          case 'resistance.frost':
            {
              const presentation = resolveResistanceDisplay(
                settings.resistances.displayMode,
                stats.calcMeta.rawResistances.frost,
                stats.resistances.frost,
                elementalCap,
              );
            return renderEditableItem((
              <ResistanceWidget
                iconTheme={settings.general.iconTheme}
                icon="frost"
                iconColor="#66ccff"
                label={t(lang, 'frost')}
                value={presentation.value}
                unit="%"
                visible
                cap={presentation.cap}
                secondaryValue={presentation.secondaryValue}
                secondaryUnit="%"
                secondaryLabel={rawLabel}
                secondaryTone={stats.calcMeta.rawResistances.frost > elementalCap + 0.05 ? 'warning' : 'neutral'}
                tooltip={`${rawLabel} ${Math.round(stats.calcMeta.rawResistances.frost)}% | ${capLabel} <= ${elementalCap}%`}
              />
            ));
            }
          case 'resistance.shock':
            {
              const presentation = resolveResistanceDisplay(
                settings.resistances.displayMode,
                stats.calcMeta.rawResistances.shock,
                stats.resistances.shock,
                elementalCap,
              );
            return renderEditableItem((
              <ResistanceWidget
                iconTheme={settings.general.iconTheme}
                icon="shock"
                iconColor="#ffdd33"
                label={t(lang, 'shock')}
                value={presentation.value}
                unit="%"
                visible
                cap={presentation.cap}
                secondaryValue={presentation.secondaryValue}
                secondaryUnit="%"
                secondaryLabel={rawLabel}
                secondaryTone={stats.calcMeta.rawResistances.shock > elementalCap + 0.05 ? 'warning' : 'neutral'}
                tooltip={`${rawLabel} ${Math.round(stats.calcMeta.rawResistances.shock)}% | ${capLabel} <= ${elementalCap}%`}
              />
            ));
            }
          case 'resistance.poison':
            {
              const presentation = resolveResistanceDisplay(
                settings.resistances.displayMode,
                stats.calcMeta.rawResistances.poison,
                stats.resistances.poison,
                elementalCap,
              );
            return renderEditableItem((
              <ResistanceWidget
                iconTheme={settings.general.iconTheme}
                icon="poison"
                iconColor="#66ff66"
                label={t(lang, 'poison')}
                value={presentation.value}
                unit="%"
                visible
                cap={presentation.cap}
                secondaryValue={presentation.secondaryValue}
                secondaryUnit="%"
                secondaryLabel={rawLabel}
                secondaryTone={stats.calcMeta.rawResistances.poison > elementalCap + 0.05 ? 'warning' : 'neutral'}
                tooltip={`${rawLabel} ${Math.round(stats.calcMeta.rawResistances.poison)}% | ${capLabel} <= ${elementalCap}%`}
              />
            ));
            }
          case 'resistance.disease':
            {
              const presentation = resolveResistanceDisplay(
                settings.resistances.displayMode,
                stats.calcMeta.rawResistances.disease,
                stats.resistances.disease,
                diseaseCap,
              );
            return renderEditableItem((
              <ResistanceWidget
                iconTheme={settings.general.iconTheme}
                icon="disease"
                iconColor="#99cc66"
                label={t(lang, 'disease')}
                value={presentation.value}
                unit="%"
                visible
                min={DISEASE_RESIST_MIN}
                cap={presentation.cap}
                secondaryValue={presentation.secondaryValue}
                secondaryUnit="%"
                secondaryLabel={rawLabel}
                secondaryTone={stats.calcMeta.rawResistances.disease > diseaseCap + 0.05 ? 'warning' : 'neutral'}
                tooltip={`${rawLabel} ${Math.round(stats.calcMeta.rawResistances.disease)}% | ${capLabel} <= ${diseaseCap}%`}
              />
            ));
            }
          case 'defense.armorRating':
            return renderEditableItem((
              <StatWidget
                {...statIconProps}
                icon="armor"
                iconColor="#aabbcc"
                value={stats.defense.armorRating}
                visible
                helperText={armorHelper}
                helperTone={armorHelper ? 'warning' : 'neutral'}
                tooltip={`${armorLimitLabel}: ${Math.round(armorCapForMaxReduction)} (${capLabel} ${damageReductionCap}%)`}
              />
            ));
          case 'defense.damageReduction':
            return renderEditableItem((
              <StatWidget
                {...statIconProps}
                icon="damageReduce"
                iconColor="#44aaaa"
                value={stats.defense.damageReduction}
                unit="%"
                visible
                helperText={damageReductionHelper}
                helperTone={stats.calcMeta.flags.damageReductionClamped ? 'warning' : 'neutral'}
                tooltip={`${rawLabel} ${Math.round(stats.calcMeta.rawDamageReduction)}% | ${capLabel} ${damageReductionCap}%`}
              />
            ));
          case 'offense.rightHandDamage':
            return renderEditableItem((
              <StatWidget {...statIconProps} icon="rightHand" standardIcon="rightHandDamage" iconColor="#e85050" value={stats.offense.rightHandDamage} visible min={WEAPON_DAMAGE_MIN} cap={WEAPON_DAMAGE_CAP} />
            ));
          case 'offense.leftHandDamage':
            return renderEditableItem((
              <StatWidget {...statIconProps} icon="leftHand" standardIcon="leftHandDamage" iconColor="#e88080" value={stats.offense.leftHandDamage} visible min={WEAPON_DAMAGE_MIN} cap={WEAPON_DAMAGE_CAP} />
            ));
          case 'offense.critChance':
            return renderEditableItem((
              <StatWidget
                {...statIconProps}
                icon="crit"
                iconColor="#ff8800"
                value={stats.offense.critChance}
                unit="%"
                visible
                min={CRIT_CHANCE_MIN}
                cap={critCap}
                helperText={critHelper}
                helperTone={stats.calcMeta.flags.critChanceClamped ? 'warning' : 'neutral'}
                tooltip={`${rawLabel} ${Math.round(stats.calcMeta.rawCritChance)}% | ${capLabel} ${critCap}%`}
              />
            ));
          case 'equipped.rightHand':
            return renderEditableItem((
              <StatWidget
                {...statIconProps}
                icon="rightHand"
                standardIcon="rightHandEquipped"
                iconColor="#e85050"
                value={getHandItemName(stats, 'rightHand', lang) || t(lang, 'equippedEmpty')}
                helperText={buildClassicEquipDetail(stats, 'right', lang)}
                visible
                prominence="secondary"
                remountValueOnChange
              />
            ));
          case 'equipped.leftHand':
            return renderEditableItem((
              <StatWidget
                {...statIconProps}
                icon="leftHand"
                standardIcon="leftHandEquipped"
                iconColor="#4090e8"
                value={isLeftHandHeldByTwoHanded(stats)
                  ? t(lang, 'equippedTwoHanded')
                  : getHandItemName(stats, 'leftHand', lang) || t(lang, 'equippedEmpty')}
                helperText={isLeftHandHeldByTwoHanded(stats) ? undefined : buildClassicEquipDetail(stats, 'left', lang)}
                visible
                prominence="secondary"
                remountValueOnChange
              />
            ));
          case 'equipped.voice':
            return renderEditableItem((
              <ClassicVoiceWidget
                {...statIconProps}
                icon="voice"
                iconColor={stats.equipped.voiceType === 'power' ? '#82c8ff' : '#d8c17a'}
                value={stats.equipped.voice || t(lang, 'equippedEmpty')}
                visible
                prominence="secondary"
                remountValueOnChange
                cooldownSec={stats.equipped.voiceCooldownSec}
                cooldownTemplate={t(lang, 'equipDetailCooldown')}
              />
            ));
          case 'equipped.potion':
            return renderEditableItem((
              <StatWidget
                {...statIconProps}
                icon="potion"
                iconColor={stats.equipped.potionKind === 'magicka' ? '#4090e8' : stats.equipped.potionKind === 'stamina' ? '#40c840' : '#e86060'}
                value={stats.equipped.potionCount === null
                  ? t(lang, 'equippedEmpty')
                  : `${stats.equipped.potionName} \u00d7${stats.equipped.potionCount}`}
                visible
                prominence="secondary"
                valueTone={stats.equipped.potionCount === 0 ? 'danger' : 'default'}
              />
            ));
          case 'time.game':
            return renderEditableItem((
              <StatWidget
                {...statIconProps}
                icon="gameTime"
                iconColor="#d8b96b"
                value={gameTimeValue}
                visible
                prominence="secondary"
                valueMaxWidth={TIME_WIDGET_VALUE_MAX_WIDTH}
              />
            ));
          case 'time.real':
            return renderEditableItem((
              <StatWidget
                {...statIconProps}
                icon="realTime"
                iconColor="#77d8ff"
                value={realTimeValue}
                visible
                prominence="secondary"
                valueMaxWidth={TIME_WIDGET_VALUE_MAX_WIDTH}
              />
            ));
          case 'time.playtime':
            return renderEditableItem((
              <StatWidget
                {...statIconProps}
                icon="playtime"
                iconColor="#c3bdb0"
                value={formatPlaytime(stats.playerInfo.playtimeHours, t(lang, 'playtimeFormat'))}
                visible
                prominence="secondary"
              />
            ));
          case 'time.daysPassed':
            return renderEditableItem((
              <StatWidget
                {...statIconProps}
                icon="daysPassed"
                iconColor="#d8b96b"
                value={formatDaysPassed(stats.time.daysPassed, t(lang, 'daysPassedFormatOne'), t(lang, 'daysPassedFormat'))}
                visible
                prominence="secondary"
              />
            ));
          case 'time.weather': {
            const weatherKey = WEATHER_KEYS[stats.time.weather];
            return renderEditableItem((
              <StatWidget
                {...statIconProps}
                icon="weather"
                standardIcon={weatherKey}
                iconColor="#9fc3d8"
                value={t(lang, weatherKey)}
                visible
                prominence="secondary"
              />
            ));
          }
          case 'movement.speedMult':
            return renderEditableItem((
              <StatWidget {...statIconProps} icon="speed" iconColor="#44ddff" value={stats.movement.speedMult} unit="%" visible prominence="secondary" />
            ));
          case 'timedEffects.list':
            return renderEditableItem((
              <TimedEffectList
                effects={stats.timedEffects}
                maxVisible={settings.timedEffects.maxVisible}
                emptyLabel={t(lang, 'timedEffectsEmpty')}
                layout={settings.timedEffects.listLayout}
                growDirection={settings.timedEffects.growDirection}
              />
            ));
          default:
            return null;
        }
      })}
    </>
  );
}
