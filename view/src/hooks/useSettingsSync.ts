import { useCallback, useEffect, useRef, useState, type MutableRefObject } from 'react';
import { BRIDGE_CALLBACKS } from '../constants/bridge';
import { callNative } from '../utils/nativeCalls';
import type { WidgetSettings } from '../types/settings';
import type { SettingsResult, SettingsWriteRecord } from '../types/settingsSync';
import { isNewerSettingsRevision, nextSettingsRevision, serializeSettingsPayload, type LoadedSettingsFile } from './settingsShared';

export type SettingsSyncState = 'idle' | 'saving' | 'retrying' | 'unconfirmed' | 'failed' | 'saved';

interface UseSettingsSyncParams {
  baseGen: MutableRefObject<number | null>;
  settingsRevisionRef: MutableRefObject<number>;
  loadedSettingsFileRef: MutableRefObject<LoadedSettingsFile>;
  automaticSaveAllowed: () => boolean;
  onSave: (settings: WidgetSettings, automatic: boolean) => void;
}

interface PendingSave {
  settings: WidgetSettings;
  revision: number;
  automatic: boolean;
  retried: boolean;
  payload?: string;
  stale?: boolean;
  recovering?: boolean;
}

const SAVE_DELAY = 200;
const RESULT_TIMEOUT = 3_000;

