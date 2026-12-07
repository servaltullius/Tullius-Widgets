#include "NativeStorage.h"
#include "SettingsStore.h"

#include <cassert>
#include <future>
#include <iostream>
#include <map>

namespace fs = std::filesystem;
using namespace TulliusWidgets::SettingsSync;
using TulliusWidgets::NativeStorage::kMaxSettingsFileBytes;

namespace {
void Put(const fs::path& path, std::string_view bytes)
{
    std::ofstream file(path, std::ios::binary);
    file.write(bytes.data(), static_cast<std::streamsize>(bytes.size()));
    file.close();
    assert(file);
}

std::string Get(const fs::path& path)
{
    std::ifstream file(path, std::ios::binary);
    return {std::istreambuf_iterator<char>(file), std::istreambuf_iterator<char>()};
}

struct Fixture {
    explicit Fixture(const fs::path& path) : path(path) {}
    fs::path path;
    Store store{kMaxSettingsFileBytes};
    std::string message;
    std::string applied;
    std::optional<std::string> notice;
    int replacements = 0;
    std::vector<std::string> failures;

    void Read()
    {
        store.Read(path, [&](std::string_view bytes) { applied = bytes; },
            [&](std::string json) { message = std::move(json); });
    }

    template<class Replace>
    Result Write(std::uint64_t gen, std::uint64_t rev, const std::string& payload, Replace replace)
    {
        return store.Write(path, gen, rev, payload, "20261207-080000",
            [&](std::string_view bytes) { applied = bytes; }, [&](std::string json) { message = std::move(json); },
            [&](const auto& canReplace) {
                if (!canReplace()) return false;
                ++replacements;
                return replace();
            }, [&](std::string_view error) { failures.emplace_back(error); }, notice);
    }

    Result Write(std::uint64_t gen, std::uint64_t rev, const std::string& payload)
    {
        return Write(gen, rev, payload, [&]() { Put(path, payload); return true; });
    }
};

std::map<std::string, std::string> Backups(const fs::path& path)
{
    std::vector<std::string> errors;
    std::map<std::string, std::string> copies;
    for (const auto& backup : TulliusWidgets::SettingsBackups::ListUnloadedBackups(path, errors)) {
        copies.emplace(backup.filename().string(), Get(backup));
    }
    assert(errors.empty());
    const auto previous = TulliusWidgets::SettingsBackups::PreviousCopyPath(path);
    if (fs::exists(previous)) copies.emplace(previous.filename().string(), Get(previous));
    return copies;
}

void RetainsKnownObservationAndCommit(const fs::path& folder)
{
    Fixture file{folder / "locked.json"};
    const std::string save = R"({"rev":1,"loadedFile":false})";
    const std::string next = R"({"rev":3,"loadedFile":false})";
    assert(fs::create_directory(file.path));
    file.Read();
    assert(file.message == R"({"gen":0,"kind":"unreadable","external":false})");
    assert(file.Write(0, 1, save) == Result::Failed && Backups(file.path).empty());
    assert(fs::remove(file.path));
    file.Read();
    const auto missing = file.message;
    assert(missing == R"({"gen":1,"kind":"missing","external":false})");
    assert(fs::create_directory(file.path));
    file.Read();
    assert(file.message == missing);
    assert(fs::remove(file.path));

    assert(file.Write(1, 1, save) == Result::Ok);
    const auto parked = folder / "parked.json";
    fs::rename(file.path, parked);
    assert(fs::create_directory(file.path));
    assert(file.Write(1, 1, save) == Result::Ok);
    assert(file.Write(1, 1, next) == Result::Failed);
    file.Read();
    assert(file.message.find("\"lastWrite\":{\"rev\":1,\"result\":\"ok\"}") != std::string::npos);
    assert(file.message.find("\"kind\":\"file\",\"external\":false,\"body\":") != std::string::npos);
    assert(file.message.find("\"lastCommit\":1") != std::string::npos);
    assert(fs::remove(file.path));
    fs::rename(parked, file.path);

    const std::string oversized(kMaxSettingsFileBytes + 1, 'x');
    assert(file.Write(1, 2, oversized) == Result::Failed);
    file.Read();
    assert(file.message.find("\"lastWrite\":{\"rev\":2,\"result\":\"failed\"}") != std::string::npos);
    assert(file.message.find("\"lastCommit\":1") != std::string::npos);
    assert(file.Write(1, 3, next) == Result::Ok);
    assert(Get(file.path) == next && Backups(file.path).empty() && !file.notice);

    Put(file.path, "");
    file.Read();
    const auto empty = file.message;
    assert(empty == R"({"gen":2,"kind":"notSendable","external":true})");
    assert(fs::remove(file.path));
    assert(fs::create_directory(file.path));
    file.Read();
    assert(file.message == empty);
    assert(fs::remove(file.path));
    Put(file.path, save);
    file.Read();
    assert(file.message.find("\"gen\":3,\"kind\":\"file\"") != std::string::npos);
}

void ProtectsCopiesAcrossRefusalsAndChanges(const fs::path& folder)
{
    using namespace TulliusWidgets::SettingsBackups;
    Fixture file{folder / "backups.json"};
    const std::string damaged = R"({"general":)";
    const std::string save = R"({"rev":4,"loadedFile":false})";
    Put(file.path, damaged);
    file.Read();
    for (int counter = 1; counter < 100; ++counter) {
        const auto suffix = counter == 1 ? std::string() : (counter < 10 ? "_0" : "_") + std::to_string(counter);
        Put(UnloadedBackupPath(file.path, "20261207-080000" + suffix), std::to_string(counter));
    }
    const auto occupied = Backups(file.path);
    assert(file.Write(0, 4, save) == Result::Stale && Backups(file.path) == occupied);
    assert(file.Write(1, 4, save) == Result::Failed && file.replacements == 0);
    assert(Get(file.path) == damaged && !file.notice);
    assert(file.failures.size() == 2);
    const auto previous = PreviousCopyPath(file.path);
    assert(Get(previous) == damaged);
    assert(fs::remove(UnloadedBackupPath(file.path, "20261207-080000")));
    assert(file.Write(1, 4, save) == Result::Ok && file.notice);
    assert(Get(folder / *file.notice) == damaged);
    const auto copies = Backups(file.path);
    assert(copies.size() == kUnloadedBackupsKept + 1);
    assert(file.Write(1, 3, damaged) == Result::Superseded && Backups(file.path) == copies);

    const auto changed = file.store.Write(file.path, 1, 5, R"({"rev":5,"loadedFile":true,"loadedRev":4})",
        "20261207-080001", [](auto) {}, [&](std::string json) { file.message = std::move(json); },
        [&](const auto& canReplace) {
            Put(file.path, damaged);
            assert(!canReplace());
            return false;
        }, [](auto) {}, file.notice);
    assert(changed == Result::Stale && Get(file.path) == damaged && Backups(file.path) == copies);
    assert(file.message.find("\"gen\":2,\"kind\":\"file\"") != std::string::npos);

    Fixture numeric{folder / "numeric.json"};
    Put(numeric.path, R"({"rev":6e1})");
    numeric.Read();
    assert(numeric.Write(1, 61, R"({"rev":61,"loadedFile":true,"loadedRev":60})") == Result::Ok);
    assert(Backups(numeric.path).size() == 1 && !numeric.notice);
}
}

