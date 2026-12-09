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

    // Read queue coalescing: keep a pending GameLoad across Request replies and subsequent DOM sends.
    {
        PendingReadQueue<std::string> queue;
        if (!queue.Empty() || queue.Dequeue().has_value()) {
            std::cerr << "queue: expected empty\n";
            return 1;
        }

        // Request absorbs an ordinary Send.
        queue.Enqueue(ReadRequest::Send, true, "dom");
        queue.Enqueue(ReadRequest::Request, true, "req");
        const auto first = queue.Dequeue();
        if (!first || first->payload != "req" || first->gameLoad || !queue.Empty()) {
            std::cerr << "queue: request should absorb ordinary send\n";
            return 1;
        }

        // Request preserves a pending GameLoad, and a later DOM Send keeps the gameLoad flag.
        queue.Enqueue(ReadRequest::GameLoad, true, "load");
        queue.Enqueue(ReadRequest::Send, true, "dom-after-load");
        queue.Enqueue(ReadRequest::Request, true, "req");
        const auto reqEntry = queue.Dequeue();
        const auto loadEntry = queue.Dequeue();
        if (!reqEntry || reqEntry->payload != "req" || reqEntry->gameLoad
            || !loadEntry || loadEntry->payload != "dom-after-load" || !loadEntry->gameLoad
            || !queue.Empty()) {
            std::cerr << "queue: failed to preserve gameLoad across request and send\n";
            return 1;
        }

        // Ordinary Send followed by GameLoad upgrades the pending send to gameLoad.
        queue.Enqueue(ReadRequest::Send, false, "dom");
        queue.Enqueue(ReadRequest::GameLoad, false, "load");
        const auto upgraded = queue.Dequeue();
        if (!upgraded || upgraded->payload != "load" || !upgraded->gameLoad || !queue.Empty()) {
            std::cerr << "queue: failed to upgrade send to gameLoad\n";
            return 1;
        }
    }

    std::cout << "settings_sync_test: ok\n";
}
