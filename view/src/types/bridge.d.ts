import type { SettingsResult } from './settingsSync';

export {};

declare global {
  interface TulliusWidgetsBridgeV1 {
    updateStats?: (jsonString: string) => void;
    clearStats?: () => void;
    updateSettings?: (jsonString: string) => void;
    settingsState?: (message: string) => void;
    updateRuntimeStatus?: (jsonString: string) => void;
    importSettingsFromNative?: (jsonString: string) => void;
    toggleSettings?: () => void;
    toggleWidgetsVisibility?: () => void;
    closeSettings?: () => void;
    handleEscape?: () => void;
    setHUDColor?: (hex: string) => void;
    updateIconPacks?: (jsonString: string) => void;
    updateUserFonts?: (jsonString: string) => void;
    flashResource?: (bar: string) => void;
    showSettingsBackupNotice?: (fileName: string) => void;
    showSettingsLoadFailure?: () => void;
    enterSelfTestSession?: () => void;
    runSelfTest?: (runId: string, pluginVersion?: string) => void;
  }

  interface TulliusWidgetsBridgeNamespace {
    v1?: TulliusWidgetsBridgeV1;
  }

  interface Window {
    TulliusWidgetsBridge?: TulliusWidgetsBridgeNamespace;

    updateStats?: (jsonString: string) => void;
    clearStats?: () => void;
    updateSettings?: (jsonString: string) => void;
    settingsState?: (message: string) => void;
    updateRuntimeStatus?: (jsonString: string) => void;
    importSettingsFromNative?: (jsonString: string) => void;
    toggleSettings?: () => void;
    toggleWidgetsVisibility?: () => void;
    closeSettings?: () => void;
    handleEscape?: () => void;
    setHUDColor?: (hex: string) => void;
    updateIconPacks?: (jsonString: string) => void;
    updateUserFonts?: (jsonString: string) => void;
    flashResource?: (bar: string) => void;
    showSettingsBackupNotice?: (fileName: string) => void;
    showSettingsLoadFailure?: () => void;
    enterSelfTestSession?: () => void;
    runSelfTest?: (runId: string, pluginVersion?: string) => void;

    onSettingsChanged?: (jsonString: string) => void;
    onSettingsSyncResult?: (revision: number | undefined, result: SettingsResult, baseGen?: number) => void;
    requestSettings?: (argument: string) => void;
    onSettingsReceived?: (generation: string) => void;
    onExportSettings?: (jsonString: string) => void;
    onImportSettings?: (argument: string) => void;
    onRequestUnfocus?: (argument: string) => void;
    onSettingsVisibilityChanged?: (argument: string) => void;
    onHotkeyCapture?: (argument: string) => void;
    onEscapeOwner?: (argument: string) => void;
    onGameBarsReplaced?: (bars: string) => void;
    onSettingsLoadFailed?: (reason: string) => void;

    onExportResult?: (success: boolean) => void;
    onImportResult?: (success: boolean) => void;
    onSelfTestReport?: (jsonString: string) => void;
  }
}
