import { prepareFreeLayout } from './freeLayoutMigration';
import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { BRIDGE_CALLBACKS } from '../constants/bridge';
import { callNative } from '../utils/nativeCalls';
import type {
  UpdateSettingFn,
  CompactLayout,
  WidgetSettings,
} from '../types/settings';
import { defaultSettings } from '../data/defaultSettings';
import {
  getWidgetItemIdByVisibilityPath,
  resolveWidgetItemLayouts,
} from '../data/widgetItemRegistry';
import type { RuntimeDiagnostics } from '../types/runtime';
import type { SettingsFileNotice } from '../types/settingsFileNotice';
import { isPlainObject, readNumber } from '../utils/normalize';
import { SETTINGS_SCHEMA_VERSION, NO_LOADED_SETTINGS_FILE, readRevision, updateValueByPath, type LoadedSettingsFile } from './settingsShared';
import {
  acceptIncomingSettingsRevision,
  mergeWithDefaults,
  warnFutureSettingsSchemaVersion,
} from './settingsSchema';
import { isEscapeKey } from '../utils/escapeOwners';
import { useSettingsBridge } from './useSettingsBridge';
import { useSettingsSync } from './useSettingsSync';

import { isClusterCorner, isClusterSize, usesCluster } from '../data/clusterRegistry';
import { applyClusterPreset, changeCompactLayout, clusterNoticeAction } from '../utils/clusterLayoutEditing';
import { hasFreeLayoutThemeMismatch, resolveFreeLayoutTheme } from '../utils/itemLayoutEditing';

function prepareCanonicalItemLayoutForCurrentViewport(settings: WidgetSettings, path: string): WidgetSettings {
  if (!path.startsWith('itemLayouts.')) {
    return settings;
  }

  const keys = path.split('.');
  if (keys.length < 3) {
    return settings;
  }

  const viewportWidth = window.innerWidth;
  const viewportHeight = window.innerHeight;
  const itemId = keys.slice(1, -1).join('.');
  const resolvedLayout = resolveWidgetItemLayouts({
    settings,
    viewportWidth,
    viewportHeight,
  })[itemId];

  if (!resolvedLayout) {
    return settings;
  }

  const preparedLayout = {
    ...resolvedLayout,
    viewportWidth,
    viewportHeight,
  };

  const currentLayout = settings.itemLayouts[itemId];
  if (
    currentLayout
    && currentLayout.visible === preparedLayout.visible
    && currentLayout.x === preparedLayout.x
    && currentLayout.y === preparedLayout.y
    && currentLayout.scale === preparedLayout.scale
    && currentLayout.locked === preparedLayout.locked
    && currentLayout.zIndex === preparedLayout.zIndex
    && currentLayout.viewportWidth === preparedLayout.viewportWidth
    && currentLayout.viewportHeight === preparedLayout.viewportHeight
  ) {
    return settings;
  }

  return {
    ...settings,
    itemLayouts: {
      ...settings.itemLayouts,
      [itemId]: preparedLayout,
    },
  };
}

// Bridge callbacks and UI events may run before React renders again.
function useCurrentFlag(initial: boolean) {
  const [value, setValue] = useState(initial);
  const current = useRef(initial);
  const set = useCallback((next: boolean) => {
    current.current = next;
    setValue(next);
  }, []);
  return [value, current, set] as const;
}

