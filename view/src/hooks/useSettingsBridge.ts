import { BRIDGE_HANDLERS, BRIDGE_CALLBACKS } from '../constants/bridge';
import { useEffect } from 'react';
import type { RuntimeDiagnostics, RuntimeWarningCode } from '../types/runtime';
import { isPlainObject, readBoolean, readText } from '../utils/normalize';
import { registerDualBridgeHandler } from '../utils/bridge';
import { handleEscapeFromPlugin } from '../utils/escapeOwners';
import type { SettingsResult, SettingsStateMessage } from '../types/settingsSync';
import { isSettingsRevision } from './settingsShared';

interface SettingsBridgeHandlers {
  settingsState: (jsonString: string) => void;
  updateSettings: NonNullable<TulliusWidgetsBridgeV1['updateSettings']>;
  updateRuntimeStatus: NonNullable<TulliusWidgetsBridgeV1['updateRuntimeStatus']>;
  importSettingsFromNative: NonNullable<TulliusWidgetsBridgeV1['importSettingsFromNative']>;
  toggleSettings: NonNullable<TulliusWidgetsBridgeV1['toggleSettings']>;
  toggleWidgetsVisibility: NonNullable<TulliusWidgetsBridgeV1['toggleWidgetsVisibility']>;
  closeSettings: NonNullable<TulliusWidgetsBridgeV1['closeSettings']>;
  setHUDColor: NonNullable<TulliusWidgetsBridgeV1['setHUDColor']>;
  showSettingsBackupNotice: NonNullable<TulliusWidgetsBridgeV1['showSettingsBackupNotice']>;
  showSettingsLoadFailure: NonNullable<TulliusWidgetsBridgeV1['showSettingsLoadFailure']>;
}

interface UseSettingsBridgeParams {
  applyIncomingSettings: (jsonString: string, persist: boolean) => boolean;
  receiveSettingsState: (message: SettingsStateMessage) => void;
  updateSettings: (body: string) => void;
  setRuntimeDiagnostics: (value: RuntimeDiagnostics | null) => void;
  toggleSettings: () => void;
  toggleWidgetsVisibility: () => void;
  closeSettings: () => void;
  setHUDColor: (hex: string) => void;
  handleSettingsSyncResult: (revision: number | undefined, result: SettingsResult, baseGen?: number) => void;
  showSettingsBackupNotice: (fileName: string) => void;
  showSettingsLoadFailure: () => void;
}

