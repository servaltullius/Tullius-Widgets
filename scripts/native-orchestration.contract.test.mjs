import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

const mainText = readFileSync(new URL('../src/main.cpp', import.meta.url), 'utf8');
const storageText = readFileSync(new URL('../src/NativeStorage.cpp', import.meta.url), 'utf8');
const bootstrapText = readFileSync(new URL('../src/WidgetBootstrap.cpp', import.meta.url), 'utf8');
const resistanceText = readFileSync(new URL('../src/ResistanceEvaluator.cpp', import.meta.url), 'utf8');
const hotkeysText = readFileSync(new URL('../src/WidgetHotkeys.cpp', import.meta.url), 'utf8');
const interopContractsText = readFileSync(new URL('../src/WidgetInteropContracts.h', import.meta.url), 'utf8');
const jsListenersText = readFileSync(new URL('../src/WidgetJsListeners.cpp', import.meta.url), 'utf8');
const widgetEventsText = readFileSync(new URL('../src/WidgetEvents.cpp', import.meta.url), 'utf8');
const widgetEventsHeaderText = readFileSync(new URL('../src/WidgetEvents.h', import.meta.url), 'utf8');
const widgetRuntimeText = readFileSync(new URL('../src/WidgetRuntime.cpp', import.meta.url), 'utf8');
const widgetRuntimeHeaderText = readFileSync(new URL('../src/WidgetRuntime.h', import.meta.url), 'utf8');
const widgetVisibilityStateText = readFileSync(new URL('../src/WidgetVisibilityState.cpp', import.meta.url), 'utf8');
const widgetVisibilityHeaderText = readFileSync(new URL('../src/WidgetVisibilityState.h', import.meta.url), 'utf8');
const viewBridgeText = readFileSync(new URL('../src/WidgetViewBridge.cpp', import.meta.url), 'utf8');

