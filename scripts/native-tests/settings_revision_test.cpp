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

void KeepsBackupHistoryWhenOversizedSourceChangesDuringCopy(const fs::path& folder)
{
    using namespace TulliusWidgets::SettingsBackups;
    Fixture file{folder / "oversized.json"};
    const std::string approved(kMaxSettingsFileBytes + 1, 'A');
    auto changed = approved;
    changed.back() = 'B';
    Put(file.path, approved);
    file.Read();
    const auto previous = PreviousCopyPath(file.path);
    Put(previous, "previous session");
    for (const auto* stamp : {"20261201-080000", "20261202-080000", "20261203-080000", "20261204-080000", "20261205-080000"}) {
        Put(UnloadedBackupPath(file.path, stamp), stamp);
    }
    const auto copies = Backups(file.path);
    const std::string save = R"({"rev":1,"loadedFile":false})";
    int snapshots = 0;
    const auto result = file.store.Write(file.path, 1, 1, save, "20261207-080000", [](auto) {},
        [&](std::string json) { file.message = std::move(json); }, [](const auto&) { assert(false); return false; },
        [](auto) { assert(false); }, file.notice,
        [&](const fs::path& source, const fs::path& temp, std::string& error) {
            ++snapshots;
            assert(Get(source) == approved && Backups(file.path) == copies);
            Put(source, changed);  // The two approval observations have finished. Copy B instead of A.
            return detail::CopyOver(source, temp, error);
        });
    assert(snapshots == 1 && result == Result::Stale && !file.notice);
    assert(Get(file.path) == changed && Backups(file.path) == copies);
    assert(file.message == R"({"gen":2,"kind":"notSendable","external":true})");
    assert(!fs::exists(file.path.string() + ".backup.tmp"));

    const auto newObservation = ObserveOnce(file.path, kMaxSettingsFileBytes);
    const auto mismatched = PrepareForSave(file.path, save, true, "20261207-080000", kMaxSettingsFileBytes,
        {}, &newObservation, [&](const fs::path& source, const fs::path& temp, std::string& error) {
            Put(source, approved);
            const bool copied = detail::CopyOver(source, temp, error);
            Put(source, changed);  // The source matches again, but the temporary file is still A.
            return copied;
        });
    assert(mismatched.sourceChanged && Backups(file.path) == copies);
    assert(!fs::exists(file.path.string() + ".backup.tmp"));

    assert(file.Write(2, 1, save) == Result::Ok && file.notice);
    assert(Get(previous) == changed && Get(folder / *file.notice) == changed);
    assert(Backups(file.path).size() == copies.size());
    assert(!fs::exists(UnloadedBackupPath(file.path, "20261201-080000")));
}

void KeepsAppliedBindingsOnInvalidFilesAndResetsOnMissing(const fs::path& folder)
{
    const std::string valid = "\xEF\xBB\xBF" R"({"general":{"settingsHotkey":66,"visibilityHotkey":67,"freeCameraDisplay":"all"}})";
    const std::vector<std::string> invalid = {"", std::string(kMaxSettingsFileBytes + 1, 'x'), "{\"general\":", "[{}]", "null"};
    Fixture file{folder / "bindings.json"};

    // Startup Load(valid) applies keys for early input, does not set hasAppliedSettings_:
    // - InitialUnreadable keeps startup bindings while locked.
    // - First Adopt of any invalid/NotSendable file resets native bindings to defaults (G3).
    for (const auto& raw : invalid) {
        Put(file.path, valid);
        Fixture first{file.path};
        first.store.Load(file.path, [&](std::string_view bytes) { first.applied = bytes; });
        assert(first.applied == valid);

        assert(fs::remove(file.path));
        assert(fs::create_directory(file.path));
        first.Read();
        assert(first.message == R"({"gen":0,"kind":"unreadable","external":false})");
        assert(first.applied == valid);
        assert(fs::remove(file.path));

        Put(file.path, raw);
        first.Read();
        assert(first.applied.empty());
    }

    // Once Read(valid) adopts a valid object, subsequent invalid/NotSendable reads retain it.
    Put(file.path, valid);
    file.Read();
    assert(file.applied == valid);
    for (const auto& raw : invalid) {
        Put(file.path, raw);
        file.Read();
        assert(file.applied == valid);
    }

    // Missing resets bindings to defaults and clears hasAppliedSettings_ so a later invalid read
    // still applies defaults rather than retaining old bindings.
    assert(fs::remove(file.path));
    file.Read();
    assert(file.applied.empty());
    file.applied = "sentinel";
    Put(file.path, "[]");
    file.Read();
    assert(file.applied.empty());
    Put(file.path, "{}");
    file.Read();
    assert(file.applied == "{}");
    Put(file.path, "[]");
    file.Read();
    assert(file.applied == "{}");
}