function validGeneration(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

function validResult(value: unknown): value is SettingsResult {
  return value === 'ok' || value === 'failed' || value === 'stale' || value === 'superseded';
}

function readRuntimeWarningCode(value: unknown): RuntimeWarningCode {
  if (value === 'none' || value === 'unsupported-runtime' || value === 'missing-address-library' || value === 'unsupported-runtime-and-missing-address-library') {
    return value;
  }
  return 'none';
}

function normalizeRuntimeDiagnostics(value: unknown): RuntimeDiagnostics | null {
  if (!isPlainObject(value)) return null;

  return {
    runtimeVersion: readText(value.runtimeVersion, ''),
    skseVersion: readText(value.skseVersion, ''),
    addressLibraryPath: readText(value.addressLibraryPath, ''),
    addressLibraryPresent: readBoolean(value.addressLibraryPresent, true),
    runtimeSupported: readBoolean(value.runtimeSupported, true),
    usesAddressLibrary: readBoolean(value.usesAddressLibrary, true),
    warningCode: readRuntimeWarningCode(value.warningCode),
  };
}

function registerSettingsBridgeHandlers(handlers: SettingsBridgeHandlers): Array<() => void> {
  return [
    registerDualBridgeHandler(BRIDGE_HANDLERS.updateSettings, handlers.updateSettings),
    registerDualBridgeHandler(BRIDGE_HANDLERS.settingsState, handlers.settingsState),
    registerDualBridgeHandler(BRIDGE_HANDLERS.updateRuntimeStatus, handlers.updateRuntimeStatus),
    registerDualBridgeHandler(BRIDGE_HANDLERS.importSettingsFromNative, handlers.importSettingsFromNative),
    registerDualBridgeHandler(BRIDGE_HANDLERS.toggleSettings, handlers.toggleSettings),
    registerDualBridgeHandler(BRIDGE_HANDLERS.toggleWidgetsVisibility, handlers.toggleWidgetsVisibility),
    registerDualBridgeHandler(BRIDGE_HANDLERS.closeSettings, handlers.closeSettings),
    // The plugin passes on an Esc press the page owns, in case the view never sees the key itself.
    registerDualBridgeHandler(BRIDGE_HANDLERS.handleEscape, handleEscapeFromPlugin),
    registerDualBridgeHandler(BRIDGE_HANDLERS.setHUDColor, handlers.setHUDColor),
    registerDualBridgeHandler(BRIDGE_HANDLERS.showSettingsBackupNotice, handlers.showSettingsBackupNotice),
    registerDualBridgeHandler(BRIDGE_HANDLERS.showSettingsLoadFailure, handlers.showSettingsLoadFailure),
  ];
}

export function useSettingsBridge({
  applyIncomingSettings,
  receiveSettingsState,
  updateSettings,
  setRuntimeDiagnostics,
  toggleSettings,
  toggleWidgetsVisibility,
  closeSettings,
  setHUDColor,
  handleSettingsSyncResult,
  showSettingsBackupNotice,
  showSettingsLoadFailure,
}: UseSettingsBridgeParams) {
  useEffect(() => {
    const settingsState = (jsonString: string) => {
      let parsed: unknown;
      try {
        parsed = JSON.parse(jsonString);
      } catch (error) {
        console.error('Failed to parse settings state:', error);
        return;
      }
      if (!isPlainObject(parsed) || !validGeneration(parsed.gen)
        || typeof parsed.external !== 'boolean'
        || !['file', 'missing', 'unreadable', 'notSendable'].includes(String(parsed.kind))
        || (parsed.kind === 'file' && typeof parsed.body !== 'string')) return;
      const lastWrite = parsed.lastWrite;
      receiveSettingsState({
        gen: parsed.gen,
        kind: parsed.kind as SettingsStateMessage['kind'],
        external: parsed.external,
        trigger: parsed.trigger === 'gameLoad' ? 'gameLoad' : undefined,
        body: typeof parsed.body === 'string' ? parsed.body : undefined,
        lastWrite: isPlainObject(lastWrite) && isSettingsRevision(lastWrite.rev) && validResult(lastWrite.result)
          ? { rev: lastWrite.rev, result: lastWrite.result }
          : undefined,
        lastCommit: isSettingsRevision(parsed.lastCommit) ? parsed.lastCommit : undefined,
      });
    };

    const updateRuntimeStatusHandler = (jsonString: string) => {
      try {
        const parsed = JSON.parse(jsonString) as unknown;
        setRuntimeDiagnostics(normalizeRuntimeDiagnostics(parsed));
      } catch (e) {
        console.error('Failed to parse runtime diagnostics JSON:', e);
      }
    };

    const importSettingsFromNativeHandler = (jsonString: string) => {
      const success = applyIncomingSettings(jsonString, true);
      window[BRIDGE_CALLBACKS.onImportResult]?.(success);
    };

    const unregisterBridgeHandlers = registerSettingsBridgeHandlers({
      updateSettings,
      settingsState,
      updateRuntimeStatus: updateRuntimeStatusHandler,
      importSettingsFromNative: importSettingsFromNativeHandler,
      toggleSettings,
      toggleWidgetsVisibility,
      closeSettings,
      setHUDColor,
      showSettingsBackupNotice,
      showSettingsLoadFailure,
    });

    const onResult: NonNullable<Window['onSettingsSyncResult']> = (revision, result, baseGen) => {
      if ((isSettingsRevision(revision) || (revision === undefined && result === 'failed'))
        && validResult(result) && (baseGen === undefined || validGeneration(baseGen))) {
        handleSettingsSyncResult(revision, result, baseGen);
      }
    };
    window[BRIDGE_CALLBACKS.onSettingsSyncResult] = onResult;

    return () => {
      for (const unregister of unregisterBridgeHandlers) {
        unregister();
      }

      if (window[BRIDGE_CALLBACKS.onSettingsSyncResult] === onResult) {
        delete window[BRIDGE_CALLBACKS.onSettingsSyncResult];
      }
    };
  }, [
    applyIncomingSettings,
    receiveSettingsState,
    updateSettings,
    closeSettings,
    handleSettingsSyncResult,
    setHUDColor,
    setRuntimeDiagnostics,
    showSettingsBackupNotice,
    showSettingsLoadFailure,
    toggleSettings,
    toggleWidgetsVisibility,
  ]);
}
