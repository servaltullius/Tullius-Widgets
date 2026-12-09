#pragma once

// Keeps the player's settings file from being lost when the view saves over it without having
// taken it in first. That happened once in game (2026-11-25): the view started from defaults
// although the plugin had sent it the saved file, and its saves replaced the file, so the
// player's layout slots and choices were gone. The cause was never found, so these copies guard
// against it whatever it was.
//
// Two copies, both next to the settings file:
// - "<file>.prev": the file as it was before the first save of each game session.
// - "<file>.unloaded-<stamp>.bak": the file as it was before a save that does not follow on from
//   it. Each save says which saved file the view took in ("loadedFile", and its "loadedRev"). A
//   save follows on from the file on disk when the view took in that very revision, or when the
//   plugin wrote that revision itself earlier this session. Anything else (the view took in no
//   file, or another revision, or the file is damaged) is kept before it is replaced.
// A save whose required copy cannot be made, or whose file cannot even be checked, is refused, so
// the file stays as it is rather than being replaced unprotected.
//
// Standard library only, so the native tests can build it with the host compiler.

#include "JsonUtils.h"
#include "SettingsDisk.h"

#include <algorithm>
#include <cctype>
#include <chrono>
#include <cstddef>
#include <cstdint>
#include <exception>
#include <filesystem>
#include <fstream>
#include <optional>
#include <string>
#include <string_view>
#include <system_error>
#include <thread>
#include <utility>
#include <vector>

namespace TulliusWidgets::SettingsBackups {

inline constexpr std::size_t kUnloadedBackupsKept = 5;
inline constexpr std::string_view kPreviousSuffix = ".prev";
inline constexpr std::string_view kUnloadedInfix = ".unloaded-";
inline constexpr std::string_view kUnloadedSuffix = ".bak";

/** Formats a path as UTF-8 for logs and error messages without throwing on non-ACP names. */
inline std::string PathToUtf8(const std::filesystem::path& path)
{
    try {
        const auto utf8 = path.u8string();
        return std::string(reinterpret_cast<const char*>(utf8.data()), utf8.size());
    } catch (const std::exception&) {
        return "<unrepresentable path>";
    }
}

/** What a save says about the saved file its view took in. */
struct LoadedFile {
    /** The save carries the fields at all (views before this change do not). */
    bool reported = false;
    /** The view took in a saved file this session. */
    bool taken = false;
    /** That file's revision, when it had one. */
    std::optional<std::uint32_t> revision;
};

inline LoadedFile ReadLoadedFile(std::string_view incomingJson)
{
    LoadedFile loaded;
    const auto taken = JsonUtils::detail::FindMemberToken(incomingJson, { "loadedFile" });
    if (!taken) return loaded;
    loaded.reported = true;
    loaded.taken = *taken == "true";
    loaded.revision = JsonUtils::TryReadUIntMember(incomingJson, { "loadedRev" });
    return loaded;
}

/** True when a save would replace a file the view never took in. */
inline bool IsUnloadedReplacement(
    std::optional<std::uint32_t> existingRevision,
    bool existingPredatesRevisions,
    const LoadedFile& loaded,
    std::optional<std::uint32_t> incomingRevision,
    std::optional<std::uint32_t> lastWrittenRevision)
{
    if (!loaded.reported) {
        // A view that does not say what it took in: fall back to comparing revisions. Every save
        // is one higher than the last, so one that is not above the file's own did not follow it.
        if (!incomingRevision.has_value()) return false;
        if (!existingRevision.has_value()) return true;
        return *existingRevision >= *incomingRevision;
    }
    if (existingRevision.has_value()) {
        if (lastWrittenRevision == existingRevision) return false;
        return !(loaded.taken && loaded.revision == existingRevision);
    }
    // No readable revision: valid settings from before revisions were saved follow on when the
    // view took a file in; a damaged file never does.
    return !(existingPredatesRevisions && loaded.taken);
}

inline std::filesystem::path PreviousCopyPath(const std::filesystem::path& settingsPath)
{
    auto path = settingsPath;
    path += std::string(kPreviousSuffix);
    return path;
}

/** `stamp` is a sortable local time such as 20261125-133800. */
inline std::filesystem::path UnloadedBackupPath(const std::filesystem::path& settingsPath, std::string_view stamp)
{
    auto path = settingsPath;
    path += std::string(kUnloadedInfix);
    path += std::string(stamp);
    path += std::string(kUnloadedSuffix);
    return path;
}

struct PrepareResult {
    /** The settings file existed. */
    bool hadExistingFile = false;
    bool sourceChanged = false;
    std::optional<std::uint32_t> existingRevision;
    std::optional<std::uint32_t> incomingRevision;
    /** The existing file is valid settings from before revisions were saved. */
    bool existingPredatesRevisions = false;
    bool previousCopied = false;
    /** Set when the file was kept before this save replaces it. */
    std::optional<std::filesystem::path> unloadedBackup;
    /** The view did take the file in; the copy is only a precaution, nothing to tell the player. */
    bool unloadedBackupIsPrecaution = false;
    /**
     * The file must not be replaced by this save: it could not be checked, or the copy it needed
     * could not be made. `refusal` says why.
     */
    bool mustNotReplace = false;
    std::string refusal;
    /** Problems that did not stop the save. */
    std::vector<std::string> errors;
};

namespace detail {

inline bool CopyOver(const std::filesystem::path& from, const std::filesystem::path& to, std::string& error)
{
    std::error_code ec;
    std::filesystem::copy_file(from, to, std::filesystem::copy_options::overwrite_existing, ec);
    if (ec) {
        error = "copy '" + PathToUtf8(from) + "' to '" + PathToUtf8(to) + "': " + ec.message();
        return false;
    }
    return true;
}

struct TemporaryCopy {
    std::filesystem::path path;

