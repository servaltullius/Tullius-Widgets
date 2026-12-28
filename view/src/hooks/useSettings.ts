import { prepareFreeLayout } from './freeLayoutMigration';
import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { BRIDGE_CALLBACKS } from '../constants/bridge';
import { callNative, callNativeWhenReady } from '../utils/nativeCalls';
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
import type { SettingsStateMessage } from '../types/settingsSync';
import { isPlainObject, readNumber } from '../utils/normalize';
import {
  SETTINGS_SCHEMA_VERSION, NO_LOADED_SETTINGS_FILE, isNewerSettingsRevision,
  isSettingsRevision, readRevision, updateValueByPath, type LoadedSettingsFile,
} from './settingsShared';
import {
  mergeWithDefaults,
  warnFutureSettingsSchemaVersion,
} from './settingsSchema';
import { IS_DEV_PREVIEW } from '../utils/devPreview';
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
  const retainedSettings = useRef(false);
  const deferredOnboarding = useRef(false);
  const warnedFutureSettingsSchemaRef = useRef(false);
  const settingsRef = useRef(settings);
  const [allowNoticeActions, noticeActionsRef, setAllowNoticeActions] = useCurrentFlag(true);
  const [onboardingBlocked, onboardingBlockedRef, setOnboardingBlocked] = useCurrentFlag(false);
  const [onboardingDismissed, setOnboardingDismissed] = useState(false);
  const [gameBarsOffered, setGameBarsOffered] = useState(false);
  const [noticeUndo, noticeUndoRef, setNoticeUndo] = useCurrentFlag(false);
  const [layoutSession, resetLayoutSession] = useReducer((version: number) => version + 1, 0);
  const unsavedChangeRef = useRef(false);
  const baseGen = useRef<number | null>(null);
  const [settingsReady, setSettingsReady] = useState(false);
  const [settingsReadRetrying, setSettingsReadRetrying] = useState(false);
  const automaticSaveAllowed = useCallback(() => (
    noticeActionsRef.current && !onboardingBlockedRef.current
  ), [noticeActionsRef, onboardingBlockedRef]);
  const noteSavedSettings = useCallback((saved: WidgetSettings, automatic: boolean) => {
    retainedSettings.current = true;
    if (saved.general.onboardingSeen) deferredOnboarding.current = false;
    if (!automatic) {
      setAllowNoticeActions(true);
      setOnboardingBlocked(false);
    }
  }, [setAllowNoticeActions, setOnboardingBlocked]);

  const {
    settingsSyncState,
    notifySettingsChanged,
    handleSettingsSyncResult,
    discardPendingSave,
    cancelQueuedAutomaticSave,
    hasLocalSave,
    resumeAutomaticSave,
    retryFailedSave,
    recoverSave,
    confirmCommit,
    noteAdoption,
    requestSettings,
  } = useSettingsSync({
    baseGen, settingsRevisionRef, loadedSettingsFileRef, automaticSaveAllowed, onSave: noteSavedSettings,
  });

  const waitingReports = useRef<Array<() => void>>([]);
  useEffect(() => {
    const waiting = waitingReports.current;
    return () => waiting.forEach(stop => stop());
  }, []);
  const reportLoadFailure = useCallback((gen: number | null, reason: string) => {
    waitingReports.current.push(callNativeWhenReady(BRIDGE_CALLBACKS.onSettingsLoadFailed, JSON.stringify({ gen, reason })));
  }, []);

  const showSettingsLoadFailure = useCallback(() => {
    const retained = retainedSettings.current;
    setOnboardingBlocked(true);
    if (!retained) setAllowNoticeActions(false);
    setSettingsFileNotice(retained ? { kind: 'loadFailed', retained } : { kind: 'loadFailed' });
  }, [setAllowNoticeActions, setOnboardingBlocked]);

  const applyIncomingSettings = useCallback((jsonString: string, persist: boolean): boolean => {
    if (baseGen.current === null) return false;
    try {
      const parsed: unknown = JSON.parse(jsonString);
      if (!isPlainObject(parsed)) throw new Error('payload is not an object');
      const incomingRev = isSettingsRevision(parsed.rev) ? parsed.rev : null;
      const future = (readRevision(parsed.schemaVersion) ?? 0) > SETTINGS_SCHEMA_VERSION;
      warnFutureSettingsSchemaVersion(parsed, warnedFutureSettingsSchemaRef);
      const mergedWithDefaults = mergeWithDefaults(parsed, {
        allowLegacyStandaloneLevelFallback: persist,
        preset: persist,
      });
      if (persist) {
        mergedWithDefaults.general.settingsHotkey = settingsRef.current.general.settingsHotkey;
        mergedWithDefaults.general.visibilityHotkey = settingsRef.current.general.visibilityHotkey;
        mergedWithDefaults.layoutSlots = settingsRef.current.layoutSlots;
        const history = settingsRef.current.cluster.noticeState;
        mergedWithDefaults.cluster.noticeState = history === 'pending' && usesCluster(mergedWithDefaults) ? 'switched' : history;
      }
      const prepared = usesCluster(mergedWithDefaults)
        ? mergedWithDefaults
        : prepareFreeLayout(mergedWithDefaults);
      const resumeOnboarding = !persist && !future && deferredOnboarding.current && !prepared.general.onboardingSeen;
      const merged = resumeOnboarding ? updateValueByPath(prepared, 'general.onboardingSeen', true) : prepared;
      const shouldPersistStampedLayouts = !persist && !future && prepared !== mergedWithDefaults;
      if (persist || merged.general.compactLayout !== settingsRef.current.general.compactLayout
        || merged.general.hudStyle !== settingsRef.current.general.hudStyle || future) {
        setNoticeUndo(false);
      }
      resetLayoutSession();
      unsavedChangeRef.current = false;
      settingsRef.current = merged;
      setSettings(merged);
      if (persist) dispatchVisibleOverride({ type: 'reset' });
      if (!persist) {
        settingsRevisionRef.current = incomingRev ?? 0;
        setAllowNoticeActions(!future);
        setOnboardingBlocked(false);
        loadedSettingsFileRef.current = { taken: true, rev: incomingRev };
        retainedSettings.current = !future;
        if (prepared.general.onboardingSeen) deferredOnboarding.current = false;
        setSettingsFileNotice(current => current?.kind === 'backup' ? current : null);
      }
      if (persist || shouldPersistStampedLayouts || resumeOnboarding) notifySettingsChanged(merged, !persist);
      return true;
    } catch (error) {
      console.error('Failed to apply settings:', error);
      if (!persist) {
        showSettingsLoadFailure();
        const kind = error instanceof SyntaxError ? 'JSON parse error: ' : '';
        reportLoadFailure(baseGen.current, `${kind}${error instanceof Error ? error.message : String(error)} (${jsonString.length} chars)`);
      }
      return false;
    }
  }, [notifySettingsChanged, reportLoadFailure, showSettingsLoadFailure, setAllowNoticeActions, setOnboardingBlocked, setNoticeUndo]);

  const receiveSettingsState = useCallback((message: SettingsStateMessage) => {
    const first = baseGen.current === null;
    if (baseGen.current !== null && message.gen < baseGen.current) return;
    if (message.trigger === 'gameLoad') dispatchVisibleOverride({ type: 'reset' });
    if (message.kind === 'unreadable') {
      if (first && message.gen === 0) setSettingsReadRetrying(true);
      return;
    }
    if (message.gen === baseGen.current) {
      const confirmed = confirmCommit(message.lastCommit);
      const loaded = loadedSettingsFileRef.current;
      if (message.kind === 'file' && loaded.taken && noticeActionsRef.current) {
        setOnboardingBlocked(false);
      }
      const unseenCommit = message.lastCommit !== undefined
        && (loaded.rev === null || isNewerSettingsRevision(message.lastCommit, loaded.rev));
      if (message.kind === 'file' && message.body !== undefined && unseenCommit
        && !hasLocalSave() && !unsavedChangeRef.current && applyIncomingSettings(message.body, false)) {
        if (!confirmed) noteAdoption();
      }
      recoverSave(message.lastWrite);
      resumeAutomaticSave(settingsRef.current);
      return;
    }
    discardPendingSave(message.lastWrite, message.lastCommit);
    loadedSettingsFileRef.current = NO_LOADED_SETTINGS_FILE;
    baseGen.current = message.gen;
    setSettingsReadRetrying(false);
    setSettingsReady(true);
    callNative(BRIDGE_CALLBACKS.onSettingsReceived, String(message.gen));
    const failedRevision = first && message.lastWrite?.result === 'failed'
      && (message.lastCommit === undefined || isNewerSettingsRevision(message.lastWrite.rev, message.lastCommit))
      ? message.lastWrite.rev : undefined;
    if (message.kind === 'file') {
      if (message.body !== undefined && applyIncomingSettings(message.body, false)) {
        if (failedRevision === undefined) noteAdoption();
        if (message.external && message.lastCommit === undefined) setSettingsFileNotice({ kind: 'external' });
      }
    } else if (message.kind === 'missing') {
      if (failedRevision === undefined) noteAdoption();
      settingsRef.current = defaultSettings;
      setSettings(defaultSettings);
      setAllowNoticeActions(true);
      setOnboardingBlocked(false);
      setOnboardingDismissed(false);
      retainedSettings.current = false;
      deferredOnboarding.current = false;
      unsavedChangeRef.current = false;
      setNoticeUndo(false);
      resetLayoutSession();
      setSettingsFileNotice(message.external ? { kind: 'external' } : null);
    } else {
      showSettingsLoadFailure();
      reportLoadFailure(message.gen, message.kind);
    }
    if (failedRevision !== undefined) noteAdoption(failedRevision);
  }, [applyIncomingSettings, noticeActionsRef, discardPendingSave, hasLocalSave, noteAdoption, confirmCommit, recoverSave, reportLoadFailure, resumeAutomaticSave, setAllowNoticeActions, setNoticeUndo, setOnboardingBlocked, showSettingsLoadFailure]);

  const updateSettings = useCallback((body: string) => {
    receiveSettingsState({ gen: 0, kind: 'file', body, external: false });
  }, [receiveSettingsState]);

  const legacyLoadFailure = useCallback(() => {
    cancelQueuedAutomaticSave();
    if (baseGen.current === null) {
      receiveSettingsState({ gen: 0, kind: 'unreadable', external: false });
    } else if (retainedSettings.current) {
      setOnboardingBlocked(true);
    } else {
      showSettingsLoadFailure();
    }
  }, [cancelQueuedAutomaticSave, receiveSettingsState, setOnboardingBlocked, showSettingsLoadFailure]);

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
    receiveSettingsState,
    updateSettings,
    setRuntimeDiagnostics,
    toggleSettings,
    toggleWidgetsVisibility,
    closeSettings: closeSettingsFromBridge,
    setHUDColor,
    handleSettingsSyncResult,
    showSettingsBackupNotice,
    showSettingsLoadFailure: legacyLoadFailure,
  });

  useEffect(() => {
    if (settingsReady) return;
    const tryRequest = () => {
      if (baseGen.current !== null) return;
      const sent = requestSettings();
      if (!sent && IS_DEV_PREVIEW) {
        receiveSettingsState({ gen: 1, kind: 'missing', external: false });
      }
    };
    const first = window.setTimeout(tryRequest, 0);
    const retry = window.setInterval(tryRequest, 1_000);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(retry);
    };
  }, [receiveSettingsState, requestSettings, settingsReady]);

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
    if (baseGen.current === null) return;
    const current = settingsRef.current;
    if (next === current && !unsavedChangeRef.current) {
      if (persist) retryFailedSave(current);
      return;
    }
    settingsRef.current = next;
    setSettings(next);
    if (persist) notifySettingsChanged(next, automatic && !unsavedChangeRef.current);
    unsavedChangeRef.current = !persist;
  }, [notifySettingsChanged, retryFailedSave]);

  const switchCompactLayout = useCallback((mode: CompactLayout) => {
    setNoticeUndo(false);
    if (settingsRef.current.general.compactLayout !== mode) resetLayoutSession();
    applyLocalChange(changeCompactLayout(settingsRef.current, mode));
  }, [applyLocalChange, setNoticeUndo]);

  const handleClusterNotice = (action: 'switch' | 'dismiss' | 'undo') => {
    if (baseGen.current === null || !noticeActionsRef.current || !openRef.current) return;
    const next = clusterNoticeAction(settingsRef.current, action, noticeUndoRef.current);
    if (next === settingsRef.current) return;
    setNoticeUndo(action === 'switch');
    if (next.general.compactLayout !== settingsRef.current.general.compactLayout) resetLayoutSession();
    applyLocalChange(next);
  };

  const updateSetting = useCallback<UpdateSettingFn>((path, value, options) => {
    if (baseGen.current === null) return;
    const current = settingsRef.current;
    const persist = options?.persist !== false;
    if (path === 'general.onboardingSeen') {
      if (!automaticSaveAllowed()) return;
      if (value === true && !current.general.onboardingSeen) {
        setGameBarsOffered(true);
        if (persist) deferredOnboarding.current = true;
      }
    }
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
  }, [applyLocalChange, automaticSaveAllowed, setNoticeUndo, switchCompactLayout]);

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
    settingsReady,
    settingsReadRetrying,
    allowAutomaticSave: settingsReady && allowNoticeActions && !onboardingBlocked,
    onboardingVisible: settingsReady && !settings.general.onboardingSeen && !onboardingDismissed,
    dismissOnboarding: () => {
      if (baseGen.current === null) return;
      if (noticeActionsRef.current && !onboardingBlockedRef.current) updateSetting('general.onboardingSeen', true);
      else setOnboardingDismissed(true);
    },
    layoutSession,
    switchCompactLayout,
    handleClusterNotice,
    clusterNoticeVisible: settingsOpen && allowNoticeActions && (noticeUndo || (
      settings.general.hudStyle === 'compact' && !usesCluster(settings) && settings.cluster.noticeState === 'pending'
    )),
    canUndoClusterSwitch: settingsOpen && noticeUndo,
    gameBarsOfferVisible: allowNoticeActions && gameBarsOffered && !settings.general.hideGameBars,
    dismissGameBarsOffer: () => setGameBarsOffered(false),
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
    settingsSyncState,
    settingsFileNotice,
    dismissSettingsFileNotice,
  };
}