test('native orchestration is extracted into WidgetRuntime module', () => {
  assert.equal(existsSync(new URL('../src/WidgetRuntime.h', import.meta.url)), true);
  assert.equal(existsSync(new URL('../src/WidgetRuntime.cpp', import.meta.url)), true);
  assert.match(mainText, /#include "WidgetRuntime\.h"/);
  assert.doesNotMatch(mainText, /static void StartHeartbeat\(/);
  assert.doesNotMatch(mainText, /static void RequestStatsDispatch\(/);
});

test('resistance evaluator clamps documented resistance ranges', () => {
  assert.match(
    resistanceText,
    /case RE::ActorValue::kResistMagic:[\s\S]*case RE::ActorValue::kPoisonResist:[\s\S]*numeric_limits<float>::lowest[\s\S]*85\.0f, true \};/,
  );
  assert.match(
    resistanceText,
    /case RE::ActorValue::kResistDisease:[\s\S]*return \{ 0\.0f, 100\.0f, true \};/,
  );
});

test('default hotkeys include F11 widget visibility toggle', () => {
  assert.match(interopContractsText, /kToggleWidgetsVisibilityScript\[] = "toggleWidgetsVisibility\(\)"/);
  assert.match(
    hotkeysText,
    /constexpr std::uint32_t kF11ScanCode = 0x57;/,
  );
  assert.match(
    hotkeysText,
    /void OnVisibilityKey\(\)\s*\{[\s\S]*InvokeScript\(TulliusWidgets::WidgetInteropContracts::kToggleWidgetsVisibilityScript\);/,
  );
  assert.match(hotkeysText, /BindKeys\(kInsertScanCode, kF11ScanCode\);/);
});

test('saved hotkey bindings apply at startup and after a successful write', () => {
  assert.match(hotkeysText, /TryReadIntegerMember\(settingsJson, \{ "general", "settingsHotkey" \}\)/);
  assert.match(hotkeysText, /TryReadIntegerMember\(settingsJson, \{ "general", "visibilityHotkey" \}\)/);
  assert.match(hotkeysText, /case 0xD2:  \/\/ Insert/);
  assert.match(hotkeysText, /IsMenuOpen\(RE::Console::MENU_NAME\)/);
  assert.match(hotkeysText, /GetRuntimeData\(\).textEntryCount <= 0/);
  assert.match(hotkeysText, /bool CanTypeText\(std::uint32_t code\)/);
  assert.doesNotMatch(jsListenersText, /WidgetHotkeys::ApplyHotkeysFromSettingsJson/);
  const store = readFileSync(new URL('../src/SettingsStore.h', import.meta.url), 'utf8');
  assert.match(store, /if \(replace\(canReplace\)\) \{[\s\S]*?ApplyObserved\(state_\.lastKnown, apply\)/);
  assert.match(mainText, /static void RegisterWidgetHotkeys\(\) \{[\s\S]*?LoadSettings\(ResolveStorageBasePath\(\)\)/);
  assert.match(storageText, /g_settings\.Load\(GetSettingsPath\(gameRootPath\), WidgetHotkeys::ApplyHotkeysFromSettingsJson\)/);
  assert.match(interopContractsText, /kOnHotkeyCapture\[] = "onHotkeyCapture"/);
  assert.match(jsListenersText, /WidgetHotkeys::SetCaptureActive\(active\)/);
  assert.match(hotkeysText, /return;  \/\/ Esc cancels the capture on the page instead of closing the panel\./);
  assert.match(hotkeysText, /kCaptureReleaseGraceMs/);
  assert.match(interopContractsText, /kOnEscapeOwner\[] = "onEscapeOwner"/);
  assert.match(jsListenersText, /WidgetHotkeys::SetPageOwnsEscape\(state == "1", state == "0e"\)/);
  assert.match(hotkeysText, /g_pageEscapeReleasedAtMs\.store\(releasedByPageEsc \? NowMs\(\) : 0/);
  assert.match(jsListenersText, /WidgetHotkeys::ClearPageEscape\(\)/);
  assert.match(interopContractsText, /kHandleEscapeScript\[] = "handleEscape\(\)"/);
  assert.match(hotkeysText, /if \(PageHoldsEscape\(\)\) \{[\s\S]*?InvokeScript\(TulliusWidgets::WidgetInteropContracts::kHandleEscapeScript\);[\s\S]*?return;\s*\}/);
  assert.match(hotkeysText, /if \(PageReleasedEscapeJustNow\(\)\) \{\s*return;/);
  // A self-test session turns the key off first (self-test-session.contract.test.mjs); then the menu check.
  assert.match(hotkeysText, /Register\(kEscapeScanCode, KeyEventType::KEY_DOWN, \[\]\(\) \{\s*(?:if \(SelfTestSession::IsActive\(\)\) \{\s*return;\s*\}\s*)?if \(AnotherMenuTakesEscape\(\)\) \{\s*return;/);
  assert.match(hotkeysText, /IsBlockingUiStateExceptFreeCamera\(ui, true\)/);
});

test('settings panel gets its focus back when a menu that hid the view closes', () => {
  assert.match(mainText, /static void HideViewIfReady\(\) \{[\s\S]*?if \(g\.settingsPanelOpen\.load\(std::memory_order_acquire\)\) \{\s*g\.panelFocusLostToHide\.store\(true/);
  assert.match(mainText, /static bool TryShowView\(\) \{[\s\S]*?if \(g\.panelFocusLostToHide\.exchange\(false, std::memory_order_acq_rel\)\) \{\s*RestorePanelFocusAfterShow\(\);/);
  assert.match(mainText, /static void RestorePanelFocusAfterShow\(\) \{\s*QueueGameTask\(/);
  assert.match(mainText, /if \(TryFocusView\(\)\) \{[\s\S]*?TryInvoke\(TulliusWidgets::WidgetInteropContracts::kCloseSettingsScript\)\)/);
  assert.match(mainText, /g\.panelFocusLostToHide\.store\(false, std::memory_order_release\);/);
  assert.match(mainText, /eventCallbacks\.hasViewFocus = &ViewOwnsScreen;/);
  assert.match(mainText, /callbacks\.hasViewFocus = \[\]\(\) \{\s*return ViewOwnsScreen\(\);/);
  assert.match(mainText, /if \(g\.settingsPanelOpen\.exchange\(false, std::memory_order_acq_rel\)\) \{\s*TryInvoke\(TulliusWidgets::WidgetInteropContracts::kCloseSettingsScript\);/);
  assert.match(mainText, /if \(!TryInvoke\(TulliusWidgets::WidgetInteropContracts::kCloseSettingsScript\)\) \{[\s\S]*?g\.settingsPanelOpen\.store\(false, std::memory_order_release\);[\s\S]*?TryUnfocusView\(\);/);
});

test('settings hotkey uses tracked settings-panel state and closes explicitly', () => {
  assert.match(hotkeysText, /DispatchToGameThread\(\[\]\(\) \{/);
  assert.match(hotkeysText, /if \(IsSettingsPanelOpen\(\)\) \{/);
  assert.match(interopContractsText, /kCloseSettingsScript\[] = "closeSettings\(\)"/);
  assert.match(interopContractsText, /kToggleSettingsScript\[] = "toggleSettings\(\)"/);
  assert.match(hotkeysText, /InvokeScript\(TulliusWidgets::WidgetInteropContracts::kCloseSettingsScript\);/);
  assert.match(hotkeysText, /InvokeScript\(TulliusWidgets::WidgetInteropContracts::kToggleSettingsScript\)/);
  assert.match(hotkeysText, /Focus on the next task tick/);
});

test('settings bridge listener uses async native settings save path', () => {
  assert.match(interopContractsText, /kOnSettingsChanged\[] = "onSettingsChanged"/);
  assert.match(jsListenersText, /RegisterJSListener\(view, WidgetInteropContracts::kOnSettingsChanged/);
  assert.match(jsListenersText, /NativeStorage::SaveSettingsAsync\(/);
  assert.doesNotMatch(jsListenersText, /NativeStorage::SaveSettings\(ResolveStorageBasePath\(\), payload\)/);
});

test('settings bridge listener tracks settings panel visibility for native hotkeys', () => {
  assert.match(interopContractsText, /kOnSettingsVisibilityChanged\[] = "onSettingsVisibilityChanged"/);
  assert.match(jsListenersText, /RegisterJSListener\(view, TulliusWidgets::WidgetInteropContracts::kOnSettingsVisibilityChanged/);
  assert.match(jsListenersText, /SetSettingsOpen\(open\)/);
});

test('the native store decides before backup and reports load failures without affecting authorization', () => {
  const store = readFileSync(new URL('../src/SettingsStore.h', import.meta.url), 'utf8');
  const storage = readFileSync(new URL('../src/NativeStorage.cpp', import.meta.url), 'utf8');
  assert.match(store, /DecideWrite\([\s\S]*?SettingsBackups::PrepareForSave\([\s\S]*?&observed, copySource\)/);
  assert.match(store, /if \(prepared\.sourceChanged\) continue/);
  assert.match(store, /SettingsBackups::StripUtf8Bom\(bytes->raw\)/);
  assert.ok(storage.indexOf('SettingsSync::Store g_settings') < storage.indexOf('std::jthread g_asyncSettingsWriter;'));
  assert.match(jsListenersText, /NotifySettingsSyncResult\(revision, result, baseGen\);\s*NotifyUnloadedBackup\(backup\);/);
  assert.match(jsListenersText, /SettingsBackups::BuildBackupNoticeScript\(\s*WidgetInteropContracts::kShowSettingsBackupNotice, \*fileName\)/);
  assert.match(jsListenersText, /kOnSettingsLoadFailed,[\s\S]*?logger::warn\([\s\S]*?SettingsBackups::ClampUtf8\(reason, 500\)/);
  assert.doesNotMatch(storage, /g_viewLoadFailed|CompareSaveRevision/);
});

test('settings status and revision-aware results use the new bridge names', () => {
  assert.match(interopContractsText, /kOnSettingsSyncResult\[\] = "onSettingsSyncResult"/);
  assert.match(interopContractsText, /kSettingsState\[\] = "settingsState"/);
  assert.match(jsListenersText, /SettingsSync::ReadRevision\(payload\)/);
  assert.match(jsListenersText, /TryReadIntegerMember\(payload, \{"baseGen"\}\)/);
  assert.match(jsListenersText, /kRequestSettings,[\s\S]*?ReadSettingsAsync/);
  assert.match(jsListenersText, /if \(!revision \|\| !baseGen\) \{[\s\S]*?NotifySettingsSyncResult\(revision, SettingsSync::Result::Failed, baseGen\)/);
  assert.match(jsListenersText, /revision \? std::to_string\(\*revision\) : "undefined"/);
});

test('menu visibility heuristics cover transient photo or capture menus', () => {
  assert.match(widgetEventsText, /#include "WidgetVisibilityState\.h"/);
  assert.match(widgetRuntimeText, /#include "WidgetVisibilityState\.h"/);
  assert.match(widgetVisibilityStateText, /RE::DialogueMenu::MENU_NAME/);
  assert.match(widgetVisibilityStateText, /"photo"/);
  assert.match(widgetVisibilityStateText, /"screenshot"/);
  assert.match(widgetVisibilityStateText, /IsInFreeCameraMode\(\)/);
  assert.match(widgetVisibilityStateText, /IsModalMenuOpen\(\)/);
  assert.match(widgetVisibilityStateText, /IsApplicationMenuOpen\(\)/);
});

test('transient menu matching never walks an untrusted menu-name length', () => {
  const menuNameMatchText = readFileSync(new URL('../src/MenuNameMatch.h', import.meta.url), 'utf8');
  assert.match(widgetVisibilityStateText, /#include "MenuNameMatch\.h"/);
  assert.match(widgetVisibilityStateText, /MenuNameMatch::TrustedMenuName\(std::string_view\(menuName\)\)/);
  assert.match(widgetVisibilityStateText, /MenuNameMatch::ContainsAnyLoweredToken\(trustedMenuName, kTransientHideMenuTokens\)/);
  assert.doesNotMatch(widgetVisibilityStateText, /ToLowerAscii|\.reserve\(/);
  assert.match(menuNameMatchText, /kMaxTrustedMenuNameLength = 128;/);
  assert.match(menuNameMatchText, /::strnlen\(reported\.data\(\), reported\.size\(\)\) != reported\.size\(\)/);
});

test('corrupted menu close events reconcile tracked transient menus with the UI', () => {
  assert.match(widgetVisibilityStateText, /std::vector<std::string> g_openTransientMenus;/);
  assert.match(widgetVisibilityStateText, /g_reconcileTransientMenus\.store\(true, std::memory_order_release\);/);
  assert.match(widgetVisibilityStateText, /return !ui->IsMenuOpen\(menuName\);/);
  assert.match(widgetVisibilityStateText, /ReconcileTransientMenus\(ui\);\s*return g_transientHideMenuCount\.load/);
});

test('visibility checks allow PrismaUI focus without hiding the widget view', () => {
  assert.match(widgetEventsHeaderText, /bool \(\*hasViewFocus\)\(\) = nullptr;/);
  assert.match(widgetRuntimeHeaderText, /std::function<bool\(\)> hasViewFocus;/);
  assert.match(widgetVisibilityHeaderText, /IsBlockingUiState\(RE::UI\* ui, bool allowFocusedWidgetMenu = false\)/);
  assert.match(widgetEventsText, /IsBlockingUiState\(ui, HasViewFocus\(\)\)/);
  assert.match(widgetRuntimeText, /IsBlockingUiState\(ui, HasViewFocus\(\)\)/);
  assert.match(widgetVisibilityStateText, /const bool genericUiBlockersActive = !allowFocusedWidgetMenu/);
});

test('the stats bridge serializes weapon, sneak, and free camera activity as booleans', () => {
  const statsWriterText = readFileSync(new URL('../src/StatsJsonWriter.cpp', import.meta.url), 'utf8');
  const statsCollectorText = readFileSync(new URL('../src/StatsCollector.cpp', import.meta.url), 'utf8');
  for (const field of ['weaponDrawn', 'sneaking', 'freeCamera']) {
    assert.ok(statsWriterText.includes(String.raw`\"${field}\":`));
    assert.ok(statsWriterText.includes(`AppendBool(payload.${field});`));
  }
  assert.match(statsCollectorText, /payload\.weaponDrawn = player && player->AsActorState\(\)->IsWeaponDrawn\(\);/);
  assert.match(statsCollectorText, /payload\.sneaking = player && player->IsSneaking\(\);/);
  assert.match(statsCollectorText, /payload\.freeCamera = player && WidgetVisibilityState::IsFreeCameraModeActive\(\);/);
});

test('settings change only the free-camera blocker and request a visibility check', () => {
  const blocking = widgetVisibilityStateText.match(/bool IsBlockingUiState\(.*\)\s*\{([\s\S]*?)\n\}/)?.[1];
  // The focused settings panel stays visible in a free camera scene.
  assert.match(blocking, /freeCameraBlocks = ui && !allowFocusedWidgetMenu\s*&& g_freeCameraDisplay\.load\(.*\) == FreeCameraDisplay::kHide\s*&& IsFreeCameraModeActive\(\)/);
  assert.match(blocking, /freeCameraBlocks \|\| IsBlockingUiStateExceptFreeCamera\(ui, allowFocusedWidgetMenu\)/);
  assert.match(hotkeysText, /TryReadStringMember\(settingsJson, \{ "general", "freeCameraDisplay" \}\)/);
  assert.match(hotkeysText, /value == "vitals"[\s\S]*?display = FreeCameraDisplay::kVitals;[\s\S]*?value == "all"[\s\S]*?display = FreeCameraDisplay::kAll;/);
  assert.match(hotkeysText, /if \(WidgetVisibilityState::SetFreeCameraDisplay\(display\)\)\s*\{\s*WidgetRuntime::RequestVisibilityCheck\(\)/);
  assert.match(widgetRuntimeText, /visibilityCheckDue = visibilityCheckRequested \|\| now >= nextVisibilityCheck/);
  // A save load re-reads the file for the view; the plugin applies the same file.
  assert.match(mainText, /static void SendSettingsToView\(bool gameLoad\) \{[\s\S]*?ReadSettingsAsync\([\s\S]*?gameLoad \? ReadRequest::GameLoad : ReadRequest::Send[\s\S]*?TryInteropCall\([^)]*kSettingsState/);
  assert.match(bootstrapText, /void OnViewDomReady\([\s\S]*?callbacks\.sendSettings\(false\)/);
  assert.match(bootstrapText, /void SyncOnGameLoaded\([\s\S]*?callbacks\.sendSettings\(true\)/);
});

test('the heartbeat recovers any native hide and keeps stats paused while the view is hidden', () => {
  assert.match(mainText, /static void HideViewIfReady\(\) \{[\s\S]*?if \(g_viewBridge\.Hide\(\)\) \{\s*TulliusWidgets::WidgetRuntime::NoteViewHidden\(\)/);
  assert.match(widgetRuntimeText, /void NoteViewHidden\(\)\s*\{\s*g_state\.menusWereHidden\.store\(true,/);
  assert.match(widgetRuntimeText, /menusWereHidden\.exchange\(false,[^\n]+\n\s*recoveredView = ShowView\(\)/);
  // Stats stay paused while the view is hidden (including the free camera on "hide"); the
  // recovery path shows the view and forces one dispatch instead.
  assert.doesNotMatch(widgetRuntimeText, /IsBlockingUiStateExceptFreeCamera/);
  assert.match(widgetRuntimeText, /void SendStatsToView\(bool force\)[\s\S]*?if \(WidgetVisibilityState::IsBlockingUiState\(ui, HasViewFocus\(\)\)\) \{\s*ScheduleStatsUpdateAfter/);
  assert.match(widgetRuntimeText, /recoveredView = ShowView\(\);[\s\S]*?if \(recoveredView \|\| heartbeatDue \|\| scheduledDue\) \{\s*RequestStatsDispatch\(true\);/);
});

test('the App relies on auto-hide deadlines and has no legacy visibility polling', () => {
  const appText = readFileSync(new URL('../view/src/App.tsx', import.meta.url), 'utf8');
  const autoHideText = readFileSync(new URL('../view/src/hooks/useAutoHide.ts', import.meta.url), 'utf8');
  assert.match(appText, /useAutoHide\(\{/);
  for (const text of [appText, autoHideText]) {
    assert.doesNotMatch(text, /setInterval\(|showOnChangeOnly|joinTrackedChangeSignature/);
  }
});

test('view focus path shows the view and requests PrismaUI focus with pauseGame support', () => {
  assert.match(viewBridgeText, /api_->Show\(view\);/);
  assert.match(viewBridgeText, /api_->Focus\(view, pauseGame, disableFocusMenu\)/);
});

test('icon packs reach the view under the bridge name it listens for, before the settings', () => {
  const bridgeConstantsText = readFileSync(new URL('../view/src/constants/bridge.ts', import.meta.url), 'utf8');
  assert.match(interopContractsText, /kUpdateIconPacks\[\] = "updateIconPacks";/);
  assert.match(bridgeConstantsText, /updateIconPacks: 'updateIconPacks'/);
  assert.match(mainText, /static void SendSettingsToView\(bool gameLoad\) \{[\s\S]*?SendIconPacksToView\(\);[\s\S]*?ReadSettingsAsync/);
});

test('user fonts reach the view after icon packs and before the saved settings', () => {
  const bridgeConstantsText = readFileSync(new URL('../view/src/constants/bridge.ts', import.meta.url), 'utf8');
  assert.match(interopContractsText, /kUpdateUserFonts\[\] = "updateUserFonts";/);
  assert.match(bridgeConstantsText, /updateUserFonts: 'updateUserFonts'/);
  assert.match(mainText, /static void SendSettingsToView\(bool gameLoad\) \{[\s\S]*?SendIconPacksToView\(\);\s*SendUserFontsToView\(\);[\s\S]*?kSettingsState/);
  const sendBody = mainText.match(/static void SendUserFontsToView\(\) \{([\s\S]*?)\n\}/)?.[1] ?? '';
  assert.match(sendBody, /BuildUserFontsJson[\s\S]*?kUpdateUserFonts, json\.c_str\(\)/);
  assert.doesNotMatch(sendBody, /if\s*\([^\n]*(?:fontCount|json\.empty\(\))/);
});

test('user font scanning uses the shared name rules, its path and limits', () => {
  const scanner = readFileSync(new URL('../src/UserFonts.cpp', import.meta.url), 'utf8');
  assert.match(scanner, /#include "UserFontNames\.h"/);
  assert.match(scanner, /"Data" \/ "PrismaUI" \/ "views" \/ "TulliusWidgets" \/ "user-fonts"/);
  // Font type first (no warning for licence files), then the name rule, then size.
  assert.match(scanner, /if \(!IsUsableFontFileName\(name\)\) continue;\s*if \(!IsValidName\(name\)\)/);
  assert.match(scanner, /if \(!IsValidName\(id\)\)/);
  assert.match(scanner, /file_size\(\) != 0/);
  assert.match(scanner, /kMaxFonts = 32;/);
  assert.match(scanner, /kMaxFilesPerFont = 16;/);
  assert.match(scanner, /SortAndDropCaseDuplicates\(files\);\s*if \(files\.size\(\) > kMaxFilesPerFont\)/);
  assert.match(scanner, /std::sort\(fonts\.begin[\s\S]*fonts\.resize\(kMaxFonts\)/);
});

test("the page's word on the game's bars reaches the HUD movie, and hiding the view gives them back", () => {
  const gameBarsText = readFileSync(new URL('../src/GameBars.cpp', import.meta.url), 'utf8');
  const bridgeText = readFileSync(new URL('../view/src/constants/bridge.ts', import.meta.url), 'utf8');
  const name = interopContractsText.match(/kOnGameBarsReplaced\[] = "(\w+)"/)?.[1];
  assert.ok(name);
  assert.match(bridgeText, new RegExp(`'${name}'`));
  assert.match(jsListenersText, /kOnGameBarsReplaced[\s\S]{0,300}?SelfTestSession::IsActive\(\)[\s\S]{0,200}?GameBars::SetReplaced\(/);
  assert.match(mainText, /static bool TryShowView\(\)[\s\S]*?GameBars::NoteViewShown\(\);/);
  assert.match(mainText, /static void HideViewIfReady\(\)[\s\S]*?GameBars::NoteViewHidden\(\);/);
  assert.match(mainText, /onVisibleHeartbeat = \[\]\(\) \{[\s\S]*?GameBars::Refresh\(\);/);
  assert.match(mainText, /GameBars::SetBlinkListener\([\s\S]{0,200}?kFlashResource, bar\)/);
  assert.match(bridgeText, new RegExp(`'${interopContractsText.match(/kFlashResource\[] = "(\w+)"/)?.[1]}'`));
  // The HUD movie belongs to the interface: touch it only from there.
  assert.match(gameBarsText, /AddUITask\(/);
});

test('a loaded game clears the stats of the last one before the view is shown', () => {
  const bridgeText = readFileSync(new URL('../view/src/constants/bridge.ts', import.meta.url), 'utf8');
  const name = interopContractsText.match(/kClearStatsScript\[] = "(\w+)\(\)"/)?.[1];
  assert.ok(name);
  assert.match(bridgeText, new RegExp(`'${name}'`));
  assert.match(mainText, /callbacks\.clearStats = &ClearStatsOnView;/);
  assert.match(mainText, /static void ClearStatsOnView\(\) \{[\s\S]{0,200}?TryInvoke\([^)]*kClearStatsScript\)/);
  const sync = bootstrapText.match(/void SyncOnGameLoaded\([\s\S]*?\n\}/)?.[0] ?? '';
  assert.ok(sync.indexOf('callbacks.clearStats()') > 0);
  assert.ok(sync.indexOf('callbacks.clearStats()') < sync.indexOf('callbacks.showView()'));
});

test('a new game sends no stats until the player is in its world', () => {
  assert.match(mainText, /const bool newGame = message->type == SKSE::MessagingInterface::kNewGame;/);
  // Set for a new game and taken back for a loaded save, before the first stats are asked for.
  const hold = mainText.indexOf('WidgetRuntime::HoldStatsUntilInWorld(newGame)');
  assert.ok(hold > 0);
  assert.ok(hold < mainText.indexOf('WidgetBootstrap::SyncOnGameLoaded(bootstrapCallbacks)'));
  const send = widgetRuntimeText.match(/void SendStatsToView\(bool force\)[\s\S]*?\n\}/)?.[0] ?? '';
  // Held stats are asked for again; a forced dispatch does not get around the wait.
  assert.match(send, /if \(IsWaitingForWorld\(\)\) \{\s*ScheduleStatsUpdateAfter\(kPausedRetryDelay\);\s*return;/);
  assert.ok(send.indexOf('IsWaitingForWorld()') < send.indexOf('collectStatsJson()'));
  // Only a held game waits, until the player's 3D is loaded, and then no more.
  const wait = widgetRuntimeText.match(/bool IsWaitingForWorld\(\)[\s\S]*?\n\}/)?.[0] ?? '';
  assert.match(wait, /if \(!g_state\.waitingForWorld\.load\([^)]*\)\) \{\s*return false;\s*\}/);
  assert.match(wait, /if \(!player \|\| !player->Is3DLoaded\(\)\) \{\s*return true;\s*\}\s*g_state\.waitingForWorld\.store\(false,[^)]*\);\s*return false;/);
  assert.match(widgetRuntimeText, /void HoldStatsUntilInWorld\(bool hold\)\s*\{\s*g_state\.waitingForWorld\.store\(hold,/);
});
