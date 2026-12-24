#include "WidgetJsListeners.h"

#include "GameBars.h"
#include "JsonUtils.h"
#include "NativeStorage.h"
#include "SelfTestRuntime.h"
#include "SelfTestSession.h"
#include "SettingsBackups.h"
#include "WidgetHotkeys.h"
#include "SettingsStore.h"
#include "WidgetInteropContracts.h"

#include <optional>
#include <string>
#include <string_view>
#include <utility>

namespace TulliusWidgets::WidgetJsListeners {
namespace {

Callbacks g_callbacks{};

template <class Fn>
void DispatchToGameThread(Fn&& fn)
{
    if (auto* taskInterface = SKSE::GetTaskInterface()) {
        taskInterface->AddTask(std::forward<Fn>(fn));
        return;
    }
    std::forward<Fn>(fn)();
}

std::filesystem::path ResolveStorageBasePath()
{
    if (g_callbacks.resolveStorageBasePath) {
        return g_callbacks.resolveStorageBasePath();
    }
    return {};
}

void NotifyExportResult(bool success)
{
    if (!g_callbacks.invokeScript) return;
    (void)g_callbacks.invokeScript(success
        ? "onExportResult(true)"
        : "onExportResult(false)");
}

void NotifyUnloadedBackup(const std::optional<std::string>& fileName)
{
    if (!fileName || !g_callbacks.invokeScript) return;
    const auto script = SettingsBackups::BuildBackupNoticeScript(
        WidgetInteropContracts::kShowSettingsBackupNotice, *fileName);
    (void)g_callbacks.invokeScript(script.c_str());
}

void NotifySettingsSyncResult(
    std::optional<std::uint32_t> revision, SettingsSync::Result result, std::optional<std::uint64_t> baseGen)
{
    if (!g_callbacks.invokeScript || SelfTestSession::IsActive()) return;
    const auto script = std::string(WidgetInteropContracts::kOnSettingsSyncResult)
        + "(" + (revision ? std::to_string(*revision) : "undefined") + ",\""
        + std::string(SettingsSync::ResultName(result)) + "\","
        + (baseGen ? std::to_string(*baseGen) : "undefined") + ")";
    (void)g_callbacks.invokeScript(script.c_str());
}

void PublishSettingsState(std::string message)
{
    DispatchToGameThread([message = std::move(message)]() {
        if (g_callbacks.interopCall && !SelfTestSession::IsActive()) {
            (void)g_callbacks.interopCall(WidgetInteropContracts::kSettingsState, message.c_str());
        }
    });
}

void NotifyImportResult(bool success)
{
    if (!g_callbacks.invokeScript) return;
    (void)g_callbacks.invokeScript(success
        ? "onImportResult(true)"
        : "onImportResult(false)");
}

void UnfocusView()
{
    if (g_callbacks.unfocusView) {
        g_callbacks.unfocusView();
    }
}

void SetSettingsOpen(bool open)
{
    if (g_callbacks.setSettingsOpen) {
        g_callbacks.setSettingsOpen(open);
    }
}

bool TryImportSettingsToView(const std::string& json)
{
    if (!g_callbacks.interopCall) return false;
    return g_callbacks.interopCall(TulliusWidgets::WidgetInteropContracts::kImportSettingsFromNative, json.c_str());
}

bool IsPayloadWithinLimit(std::string_view payload, std::string_view label)
{
    if (payload.size() <= TulliusWidgets::NativeStorage::kMaxSettingsFileBytes) return true;

    logger::warn(
        "{} payload too large ({} bytes), rejecting",
        label,
        payload.size());
    return false;
}

}  // namespace

void Register(PRISMA_UI_API::IVPrismaUI1* prismaUI, PrismaView view, const Callbacks& callbacks)
{
    if (!prismaUI || view == 0) {
        logger::error("Cannot register JS listeners: invalid PrismaUI view");
        return;
    }

    g_callbacks = callbacks;

    prismaUI->RegisterJSListener(view, WidgetInteropContracts::kOnSettingsChanged, [](const char* data) {
        if (SelfTestSession::IsActive()) return;
        const std::string_view payload(data ? data : "");
        const auto revision = SettingsSync::ReadRevision(payload);
        const auto baseGen = JsonUtils::TryReadIntegerMember(payload, {"baseGen"});
        if (!revision || !baseGen) {
            DispatchToGameThread([revision, baseGen]() {
                NotifySettingsSyncResult(revision, SettingsSync::Result::Failed, baseGen);
            });
            return;
        }
        DispatchToGameThread([payload = std::string(payload), revision = *revision, baseGen = *baseGen]() mutable {
            if (SelfTestSession::IsActive()) return;
            if (!NativeStorage::SaveSettingsAsync(
                    ResolveStorageBasePath(), std::move(payload), baseGen, revision, PublishSettingsState,
                    [revision, baseGen](SettingsSync::Result result, std::optional<std::string> backup) {
                        DispatchToGameThread([revision, baseGen, result, backup = std::move(backup)]() {
                            NotifySettingsSyncResult(revision, result, baseGen);
                            NotifyUnloadedBackup(backup);
                        });
                    })) {
                NotifySettingsSyncResult(revision, SettingsSync::Result::Failed, baseGen);
            }
        });
    });

    prismaUI->RegisterJSListener(view, WidgetInteropContracts::kRequestSettings, [](const char*) {
        if (SelfTestSession::IsActive()) return;
        DispatchToGameThread([]() {
            NativeStorage::ReadSettingsAsync(
                ResolveStorageBasePath(), SettingsSync::ReadRequest::Request, PublishSettingsState);
        });
    });

    prismaUI->RegisterJSListener(view, WidgetInteropContracts::kOnSettingsReceived, [](const char* data) {
        logger::debug("Settings generation received by view: {}", data ? data : "(none)");
    });

    prismaUI->RegisterJSListener(view, WidgetInteropContracts::kOnSettingsLoadFailed, [](const char* data) {
        const std::string_view reason = data ? std::string_view(data) : std::string_view("(no reason)");
        logger::warn("The view could not apply the saved settings: {}", SettingsBackups::ClampUtf8(reason, 500));
    });

    prismaUI->RegisterJSListener(view, TulliusWidgets::WidgetInteropContracts::kOnExportSettings, [](const char* data) -> void {
        if (!data) return;
        if (TulliusWidgets::SelfTestSession::IsActive()) {
            DispatchToGameThread([]() {
                TulliusWidgets::SelfTestRuntime::LogIgnoredOnce("preset exports");
                NotifyExportResult(false);
            });
            return;
        }
        const std::string_view payload(data);
        if (!IsPayloadWithinLimit(payload, "Preset export")) {
            NotifyExportResult(false);
            return;
        }

        std::string copiedPayload(payload);
        DispatchToGameThread([copiedPayload = std::move(copiedPayload)]() {
            const bool success = TulliusWidgets::NativeStorage::ExportPreset(ResolveStorageBasePath(), copiedPayload);
            NotifyExportResult(success);
        });
    });

    prismaUI->RegisterJSListener(view, TulliusWidgets::WidgetInteropContracts::kOnImportSettings, [](const char*) -> void {
        DispatchToGameThread([]() {
            if (TulliusWidgets::SelfTestSession::IsActive()) {
                TulliusWidgets::SelfTestRuntime::LogIgnoredOnce("preset imports");
                NotifyImportResult(false);
                return;
            }
            std::string json;
            if (!TulliusWidgets::NativeStorage::LoadPreset(ResolveStorageBasePath(), json)) {
                NotifyImportResult(false);
                return;
            }

            if (!TryImportSettingsToView(json)) {
                logger::warn("Failed to send preset import payload to view (interop call failed)");
                NotifyImportResult(false);
                return;
            }

            logger::info("Preset import payload sent");
        });
    });

    prismaUI->RegisterJSListener(view, TulliusWidgets::WidgetInteropContracts::kOnRequestUnfocus, [](const char*) -> void {
        DispatchToGameThread([]() {
            UnfocusView();
        });
    });

    prismaUI->RegisterJSListener(view, TulliusWidgets::WidgetInteropContracts::kOnSettingsVisibilityChanged, [](const char* data) -> void {
        const std::string_view state = data ? std::string_view(data) : std::string_view{};
        const bool open = state == "open" || state == "true" || state == "1";
        DispatchToGameThread([open]() {
            SetSettingsOpen(open);
            if (!open) {
                TulliusWidgets::WidgetHotkeys::ClearCapture();
                TulliusWidgets::WidgetHotkeys::ClearPageEscape();
            }
        });
    });

    prismaUI->RegisterJSListener(view, TulliusWidgets::WidgetInteropContracts::kOnHotkeyCapture, [](const char* data) -> void {
        const bool active = data && std::string_view(data) == "1";
        TulliusWidgets::WidgetHotkeys::SetCaptureActive(active);
    });

    prismaUI->RegisterJSListener(view, TulliusWidgets::WidgetInteropContracts::kOnEscapeOwner, [](const char* data) -> void {
        const std::string_view state = data ? std::string_view(data) : std::string_view{};
        // "1" owned, "0" released, "0e" released by the page's own Esc keydown.
        TulliusWidgets::WidgetHotkeys::SetPageOwnsEscape(state == "1", state == "0e");
    });

    prismaUI->RegisterJSListener(view, TulliusWidgets::WidgetInteropContracts::kOnGameBarsReplaced, [](const char* data) -> void {
        const auto bars = TulliusWidgets::GameBarRules::ParseBars(data ? std::string_view(data) : std::string_view{});
        DispatchToGameThread([bars]() {
            if (TulliusWidgets::SelfTestSession::IsActive()) return;
            TulliusWidgets::GameBars::SetReplaced(bars);
        });
    });

    // Self-test session: the page reports its run (started, after each scenario, finished).
    prismaUI->RegisterJSListener(view, TulliusWidgets::WidgetInteropContracts::kOnSelfTestReport, [](const char* data) -> void {
        if (!data) return;
        std::string payload(data);
        DispatchToGameThread([payload = std::move(payload)]() {
            TulliusWidgets::SelfTestRuntime::HandleReport(payload);
        });
    });
}

}  // namespace TulliusWidgets::WidgetJsListeners