    TemporaryCopy() = default;
    explicit TemporaryCopy(std::filesystem::path initialPath) : path(std::move(initialPath)) {}
    TemporaryCopy(const TemporaryCopy&) = delete;
    TemporaryCopy& operator=(const TemporaryCopy&) = delete;

    ~TemporaryCopy()
    {
        if (path.empty()) return;
        std::error_code ec;
        if (!std::filesystem::remove(path, ec) && ec) {
            std::this_thread::sleep_for(std::chrono::milliseconds(50));
            ec.clear();
            std::filesystem::remove(path, ec);
        }
    }

    bool Commit(const std::filesystem::path& destination, std::string& error)
    {
        std::error_code ec;
        std::filesystem::rename(path, destination, ec);
        if (!ec) {
            path.clear();
            return true;
        }
        error = "rename '" + PathToUtf8(path) + "' to '" + PathToUtf8(destination) + "': " + ec.message();
        return false;
    }
};

inline bool IsDigits(std::string_view text)
{
    return !text.empty()
        && std::all_of(text.begin(), text.end(), [](char c) { return std::isdigit(static_cast<unsigned char>(c)) != 0; });
}

// "<8 digits>-<6 digits>" with an optional "_<2 digits>" counter: only names this code makes.
inline bool IsBackupStamp(std::string_view stamp)
{
    if (stamp.size() == 18) {
        if (stamp[15] != '_' || !IsDigits(stamp.substr(16, 2))) return false;
        stamp = stamp.substr(0, 15);
    }
    return stamp.size() == 15 && stamp[8] == '-' && IsDigits(stamp.substr(0, 8)) && IsDigits(stamp.substr(9, 6));
}

// A second backup in the same second gets a counter so it does not replace the first. "_02"
// sorts after the bare stamp's ".bak" and before "_10", so names stay in creation order. Empty
// when every name is taken or the folder cannot be checked.
inline std::optional<std::filesystem::path> FreeUnloadedBackupPath(const std::filesystem::path& settingsPath, std::string_view stamp)
{
    for (int counter = 1; counter < 100; ++counter) {
        const std::string suffix = counter == 1 ? std::string() : (counter < 10 ? "_0" : "_") + std::to_string(counter);
        const auto candidate = UnloadedBackupPath(settingsPath, std::string(stamp) + suffix);
        std::error_code ec;
        const bool taken = std::filesystem::exists(candidate, ec);
        if (ec) return std::nullopt;
        if (!taken) return candidate;
    }
    return std::nullopt;
}

}  // namespace detail

/** Unloaded backups of `settingsPath` this code made, oldest first (the stamp sorts by time). */
inline std::vector<std::filesystem::path> ListUnloadedBackups(const std::filesystem::path& settingsPath, std::vector<std::string>& errors)
{
    std::vector<std::filesystem::path> backups;
    const auto folder = settingsPath.parent_path();
    const auto prefix = PathToUtf8(settingsPath.filename()) + std::string(kUnloadedInfix);
    std::error_code ec;
    std::filesystem::directory_iterator it(folder, ec);
    if (ec) {
        errors.push_back("list '" + PathToUtf8(folder) + "': " + ec.message());
        return backups;
    }
    // Stepped with error codes: a folder that changes under the walk must not throw on the
    // settings writer thread.
    for (const std::filesystem::directory_iterator end; it != end; it.increment(ec)) {
        if (ec) {
            errors.push_back("list '" + PathToUtf8(folder) + "': " + ec.message());
            break;
        }
        std::error_code entryEc;
        if (!it->is_regular_file(entryEc)) continue;
        const auto name = PathToUtf8(it->path().filename());
        if (name.size() <= prefix.size() + kUnloadedSuffix.size()
            || name.compare(0, prefix.size(), prefix) != 0
            || name.compare(name.size() - kUnloadedSuffix.size(), kUnloadedSuffix.size(), kUnloadedSuffix) != 0) {
            continue;
        }
        const auto stamp = std::string_view(name).substr(prefix.size(), name.size() - prefix.size() - kUnloadedSuffix.size());
        if (detail::IsBackupStamp(stamp)) backups.push_back(it->path());
    }
    std::sort(backups.begin(), backups.end(), [](const auto& left, const auto& right) {
        return left.filename().native() < right.filename().native();
    });
    return backups;
}

/**
 * Removes the oldest unloaded backups beyond `keep`, never `justMade`: if the clock went back, the
 * copy just taken could sort as the oldest, and it is the one that matters most.
 */
inline void PruneUnloadedBackups(
    const std::filesystem::path& settingsPath,
    std::size_t keep,
    const std::filesystem::path& justMade,
    std::vector<std::string>& errors)
{
    const auto backups = ListUnloadedBackups(settingsPath, errors);
    if (backups.size() <= keep) return;
    auto excess = backups.size() - keep;
    for (const auto& backup : backups) {
        if (excess == 0) break;
        if (backup.filename() == justMade.filename()) continue;
        std::error_code ec;
        if (std::filesystem::remove(backup, ec)) {
            --excess;
        } else if (ec) {
            errors.push_back("remove '" + PathToUtf8(backup) + "': " + ec.message());
        }
    }
}

/**
 * Makes the copies due before `incomingJson` replaces the file at `settingsPath`, and says
 * whether it may be replaced. Call it before every save; `firstSaveThisSession` asks for the
 * ".prev" copy.
 */
template<class CopySource = decltype(&detail::CopyOver)>
inline PrepareResult PrepareForSave(
    const std::filesystem::path& settingsPath,
    std::string_view incomingJson,
    bool firstSaveThisSession,
    std::string_view stamp,
    std::uintmax_t maxBytes,
    std::optional<std::uint32_t> lastWrittenRevision,
    const SettingsSync::Observation* expected = nullptr,
    CopySource copySource = detail::CopyOver)
{
    PrepareResult result;
    result.incomingRevision = SettingsSync::ReadRevision(incomingJson);

    const auto observed = SettingsSync::Observe(settingsPath, maxBytes);
    if (!observed) {
        result.mustNotReplace = true;
        result.refusal = "could not observe '" + PathToUtf8(settingsPath) + "' before saving";
        return result;
    }
    if (expected && observed != *expected) {
        result.sourceChanged = true;
        return result;
    }
    if (std::holds_alternative<SettingsSync::Missing>(*observed)) return result;
    result.hadExistingFile = true;

    const auto* bytes = std::get_if<SettingsSync::Bytes>(&*observed);
    if (bytes) {
        const auto& existing = bytes->raw;
        result.existingRevision = SettingsSync::ReadRevision(existing);
        const auto general = JsonUtils::detail::FindMemberToken(existing, { "general" });
        result.existingPredatesRevisions = !JsonUtils::detail::FindMemberToken(existing, { "rev" }).has_value()
            && general.has_value() && !general->empty() && general->front() == '{';
    }

    const auto loaded = ReadLoadedFile(incomingJson);
    const bool unloaded = IsUnloadedReplacement(
        result.existingRevision, result.existingPredatesRevisions, loaded, result.incomingRevision, lastWrittenRevision);
    // A valid file from before revisions that the view did take in gets a copy too, as a
    // precaution for the first save in the new format.
    const bool precaution = !unloaded && result.existingPredatesRevisions;
    if (!firstSaveThisSession && !unloaded && !precaution) return result;

    detail::TemporaryCopy snapshot;
    if (!bytes) {
        // The approved identity is all we have for this file. Verify a single snapshot
        // before publishing either backup, so both copies come from the same bytes.
        snapshot.path = settingsPath;
        snapshot.path += ".backup.tmp";
        std::string error;
        const bool copied = copySource(settingsPath, snapshot.path, error);
        const auto identity = copied ? SettingsSync::Observe(snapshot.path, maxBytes) : std::nullopt;
        const auto current = SettingsSync::Observe(settingsPath, maxBytes);
        if (!current) {
            result.mustNotReplace = true;
            result.refusal = copied
                ? "could not observe '" + PathToUtf8(settingsPath) + "' after copying"
                : error;
            return result;
        }
        if ((identity && identity != observed) || current != observed) {
            result.sourceChanged = true;
            if (!expected) {
                result.mustNotReplace = true;
                result.refusal = "settings file '" + PathToUtf8(settingsPath) + "' changed while copying";
            }
            return result;
        }
        if (!identity) {
            result.mustNotReplace = true;
            result.refusal = copied ? "could not verify '" + PathToUtf8(snapshot.path) + "'" : error;
            return result;
        }
    }

    const auto keepCopy = [&](const std::filesystem::path& destination, std::string& error, bool reserveSnapshot = false) {
        if (!bytes) {
            if (!reserveSnapshot) return snapshot.Commit(destination, error);
            detail::TemporaryCopy copy{destination};
            copy.path += ".tmp";
            return detail::CopyOver(snapshot.path, copy.path, error) && copy.Commit(destination, error);
        }
        std::ofstream copy(destination, std::ios::binary | std::ios::trunc);
        copy.write(bytes->raw.data(), static_cast<std::streamsize>(bytes->raw.size()));
        copy.close();
        if (copy) return true;
        error = "could not write '" + PathToUtf8(destination) + "'";
        return false;
    };
    if (firstSaveThisSession) {
        std::string error;
        result.previousCopied = keepCopy(PreviousCopyPath(settingsPath), error, unloaded || precaution);
        if (!result.previousCopied) result.errors.push_back(error);
    }

    if (!unloaded && !precaution) return result;

    const auto backupPath = detail::FreeUnloadedBackupPath(settingsPath, stamp);
    std::string error;
    if (!backupPath) {
        error = "no free backup name next to '" + PathToUtf8(settingsPath) + "'";
    } else if (keepCopy(*backupPath, error)) {
        result.unloadedBackup = *backupPath;
        result.unloadedBackupIsPrecaution = precaution;
        PruneUnloadedBackups(settingsPath, kUnloadedBackupsKept, *backupPath, result.errors);
        return result;
    }
    if (unloaded) {
        result.mustNotReplace = true;
        result.refusal = "could not keep the settings file before replacing it: " + error;
    } else {
        result.errors.push_back(error);
    }
    return result;
}

/** The script that shows the backup notice in the view, with the file name as a JS string. */
inline std::string BuildBackupNoticeScript(std::string_view functionName, std::string_view fileName)
{
    return std::string(functionName) + "(\"" + JsonUtils::Escape(fileName) + "\")";
}

/** `text` cut to at most `maxBytes` without splitting a UTF-8 character. */
inline std::string_view ClampUtf8(std::string_view text, std::size_t maxBytes)
{
    if (text.size() <= maxBytes) return text;
    std::size_t end = maxBytes;
    while (end > 0 && (static_cast<unsigned char>(text[end]) & 0xC0) == 0x80) --end;
    return text.substr(0, end);
}

/** `text` without a leading UTF-8 byte order mark, which JSON.parse in the view rejects. */
inline std::string_view StripUtf8Bom(std::string_view text)
{
    constexpr std::string_view kBom = "\xEF\xBB\xBF";
    return text.substr(0, kBom.size()) == kBom ? text.substr(kBom.size()) : text;
}

}  // namespace TulliusWidgets::SettingsBackups