export function useSettings() {
  const [settings, setSettings] = useState<WidgetSettings>(defaultSettings);
  const [settingsOpen, openRef, setPanelOpen] = useCurrentFlag(false);
  const [hudColor, setHudColor] = useState('#ffffff');
  const [runtimeDiagnostics, setRuntimeDiagnostics] = useState<RuntimeDiagnostics | null>(null);
  // Tells the player when the saved settings could not be read: first that the view started from
  // defaults (the file is untouched until something is changed), then, once a change has been
  // saved over it, the name the plugin kept the old file under. Shown until dismissed.
  const [settingsFileNotice, setSettingsFileNotice] = useState<SettingsFileNotice | null>(null);
  // useReducer instead of useState to guarantee state update even when the
  // computed value is the same as the previous one (Object.is skip issue).
  type VisibleAction = { type: 'toggle'; settingsVisible: boolean } | { type: 'reset' };
  const [sessionVisibleOverride, dispatchVisibleOverride] = useReducer(
    (prev: boolean | null, action: VisibleAction): boolean | null => {
      if (action.type === 'reset') return null;
      return prev === null ? !action.settingsVisible : !prev;
    },
    null,
  );
  const settingsRevisionRef = useRef(0);
  const loadedSettingsFileRef = useRef<LoadedSettingsFile>(NO_LOADED_SETTINGS_FILE);
  const warnedFutureSettingsSchemaRef = useRef(false);
  const settingsRef = useRef(settings);
  const [allowAutomaticSave, automaticSaveRef, setAllowAutomaticSave] = useCurrentFlag(true);
  const [onboardingBlocked, onboardingBlockedRef, setOnboardingBlocked] = useCurrentFlag(false);
  const [onboardingDismissed, setOnboardingDismissed] = useState(false);
  const [noticeUndo, noticeUndoRef, setNoticeUndo] = useCurrentFlag(false);
  const [layoutSession, resetLayoutSession] = useReducer((version: number) => version + 1, 0);
  const unsavedChangeRef = useRef(false);
  const {
    lastAppliedSettingsRevisionRef,
    hadSuccessfulSave,
    isOwnWrite,
    noteRejectedFile,
    lastSettingsSyncOk,
    settingsSyncState,
    hasPendingLocalSave,
    cancelAutomaticSave,
    notifySettingsChanged,
    rememberQueuedSettings,
    handleSettingsSyncResult,
    retryPersistedSettings,
  } = useSettingsSync({ settingsRef, settingsRevisionRef, loadedSettingsFileRef });

  const showSettingsLoadFailure = useCallback(() => {
    if (loadedSettingsFileRef.current.taken) {
      cancelAutomaticSave(true);
      setOnboardingBlocked(true);
      return;
    }
    cancelAutomaticSave();
    setAllowAutomaticSave(false);
    setSettingsFileNotice(current => current ?? { kind: 'loadFailed' });
  }, [cancelAutomaticSave, setAllowAutomaticSave, setOnboardingBlocked]);

  const applyIncomingSettings = useCallback((jsonString: string, persist: boolean): boolean => {
    // The saved file (not an imported preset, which reports its own result) could not be taken
    // in: the plugin logs why, so the next occurrence can be traced.
    const reportLoadFailure = (reason: string) => {
      if (persist) return;
      // Only news while nothing was read yet: a copy that fails later leaves the settings in use.
      showSettingsLoadFailure();
      try {
        callNative(BRIDGE_CALLBACKS.onSettingsLoadFailed, `${reason} (${jsonString.length} chars)`);
      } catch (error) {
        console.error('[TulliusWidgets] Failed to report a settings load failure:', error);
      }
    };
    // Restored when the settings are not applied after all, so a file that failed is not counted
    // as taken in (and a good copy of it that follows is not turned away as stale).
    let revisionsBeforeAccept: { lastApplied: number | null; settings: number } | null = null;
    try {
      let parsed: unknown;
      try {
        parsed = JSON.parse(jsonString);
      } catch (e) {
        console.error('Failed to parse settings JSON:', e);
        reportLoadFailure(`JSON parse error: ${e instanceof Error ? e.message : String(e)}`);
        return false;
      }
      if (!isPlainObject(parsed)) {
        console.error('Failed to apply settings: payload is not an object');
        reportLoadFailure('payload is not an object');
        return false;
      }

      const incomingRev = readRevision(parsed.rev);
      if (!persist) {
        const loaded = loadedSettingsFileRef.current;
        const repeatsFile = incomingRev === loaded.rev || incomingRev === lastAppliedSettingsRevisionRef.current;
        const protectsEdit = repeatsFile && (hasPendingLocalSave() || unsavedChangeRef.current);
        const olderUnversionedFile = incomingRev === null && hadSuccessfulSave.current;
        if (isOwnWrite(incomingRev, jsonString) || (loaded.taken && (protectsEdit || olderUnversionedFile))) {
          noteRejectedFile(jsonString);
          return true;
        }
      }
      const future = (readRevision(parsed.schemaVersion) ?? 0) > SETTINGS_SCHEMA_VERSION;
      warnFutureSettingsSchemaVersion(parsed, warnedFutureSettingsSchemaRef);
      revisionsBeforeAccept = {
        lastApplied: lastAppliedSettingsRevisionRef.current,
        settings: settingsRevisionRef.current,
      };
      if (!acceptIncomingSettingsRevision(parsed, lastAppliedSettingsRevisionRef, settingsRevisionRef)) {
        if (!persist) noteRejectedFile(jsonString);
        return true;
      }

      const mergedWithDefaults = mergeWithDefaults(parsed, {
        allowLegacyStandaloneLevelFallback: persist,
        preset: persist,
      });
      if (persist) {
        // Imported presets never rebind the player's keys or replace their saved layout slots.
        mergedWithDefaults.general.settingsHotkey = settingsRef.current.general.settingsHotkey;
        mergedWithDefaults.general.visibilityHotkey = settingsRef.current.general.visibilityHotkey;
        mergedWithDefaults.layoutSlots = settingsRef.current.layoutSlots;
        const history = settingsRef.current.cluster.noticeState;
        mergedWithDefaults.cluster.noticeState = history === 'pending' && usesCluster(mergedWithDefaults) ? 'switched' : history;
      }
      const merged = usesCluster(mergedWithDefaults)
        ? mergedWithDefaults
        : prepareFreeLayout(mergedWithDefaults);
      const shouldPersistStampedLayouts = !persist && !future && merged !== mergedWithDefaults;
      if (persist || merged.general.compactLayout !== settingsRef.current.general.compactLayout
        || merged.general.hudStyle !== settingsRef.current.general.hudStyle || future) {
        setNoticeUndo(false);
      }
      resetLayoutSession();
      unsavedChangeRef.current = false;
      settingsRef.current = merged;
      setSettings(merged);
      dispatchVisibleOverride({ type: 'reset' });
      if (!persist) {
        setAllowAutomaticSave(!future);
        setOnboardingBlocked(false);
        loadedSettingsFileRef.current = { taken: true, rev: incomingRev };
        // A later copy of the saved file was read after all; only a kept backup is still news.
        setSettingsFileNotice(current => (current?.kind === 'loadFailed' ? null : current));
      }

      rememberQueuedSettings(merged, settingsRevisionRef.current);
      if (persist || shouldPersistStampedLayouts) notifySettingsChanged(merged, undefined, !persist);
      return true;
    } catch (e) {
      console.error('Failed to apply settings:', e);
      if (revisionsBeforeAccept) {
        lastAppliedSettingsRevisionRef.current = revisionsBeforeAccept.lastApplied;
        settingsRevisionRef.current = revisionsBeforeAccept.settings;
      }
      reportLoadFailure(`apply error: ${e instanceof Error ? e.message : String(e)}`);
      return false;
    }
  }, [hadSuccessfulSave, isOwnWrite, noteRejectedFile, setOnboardingBlocked, hasPendingLocalSave, lastAppliedSettingsRevisionRef, notifySettingsChanged, rememberQueuedSettings, showSettingsLoadFailure, setAllowAutomaticSave, setNoticeUndo]);

  const showSettingsBackupNotice = useCallback((fileName: string) => {
    if (typeof fileName !== 'string' || fileName.trim() === '') return;
    setSettingsFileNotice({ kind: 'backup', fileName: fileName.trim() });
  }, []);

  const dismissSettingsFileNotice = useCallback(() => {
    setSettingsFileNotice(null);
  }, []);

  const setSettingsOpen = useCallback((open: boolean) => {
    if (!open) setNoticeUndo(false);
    setPanelOpen(open);
  }, [setNoticeUndo, setPanelOpen]);

  const toggleSettings = useCallback(() => {
    setNoticeUndo(false);
    setPanelOpen(!openRef.current);
  }, [openRef, setNoticeUndo, setPanelOpen]);

  const toggleWidgetsVisibility = useCallback(() => {
    dispatchVisibleOverride({ type: 'toggle', settingsVisible: settingsRef.current.general.visible });
  }, []);

  const closeSettingsFromBridge = useCallback(() => {
    setSettingsOpen(false);
  }, [setSettingsOpen]);

  const setHUDColor = useCallback((hex: string) => {
    setHudColor(hex);
  }, []);

  useSettingsBridge({
    applyIncomingSettings,
    setRuntimeDiagnostics,
    toggleSettings,
    toggleWidgetsVisibility,
    closeSettings: closeSettingsFromBridge,
    setHUDColor,
    handleSettingsSyncResult,
    showSettingsBackupNotice,
    showSettingsLoadFailure,
  });

  // ESC key closes settings and requests unfocus.
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (isEscapeKey(e) && settingsOpen && !e.defaultPrevented && !e.repeat) {
        setSettingsOpen(false);
        callNative(BRIDGE_CALLBACKS.onRequestUnfocus, '');
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [settingsOpen, setSettingsOpen]);

  useEffect(() => {
    callNative(BRIDGE_CALLBACKS.onSettingsVisibilityChanged, settingsOpen ? 'open' : 'closed');
  }, [settingsOpen]);

  // A change made with persist: false waits for the next saving update to carry it. When that
  // update turns out to change nothing (a drag that kept its Y, the same option picked again),
  // the waiting change is saved anyway instead of being lost on restart.
  const applyLocalChange = useCallback((next: WidgetSettings, persist = true, automatic = false) => {
    const current = settingsRef.current;
    if (next === current && !unsavedChangeRef.current) {
      if (persist) retryPersistedSettings(current);
      return;
    }
    settingsRef.current = next;
    setSettings(next);
    if (persist) notifySettingsChanged(next, undefined, automatic && !unsavedChangeRef.current ? 'onboarding' : false);
    unsavedChangeRef.current = !persist;
  }, [notifySettingsChanged, retryPersistedSettings]);

  const switchCompactLayout = useCallback((mode: CompactLayout) => {
    setNoticeUndo(false);
    if (settingsRef.current.general.compactLayout !== mode) resetLayoutSession();
    applyLocalChange(changeCompactLayout(settingsRef.current, mode));
  }, [applyLocalChange, setNoticeUndo]);

  const handleClusterNotice = (action: 'switch' | 'dismiss' | 'undo') => {
    if (!automaticSaveRef.current || !openRef.current) return;
    const next = clusterNoticeAction(settingsRef.current, action, noticeUndoRef.current);
    if (next === settingsRef.current) return;
    setNoticeUndo(action === 'switch');
    if (next.general.compactLayout !== settingsRef.current.general.compactLayout) resetLayoutSession();
    applyLocalChange(next);
  };

  const updateSetting = useCallback<UpdateSettingFn>((path, value, options) => {
    const current = settingsRef.current;
    const persist = options?.persist !== false;
    if (path === 'general.onboardingSeen' && (!automaticSaveRef.current || onboardingBlockedRef.current)) return;
    if (path === 'general.compactLayout') {
      if (value !== 'free' && value !== 'cluster') return;
      if (options?.fromLayoutSlot) {
        setNoticeUndo(false);
        resetLayoutSession();
        applyLocalChange(updateValueByPath(current, path, value), persist);
      } else {
        switchCompactLayout(value);
      }
      return;
    }
    const itemId = typeof value === 'boolean' ? getWidgetItemIdByVisibilityPath(path) : null;
    const clustered = usesCluster(current);
    if (!clustered && /^(cluster|clusterLayouts)(\.|$)/.test(path)) return;
    const effectivePath = itemId ? `itemLayouts.${itemId}.visible` : path;
    if (clustered) {
      if (/^(itemLayouts|positions|layouts|groupScales)(\.|$)/.test(effectivePath)
        || ['general.compactAnchor', 'general.size', 'timedEffects.growDirection', 'timedEffects.listLayout'].includes(path)) return;
      if (path === 'cluster' && options?.fromLayoutSlot && isPlainObject(value)) {
        const noticeState = current.cluster.noticeState === 'pending' ? 'switched' : current.cluster.noticeState;
        applyLocalChange(updateValueByPath(current, path, { ...value, partsInitialized: true, noticeState }), persist);
        return;
      }
      if (path === 'cluster.anchor') {
        if (isClusterCorner(value)) applyLocalChange(applyClusterPreset(current, value, current.cluster.size), persist);
        return;
      }
      if (path === 'cluster.size') {
        if (isClusterSize(value)) applyLocalChange(applyClusterPreset(current, current.cluster.anchor, value), persist);
        return;
      }
    }
    const prepared = prepareCanonicalItemLayoutForCurrentViewport(current, effectivePath);
    const input = path === 'cluster.holdSeconds' ? readNumber(value, current.cluster.holdSeconds, 0, 10) : value;
    const updated = updateValueByPath(prepared, effectivePath, input);
    let next = updated === prepared ? current : updated;
    if (path === 'general.iconTheme' && !clustered) {
      next = updateValueByPath(next, 'general.freeLayoutTheme', value);
    }
    if (path === 'general.hudStyle' && next !== current) {
      setNoticeUndo(false);
      resetLayoutSession();
    }
    if (path === 'general.visible' && next !== current) dispatchVisibleOverride({ type: 'reset' });
    applyLocalChange(next, persist, path === 'general.onboardingSeen');
  }, [applyLocalChange, automaticSaveRef, onboardingBlockedRef, setNoticeUndo, switchCompactLayout]);

  const closeSettings = useCallback(() => {
    setSettingsOpen(false);
    callNative(BRIDGE_CALLBACKS.onRequestUnfocus, '');
  }, [setSettingsOpen]);

  // Resolved accent color: manual override > auto HUD color.
  const accentColor = settings.general.accentColor || hudColor;
  const visible = sessionVisibleOverride === null
    ? settings.general.visible
    : sessionVisibleOverride;

  return {
    settings,
    allowAutomaticSave,
    allowOnboardingSave: allowAutomaticSave && !onboardingBlocked,
    onboardingVisible: !settings.general.onboardingSeen && !onboardingDismissed,
    dismissOnboarding: () => {
      if (automaticSaveRef.current && !onboardingBlockedRef.current) updateSetting('general.onboardingSeen', true);
      else setOnboardingDismissed(true);
    },
    layoutSession,
    switchCompactLayout,
    handleClusterNotice,
    clusterNoticeVisible: settingsOpen && allowAutomaticSave && (noticeUndo || (
      settings.general.hudStyle === 'compact' && !usesCluster(settings) && settings.cluster.noticeState === 'pending'
    )),
    canUndoClusterSwitch: settingsOpen && noticeUndo,
    freeLayoutThemeMismatch: hasFreeLayoutThemeMismatch(settings),
    resolveFreeLayoutTheme: (choice: 'match' | 'keep') => {
      const next = resolveFreeLayoutTheme(settingsRef.current, choice);
      if (choice === 'match' && next !== settingsRef.current) resetLayoutSession();
      applyLocalChange(next);
    },
    visible,
    settingsOpen,
    setSettingsOpen,
    closeSettings,
    updateSetting,
    accentColor,
    hudColor,
    runtimeDiagnostics,
    lastSettingsSyncOk,
    settingsSyncState,
    settingsFileNotice,
    dismissSettingsFileNotice,
  };
}
