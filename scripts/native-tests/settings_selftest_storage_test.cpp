#include <cassert>
#include <iostream>
#include <sys/inotify.h>
#include <unistd.h>

namespace logger {
template<class... Args> void warn(Args&&...) {}
template<class... Args> void error(Args&&...) {}
template<class... Args> void info(Args&&...) {}
}

// Use the production storage entry points, with SKSE logging and key rebinding stubbed.
#include "NativeStorage.cpp"

namespace TulliusWidgets::WidgetHotkeys {
void ApplyHotkeysFromSettingsJson(std::string_view) { assert(false); }
}

int main(int argc, char** argv)
{
    assert(argc > 0);
    using namespace TulliusWidgets::NativeStorage;
    namespace fs = std::filesystem;
    const auto root = fs::path(argv[0]).parent_path();
    fs::create_directories(GetSettingsDirectoryPath(root));
    std::ofstream(GetSettingsPath(root)) << "{}";
    std::ofstream(GetPresetPath(root)) << "{}";

    const int watcher = inotify_init1(IN_NONBLOCK);
    assert(watcher >= 0);
    const auto mask = IN_ACCESS | IN_OPEN | IN_MODIFY | IN_CREATE | IN_DELETE | IN_MOVED_FROM | IN_MOVED_TO;
    assert(inotify_add_watch(watcher, GetSettingsDirectoryPath(root).c_str(), mask) >= 0);
    TulliusWidgets::SelfTestSession::SetActiveForLaunch(true);
    const auto unexpectedState = [](std::string) { assert(false); };
    const auto unexpectedSave = [](TulliusWidgets::SettingsSync::Result, std::optional<std::string>) { assert(false); };

    LoadSettings(root);
    std::string preset;
    assert(!LoadPreset(root, preset));
    assert(!ExportPreset(root, "{}"));
    assert(!SaveSettingsAsync(root, "{}", 1, 1, unexpectedState, unexpectedSave));
    ReadSettingsAsync(root, TulliusWidgets::SettingsSync::ReadRequest::Send, unexpectedState);
    ReadSettingsAsync(root, TulliusWidgets::SettingsSync::ReadRequest::Request, unexpectedState);
    ReadSettingsAsync(root, TulliusWidgets::SettingsSync::ReadRequest::GameLoad, unexpectedState);

    char events[2048];
    assert(read(watcher, events, sizeof(events)) == -1 && errno == EAGAIN);
    assert(close(watcher) == 0);
    std::cout << "settings_selftest_storage_test: ok\n";
}
