import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { HudWidgetItems } from './components/HudWidgetItems';
import { OnboardingPanel, RuntimeWarningBanner, SettingsSyncWarningBanner } from './components/HudOverlays';
import { SettingsPanel } from './components/SettingsPanel';
import { WidgetEditGuides } from './components/WidgetEditGuides';
import { useGameStatsState } from './hooks/useGameStats';
import { useAutoHide } from './hooks/useAutoHide';
import { useSettings } from './hooks/useSettings';
import { useWidgetEditSelection } from './hooks/useWidgetEditSelection';
import { useWidgetWheelAdjust } from './hooks/useWidgetWheelAdjust';
import { createSelectedItemLayoutActions } from './hooks/useSelectedItemLayoutActions';
import { useWidgetKeyboardNudge } from './hooks/useWidgetKeyboardNudge';
import { useHudLayoutHistory } from './components/cluster/useHudLayoutHistory';
import { useLocalization } from './i18n/useLocalization';
import { resolveWidgetItemLayouts } from './hooks/useWidgetItemLayouts';
import type { WidgetItemLayout } from './types/settings';
import { COMPACT_EFFECT_COLUMN_WIDTH, COMPACT_EFFECT_ROW_WIDTH, isBottomAnchoredItem } from './data/widgetItemRegistry';
import { getRuntimeWarningText, getSettingsSyncWarningText } from './utils/hudPresentation';
import { t } from './i18n/translations';
import { BRIDGE_CALLBACKS } from './constants/bridge';
import { replacedGameBars } from './utils/gameBars';
import { formatHotkey } from './utils/hotkeys';
import { callNative } from './utils/nativeCalls';
import { registerResourceFlash } from './utils/resourceFlash';
import { applyTimedEffectFilter } from './utils/timedEffectFilter';
import { measureWidgetBounds, measureWidgetBoundsMap } from './utils/widgetBounds';
import { snapWidgetMoveWithAnchor, type AlignmentGuide } from './utils/widgetSnap';
import { resolveFontPresetVariables } from './utils/fontPresets';
import { FONTS_READY_EVENT } from './utils/fontsReady';
import { IconPacksContext, useIconPacksBridge } from './hooks/useIconPacks';
import { UserFontsContext, useUserFontsBridge } from './hooks/useUserFonts';
import { useUserFontFace } from './hooks/useUserFontFace';
import './assets/ui-theme.css';
import './assets/compact-theme.css';
import './assets/cluster.css';
import './assets/cluster-shield.css';
import { CLUSTER_IDS, clusterRowAtViewport, isClusterId, resolveClusterRow, usesCluster } from './data/clusterRegistry';
import { moveClusterRow, scaleCluster } from './utils/clusterLayoutEditing';
import { attachedEffectCapacity } from './utils/clusterPresentation';
import { useClusterPresentation } from './components/cluster/useClusterPresentation';
import { besideShield, commitClusterMove, detachedEffectPlacement, measuredClusterPosition } from './components/cluster/clusterEditing';
import type { UpdateSettingFn } from './types/settings';

const SNAP_THRESHOLD = 15;
const GRID = 10;
const HUD_FADE_IN_MS = 200;
const HUD_FADE_OUT_MS = 500;

function resolveItemLayout(
  itemId: string,
  canonicalLayouts: Record<string, WidgetItemLayout>,
  previewLayouts: Record<string, WidgetItemLayout>,
): WidgetItemLayout | null {
  return previewLayouts[itemId] ?? canonicalLayouts[itemId] ?? null;
}