void RefusesWithoutMutatingBackupsWhenSourceBecomesUnavailableDuringCopy(const fs::path& folder)
{
    using namespace TulliusWidgets::SettingsBackups;
    Fixture file{folder / "unavailable-copy.json"};
    const std::string approved(kMaxSettingsFileBytes + 1, 'A');
    Put(file.path, approved);
    file.Read();
    const auto previous = PreviousCopyPath(file.path);
    Put(previous, "previous session");
    Put(UnloadedBackupPath(file.path, "20261201-080000"), "old");
    const auto copies = Backups(file.path);

    const auto expected = ObserveOnce(file.path, kMaxSettingsFileBytes);
    const std::string save = R"({"rev":1,"loadedFile":false})";
    const auto prepared = PrepareForSave(file.path, save, true, "20261207-080000", kMaxSettingsFileBytes,
        {}, &expected, [&](const fs::path& source, const fs::path& temp, std::string& error) {
            const bool copied = detail::CopyOver(source, temp, error);
            assert(fs::remove(source));
            assert(fs::create_directory(source));  // Source becomes Unavailable during verification.
            return copied;
        });
    assert(!prepared.sourceChanged && prepared.mustNotReplace && !prepared.refusal.empty());
    assert(Backups(file.path) == copies);
    assert(!fs::exists(file.path.string() + ".backup.tmp"));
    assert(fs::remove(file.path));

    Put(file.path, approved);
    int snapshots = 0;
    const auto result = file.store.Write(file.path, 1, 1, save, "20261207-080000", [](auto) {},
        [&](std::string json) { file.message = std::move(json); }, [](const auto&) { assert(false); return false; },
        [&](std::string_view error) { file.failures.emplace_back(error); }, file.notice,
        [&](const fs::path& source, const fs::path& temp, std::string& error) {
            ++snapshots;
            const bool copied = detail::CopyOver(source, temp, error);
            assert(fs::remove(source));
            assert(fs::create_directory(source));
            return copied;
        });
    assert(snapshots == 1 && result == Result::Failed && !file.notice);
    assert(Backups(file.path) == copies);
    assert(!fs::exists(file.path.string() + ".backup.tmp"));
    assert(fs::remove(file.path));
}

void BoundsSourceChangedRechecksAndFollowsFinalObservation(const fs::path& folder)
{
    using namespace TulliusWidgets::SettingsBackups;
    const std::string approved(kMaxSettingsFileBytes + 1, 'A');
    auto changed = approved;
    changed.back() = 'B';
    const std::string save = R"({"rev":1,"loadedFile":false})";

    // Case 1: oscillating A->B->A hits the sourceChanged cap; final observation is still A -> Failed.
    {
        Fixture file{folder / "oscillating-fail.json"};
        Put(file.path, approved);
        file.Read();
        Put(PreviousCopyPath(file.path), "keep");
        const auto copies = Backups(file.path);
        int snapshots = 0;
        const auto result = file.store.Write(file.path, 1, 1, save, "20261207-080000", [](auto) {},
            [&](std::string json) { file.message = std::move(json); }, [](const auto&) { assert(false); return false; },
            [](auto) { assert(false); }, file.notice,
            [&](const fs::path& source, const fs::path& temp, std::string& error) {
                ++snapshots;
                Put(source, changed);
                const bool copied = detail::CopyOver(source, temp, error);
                Put(source, approved);  // Back to A so DecideWrite keeps allowing Write.
                return copied;
            });
        assert(snapshots == 2 && result == Result::Failed && !file.notice);
        assert(Backups(file.path) == copies);
        assert(!fs::exists(file.path.string() + ".backup.tmp"));
    }

    // Case 2: first attempt oscillates A->B->A, second attempt leaves external B -> final observation is Stale.
    {
        Fixture file{folder / "oscillating-stale.json"};
        Put(file.path, approved);
        file.Read();
        Put(PreviousCopyPath(file.path), "keep");
        const auto copies = Backups(file.path);
        int snapshots = 0;
        const auto result = file.store.Write(file.path, 1, 1, save, "20261207-080000", [](auto) {},
            [&](std::string json) { file.message = std::move(json); }, [](const auto&) { assert(false); return false; },
            [](auto) { assert(false); }, file.notice,
            [&](const fs::path& source, const fs::path& temp, std::string& error) {
                ++snapshots;
                Put(source, changed);
                const bool copied = detail::CopyOver(source, temp, error);
                if (snapshots == 1) Put(source, approved);
                return copied;
            });
        assert(snapshots == 2 && result == Result::Stale && !file.notice);
        assert(file.message == R"({"gen":2,"kind":"notSendable","external":true})");
        assert(Backups(file.path) == copies);
        assert(!fs::exists(file.path.string() + ".backup.tmp"));
    }
}