export function useSettingsSync({
  baseGen, settingsRevisionRef, loadedSettingsFileRef, automaticSaveAllowed, onSave,
}: UseSettingsSyncParams) {
  const [settingsSyncState, renderSyncState] = useState<SettingsSyncState>('idle');
  const syncState = useRef<SettingsSyncState>('idle');
  const setSettingsSyncState = useCallback((next: SettingsSyncState) => {
    syncState.current = next;
    renderSyncState(next);
  }, []);
  const pending = useRef<PendingSave | null>(null);
  const deferred = useRef<PendingSave | null>(null);
  const failedSave = useRef<{ revision: number; request?: PendingSave } | null>(null);
  const nativeRevision = useRef<number | undefined>(undefined);
  const committedRevision = useRef<number | undefined>(undefined);
  const debounce = useRef<number | undefined>(undefined);
  const confirm = useRef<number | undefined>(undefined);

  const stopTimers = useCallback(() => {
    window.clearTimeout(debounce.current);
    window.clearInterval(confirm.current);
    debounce.current = undefined;
    confirm.current = undefined;
  }, []);

  const discardPendingSave = useCallback((lastWrite?: SettingsWriteRecord, lastCommit?: number) => {
    stopTimers();
    pending.current = null;
    deferred.current = null;
    failedSave.current = null;
    nativeRevision.current = lastWrite?.rev ?? lastCommit;
    committedRevision.current = lastCommit;
    settingsRevisionRef.current = 0;
    if (syncState.current !== 'failed') setSettingsSyncState('idle');
  }, [setSettingsSyncState, settingsRevisionRef, stopTimers]);

  const noteAdoption = useCallback((failedRevision?: number) => {
    failedSave.current = failedRevision === undefined ? null : { revision: failedRevision };
    setSettingsSyncState(failedRevision === undefined ? 'idle' : 'failed');
  }, [setSettingsSyncState]);

  const deferSave = useCallback((request: PendingSave) => {
    stopTimers();
    deferred.current = request;
    pending.current = null;
    if (syncState.current !== 'failed') setSettingsSyncState('idle');
  }, [setSettingsSyncState, stopTimers]);

  const cancelQueuedAutomaticSave = useCallback(() => {
    const request = pending.current;
    if (request?.automatic && !request.payload) deferSave(request);
  }, [deferSave]);

  const requestSettings = useCallback(() => callNative(BRIDGE_CALLBACKS.requestSettings, ''), []);

  const dispatch = useCallback((request: PendingSave) => {
    const gen = baseGen.current;
    if (gen === null || pending.current !== request) return;
    if (request.automatic && !automaticSaveAllowed()) {
      deferSave(request);
      return;
    }
    request.payload = serializeSettingsPayload(
      request.settings, request.revision, loadedSettingsFileRef.current, gen,
    );
    if (syncState.current !== 'failed') setSettingsSyncState(request.retried ? 'retrying' : 'saving');
    confirm.current = window.setInterval(() => {
      request.recovering = true;
      if (syncState.current !== 'failed') setSettingsSyncState('unconfirmed');
      requestSettings();
    }, RESULT_TIMEOUT);
    callNative(BRIDGE_CALLBACKS.onSettingsChanged, request.payload);
  }, [automaticSaveAllowed, baseGen, deferSave, loadedSettingsFileRef, requestSettings, setSettingsSyncState]);

  const schedule = useCallback((settings: WidgetSettings, automatic: boolean, retried: boolean, immediate = false) => {
    stopTimers();
    const native = nativeRevision.current;
    const current = settingsRevisionRef.current;
    const revision = nextSettingsRevision(native !== undefined && isNewerSettingsRevision(native, current) ? native : current);
    settingsRevisionRef.current = revision;
    const request = { settings, revision, automatic, retried };
    pending.current = request;
    deferred.current = null;
    if (immediate) dispatch(request);
    else debounce.current = window.setTimeout(() => dispatch(request), SAVE_DELAY);
  }, [dispatch, settingsRevisionRef, stopTimers]);

  const notifySettingsChanged = useCallback((settings: WidgetSettings, automatic = false) => {
    if (baseGen.current === null) return;
    schedule(settings, automatic && pending.current?.automatic !== false, false);
  }, [baseGen, schedule]);

  const hasLocalSave = useCallback(() => (
    pending.current !== null || deferred.current !== null || syncState.current === 'failed'
  ), []);

  const resumeAutomaticSave = useCallback((settings: WidgetSettings) => {
    const request = deferred.current;
    if (!request || pending.current || !automaticSaveAllowed()) return;
    schedule(settings, true, request.retried);
  }, [automaticSaveAllowed, schedule]);

  const noteSaveSuccess = useCallback((revision: number, request?: PendingSave) => {
    if (request) {
      loadedSettingsFileRef.current = { taken: true, rev: revision };
      onSave(request.settings, request.automatic);
    }
    failedSave.current = null;
    setSettingsSyncState('saved');
  }, [loadedSettingsFileRef, onSave, setSettingsSyncState]);

  const confirmCommit = useCallback((revision?: number) => {
    if (revision === undefined) return false;
    if (committedRevision.current === undefined || isNewerSettingsRevision(revision, committedRevision.current)) {
      committedRevision.current = revision;
    }
    if (nativeRevision.current === undefined || isNewerSettingsRevision(revision, nativeRevision.current)) {
      nativeRevision.current = revision;
    }
    const request = pending.current;
    if (request?.payload && !request.stale && request.revision === revision) {
      stopTimers();
      pending.current = null;
      noteSaveSuccess(revision, request);
      return true;
    }
    const failure = failedSave.current;
    if (!failure || (revision !== failure.revision && !isNewerSettingsRevision(revision, failure.revision))) return false;
    noteSaveSuccess(revision, revision === failure.revision ? failure.request : undefined);
    return true;
  }, [noteSaveSuccess, stopTimers]);

  const handleSettingsSyncResult = useCallback((revision: number | undefined, result: SettingsResult, gen?: number) => {
    if (gen !== undefined && gen !== baseGen.current) return;
    const request = pending.current;
    if (result === 'ok' && gen !== undefined) {
      confirmCommit(revision);
      return;
    }
    if (!request?.payload || request.stale || (revision !== undefined ? request.revision !== revision : result !== 'failed')) {
      return;
    }
    if (result === 'stale' || result === 'superseded') {
      request.stale = result === 'stale';
      request.recovering = true;
      if (syncState.current !== 'failed') setSettingsSyncState('unconfirmed');
      requestSettings();
      return;
    }
    if (result === 'ok') {
      confirmCommit(request.revision);
      return;
    }
    const committed = committedRevision.current;
    if (committed !== undefined && (committed === request.revision || isNewerSettingsRevision(committed, request.revision))) return;
    stopTimers();
    if (!request.retried) {
      // A duplicate result from the failed attempt must not also fail its retry.
      schedule(request.settings, request.automatic, true, true);
      return;
    }
    pending.current = null;
    failedSave.current = { revision: request.revision, request };
    setSettingsSyncState('failed');
  }, [baseGen, confirmCommit, requestSettings, schedule, setSettingsSyncState, stopTimers]);

  const recoverSave = useCallback((lastWrite?: SettingsWriteRecord) => {
    const request = pending.current;
    if (lastWrite && (nativeRevision.current === undefined || isNewerSettingsRevision(lastWrite.rev, nativeRevision.current))) {
      nativeRevision.current = lastWrite.rev;
    }
    if (!request?.payload || request.stale || !request.recovering) return;
    request.recovering = false;
    if (lastWrite?.rev === request.revision) {
      handleSettingsSyncResult(lastWrite.rev, lastWrite.result);
    } else if (lastWrite && isNewerSettingsRevision(lastWrite.rev, request.revision)) {
      schedule(request.settings, request.automatic, request.retried, true);
    } else if (request.automatic && !automaticSaveAllowed()) {
      deferSave(request);
    } else {
      callNative(BRIDGE_CALLBACKS.onSettingsChanged, request.payload);
    }
  }, [automaticSaveAllowed, deferSave, handleSettingsSyncResult, schedule]);

  const retryFailedSave = useCallback((settings: WidgetSettings) => {
    if (syncState.current === 'failed' && !pending.current) notifySettingsChanged(settings);
  }, [notifySettingsChanged]);

  useEffect(() => stopTimers, [stopTimers]);

  return {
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
  };
}
