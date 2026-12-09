#pragma once

#include "SettingsBackups.h"
#include "SettingsDisk.h"

#include <mutex>

namespace TulliusWidgets::SettingsSync {

inline std::string_view ResultName(Result result)
{
    switch (result) {
    case Result::Ok: return "ok";
    case Result::Failed: return "failed";
    case Result::Stale: return "stale";
    case Result::Superseded: return "superseded";
    }
    return "failed";
}

inline std::string BuildStateMessage(const State& state, bool gameLoad = false)
{
    const auto* bytes = state.lastKnown ? std::get_if<Bytes>(&*state.lastKnown) : nullptr;
    const auto kind = bytes ? "file" : !state.lastKnown ? "unreadable"
        : std::holds_alternative<Missing>(*state.lastKnown) ? "missing" : "notSendable";
    auto json = "{\"gen\":" + std::to_string(state.currentGen) + ",\"kind\":\"" + kind
        + "\",\"external\":" + (state.lastExternal ? "true" : "false");
    if (bytes) json += ",\"body\":\"" + JsonUtils::Escape(SettingsBackups::StripUtf8Bom(bytes->raw)) + "\"";
    if (state.lastWrite) {
        json += ",\"lastWrite\":{\"rev\":" + std::to_string(state.lastWrite->rev)
            + ",\"result\":\"" + std::string(ResultName(state.lastWrite->result)) + "\"}";
    }
    if (state.lastCommit) json += ",\"lastCommit\":" + std::to_string(*state.lastCommit);
    if (gameLoad) json += ",\"trigger\":\"gameLoad\"";
    return json + '}';
}

class Store {
public:
    explicit Store(std::uintmax_t limit) : limit_(limit) {}

    template<class Apply>
    void Load(const std::filesystem::path& path, Apply apply)
    {
        std::scoped_lock lock(mutex_);
        ApplyObserved(Observe(path, limit_), apply, false);
    }

    template<class Apply, class Publish>
    void Read(const std::filesystem::path& path, Apply apply, Publish publish, bool gameLoad = false)
    {
        std::scoped_lock lock(mutex_);
        Notice(Observe(path, limit_), apply, publish, gameLoad);
    }

    template<class Apply, class Publish, class Replace, class Log,
        class CopySource = decltype(&SettingsBackups::detail::CopyOver)>
    Result Write(
        const std::filesystem::path& path, std::uint64_t baseGen, std::uint64_t revision,
        const std::string& payload, std::string_view stamp, Apply apply, Publish publish,
        Replace replace, Log log, std::optional<std::string>& backupNotice,
        CopySource copySource = SettingsBackups::detail::CopyOver)
    {
        std::scoped_lock lock(mutex_);
        if (revision > UINT32_MAX) return Result::Failed;
        const auto rev = static_cast<std::uint32_t>(revision);
        const auto fail = [&]() {
            RecordFailure(state_, baseGen, rev);
            return Result::Failed;
        };
        if (payload.size() > limit_) return fail();
        // At most two write/recheck attempts; if the second ended on sourceChanged, the third pass
        // classifies the current disk observation once more instead of assuming stale or looping.
        for (int attempt = 0; attempt < 3; ++attempt) {
            const auto observed = Observe(path, limit_);
            switch (DecideWrite(state_, observed, baseGen, rev, payload)) {
            case WriteAction::Failed:
                return fail();
            case WriteAction::StaleAndObserve:
            case WriteAction::StaleAndReply:
                Notice(observed, apply, publish);
                return Result::Stale;
            case WriteAction::Superseded:
                return Result::Superseded;
            case WriteAction::AlreadyWritten:
                state_.lastWrite = WriteRecord{rev, Result::Ok};
                return Result::Ok;
            case WriteAction::Write:
                break;
            }
            if (attempt == 2) return fail();
            const auto prepared = SettingsBackups::PrepareForSave(
                path, payload, !sessionCopyKept_, stamp, limit_, state_.lastCommit, &observed, copySource);
            if (prepared.sourceChanged) continue;
            if (prepared.previousCopied || !prepared.hadExistingFile) sessionCopyKept_ = true;
            for (const auto& error : prepared.errors) log(error);
            if (prepared.mustNotReplace) {
                log(prepared.refusal);
                if (attempt == 1) return fail();
                continue;
            }
            bool sourceChanged = false;
            const auto canReplace = [&]() {
                const auto current = Observe(path, limit_);
                if (!current) return false;
                sourceChanged = current != observed;
                return !sourceChanged;
            };
            if (replace(canReplace)) {
                state_.lastKnown = Bytes{payload};
                state_.lastWrite = WriteRecord{rev, Result::Ok};
                state_.lastCommit = rev;
                ApplyObserved(state_.lastKnown, apply);
                if (prepared.unloadedBackup && !prepared.unloadedBackupIsPrecaution) {
                    backupNotice = SettingsBackups::PathToUtf8(prepared.unloadedBackup->filename());
                }
                return Result::Ok;
            }
            if (sourceChanged) continue;
            if (attempt == 1) return fail();
        }
        return fail();
    }

private:
    template<class Apply>
    void ApplyObserved(const Observation& observed, Apply apply, bool recordApplied = true)
    {
        const auto* bytes = observed ? std::get_if<Bytes>(&*observed) : nullptr;
        if (bytes && JsonUtils::IsObject(bytes->raw)) {
            apply(std::string_view(bytes->raw));
            if (recordApplied) hasAppliedSettings_ = true;
        } else if (observed && std::holds_alternative<Missing>(*observed)) {
            apply(std::string_view{});
            if (recordApplied) hasAppliedSettings_ = false;
        } else if (!hasAppliedSettings_) {
            apply(std::string_view{});
        }
    }

    template<class Apply, class Publish>
    void Notice(const Observation& observed, Apply apply, Publish publish, bool gameLoad = false)
    {
        switch (DecideNotice(state_, observed)) {
        case NoticeAction::Adopt:
            state_.lastExternal = state_.lastKnown.has_value();
            state_.lastKnown = observed;
            ++state_.currentGen;
            state_.lastWrite.reset();
            state_.lastCommit.reset();
            ApplyObserved(observed, apply);
            break;
        case NoticeAction::InitialUnreadable:
        case NoticeAction::Unchanged:
            break;
        }
        publish(BuildStateMessage(state_, gameLoad));
    }

    const std::uintmax_t limit_;
    std::mutex mutex_;
    State state_;
    bool sessionCopyKept_ = false;
    bool hasAppliedSettings_ = false;
};

}  // namespace TulliusWidgets::SettingsSync