void RetriesTemporaryCopyVerificationAfterTransientUnavailability(const fs::path& folder)
{
    using namespace TulliusWidgets::SettingsBackups;
    Fixture file{folder / "transient-snapshot.json"};
    const std::string approved(kMaxSettingsFileBytes + 1, 'A');
    const std::string save = R"({"rev":1,"loadedFile":false})";
    Put(file.path, approved);
    file.Read();

    std::thread unlocker;
    const auto result = file.store.Write(file.path, 1, 1, save, "20261207-080000",
        [&](std::string_view bytes) { file.applied = bytes; }, [&](std::string json) { file.message = std::move(json); },
        [&](const auto& canReplace) {
            if (!canReplace()) return false;
            Put(file.path, save);
            return true;
        },
        [](auto) { assert(false); }, file.notice,
        [&](const fs::path&, const fs::path& temp, std::string&) {
            // Make the temporary snapshot unreadable at t=0, then restore it before the Observe retries finish.
            assert(fs::create_directory(temp));
            unlocker = std::thread([temp, approved]() {
                std::this_thread::sleep_for(std::chrono::milliseconds(25));
                assert(fs::remove(temp));
                Put(temp, approved);
            });
            return true;
        });
    if (unlocker.joinable()) unlocker.join();
    assert(result == Result::Ok && file.notice);
    assert(Get(folder / *file.notice) == approved);
    assert(Get(PreviousCopyPath(file.path)) == approved);
    assert(!fs::exists(file.path.string() + ".backup.tmp"));
}

void MarksOnlyGameLoadStates(const fs::path& folder)
{
    const auto path = folder / "trigger.json";
    Put(path, "{}");
    Store store{kMaxSettingsFileBytes};
    std::string message;
    const auto publish = [&](std::string state) { message = std::move(state); };
    store.Read(path, [](auto) {}, publish);
    const auto ordinary = message;
    store.Read(path, [](auto) { assert(false); }, publish, true);
    assert(message == ordinary.substr(0, ordinary.size() - 1) + R"(,"trigger":"gameLoad"})");
    store.Read(path, [](auto) { assert(false); }, publish);
    assert(message == ordinary);
}

void SerializesStartupLoadWithAnInProgressWrite(const fs::path& folder)
{
    Fixture file{folder / "serialized.json"};
    const std::string original = R"({"rev":1})";
    const std::string save = R"({"rev":2,"loadedFile":true,"loadedRev":1})";
    Put(file.path, original);
    file.Read();

    std::promise<void> writeStarted;
    std::promise<void> releaseWrite;
    auto released = releaseWrite.get_future();
    auto writer = std::async(std::launch::async, [&]() {
        return file.Write(1, 2, save, [&]() {
            writeStarted.set_value();
            released.wait();
            Put(file.path, save);
            return true;
        });
    });
    writeStarted.get_future().wait();
    assert(Get(file.path) == original);
    std::promise<void> readerStarted;
    auto reader = std::async(std::launch::async, [&]() {
        std::string applied;
        // Signal from the reader immediately before entering the store, with the writer still held.
        readerStarted.set_value();
        file.store.Load(file.path, [&](std::string_view bytes) { applied = bytes; });
        return applied;
    });
    readerStarted.get_future().wait();
    const auto beforeWrite = reader.wait_for(std::chrono::milliseconds(50));
    releaseWrite.set_value();
    assert(beforeWrite == std::future_status::timeout);
    assert(writer.get() == Result::Ok && reader.get() == save);
}
}

int main(int argc, char** argv)
{
    assert(argc > 0);
    const auto folder = fs::path(argv[0]).parent_path();
    RetainsKnownObservationAndCommit(folder);
    ProtectsCopiesAcrossRefusalsAndChanges(folder);
    KeepsBackupHistoryWhenOversizedSourceChangesDuringCopy(folder);
    KeepsAppliedBindingsOnInvalidFilesAndResetsOnMissing(folder);
    RefusesWithoutMutatingBackupsWhenSourceBecomesUnavailableDuringCopy(folder);
    BoundsSourceChangedRechecksAndFollowsFinalObservation(folder);
    RetriesTemporaryCopyVerificationAfterTransientUnavailability(folder);
    MarksOnlyGameLoadStates(folder);
    SerializesStartupLoadWithAnInProgressWrite(folder);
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

    using TulliusWidgets::JsonUtils::TryReadIntegerMember;
    assert(TryReadIntegerMember(R"({"k":6e1})", {"k"}) == 60);
    assert(TryReadIntegerMember(R"({"k":60.0})", {"k"}) == 60);
    assert(!TryReadIntegerMember(R"({"k":60.5})", {"k"}));
    std::cout << "settings_revision_test: ok\n";
}
