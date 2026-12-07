import { useCallback, useEffect, useRef, useState, type MutableRefObject } from 'react';
import { BRIDGE_CALLBACKS } from '../constants/bridge';
import { callNative } from '../utils/nativeCalls';
import type { WidgetSettings } from '../types/settings';
import { serializeSettingsPayload, type LoadedSettingsFile } from './settingsShared';

export type SettingsSyncState = 'idle' | 'retrying' | 'failed' | 'saved';

interface UseSettingsSyncParams {
  settingsRef: MutableRefObject<WidgetSettings>;
  settingsRevisionRef: MutableRefObject<number>;
  /** The saved file this view took in; sent with every save. */
  loadedSettingsFileRef: MutableRefObject<LoadedSettingsFile>;
}

interface PendingSave {
  json: string;
  revision: number;
  automatic: boolean | 'onboarding';
  retried: boolean;
}

export function useSettingsSync({ settingsRef, settingsRevisionRef, loadedSettingsFileRef }: UseSettingsSyncParams) {
  const lastAppliedSettingsRevisionRef = useRef<number | null>(null);
  const [lastSettingsSyncOk, setLastSettingsSyncOk] = useState<boolean | null>(null);
  const [settingsSyncState, setSettingsSyncState] = useState<SettingsSyncState>('idle');
  const debounceTimerRef = useRef<number | null>(null);
  const pendingSave = useRef<PendingSave | null>(null);
  const lastQueuedSettingsJsonRef = useRef('');
  const awaitingAck = useRef(new Map<number, string>());
  const lastAcknowledgedJson = useRef('');
  const hadSuccessfulSave = useRef(false);
  const replayAfterAck = useRef(false);
  const allowSameValueRetryRef = useRef(false);

  const clearTimer = useCallback(() => {
    if (debounceTimerRef.current !== null) window.clearTimeout(debounceTimerRef.current);
    debounceTimerRef.current = null;
  }, []);

  const dispatch = useCallback((request: PendingSave) => {
    clearTimer();
    replayAfterAck.current = false;
    pendingSave.current = request;
    debounceTimerRef.current = window.setTimeout(() => {
      debounceTimerRef.current = null;
      awaitingAck.current.set(request.revision, request.json);
      if (!callNative(BRIDGE_CALLBACKS.onSettingsChanged, request.json)) {
        awaitingAck.current.delete(request.revision);
        pendingSave.current = null;
        setSettingsSyncState('idle');
      }
    }, 200);
  }, [clearTimer]);

  const notifySettingsChanged = useCallback((settings: WidgetSettings, explicitRevision?: number, automatic: boolean | 'onboarding' = false) => {
    const revision = Math.max(settingsRevisionRef.current, explicitRevision ?? settingsRevisionRef.current + 1);
    settingsRevisionRef.current = revision;
    const json = serializeSettingsPayload(settings, revision, loadedSettingsFileRef.current);
    if (json === lastQueuedSettingsJsonRef.current) return;

    // An automatic update batched with a local edit carries that edit too.
    dispatch({ json, revision, automatic: pendingSave.current?.automatic === false ? false : automatic, retried: false });
    lastQueuedSettingsJsonRef.current = json;
    allowSameValueRetryRef.current = false;
    setSettingsSyncState('idle');
  }, [dispatch, loadedSettingsFileRef, settingsRevisionRef]);

  const discardPendingSave = useCallback(() => {
    clearTimer();
    pendingSave.current = null;
    awaitingAck.current.clear();
    replayAfterAck.current = false;
    lastQueuedSettingsJsonRef.current = '';
    allowSameValueRetryRef.current = false;
    setSettingsSyncState('idle');
  }, [clearTimer]);

  const rememberQueuedSettings = useCallback((settings: WidgetSettings, explicitRevision?: number) => {
    // The file replaces queued writes and supersedes acknowledgements for its predecessor.
    discardPendingSave();
    lastAcknowledgedJson.current = '';
    setLastSettingsSyncOk(null);
    const revision = Math.max(settingsRevisionRef.current, explicitRevision ?? settingsRevisionRef.current);
    settingsRevisionRef.current = revision;
    lastQueuedSettingsJsonRef.current = serializeSettingsPayload(settings, revision, loadedSettingsFileRef.current);
  }, [discardPendingSave, loadedSettingsFileRef, settingsRevisionRef]);

  const noteRejectedFile = useCallback((json: string) => {
    const latest = pendingSave.current;
    if (latest && debounceTimerRef.current === null && awaitingAck.current.has(latest.revision)) {
      replayAfterAck.current = latest.json !== json;
    } else if (!latest && lastAcknowledgedJson.current && lastAcknowledgedJson.current === lastQueuedSettingsJsonRef.current
      && lastAcknowledgedJson.current !== json) {
      notifySettingsChanged(settingsRef.current);
    }
  }, [notifySettingsChanged, settingsRef]);

  const isOwnWrite = useCallback((revision: number | null, json: string) => {
    if (revision === null || awaitingAck.current.get(revision) !== json) return false;
    if (loadedSettingsFileRef.current.taken) {
      lastAppliedSettingsRevisionRef.current = Math.max(lastAppliedSettingsRevisionRef.current ?? 0, revision);
    }
    return true;
  }, [loadedSettingsFileRef]);

  const handleSettingsSyncResult = useCallback((success: boolean, revision?: number) => {
    const acknowledged = revision ?? [...awaitingAck.current.keys()].pop();
    if (acknowledged === undefined || !awaitingAck.current.delete(acknowledged)) return;
    if (success) {
      hadSuccessfulSave.current = true;
      for (const older of awaitingAck.current.keys()) {
        if (older <= acknowledged) awaitingAck.current.delete(older);
      }
      if (loadedSettingsFileRef.current.taken) {
        lastAppliedSettingsRevisionRef.current = Math.max(lastAppliedSettingsRevisionRef.current ?? 0, acknowledged);
      }
    }
    const request = pendingSave.current;
    if (request?.revision !== acknowledged) return;

    setLastSettingsSyncOk(success);
    allowSameValueRetryRef.current = !success;
    if (!success) {
      console.error('Settings save failed in native layer');
      if (!request.retried) {
        dispatch({ ...request, retried: true });
        setSettingsSyncState('retrying');
        return;
      }
    }
    pendingSave.current = null;
    if (success) {
      lastAcknowledgedJson.current = request.json;
      // The file read rebound older hotkeys after dispatch. Send the current settings
      // once the latest write completes, including any edits made since dispatch.
      if (replayAfterAck.current) notifySettingsChanged(settingsRef.current);
    }
    setSettingsSyncState(success ? 'saved' : 'failed');
  }, [dispatch, loadedSettingsFileRef, notifySettingsChanged, settingsRef]);

  const retryPersistedSettings = useCallback((settings: WidgetSettings) => {
    if (!allowSameValueRetryRef.current) return false;
    notifySettingsChanged(settings);
    return true;
  }, [notifySettingsChanged]);

  useEffect(() => clearTimer, [clearTimer]);

  const hasPendingLocalSave = useCallback(() => pendingSave.current?.automatic === false, []);
  const cancelAutomaticSave = useCallback((onlyQueuedOnboarding = false) => {
    if (onlyQueuedOnboarding && (pendingSave.current?.automatic !== 'onboarding' || debounceTimerRef.current === null)) return;
    if (pendingSave.current?.automatic) discardPendingSave();
  }, [discardPendingSave]);

  return {
    lastAppliedSettingsRevisionRef,
    hadSuccessfulSave,
    isOwnWrite,
    noteRejectedFile,
    hasPendingLocalSave,
    cancelAutomaticSave,
    lastSettingsSyncOk,
    settingsSyncState,
    notifySettingsChanged,
    rememberQueuedSettings,
    handleSettingsSyncResult,
    retryPersistedSettings,
  };
}
