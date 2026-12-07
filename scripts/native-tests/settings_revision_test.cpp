#include "SettingsBackups.h"

#include <cassert>
#include <iostream>

int main()
{
    using namespace TulliusWidgets::SettingsBackups;
    using enum RevisionDecision;
    assert(CompareSaveRevision({}, 4, "a", "b") == Write);
    assert(CompareSaveRevision(4, {}, "a", "") == Write);
    assert(CompareSaveRevision(4, {}, "a", "{}") == Write);
    assert(CompareSaveRevision(4, 5, "a", "b") == Conflict);
    assert(CompareSaveRevision(4, 4, "a", "a") == AlreadyWritten);
    assert(CompareSaveRevision(4, 4, "a", "a ") == Conflict);
    assert(CompareSaveRevision(5, 4, "a", "b") == Write);

    const auto compare = [](std::string_view payload, std::string_view disk, bool viewLoadFailed) {
        using TulliusWidgets::JsonUtils::TryReadUIntMember;
        return CompareSaveRevision(TryReadUIntMember(payload, { "rev" }), TryReadUIntMember(disk, { "rev" }),
            payload, disk, viewLoadFailed);
    };
    constexpr std::string_view disk = R"({"rev":30,"general":{"opacity":85}})";
    constexpr std::string_view unloaded = R"({"rev":1,"loadedFile":false,"general":{"opacity":67}})";
    constexpr std::string_view loaded = R"({"rev":1,"loadedFile":true,"loadedRev":0})";
    assert(compare(unloaded, disk, true) == RecoverAfterLoadFailure);
    assert(compare(unloaded, disk, false) == Conflict);
    assert(compare(loaded, disk, true) == Conflict);
    assert(compare(R"({"rev":1})", disk, true) == RecoverAfterLoadFailure);
    assert(compare(unloaded, R"({"rev":1})", true) == RecoverAfterLoadFailure);
    assert(compare(unloaded, unloaded, true) == AlreadyWritten);
    assert(compare(unloaded, R"({"rev":30,"general":{)", true) == Write);
    std::cout << "settings_revision_test: ok\n";
}
