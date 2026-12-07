#pragma once

#include "JsonUtils.h"

#include <cstdint>
#include <optional>
#include <string>
#include <string_view>
#include <variant>

namespace TulliusWidgets::SettingsSync {

struct Missing {
    bool operator==(const Missing&) const = default;
};

struct NotSendable {
    std::uintmax_t size;
    std::uint64_t hash;
    bool operator==(const NotSendable&) const = default;
};

struct Bytes {
    std::string raw;
    bool operator==(const Bytes&) const = default;
};

using Content = std::variant<Missing, NotSendable, Bytes>;
// A missing observation means Unavailable. A missing lastKnown means unobserved.
using Observation = std::optional<Content>;

enum class Result { Ok, Failed, Stale, Superseded };

struct WriteRecord {
    std::uint32_t rev;
    Result result;
};

struct State {
    std::uint64_t currentGen = 0;
    Observation lastKnown;
    bool lastExternal = false;
    std::optional<WriteRecord> lastWrite;
    std::optional<std::uint32_t> lastCommit;
};

inline std::optional<std::uint32_t> ReadRevision(std::string_view payload)
{
    const auto revision = JsonUtils::TryReadIntegerMember(payload, {"rev"});
    if (!revision || *revision > UINT32_MAX) return std::nullopt;
    return static_cast<std::uint32_t>(*revision);
}

// A live request can only be overtaken by nearby revisions, even across uint32 wrap.
inline bool IsNewerRevision(std::uint32_t candidate, std::uint32_t reference)
{
    const auto distance = static_cast<std::uint32_t>(candidate - reference);
    return distance != 0 && distance < 0x80000000u;
}

inline void RecordFailure(State& state, std::uint64_t baseGen, std::uint32_t rev)
{
    if (baseGen == state.currentGen && (!state.lastWrite || IsNewerRevision(rev, state.lastWrite->rev))) {
        state.lastWrite = WriteRecord{rev, Result::Failed};
    }
}

enum class NoticeAction { Adopt, InitialUnreadable, Unchanged };

inline NoticeAction DecideNotice(const State& state, const Observation& observed)
{
    if (!observed && !state.lastKnown) return NoticeAction::InitialUnreadable;
    if (!observed || observed == state.lastKnown) return NoticeAction::Unchanged;
    return NoticeAction::Adopt;
}

enum class ReadRequest { Send, Request };
enum class ReadAction { DeferSend, DeferRequest, ObserveForSend, ObserveForRequest };

inline ReadAction DecideRead(ReadRequest request, bool writeOutstanding)
{
    if (writeOutstanding) {
        return request == ReadRequest::Send ? ReadAction::DeferSend : ReadAction::DeferRequest;
    }
    return request == ReadRequest::Send ? ReadAction::ObserveForSend : ReadAction::ObserveForRequest;
}

enum class WriteAction { Failed, StaleAndObserve, StaleAndReply, Superseded, AlreadyWritten, Write };

inline WriteAction DecideWrite(
    const State& state,
    const Observation& observed,
    std::uint64_t baseGen,
    std::uint32_t rev,
    std::string_view payload)
{
    if (!observed) {
        // Confirm an exact replay of the latest commit without authorizing any disk change.
        const auto* bytes = state.lastKnown ? std::get_if<Bytes>(&*state.lastKnown) : nullptr;
        if (baseGen == state.currentGen && state.lastWrite && rev == state.lastWrite->rev
            && rev == state.lastCommit && bytes && bytes->raw == payload) {
            return WriteAction::AlreadyWritten;
        }
        return WriteAction::Failed;
    }
    if (observed != state.lastKnown) return WriteAction::StaleAndObserve;
    if (baseGen != state.currentGen) return WriteAction::StaleAndReply;

    if (state.lastWrite && rev != state.lastWrite->rev && !IsNewerRevision(rev, state.lastWrite->rev)) {
        return WriteAction::Superseded;
    }
    const auto* bytes = std::get_if<Bytes>(&*observed);
    if (rev == state.lastCommit && bytes && bytes->raw == payload) {
        return WriteAction::AlreadyWritten;
    }
    return WriteAction::Write;
}

}  // namespace TulliusWidgets::SettingsSync