export function App() {
  const { stats: rawStats, hasLiveStats, gameLoad } = useGameStatsState();
  const iconPacks = useIconPacksBridge();
  const userFonts = useUserFontsBridge();
  const [viewport, setViewport] = useState(() => ({
    width: window.innerWidth,
    height: window.innerHeight,
  }));
  const {
    settings,
    visible,
    settingsOpen,
    closeSettings,
    updateSetting,
    accentColor,
    runtimeDiagnostics,
    settingsReady,
    settingsReadRetrying,
    settingsSyncState,
    settingsFileNotice,
    onboardingVisible,
    dismissOnboarding,
    layoutSession,
    switchCompactLayout,
    handleClusterNotice,
    clusterNoticeVisible,
    canUndoClusterSwitch,
    gameBarsOfferVisible,
    dismissGameBarsOffer,
    freeLayoutThemeMismatch,
    resolveFreeLayoutTheme,
    dismissSettingsFileNotice,
  } = useSettings();
  const stats = useMemo(
    () => applyTimedEffectFilter(rawStats, settings.timedEffects),
    [rawStats, settings.timedEffects],
  );
  const { activeLanguage: lang, availableLanguages } = useLocalization(settings.general.language);
  const hudFontRoot = useRef<HTMLDivElement>(null);
  const lastHudFamily = useRef<string | null>(null);
  const relayoutHudText = useCallback(() => {
    const root = hudFontRoot.current;
    if (!root) return;
    const hasPass = root.classList.contains('tw-font-pass-a') || root.classList.contains('tw-font-pass-b');
    // The bundled-font startup rule already uses normal kerning for compact text.
    const usesNormalKerning = hasPass
      ? root.classList.contains('tw-font-pass-a')
      : document.documentElement.classList.contains('tw-fonts-ready') && root.querySelector('.tw-compact') !== null;
    const firstPass = !usesNormalKerning;
    root.classList.toggle('tw-font-pass-a', firstPass);
    root.classList.toggle('tw-font-pass-b', !firstPass);
  }, []);
  const { family: userFamily, status: userFontStatus } = useUserFontFace(userFonts, settings.general.userFont, relayoutHudText);
  useEffect(() => {
    // Once a user font switch has set a relayout class, the startup rule for the bundled font no
    // longer changes the computed style, so the bundled font becoming ready must relayout here.
    const handleFontsReady = () => {
      const root = hudFontRoot.current;
      if (root && (root.classList.contains('tw-font-pass-a') || root.classList.contains('tw-font-pass-b'))) {
        relayoutHudText();
      }
    };
    window.addEventListener(FONTS_READY_EVENT, handleFontsReady);
    return () => window.removeEventListener(FONTS_READY_EVENT, handleFontsReady);
  }, [relayoutHudText]);
  useLayoutEffect(() => {
    if (userFamily !== lastHudFamily.current || userFontStatus === 'failed') relayoutHudText();
    lastHudFamily.current = userFamily;
  }, [userFamily, userFontStatus, relayoutHudText]);
  const fontVariables = useMemo(
    () => resolveFontPresetVariables(settings.general.fontPreset, settings.general.hudStyle, userFamily),
    [settings.general.fontPreset, settings.general.hudStyle, userFamily],
  );
  const clustered = usesCluster(settings);
  const clusterModel = useClusterPresentation(clustered, settings, stats, settingsOpen, gameLoad);
  const canonicalItemLayouts = useMemo<Record<string, WidgetItemLayout>>(() => {
    if (!clustered) return resolveWidgetItemLayouts({ settings, viewportWidth: viewport.width, viewportHeight: viewport.height });
    return Object.fromEntries(CLUSTER_IDS.map(id => {
      const row = resolveClusterRow(settings, id);
      return [id, { ...clusterRowAtViewport(row, viewport.width, viewport.height), locked: row.locked, zIndex: row.zIndex, visible: true }];
    }));
  }, [clustered, settings, viewport]);
  const [previewLayouts, setPreviewLayouts] = useState<Record<string, WidgetItemLayout>>({});
  const [activeGuides, setActiveGuides] = useState<AlignmentGuide[]>([]);
  const itemElementRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const keyboardGuideTimeoutRef = useRef<number | null>(null);
  const {
    selectedItemId: selection,
    interactionMode,
    interactionResetToken,
    selectItem,
    clearSelection,
    startInteraction,
    endInteraction,
  } = useWidgetEditSelection({ settingsOpen: settingsOpen && settingsReady });
  const hiddenEffects = selection === 'clusterEffects'
    && (!clusterModel?.effects || settings.cluster.effectsPlacement !== 'free');
  const selectedItemId = selection && isClusterId(selection) === clustered && !hiddenEffects ? selection : null;
  const itemLayouts = useMemo(() => {
    return {
      ...canonicalItemLayouts,
      ...previewLayouts,
    };
  }, [canonicalItemLayouts, previewLayouts]);
  const selectedItemLayoutActions = useMemo(() => {
    const actions = createSelectedItemLayoutActions({
      selectedItemId,
      itemLayouts: canonicalItemLayouts,
      settings,
      viewportWidth: viewport.width,
      viewportHeight: viewport.height,
      updateSetting,
    });
    if (!selectedItemId || !isClusterId(selectedItemId) || !clustered) return actions;
    const layout = canonicalItemLayouts[selectedItemId];
    return {
      ...actions,
      nudgeSelectedItem(dx: number, dy: number) {
        if (layout.locked) return false;
        const box = measureWidgetBounds(itemElementRefs.current[selectedItemId]);
        const target = measuredClusterPosition(settings, selectedItemId, layout.x + dx, layout.y + dy,
          viewport.width, viewport.height, box);
        return actions.nudgeSelectedItem(target.x - layout.x, target.y - layout.y);
      },
    };
  }, [clustered, canonicalItemLayouts, selectedItemId, settings, updateSetting, viewport.height, viewport.width]);

  const clearKeyboardGuideTimeout = useCallback(() => {
    if (keyboardGuideTimeoutRef.current !== null) {
      window.clearTimeout(keyboardGuideTimeoutRef.current);
      keyboardGuideTimeoutRef.current = null;
    }
  }, []);

  const clearPreviewState = useCallback(() => {
    clearKeyboardGuideTimeout();
    setPreviewLayouts(previous => (Object.keys(previous).length === 0 ? previous : {}));
    setActiveGuides(previous => (previous.length === 0 ? previous : []));
  }, [clearKeyboardGuideTimeout]);

  const sessionKey = `${layoutSession}:${clustered}:${clustered ? settings.cluster.effectsPlacement : ''}`;
  const lastSession = useRef(sessionKey);
  useLayoutEffect(() => {
    if (lastSession.current === sessionKey && !hiddenEffects) return;
    lastSession.current = sessionKey;
    queueMicrotask(() => { clearSelection(); clearPreviewState(); });
  }, [sessionKey, hiddenEffects, clearSelection, clearPreviewState]);

  useEffect(() => {
    const handleResize = () => {
      setViewport({
        width: window.innerWidth,
        height: window.innerHeight,
      });
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    if (!settingsOpen) {
      queueMicrotask(() => {
        clearPreviewState();
      });
    }
  }, [clearPreviewState, settingsOpen]);

  useEffect(() => {
    if (interactionResetToken === 0) {
      return;
    }

    queueMicrotask(() => {
      clearPreviewState();
    });
  }, [clearPreviewState, interactionResetToken]);

  useEffect(() => {
    if (settingsOpen && !settings.general.onboardingSeen) dismissOnboarding();
  }, [dismissOnboarding, settings.general.onboardingSeen, settingsOpen]);

  const attachedEffectsHaveRoom = useCallback(() => {
    const main = itemElementRefs.current.clusterMain;
    const list = main?.querySelector('.cluster-effects')?.getBoundingClientRect();
    const row = resolveClusterRow(settings, 'clusterMain');
    const layout = itemLayouts.clusterMain;
    const up = row.corner.startsWith('bottom');
    let edge = layout.y;
    if (list) {
      edge = up ? list.bottom : list.top;
    } else {
      const stack = main?.querySelector('.cluster-stack');
      if (stack && stack.parentElement) {
        const gap = parseFloat(getComputedStyle(stack.parentElement).rowGap) || 0;
        const bounds = stack.getBoundingClientRect();
        edge = up ? bounds.top - gap * layout.scale : bounds.bottom + gap * layout.scale;
      }
    }
    return attachedEffectCapacity(edge, layout.scale, viewport.height, up) >= 13;
  }, [settings, itemLayouts, viewport.height]);
  const { visibility, itemPresence } = useAutoHide({
    visible,
    hasLiveStats,
    gameLoad,
    general: settings.general,
    clusterItemIds: clusterModel?.itemIds,
    attachedEffectsHaveRoom: clustered && settings.cluster.effectsPlacement === 'attached' && settings.cluster.shape !== 'shield' ? attachedEffectsHaveRoom : undefined,
    stats,
    settingsOpen,
    itemLayouts,
  });

  // While another game loads the last answer stands, or the game's bars would flash before its first stats.
  const hasHadStats = hasLiveStats || gameLoad !== null;
  const replacedBars = replacedGameBars(settings, settingsReady && hasHadStats && visible);
  useEffect(() => {
    callNative(BRIDGE_CALLBACKS.onGameBarsReplaced, replacedBars);
  }, [replacedBars]);
  useEffect(() => registerResourceFlash(), []);

  const measureSelectedItemBounds = useCallback(
    (itemId: string) => measureWidgetBounds(itemElementRefs.current[itemId] ?? null),
    [],
  );
  const measureHudWidgetBounds = useCallback(
    () => Object.values(measureWidgetBoundsMap(itemElementRefs.current)),
    [],
  );

  const runtimeWarningText = getRuntimeWarningText(lang, runtimeDiagnostics);
  const settingsSyncWarningText = getSettingsSyncWarningText(lang, settingsSyncState);

  const changedEffectFormat = useRef(false);
  useLayoutEffect(() => {
    if (!changedEffectFormat.current) return;
    changedEffectFormat.current = false;
    const row = resolveClusterRow(settings, 'clusterEffects');
    const point = clusterRowAtViewport(row, viewport.width, viewport.height);
    const bounds = itemElementRefs.current.clusterEffects?.getBoundingClientRect();
    const width = (settings.cluster.effectsLayout === 'horizontal' ? COMPACT_EFFECT_ROW_WIDTH : COMPACT_EFFECT_COLUMN_WIDTH) * point.scale;
    const height = bounds?.height || 19 * point.scale;
    const right = row.corner.endsWith('Right');
    const up = settings.cluster.effectsGrowDirection === 'up';
    const left = Math.max(0, Math.min(viewport.width - width, point.x - (right ? width : 0)));
    const top = Math.max(0, Math.min(viewport.height - height, point.y - (up ? height : 0)));
    const x = left + (right ? width : 0);
    const y = top + (up ? height : 0);
    if (x === point.x && y === point.y) return;
    const dx = (right ? viewport.width - x : x) * 1080 / viewport.height;
    const dy = (row.corner.startsWith('bottom') ? viewport.height - y : y) * 1080 / viewport.height;
    updateSetting('clusterLayouts', { ...settings.clusterLayouts, clusterEffects: { ...row, dx, dy } });
  }, [settings, updateSetting, viewport]);

  const updateFromPanel: UpdateSettingFn = (path, value, options) => {
    if (clustered) {
      if (path === 'cluster.effectsLayout' && value !== settings.cluster.effectsLayout && settings.cluster.effectsPlacement === 'free') {
        changedEffectFormat.current = true;
      }
      const firstDetach = path === 'cluster.effectsPlacement' && value === 'free'
        && settings.cluster.effectsPlacement === 'attached' && !settings.clusterLayouts.clusterEffects;
      const switchGrowth = path === 'cluster.effectsGrowDirection' && value !== settings.cluster.effectsGrowDirection
        && settings.cluster.effectsPlacement === 'free';
      if (firstDetach || switchGrowth) {
        const shield = firstDetach && itemElementRefs.current.clusterMain?.querySelector('.cluster-shield');
        const element = firstDetach ? itemElementRefs.current.clusterMain?.querySelector('.cluster-effects') : itemElementRefs.current.clusterEffects;
        const up = (switchGrowth ? value : settings.cluster.effectsGrowDirection) === 'up';
        const box = shield ? besideShield(settings, shield.getBoundingClientRect(), viewport.width, viewport.height) : element?.getBoundingClientRect() ?? null;
        const row = detachedEffectPlacement(settings, box, firstDetach, up, viewport.width, viewport.height);
        updateSetting('clusterLayouts', { ...settings.clusterLayouts, clusterEffects: row }, { persist: false });
      }
    }
    updateSetting(path, value, options);
  };

  const handleCloseSettings = useCallback(() => {
    closeSettings();
  }, [closeSettings]);

  const registerItemElement = useCallback((itemId: string, element: HTMLDivElement | null) => {
    itemElementRefs.current[itemId] = element;
  }, []);

  const effectsGrowDirection = settings.timedEffects.growDirection;
  const computeMovePreview = useCallback((itemId: string, rawX: number, rawY: number) => {
    const corner = isClusterId(itemId) ? resolveClusterRow(settings, itemId).corner : null;
    return snapWidgetMoveWithAnchor({
      activeId: itemId,
      rawX,
      rawY,
      boundsById: measureWidgetBoundsMap(itemElementRefs.current),
      snapThreshold: SNAP_THRESHOLD,
      grid: GRID,
      anchorRight: corner?.endsWith('Right'),
      anchorBottom: itemId === 'clusterEffects' ? settings.cluster.effectsGrowDirection === 'up' : corner ? corner.startsWith('bottom') : isBottomAnchoredItem(itemId, { timedEffects: { growDirection: effectsGrowDirection } }),
    });
  }, [effectsGrowDirection, settings]);

  const handleMoveItem = useCallback((itemId: string, rawX: number, rawY: number) => {
    const snapped = computeMovePreview(itemId, rawX, rawY);
    setPreviewLayouts(previous => {
      const baseLayout = resolveItemLayout(itemId, canonicalItemLayouts, previous);
      if (!baseLayout) {
        return previous;
      }

      return {
        ...previous,
        [itemId]: {
          ...baseLayout,
          x: snapped.position.x,
          y: snapped.position.y,
        },
      };
    });
    setActiveGuides(snapped.guides);
  }, [canonicalItemLayouts, computeMovePreview]);

  const handleKeyboardNudge = useCallback((deltaX: number, deltaY: number) => {
    if (!selectedItemId) {
      return;
    }

    const baseLayout = canonicalItemLayouts[selectedItemId];
    if (!baseLayout || baseLayout.locked) {
      return;
    }

    const preview = computeMovePreview(selectedItemId, baseLayout.x + deltaX, baseLayout.y + deltaY);
    clearKeyboardGuideTimeout();
    setActiveGuides(preview.guides);
    keyboardGuideTimeoutRef.current = window.setTimeout(() => {
      keyboardGuideTimeoutRef.current = null;
      setActiveGuides(previous => (previous.length === 0 ? previous : []));
    }, 300);
  }, [canonicalItemLayouts, clearKeyboardGuideTimeout, computeMovePreview, selectedItemId]);

  const layoutHistory = useHudLayoutHistory(settings, settingsOpen && settingsReady, sessionKey, updateSetting);

  useWidgetKeyboardNudge({
    enabled: settingsReady && settingsOpen && selectedItemId !== null,
    selectedItemId,
    selectedItemLayoutActions,
    onKeyboardNudge: handleKeyboardNudge,
  });

  const handleMoveItemEnd = useCallback((itemId: string, rawX: number, rawY: number) => {
    const snapped = computeMovePreview(itemId, rawX, rawY);
    if (isClusterId(itemId)) {
      if (resolveClusterRow(settings, itemId).locked) return;
      const target = measuredClusterPosition(settings, itemId, snapped.position.x, snapped.position.y,
        viewport.width, viewport.height, measureSelectedItemBounds(itemId));
      const layouts = moveClusterRow(settings, itemId, target.x, target.y, viewport.width, viewport.height);
      commitClusterMove(settings, itemId, layouts, updateSetting);
    } else {
      updateSetting(`itemLayouts.${itemId}.x`, snapped.position.x, { persist: false });
      updateSetting(`itemLayouts.${itemId}.y`, snapped.position.y);
    }
    setPreviewLayouts(previous => {
      if (!(itemId in previous)) {
        return previous;
      }

      const next = { ...previous };
      delete next[itemId];
      return next;
    });
    setActiveGuides([]);
  }, [computeMovePreview, updateSetting, settings, viewport, measureSelectedItemBounds]);

  const handleResizeItem = useCallback((itemId: string, scale: number) => {
    setPreviewLayouts(previous => {
      const baseLayout = resolveItemLayout(itemId, canonicalItemLayouts, previous);
      if (!baseLayout) {
        return previous;
      }

      return {
        ...previous,
        [itemId]: {
          ...baseLayout,
          scale,
        },
      };
    });
    setActiveGuides([]);
  }, [canonicalItemLayouts]);

  const handleResizeItemEnd = useCallback((itemId: string, scale: number) => {
    if (isClusterId(itemId)) {
      const row = scaleCluster(settings, itemId, scale, viewport.height)[itemId];
      if (row && !row.locked) updateSetting(`clusterLayouts.${itemId}.scale`, row.scale);
    } else updateSetting(`itemLayouts.${itemId}.scale`, scale);
    setPreviewLayouts(previous => {
      if (!(itemId in previous)) {
        return previous;
      }

      const next = { ...previous };
      delete next[itemId];
      return next;
    });
    setActiveGuides([]);
  }, [updateSetting, settings, viewport.height]);

  useWidgetWheelAdjust({
    enabled: settingsReady && settingsOpen && interactionMode === null,
    itemLayouts: canonicalItemLayouts,
    opacity: settings.general.opacity,
    updateSetting,
    selectItem,
    onClusterScale: handleResizeItemEnd,
  });

  useEffect(() => {
    return () => {
      clearKeyboardGuideTimeout();
    };
  }, [clearKeyboardGuideTimeout]);

  return (
    <IconPacksContext.Provider value={iconPacks}>
    <div data-testid="app-font-theme" style={fontVariables}>
      {runtimeWarningText && runtimeDiagnostics && (
        <RuntimeWarningBanner
          text={runtimeWarningText}
          runtimeDiagnostics={runtimeDiagnostics}
          lang={lang}
        />
      )}

      {settingsSyncWarningText && (
        <SettingsSyncWarningBanner
          text={settingsSyncWarningText}
          hasRuntimeWarning={Boolean(runtimeWarningText && runtimeDiagnostics)}
        />
      )}

      {/* Points to the details in the settings window, where the notice can be dismissed. */}
      {settingsFileNotice && settingsFileNotice.kind !== 'external'
        && !(settingsFileNotice.kind === 'loadFailed' && settingsFileNotice.retained) && !settingsOpen && (
        <SettingsSyncWarningBanner
          text={t(lang, settingsFileNotice.kind === 'backup' ? 'settingsBackupBanner' : 'settingsLoadFailedBanner')}
          hasRuntimeWarning={Boolean(runtimeWarningText && runtimeDiagnostics)}
          stackBelowSyncWarning={Boolean(settingsSyncWarningText)}
          testId="settings-backup-banner"
        />
      )}

      {onboardingVisible && (
        <OnboardingPanel
          lang={lang}
          settingsKeyLabel={formatHotkey(settings.general.settingsHotkey)}
          visibilityKeyLabel={formatHotkey(settings.general.visibilityHotkey)}
        />
      )}

      <div
        ref={hudFontRoot}
        className="tw-hud-font-root"
        style={{
          opacity: visibility.opacity,
          // Only auto-hide fades. F11, the settings panel and the free camera switch at once as before.
          transition: settings.general.autoHide.enabled
            ? `opacity ${visibility.opacity === 1 ? HUD_FADE_IN_MS : HUD_FADE_OUT_MS}ms`
            : 'none',
        }}
      >
        {/* The key drops what the widgets remember of the last game, so its values are not compared with these. */}
        <HudWidgetItems
          key={gameLoad}
          clusterModel={clusterModel}
          shouldShow={visibility.render}
          visibility={visibility}
          stats={stats}
          settings={settings}
          settingsOpen={settingsOpen}
          lang={lang}
          itemLayouts={itemLayouts}
          itemPresence={itemPresence}
          accentColor={accentColor}
          editable={settingsOpen && settingsReady}
          selectedItemId={selectedItemId}
          onSelectItem={selectItem}
          onInteractionStart={startInteraction}
          onInteractionEnd={endInteraction}
          onMoveItem={handleMoveItem}
          onMoveItemEnd={handleMoveItemEnd}
          onResizeItem={handleResizeItem}
          onResizeItemEnd={handleResizeItemEnd}
          onItemElementRef={registerItemElement}
        />
      </div>

      <WidgetEditGuides visible={settingsOpen && settingsReady} guides={activeGuides} />


      <UserFontsContext.Provider value={{ fonts: userFonts, status: userFontStatus }}>
        <SettingsPanel
          layoutSession={sessionKey}
          settings={settings}
          lang={lang}
          effectiveVisible={visible}
          open={settingsOpen}
          loading={!settingsReady}
          retryingSettingsRead={settingsReadRetrying}
          onClose={handleCloseSettings}
          onUpdate={updateFromPanel}
          accentColor={accentColor}
          availableLanguages={availableLanguages}
          selectedItemId={selectedItemId}
          selectedItemLayout={selectedItemId ? itemLayouts[selectedItemId] ?? null : null}
          selectedItemLayoutActions={selectedItemLayoutActions}
          measureWidgetBounds={measureHudWidgetBounds}
          measureItemBounds={measureSelectedItemBounds}
          interactionMode={interactionMode}
          onDeselectItem={clearSelection}
          onLayoutCheckpoint={layoutHistory.checkpoint}
          settingsFileNotice={settingsFileNotice}
          onDismissSettingsFileNotice={dismissSettingsFileNotice}
          onCompactLayoutChange={switchCompactLayout}
          clusterNoticeVisible={clusterNoticeVisible}
          canUndoClusterSwitch={canUndoClusterSwitch}
          onClusterNotice={handleClusterNotice}
          gameBarsOfferVisible={gameBarsOfferVisible}
          onDismissGameBarsOffer={dismissGameBarsOffer}
          freeLayoutThemeMismatch={freeLayoutThemeMismatch}
          onResolveFreeLayoutTheme={resolveFreeLayoutTheme}
        />
      </UserFontsContext.Provider>
    </div>
    </IconPacksContext.Provider>
  );
}