int main(int argc, char** argv)
{
    assert(argc > 0);
    const auto folder = fs::path(argv[0]).parent_path();
    RetainsKnownObservationAndCommit(folder);
    ProtectsCopiesAcrossRefusalsAndChanges(folder);
    Fixture file{folder / "settings.json"};
    const auto previous = TulliusWidgets::SettingsBackups::PreviousCopyPath(file.path);
    assert(ObserveOnce(file.path, kMaxSettingsFileBytes) == Observation{Missing{}});
    Put(file.path, "");
    assert(ObserveOnce(file.path, kMaxSettingsFileBytes) == (Observation{NotSendable{0, 0}}));
    const std::string bom = "\xEF\xBB\xBF{}";
    Put(file.path, bom);
    assert(ObserveOnce(file.path, kMaxSettingsFileBytes) == (Observation{Bytes{bom}}));

    const std::string oversized(kMaxSettingsFileBytes + 19, 'A');
    Put(file.path, oversized);
    const auto modified = fs::last_write_time(file.path);
    const auto first = ObserveOnce(file.path, kMaxSettingsFileBytes);
    file.Read();
    auto changed = oversized;
    changed.back() = 'B';
    Put(file.path, changed);
    fs::last_write_time(file.path, modified);
    assert(ObserveOnce(file.path, kMaxSettingsFileBytes) != first);
    assert(file.Write(1, 1, "{}") == Result::Stale);
    assert(file.replacements == 0 && Get(file.path) == changed && !fs::exists(previous));

    const auto rejected = TulliusWidgets::SettingsBackups::PrepareForSave(
        file.path, "{}", true, "20261207-080000", kMaxSettingsFileBytes, {}, &first);
    assert(rejected.sourceChanged && !fs::exists(previous));

    Put(file.path, bom);
    file.Read();
    assert(file.message.find("\"body\":\"{}\"") != std::string::npos);
    assert(file.applied == bom);

    const std::string save = R"({"rev":10,"loadedFile":true,"general":{"settingsHotkey":6e1}})";
    assert(file.Write(3, 10, save) == Result::Ok);
    assert(Get(previous) == bom);
    assert(file.Write(3, 10, save) == Result::Ok);
    assert(file.Write(3, 9, "{}") == Result::Superseded);
    assert(file.replacements == 1 && Get(file.path) == save && Get(previous) == bom);
    assert(file.Write(3, 11, "{}", [&]() { Put(file.path, "{\"external\":true}"); return false; }) == Result::Stale);
    assert(file.replacements == 2 && Get(file.path) == "{\"external\":true}");

    std::promise<void> writeStarted;
    std::promise<void> releaseWrite;
    auto released = releaseWrite.get_future();
    auto writer = std::async(std::launch::async, [&]() {
        return file.Write(4, 12, save, [&]() {
            writeStarted.set_value();
            released.wait();
            Put(file.path, save);
            return true;
        });
    });
    writeStarted.get_future().wait();
    auto reader = std::async(std::launch::async, [&]() { return file.store.Load(file.path); });
    assert(reader.wait_for(std::chrono::milliseconds(15)) == std::future_status::timeout);
    releaseWrite.set_value();
    assert(writer.get() == Result::Ok && reader.get() == save);
    using TulliusWidgets::JsonUtils::TryReadIntegerMember;
    assert(TryReadIntegerMember(R"({"k":6e1})", {"k"}) == 60);
    assert(TryReadIntegerMember(R"({"k":60.0})", {"k"}) == 60);
    assert(!TryReadIntegerMember(R"({"k":60.5})", {"k"}));
    std::cout << "settings_revision_test: ok\n";
}
