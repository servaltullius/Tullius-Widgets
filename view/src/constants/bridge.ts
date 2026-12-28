export const BRIDGE_HANDLERS = {
  updateStats: 'updateStats',
  clearStats: 'clearStats',
  updateSettings: 'updateSettings',
  settingsState: 'settingsState',
  updateRuntimeStatus: 'updateRuntimeStatus',
  importSettingsFromNative: 'importSettingsFromNative',
  toggleSettings: 'toggleSettings',
  toggleWidgetsVisibility: 'toggleWidgetsVisibility',
  closeSettings: 'closeSettings',
  handleEscape: 'handleEscape',
  setHUDColor: 'setHUDColor',
  updateIconPacks: 'updateIconPacks',
  updateUserFonts: 'updateUserFonts',
  flashResource: 'flashResource',
  showSettingsBackupNotice: 'showSettingsBackupNotice',
  showSettingsLoadFailure: 'showSettingsLoadFailure',
  // Self-test session only (docs/plans/2026-11-26-in-game-self-test.md).
  enterSelfTestSession: 'enterSelfTestSession',
  runSelfTest: 'runSelfTest',
} as const;

export const BRIDGE_CALLBACKS = {
  onSettingsChanged: 'onSettingsChanged',
  requestSettings: 'requestSettings',
  onSettingsReceived: 'onSettingsReceived',
  onSettingsSyncResult: 'onSettingsSyncResult',
  onExportSettings: 'onExportSettings',
  onImportSettings: 'onImportSettings',
  onRequestUnfocus: 'onRequestUnfocus',
  onSettingsVisibilityChanged: 'onSettingsVisibilityChanged',
  onHotkeyCapture: 'onHotkeyCapture',
  onEscapeOwner: 'onEscapeOwner',
  onGameBarsReplaced: 'onGameBarsReplaced',
  onSettingsLoadFailed: 'onSettingsLoadFailed',
  onExportResult: 'onExportResult',
  onImportResult: 'onImportResult',
  onSelfTestReport: 'onSelfTestReport',
} as const;

export const SETTINGS_PANEL_STORAGE_KEYS = {
  // Holds the settings category id now; older tab ids are ignored on read.
  activeTab: 'tulliusWidgets.settingsPanel.activeTab',
  // The collapsible-section state ('tulliusWidgets.settingsPanel.expandedSections') is no longer used.
  // The old free-floating position key ('tulliusWidgets.settingsPanel.position') is no longer read.
  dock: 'tulliusWidgets.settingsPanel.dock',
} as const;
