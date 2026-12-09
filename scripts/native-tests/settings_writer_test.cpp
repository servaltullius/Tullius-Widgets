#include <atomic>
#include <cassert>
#include <chrono>
#include <future>
#include <iostream>
#include <stdexcept>
#include <string>
#include <vector>

namespace {
std::atomic<int> g_errorLogs{0};
std::atomic<bool> g_throwOnApply{false};
}

namespace logger {
template<class... Args> void warn(Args&&...) {}
template<class... Args> void error(Args&&...) { g_errorLogs.fetch_add(1, std::memory_order_relaxed); }
template<class... Args> void info(Args&&...) {}
}

// Exercise the production async writer thread with SKSE logging and hotkey binding stubbed.
#include "NativeStorage.cpp"

namespace TulliusWidgets::WidgetHotkeys {
void ApplyHotkeysFromSettingsJson(std::string_view)
{
    if (g_throwOnApply.exchange(false, std::memory_order_acq_rel)) {
        throw std::runtime_error("injected hotkey apply error");
    }
}
}

int main(int argc, char** argv)
{
    assert(argc > 0);
    using namespace TulliusWidgets::NativeStorage;
    using namespace TulliusWidgets::SettingsSync;
    namespace fs = std::filesystem;

    const auto root = fs::path(argv[0]).parent_path();
    const auto settingsPath = GetSettingsPath(root);
    fs::create_directories(settingsPath.parent_path());
    {
        std::ofstream initial(settingsPath, std::ios::binary | std::ios::trunc);
        initial << R"({"rev":1})";
    }

    // 1. Initial read establishes gen 1.
    {
        std::promise<std::string> done;
        auto fut = done.get_future();
        ReadSettingsAsync(root, ReadRequest::Send, [&](std::string state) {
            done.set_value(std::move(state));
        });
        const auto msg = fut.get();
        assert(msg.find(R"("gen":1,"kind":"file")") != std::string::npos);
    }

    // 2. Exception during write logs an error, reports Result::Failed, and restores g_writing / mutex.
    {
        const int errorsBefore = g_errorLogs.load(std::memory_order_relaxed);
        g_throwOnApply.store(true, std::memory_order_release);
        std::promise<Result> done;
        auto fut = done.get_future();
        const bool queued = SaveSettingsAsync(
            root,
            R"({"rev":2,"loadedFile":true,"loadedRev":1})",
            1,
            2,
            [](std::string) {},
            [&](Result result, std::optional<std::string>) {
                done.set_value(result);
            });
        assert(queued);
        assert(fut.get() == Result::Failed);
        assert(g_errorLogs.load(std::memory_order_relaxed) > errorsBefore);
    }

    // 3. Exception during read logs an error and the writer keeps serving subsequent reads.
    {
        const int errorsBefore = g_errorLogs.load(std::memory_order_relaxed);
        std::promise<void> enteredThrowingRead;
        auto enteredFut = enteredThrowingRead.get_future();
        ReadSettingsAsync(root, ReadRequest::Request, [&](std::string) {
            enteredThrowingRead.set_value();
            throw std::runtime_error("injected publish error");
        });
        enteredFut.wait();

        std::promise<std::string> nextDone;
        auto nextFut = nextDone.get_future();
        ReadSettingsAsync(root, ReadRequest::Request, [&](std::string state) {
            nextDone.set_value(std::move(state));
        });
        const auto msg = nextFut.get();
        assert(msg.find(R"("gen":1,"kind":"file")") != std::string::npos);
        assert(g_errorLogs.load(std::memory_order_relaxed) > errorsBefore);
    }

    // 4. Coalescing while a write is active: GameLoad + Send + Request preserves both the Request reply
    //    (without gameLoad) and the GameLoad state (with trigger:"gameLoad").
    {
        std::promise<std::string> requestDone;
        std::promise<std::string> gameLoadDone;
        auto requestFut = requestDone.get_future();
        auto gameLoadFut = gameLoadDone.get_future();
        std::promise<Result> saveDone;
        auto saveFut = saveDone.get_future();

        const bool queued = SaveSettingsAsync(
            root,
            R"({"rev":3,"loadedFile":true,"loadedRev":2})",
            1,
            3,
            [](std::string) {},
            [&](Result result, std::optional<std::string>) {
                // Still inside the active write (g_writing == true), so reads are deferred and coalesced.
                ReadSettingsAsync(root, ReadRequest::GameLoad, [](std::string) {
                    // Replaced by the later Send's callback, while preserving gameLoad=true.
                    assert(false);
                });
                ReadSettingsAsync(root, ReadRequest::Send, [&](std::string state) {
                    gameLoadDone.set_value(std::move(state));
                });
                ReadSettingsAsync(root, ReadRequest::Request, [&](std::string state) {
                    requestDone.set_value(std::move(state));
                });
                saveDone.set_value(result);
            });
        assert(queued);
        assert(saveFut.get() == Result::Ok);

        const auto requestMsg = requestFut.get();
        const auto gameLoadMsg = gameLoadFut.get();
        assert(requestMsg.find(R"("trigger":"gameLoad")") == std::string::npos);
        assert(gameLoadMsg.find(R"("trigger":"gameLoad")") != std::string::npos);
    }

    g_asyncSettingsWriter.request_stop();
    if (g_asyncSettingsWriter.joinable()) g_asyncSettingsWriter.join();
    std::cout << "settings_writer_test: ok\n";
}
