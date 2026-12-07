#include "SettingsSyncRules.h"

#include <chrono>
#include <iostream>

using namespace TulliusWidgets::SettingsSync;

int main()
{
    struct NoticeVector {
        std::string_view label;
        Observation known;
        Observation observed;
        NoticeAction expected;
    };
    struct ReadVector {
        ReadRequest request;
        bool writeOutstanding;
        ReadAction expected;
    };
    struct WriteVector {
        std::string_view label;
        State state;
        Observation observed;
        std::uint64_t baseGen;
        std::uint32_t rev;
        std::string_view payload;
        WriteAction expected;
    };
    struct FailureVector {
        std::string_view label;
        State state;
        std::uint64_t baseGen;
        std::uint32_t rev;
        WriteRecord expected;
    };
    struct RevisionVector {
        std::string_view payload;
        std::optional<std::uint32_t> expected;
    };

#include "settings_sync_vectors.inc"

    for (const auto& row : notices) {
        State state;
        state.lastKnown = row.known;
        if (DecideNotice(state, row.observed) != row.expected) {
            std::cerr << "N: " << row.label << '\n';
            return 1;
        }
    }
    for (const auto& row : reads) {
        if (DecideRead(row.request, row.writeOutstanding) != row.expected) {
            std::cerr << "S/R: " << static_cast<int>(row.request) << ", " << row.writeOutstanding << '\n';
            return 1;
        }
    }
    for (const auto& row : writes) {
        if (DecideWrite(row.state, row.observed, row.baseGen, row.rev, row.payload) != row.expected) {
            std::cerr << "W: " << row.label << '\n';
            return 1;
        }
    }
    for (const auto& row : failures) {
        auto state = row.state;
        RecordFailure(state, row.baseGen, row.rev);
        if (!state.lastWrite || state.lastWrite->rev != row.expected.rev
            || state.lastWrite->result != row.expected.result || state.lastCommit != row.state.lastCommit) {
            std::cerr << "failure record: " << row.label << '\n';
            return 1;
        }
    }
    for (const auto& row : revisions) {
        if (ReadRevision(row.payload) != row.expected) {
            std::cerr << "revision: " << row.payload << '\n';
            return 1;
        }
    }
    std::cout << "settings_sync_test: ok\n";
}
