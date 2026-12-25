import { useContext, useEffect, useMemo, useState } from 'react';
import { clusterRowAtViewport, getEditableItemRegistryEntry, resolveClusterRow } from '../../data/clusterRegistry';
import { findIconPack } from '../../data/iconPacks';
import { IconPacksContext } from '../../hooks/useIconPacks';
import type { ClusterId } from '../../types/settings';
import { attachedEffectCapacity, MIN_CLUSTER_EFFECT_HEIGHT, type ClusterPresentation } from '../../utils/clusterPresentation';
import { useSharedTimeWidgetClock } from '../../utils/timeWidgetShared';
import { EditableWidgetItem } from '../EditableWidgetItem';
import type { HudWidgetItemsProps } from '../HudWidgetItems';
import { CompactIconThemeContext } from '../compact/compactIconTheme';
import { ClusterBand } from './ClusterBand';
import { ClusterEffects } from './ClusterEffects';
import { ClusterShield } from './ClusterShield';
import { useAfflictionNews } from './useAfflictionNews';
import { useClusterPresentation } from './useClusterPresentation';

const noop = () => {};
export function ClusterHud(props: HudWidgetItemsProps) {
  return props.clusterModel ? <ClusterItems {...props} model={props.clusterModel} /> : <StandaloneCluster {...props} />;
}

function StandaloneCluster(props: HudWidgetItemsProps) {
  const model = useClusterPresentation(true, props.settings, props.stats, props.settingsOpen);
  return model && <ClusterItems {...props} model={model} />;
}

function ClusterItems(props: HudWidgetItemsProps & { model: ClusterPresentation }) {
  const { settings, stats, settingsOpen, lang, model } = props;
  const packs = useContext(IconPacksContext);
  const icons = useMemo(() => ({ theme: settings.general.iconTheme, pack: findIconPack(packs, settings.general.iconPack) }),
    [packs, settings.general.iconTheme, settings.general.iconPack]);
  const onScreen = props.shouldShow && props.visibility?.opacity !== 0;
  const ticking = onScreen && (model.life.includes('gameTime') || model.life.includes('realTime'));
  const nowMs = useSharedTimeWidgetClock(stats.time.snapshotAtMs, ticking, true);
  const attached = settings.cluster.effectsPlacement === 'attached';
  const shield = settings.cluster.shape === 'shield';
  // Here, as the shield itself may come and go while an affliction lasts.
  const news = useAfflictionNews(stats, onScreen && model.conditions.some(({ kind }) => kind === 'affliction'));
  // The shield shows attached effects on its own time axis, which has its own clock.
  const lastExpiry = model.effects && props.shouldShow && !(shield && attached)
    ? stats.timedEffects.reduce((at, e) => Math.max(at, e.snapshotAtMs + (e.remainingSec - 0.05) * 1000), 0) : 0;
  const [expiredAt, expire] = useState(Date.now);
  useEffect(() => {
    const wait = lastExpiry - Date.now();
    if (!lastExpiry) return;
    if (wait <= 0) {
      queueMicrotask(() => expire(Math.max(Date.now(), lastExpiry)));
      return;
    }
    const timer = window.setTimeout(() => expire(Math.max(Date.now(), lastExpiry)), Math.ceil(wait));
    return () => window.clearTimeout(timer);
  }, [lastExpiry]);
  if (!props.shouldShow) return null;
  const effects = model.effects && (settingsOpen || lastExpiry > expiredAt);
  const stack = Boolean((shield && model.effects && attached) || model.level || model.resources.length || model.slots.length || model.life.length || model.combat.length || (!shield && model.conditions.length));
  const main = stack || (effects && attached) || settingsOpen;
  const render = (id: ClusterId) => {
    const row = resolveClusterRow(settings, id);
    const layout = props.itemLayouts[id] ?? { ...row, ...clusterRowAtViewport(row, window.innerWidth, window.innerHeight), visible: true };
    const right = row.corner.endsWith('Right');
    const up = id === 'clusterMain' ? row.corner.startsWith('bottom') : settings.cluster.effectsGrowDirection === 'up';
    const attachedList = attached && !shield && effects && (stack
      || attachedEffectCapacity(layout.y, layout.scale, window.innerHeight, up) >= MIN_CLUSTER_EFFECT_HEIGHT);
    if (id === 'clusterMain' && !stack && !settingsOpen && !attachedList) return null;
    const registry = getEditableItemRegistryEntry(id);
    const ratio = window.innerHeight / 1080;
    const list = effects && <ClusterEffects attached={attached} effects={stats.timedEffects} settings={settings} lang={lang}
      layout={layout} editing={settingsOpen} up={up} />;
    const content = { model, stats, settings, lang, nowMs, placement: [layout.x, layout.y, layout.scale, right, up, model.slots.join(',')].join(':') };
    return <EditableWidgetItem key={id} itemId={id} {...layout}
      minScale={registry.minScale * ratio} maxScale={registry.maxScale * ratio} opacity={settings.general.opacity}
      accentColor={props.accentColor} transparentBg={settings.general.transparentBg} surface="bare"
      anchorRight={right} anchorBottom={up} editable={Boolean(props.editable)} selected={props.selectedItemId === id}
      onSelect={props.onSelectItem ?? noop} onInteractionStart={props.onInteractionStart ?? noop} onInteractionEnd={props.onInteractionEnd ?? noop}
      onMove={props.onMoveItem ?? noop} onDragEnd={props.onMoveItemEnd ?? noop} onResize={props.onResizeItem ?? noop}
      onResizeEnd={props.onResizeItemEnd ?? noop} onElementRef={props.onItemElementRef}>
      {id === 'clusterEffects' ? list : <div className="cluster-main" data-shape={settings.cluster.shape} data-up={up} data-right={right}
        data-empty={!stack && !attachedList}>
        {attachedList && list}
        {stack && (shield
          ? <ClusterShield {...content} right={right} up={up} news={news} running={props.visibility?.opacity !== 0} editing={settingsOpen} />
          : <ClusterBand {...content} />)}
      </div>}
    </EditableWidgetItem>;
  };
  return <CompactIconThemeContext.Provider value={icons}>{main && render('clusterMain')}{effects && !attached && render('clusterEffects')}</CompactIconThemeContext.Provider>;
}
